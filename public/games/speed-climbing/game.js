'use strict';
/* 스피드 클라이밍 — 대형화면
   조작: 버튼을 누르고 있으면 잡은 홀드를 축으로 몸이 빙글 돌고, 빈손이 다음 홀드에 닿을 때 떼면 잡혀요.
   좌표: 벽 기준 x(가운데 0, 오른쪽 +), y(바닥 0, 위로 +), 100px = 1m */
const $=id=>document.getElementById(id);
const stage=$('stage'),cv=$('cv'),cx=cv.getContext('2d');
function fit(){const s=Math.min(innerWidth/1920,innerHeight/1080);stage.style.transform=`scale(${s}) translate(-50%,-50%)`}
addEventListener('resize',fit);addEventListener('orientationchange',fit);
if(window.visualViewport)visualViewport.addEventListener('resize',fit);
fit();setTimeout(fit,0);setTimeout(fit,300);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
const now=()=>performance.now()/1000;

/* ================= 조정값 (로비 '세부 설정'에서 바꾸고 브라우저에 저장) ================= */
const OPTS={
 lag:{name:'휴대폰 지연 보정',sub:'손을 뗐는데 늦게 잡히면 올려요',list:[['0',0],['40ms',.04],['80ms',.08],['120ms',.12]],def:1},
 npc:{name:'혼자 할 때 상대 선수',sub:'NPC 실력 (스피드·루트 파인딩)',list:[['없음',0],['쉬움',1],['보통',2],['어려움',3]],def:2},
 bgm:{name:'배경음악',sub:'',list:[['끔',0],['작게',.35],['보통',.6],['크게',.9]],def:2},
 sfx:{name:'효과음',sub:'',list:[['끔',0],['작게',.4],['보통',.9],['크게',1.4]],def:2}
};
const CFG={};
const KEY='climb-cfg';
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
for(const k in OPTS)CFG[k]=Number.isInteger(saved[k])&&OPTS[k].list[saved[k]]?saved[k]:OPTS[k].def;
const cfg=k=>OPTS[k].list[CFG[k]][1];
/* 게임 모드 (대형화면 로비에서 골라요, 브라우저에 저장)
   speed 스피드: 정해진 루트 15m 빨리 오르기 · marathon 마라톤: 끝없는 벽, 한 번 실수하면 끝 · route 루트 파인딩: 여러 갈래 홀드에서 가장 빠른 길 찾기 */
const MODES={
 speed:{name:'스피드',sub:'15m 루트를 누가 더 빨리?',api:'/api/speed-climbing/records?mode=speed'},
 marathon:{name:'마라톤',sub:'한 번 실수하면 끝! 높이+시간 점수',api:'/api/speed-climbing/records?mode=marathon'},
 route:{name:'루트 파인딩',sub:'갈래길 홀드에서 가장 빠른 길 찾기',api:'/api/speed-climbing/records?mode=route'}
};
let GMODE='speed';try{const m=localStorage.getItem('climb-mode');if(MODES[m])GMODE=m}catch(e){}
const MARA_IDLE=3;      // 마라톤: 홀드에서 이 시간(초) 넘게 가만히 있으면 미끄러져요 (버티기만 하는 것 방지)
const MARA_PTS={m:100,s:10}; // 마라톤 점수: 1m = 100점, 버틴 1초 = 10점
const FALL_N=2;         // 미스하면 2홀드 아래로 (고정, 설정에서 바꿀 수 없음)
const TMAX_OF={speed:60,route:90};  // 한 판 최대 시간(초). 마라톤은 시간 제한 없음
let TMAX=60;
const R=122;            // 팔 길이: 잡은 홀드에서 빈손까지 거리(px)
const WALL=1500;        // 벽 높이 15m
const START_Y=170;      // 출발 홀드 높이
const FLOW_N=5,FLOW_T=3;// 퍼펙트 5연속이면 3초 플로우
const PCOL={1:'#ff7a2f',2:'#3f86c9',npc:'#45b36b'};

/* ================= 코스 (매 판 새로 만드는 랜덤 루트) =================
   type: jug 큰 홀드 · crimp 작은 홀드 · wob 흔들리는 홀드(1.3초 안에 넘어가야) · star 반짝 홀드(퍼펙트면 -0.3초) · top 버저 */
const HOLD_R={jug:27,crimp:18,wob:22,star:24,top:34};
// 홀드 그림: 큰 홀드(잡기 쉬움)와 작은 홀드(판정 좁음). art/hv_01~24.png는 색·모양이 모두 달라요
const HV=n=>'hv_'+String(n).padStart(2,'0');
const HOLD_SMALL=['hold_crimp',...[1,7,9,14,19].map(HV)];
const HOLD_BIG=['hold_jug',...[2,3,4,5,6,8,10,11,12,13,15,16,17,18,20,21,22,23,24].map(HV)];
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const PXM=(WALL-START_Y)/15;   // 벽 1m = 몇 px
// 홀드 꾸미기: 그림·크기·잡는 범위
function decorate(H,h,r){
 h.i=H.length-1;h.rot=(r()-.5)*1;h.flip=r()<.5;
 const pool=h.type==='jug'?HOLD_BIG:h.type==='crimp'?HOLD_SMALL:null;
 if(pool){do{h.img=pool[Math.floor(r()*pool.length)]}while(h.img===H.prevImg&&pool.length>1);H.prevImg=h.img}
 // 보이는 크기(vs): 작은 홀드 / 중간 / 큰 홀드를 섞어요. 잡는 판정(r)은 크기와 거의 상관없이 비슷하게 둬요
 const q=r();
 if(h.type==='jug')h.vs=q<.35?.42+r()*.18:q<.75?.65+r()*.2:.9+r()*.3;
 else if(h.type==='crimp')h.vs=.38+r()*.24;
 else h.vs=.75;
 if(h.cp)h.vs=Math.max(h.vs,.9);
 h.sz=h.vs;
 h.r=HOLD_R[h.type]*(.85+.25*h.vs);
}
// 한 줄 루트에서 다음 홀드 하나 (스피드·마라톤)
function nextHold(H,r){
 const p=H[H.length-1];
 const m=(p.y-START_Y)/PXM;
 // 높이가 오를수록 옆으로 많이 꺾여서(각도 작게) 맞추기 어려워져요
 const lo=m<5?46:m<10?34:28,hi=m<5?64:m<10?56:50;
 let a=(lo+r()*(hi-lo))*Math.PI/180;
 let x=p.x+Math.cos(a)*R*H.side;
 if(Math.abs(x)>200){H.side=-H.side;x=p.x+Math.cos(a)*R*H.side}
 const y=p.y+Math.sin(a)*R;
 let type='jug';
 if(m>=4.5)type=r()<(m<10?.45:m<25?.6:.7)?'crimp':'jug';
 if(m>=8&&r()<(m<25?.22:.28))type='wob';
 if(m>=6&&r()<.15)type='star';
 H.side=r()<.8?-H.side:H.side;
 return{x,y,type};
}
function buildRoute(seed,mode){
 if(mode==='route')return buildMaze(seed);
 const r=rng(seed),H=[{x:0,y:START_Y,type:'jug'}];
 H.side=1;H.mode=mode;
 if(mode==='marathon'){
  // 끝없는 벽: 오르는 만큼 위로 계속 만들어요 (체크포인트 없음)
  decorate(H,H[0],r);
  H.more=toY=>{while(H[H.length-1].y<toY){H.push(nextHold(H,r));decorate(H,H[H.length-1],r)}};
  H.more(START_Y+60*PXM);
  return H;
 }
 while(true){
  const p=H[H.length-1];
  if(WALL-p.y<=R*.97){H.push({x:p.x+Math.sqrt(Math.max(0,R*R-(WALL-p.y)**2))*(p.x>0?-1:1),y:WALL,type:'top'});break}
  H.push(nextHold(H,r));
 }
 // 체크포인트: 5m, 10m를 처음 넘는 홀드 (여기보다 아래로는 안 떨어져요)
 for(const mm of [5,10]){const i=H.findIndex(o=>(o.y-START_Y)/PXM>=mm);if(i>0){H[i].cp=true;H[i].type='jug'}}
 const all=H.splice(0);
 for(const h of all){H.push(h);decorate(H,h,r)}
 return H;
}
/* 루트 파인딩: 지구력벽처럼 출발 홀드에서 길이 여러 갈래로 갈라져 올라가요 (중간에 끊긴 막다른 길도 있어요).
   어느 홀드를 잡을지는 손을 떼는 순간 정해져요. 가장 적은 회전(시간)으로 버저까지 가는 길을 찾는 게임.
   손은 잡을 때마다 오른손·왼손이 번갈아 돌아요 */
const MAZE_D=92;      // 홀드 사이 최소 간격(px). 키우면 홀드가 줄어요
const MAZE_MAX=46;    // 홀드 최대 개수
function buildMaze(seed){
 for(let tries=0;tries<80;tries++){
  const r=rng(seed+tries*7919),H=[{x:0,y:START_Y,type:'jug'}];H.mode='route';
  const top={x:(r()-.5)*200,y:WALL,type:'top'};
  const pts=[H[0]];
  const free=(x,y)=>Math.abs(x)<=225&&y<WALL-30&&pts.every(o=>Math.hypot(o.x-x,o.y-y)>=MAZE_D)&&Math.hypot(top.x-x,top.y-y)>=MAZE_D;
  // 갈래(머리)마다 한 칸씩 올라가요. 가끔 두 갈래로 나뉘고, 가끔 끊겨요
  let heads=[{p:H[0],side:1},{p:H[0],side:-1}];
  for(let step=0;step<60&&heads.length;step++){
   const nh=[];
   for(const hd of heads){
    const p=hd.p;
    if(Math.abs(Math.hypot(top.x-p.x,top.y-p.y)-R)<16)continue;          // 버저에 닿는 자리: 여기서 끝
    let placed=null;
    for(let k=0;k<10&&!placed;k++){
     const side=k<5?hd.side:-hd.side;
     let a=(28+r()*44)*Math.PI/180;
     // 버저 가까이 오면 버저에 닿는 자리로 맞춰 봐요
     if(top.y-p.y<R*1.9&&k%2===0){const want=Math.atan2(top.y-p.y,top.x-p.x)+(r()-.5)*.9;a=side>0?want:Math.PI-want}
     const x=p.x+Math.cos(a)*R*side,y=p.y+Math.sin(a)*R;
     if(y>p.y+30&&free(x,y))placed={x,y,side};
    }
    if(!placed)continue;   // 막다른 길
    const m=(placed.y-START_Y)/PXM,q=r();
    const h={x:placed.x,y:placed.y,type:m<2?'jug':q<.55?'jug':q<.82?'crimp':q<.92?'wob':'star'};
    pts.push(h);
    if(m>3&&r()<.08)continue;                                           // 여기서 끊겨요
    nh.push({p:h,side:r()<.8?-placed.side:placed.side});
    if(r()<.3&&heads.length+nh.length<5)nh.push({p:h,side:placed.side}); // 두 갈래
   }
   heads=nh;
  }
  if(pts.length>MAZE_MAX)continue;
  const mid=pts.slice(1).sort((a,b)=>a.y-b.y);
  for(const p of mid)H.push(p);
  H.push(top);
  H.prevImg='';H.forEach((h,i)=>{const hs=H.slice(0,i+1);hs.prevImg=H.prevImg;decorate(hs,h,r);H.prevImg=hs.prevImg});
  H.forEach((h,i)=>h.i=i);
  routePlan(H);
  // 버저까지 가는 길이 있고, 너무 짧지 않고, 버저에 닿는 갈래가 2개 이상일 때만 써요
  const ends=H.filter(h=>h!==top&&Math.abs(Math.hypot(top.x-h.x,top.y-h.y)-R)<=top.r*1.1).length;
  if(H.plan&&isFinite(H.plan.cost[1][0])&&H.plan.hops>=11&&ends>=2)return H;
 }
 return buildRoute(seed,'speed');
}
// 손을 뗄 때 잡을 수 있는 홀드 (팔 길이 원 위에 있는 홀드)
function reachable(H,i){const a=H[i],out=[];for(const b of H){if(b===a)continue;const d=Math.hypot(b.x-a.x,b.y-a.y);if(Math.abs(d-R)<=b.r*1.1)out.push(b)}return out}
/* 가장 빠른 길 계산 (결과 화면 비교 + NPC 길 찾기). 상태 = (홀드, 다음에 도는 방향).
   시간 = 매달린 자세에서 그 홀드 방향까지 도는 시간 + 다시 출발하는 시간 */
function swingCost(h,b,dir){
 const rest=-Math.PI/2-dir*.3,ang=Math.atan2(b.y-h.y,b.x-h.x);
 let d=((ang-rest)*dir)%TAU;if(d<0)d+=TAU;
 return d/(TAU/periodAt('route',(h.y-START_Y)/PXM))+.45;
}
function routePlan(H){
 const n=H.length,T=n-1,adj=H.map((h,i)=>reachable(H,i));
 const cost=[new Array(n).fill(Infinity),new Array(n).fill(Infinity)],nx=[new Array(n).fill(-1),new Array(n).fill(-1)];
 const D=k=>k?1:-1;
 cost[0][T]=cost[1][T]=0;
 // 거꾸로 다익스트라 (홀드 수가 적어서 단순 반복으로 충분)
 const done=[new Array(n).fill(false),new Array(n).fill(false)];
 for(;;){let bi=-1,bk=0,bc=Infinity;
  for(let k=0;k<2;k++)for(let i=0;i<n;i++)if(!done[k][i]&&cost[k][i]<bc){bc=cost[k][i];bi=i;bk=k}
  if(bi<0)break;done[bk][bi]=true;
  // bi에 (방향 bk로) 도착하는 앞 상태: 어떤 홀드 i에서 방향 -bk... 잡을 때마다 방향이 바뀌니 i의 방향은 반대
  const pk=1-bk;
  for(let i=0;i<n;i++){if(done[pk][i]||i===T)continue;if(!adj[i].includes(H[bi]))continue;
   const c=bc+swingCost(H[i],H[bi],D(pk));if(c<cost[pk][i]){cost[pk][i]=c;nx[pk][i]=bi}}
 }
 // 출발: 첫 방향은 오른쪽(1)
 let hops=0,i=0,k=1;while(i!==T&&nx[k][i]>=0&&hops<200){i=nx[k][i];k=1-k;hops++}
 H.plan={cost:[cost[0],cost[1]],nx,hops:i===T?hops:0,best:cost[1][0]};
}
// 매 판 새로 만들어요 (2P는 같은 판이라 같은 루트). 로비 시연도 시연마다 새 루트
let ROUTE=buildRoute((Math.random()*1e9)|0,'speed');
let TOP=ROUTE.length-1;
function newRoute(mode='speed'){ROUTE=buildRoute((Math.random()*1e9)|0,mode);TOP=ROUTE.length-1}
const MARA=()=>ROUTE.mode==='marathon',RF=()=>ROUTE.mode==='route';
const meters=y=>MARA()?Math.max(0,(y-START_Y)/PXM):clamp((y-START_Y)/PXM,0,15);
// 한 바퀴 도는 시간: 바닥 1.75초 → 15m 1.2초 (마라톤은 40m까지 1.0초로 더 빨라져요)
function periodAt(mode,m){return m<=15||mode!=='marathon'?lerp(1.75,1.2,clamp(m,0,15)/15):lerp(1.2,1.0,Math.min(1,(m-15)/25))}

/* ================= 소리 ================= */
function au(){AUDIO.ensure();$('sound').classList.toggle('hide',AUDIO.ok())}
addEventListener('pointerdown',au);addEventListener('keydown',au);
const sfx=k=>AUDIO.sfx(k);
setInterval(()=>{AUDIO.M.vol=cfg('bgm');AUDIO.M.sfxVol=cfg('sfx');au()},500);
AUDIO.M.sfxVol=cfg('sfx');

/* ================= 접속 (Supabase Realtime 브릿지로 교체) ================= */
const pads={1:false,2:false},names={1:'',2:''};
function send(o){
 const H=window.SC_HOST;if(!H)return;
 if(o.t==='fx')H.sendFx(o.to,o.k);
 else if(o.t==='mode')H.sendMode(o.to,o);
 else if(o.t==='st')H.sendStat(o.to,o);
 else if(o.t==='round_end')H.endRound(o.results);
}
function connect(){
 const H=window.SC_HOST;
 H.onPadChange((p,info)=>{pads[p]=!!info;names[p]=info?(info.name||''):'';if(!info&&state==='lobby')names[p]='';updLobby();if(info)pushModes()});
 H.onInput((p,down)=>press(p,down,'pad'));
 H.onStart(()=>{if(state==='lobby')startGame()});
 pushModes();
}
function pushModes(){for(const p of [1,2])if(pads[p])send({to:p,...padMode(p)})}
function padMode(p){
 if(state==='lobby')return{t:'mode',mode:'lobby',gm:GMODE,gmName:MODES[GMODE].name};
 const pl=G&&G.pl.find(o=>o.p===p&&!o.npc);
 if(!pl)return{t:'mode',mode:'spectate'};
 if(state==='ready')return{t:'mode',mode:'ready',go:Math.max(0,G.goAt-now())};
 if(state==='game'&&pl.dead)return{t:'mode',mode:'done',mara:1,height:+meters(pl.maxY).toFixed(1),time:+pl.endT.toFixed(1)};
 if(state==='game')return pl.fin?{t:'mode',mode:'done',time:pl.time}:{t:'mode',mode:'climb'};
 return{t:'mode',mode:'wait'};
}
async function setupQR(){
 const url=window.SC_HOST.padUrl;
 $('url').textContent=url;
 if(window.qrcode){const q=qrcode(0,'M');q.addData(url);q.make();$('qr').innerHTML=q.createSvgTag({cellSize:8,margin:16,scalable:true})}
 else $('qr').textContent='QR을 불러오지 못했어요. 아래 주소를 휴대폰에 입력해 주세요';
}

/* ================= 대형화면 키 (진행용) =================
   Esc: 처음으로 · S: 세부 설정 · M: 모드 바꾸기 · 결과 화면에서 Enter: 바로 넘기기 (게임 조작은 휴대폰으로만) */
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='Escape'){if(!$('settings').classList.contains('hide')){closeSettings();return}toLobby();return}
 if(state==='lobby'){
  if(!$('settings').classList.contains('hide'))return;
  if(e.code==='KeyS'){openSettings();return}
  if(e.code==='KeyM'){const k=Object.keys(MODES);setGMode(k[(k.indexOf(GMODE)+1)%k.length]);return}
  return}
 if(state==='result'&&e.code==='Enter'){toLobby();return}
});
$('result').addEventListener('click',()=>{if(state==='result')toLobby()});

/* ================= 판 ================= */
let state='lobby',G=null,resultTimer=0;
function mkPlayer(p,lane,npc){
 const pl={p,lane,npc,name:npc?'NPC 선수':(names[p]||''),col:npc?PCOL.npc:PCOL[p],
  idx:0,side:1,th:-Math.PI/2,dir:1,rot:0,st:'hang',press:false,lockEnd:0,grabT:0,hist:[],
  combo:0,maxCombo:0,perfect:0,good:0,miss:0,falls:0,flowUntil:0,flowN:0,pen:0,bonus:0,fstart:false,
  splits:{},fin:false,time:0,maxY:START_Y,cp:0,camY:0,trail:[],legA:0,legV:0,fall:null,ai:{wait:0,err:0,tgt:0},
  pops:[],parts:[],shake:0,pivot:{x:ROUTE[0].x,y:ROUTE[0].y},path:[0],dead:false,endT:0,grabs:0};
 pl.th=restAngle(pl);pl.camY=camTarget(pl);
 return pl;
}
function startGame(){
 if(state!=='lobby')return;
 clearTimeout(resultTimer);
 newRoute(GMODE);demo=null;
 let humans=[1,2].filter(p=>pads[p]);if(!humans.length)humans=[1];
 const n=humans.length,npcLv=cfg('npc');
 const pl=humans.map((p,i)=>mkPlayer(p,i,false));
 if(n===1&&npcLv>0&&GMODE!=='marathon')pl.push(mkPlayer(2,1,true));
 TMAX=TMAX_OF[GMODE]||1e9;
 G={pl,n,mode:GMODE,lanes:pl.length,t0:0,goAt:now()+4.2,startAt:0,ended:false,saved:false,endAt:0,beeps:0,lights:0};
 state='ready';stage.classList.remove('lobby');$('result').classList.add('hide');
 AUDIO.stop();AUDIO.M.level=0;
 pushModes();
}
function toLobby(){
 clearTimeout(resultTimer);
 if(state==='game'&&G&&!G.ended){saveRecord('quit');send({t:'round_end',results:{}})}
 state='lobby';G=null;stage.classList.add('lobby');$('result').classList.add('hide');
 AUDIO.play('lobby');updLobby();pushModes();REC.load();
}
window.SC_toLobby=toLobby;
const gameT=()=>G&&G.startAt?now()-G.startAt:0;

/* ---------- 입력 ---------- */
function press(p,down,src){
 if(!G)return;
 const pl=G.pl.find(o=>o.p===p&&!o.npc);if(!pl||pl.fin||pl.dead)return;
 if(down===pl.press)return;
 pl.press=down;
 const t=now();
 if(state==='ready'){ // 출발 신호 전에 누르면 부정 출발
  if(down&&!pl.fstart&&G.mode!=='marathon'&&t>G.goAt-3.2){pl.fstart=true;pl.pen+=.5;pop(pl,'부정 출발 +0.5초','#ff5a5a',1.4);sfx('foul');send({to:p,t:'fx',k:'foul'})}
  return}
 if(state!=='game')return;
 if(down){if(pl.st==='hang')startSwing(pl)}
 else release(pl,t-(src==='pad'?cfg('lag'):0));
}
function restAngle(pl){
 if(RF())return -Math.PI/2-pl.side*.3;   // 루트 파인딩: 돌 방향 반대쪽으로 살짝 늘어져 있어요
 const nx=ROUTE[Math.min(TOP,pl.idx+1)],h=ROUTE[pl.idx];
 const right=nx.x>=h.x;
 return -Math.PI/2+(right?-.35:.35);  // 다음 홀드 반대쪽으로 살짝 늘어져 있어요
}
function omega(pl){
 const m=meters(ROUTE[pl.idx].y);
 const base=TAU/periodAt(ROUTE.mode,m);
 return base*(pl.flowUntil>now()?1.2:1);
}
// 다음에 노리는 홀드 (NPC용). 루트 파인딩은 계산해 둔 가장 빠른 길을 따라가요
function targetOf(pl){
 if(RF()&&ROUTE.plan){const k=pl.side>0?1:0,j=ROUTE.plan.nx[k][pl.idx];return ROUTE[j>=0?j:Math.min(TOP,pl.idx+1)]}
 return ROUTE[Math.min(TOP,pl.idx+1)];
}
function startSwing(pl){
 const h=ROUTE[pl.idx],nx=targetOf(pl);
 const ang=Math.atan2(nx.y-h.y,nx.x-h.x);
 pl.dir=RF()?pl.side:Math.cos(ang)>=0?1:-1;
 pl.st='swing';pl.rot=0;pl.swingT=now();pl.hist.length=0;
 let d=((ang-pl.th)*pl.dir)%TAU;if(d<0)d+=TAU;
 pl.tgtTh=pl.th+pl.dir*d;              // NPC가 노리는 각도
 sfx('swing');
}
function handAt(pl,th){const h=pl.pivot;return{x:h.x+Math.cos(th)*R,y:h.y+Math.sin(th)*R}}
function thAt(pl,t){ // 지연 보정: t 시각의 회전 각도
 const H=pl.hist;for(let i=H.length-1;i>=0;i--)if(H[i][0]<=t)return H[i][1];
 return H.length?H[0][1]:pl.th;
}
function release(pl,t){
 if(pl.st==='lock'||pl.st==='fall'){return}
 if(pl.st!=='swing')return;
 if(pl.rot<.4){pl.st='hang';return}   // 살짝 눌렀다 뗀 건 취소 (떨어지지 않아요)
 const th=thAt(pl,t),hand=handAt(pl,th),tol=pl.flowUntil>now()?1.5:1;
 let best=null,bd=1e9;
 for(const h of ROUTE){if(h.i===pl.idx)continue;const d=Math.hypot(h.x-hand.x,h.y-hand.y);if(d<bd&&d<=h.r*1.55*tol){bd=d;best=h}}
 if(!best){missFall(pl,hand,'MISS');return}
 const perfect=bd<=best.r*.6*tol;
 grab(pl,best,perfect,hand);
}
function grab(pl,h,perfect,hand){
 const old=pl.pivot,t=now();
 pl.idx=h.i;pl.pivot={x:h.x,y:h.y};pl.side=-pl.side;pl.path.push(h.i);pl.grabs++;
 if(ROUTE.more)ROUTE.more(h.y+20*PXM),TOP=ROUTE.length-1;
 pl.th=Math.atan2(old.y-h.y,old.x-h.x);pl.grabT=t;pl.hist.length=0;
 if(h.cp)pl.cp=Math.max(pl.cp,h.i);
 if(h.y>pl.maxY)pl.maxY=h.y;
 chalk(pl,h.x,h.y,perfect?14:8);
 const send2=k=>{if(!pl.npc)send({to:pl.p,t:'fx',k})};
 if(perfect){
  pl.perfect++;pl.combo++;pl.maxCombo=Math.max(pl.maxCombo,pl.combo);
  pop(pl,pl.combo>1?`PERFECT ×${pl.combo}`:'PERFECT','#ffd23f');sfx('perfect');send2('perfect');
  if(h.type==='star'&&!MARA()){pl.bonus+=.3;pop(pl,'-0.3초!','#7ff0ff',1.2,-40);sfx('bonus')}
  if(pl.combo%FLOW_N===0){pl.flowUntil=t+FLOW_T;pl.flowN++;pop(pl,'FLOW!','#7ff0ff',1.6,-80);sfx('flow');send2('flow')}
  pl.st='hang';
 }else{
  pl.good++;pl.combo=0;pop(pl,'GOOD','#9be36b');sfx('good');send2('good');
  pl.st='lock';pl.lockEnd=t+.3;       // 굿: 잠깐 휘청
 }
 // 구간 기록
 const m=meters(h.y);
 for(const s of [5,10])if(m>=s&&pl.splits[s]==null)pl.splits[s]=+(gameT()+pl.pen).toFixed(2);
 if(h.type==='top')finish(pl);
}
function missFall(pl,hand,why){
 pl.miss+=why==='MISS'?1:0;pl.falls++;pl.combo=0;pl.flowUntil=0;
 pop(pl,why,'#ff5a5a',1.2);sfx('miss');setTimeout(()=>sfx('fall'),120);
 if(!pl.npc)send({to:pl.p,t:'fx',k:'miss'});
 // 마라톤: 한 번 실수하면 끝 (로프가 잡아 줘요)
 if(G&&G.mode==='marathon'&&!pl.dead){pl.dead=true;pl.endT=gameT();pl.press=false;pl.pops.length=0;
  setTimeout(()=>{if(pl.st==='fall')pop(pl,'으아아아악~!','#fff',2.5,-60)},250);
  if(!pl.npc)send({to:pl.p,t:'mode',mode:'done',mara:1,height:+meters(pl.maxY).toFixed(1),time:+pl.endT.toFixed(1)})}
 // 루트 파인딩: 지나온 길에서 2홀드 아래로
 let to;
 if(RF()){pl.path.length=Math.max(1,pl.path.length-FALL_N);to=pl.path[pl.path.length-1]}
 else to=Math.max(pl.cp,pl.idx-FALL_N,0);
 // 마라톤: 로프 없이 바닥까지 화아악 (태초마을로)
 if(G&&G.mode==='marathon')to=0;
 const from=hand||handAt(pl,pl.th);
 const dst=ROUTE[to];
 const drop=Math.max(0,pl.pivot.y-dst.y),big=!!(G&&G.mode==='marathon');
 pl.fall={t0:now(),dur:big?.7+Math.sqrt(drop)/38:.55+drop/900,from:{x:(pl.pivot.x+from.x)/2,y:(pl.pivot.y+from.y)/2},to,big};
 pl.st='fall';pl.shake=.5;
}
function finish(pl){
 pl.fin=true;pl.st='done';pl.press=false;
 if(!G){pl.finT=now();return}  // 로비 시연
 pl.time=Math.max(0,+(gameT()+pl.pen-pl.bonus).toFixed(2));
 const first=!G.pl.some(o=>o!==pl&&o.fin);
 pl.place=first?1:2;
 G.lights=now();
 sfx('buzzer');pl.pops.length=0;pop(pl,pl.time.toFixed(2)+'초!','#fff',2.5,-160);
 for(let i=0;i<60;i++)pl.parts.push({x:pl.pivot.x+(Math.random()-.5)*60,y:pl.pivot.y,vx:(Math.random()-.5)*500,vy:200+Math.random()*500,life:1.6,c:['#ffd23f','#ff7a2f','#3f86c9','#45b36b','#fff'][i%5],conf:true});
 if(!pl.npc)send({to:pl.p,t:'mode',mode:'done',time:pl.time,place:G.n>1||G.lanes>1?pl.place:0});
}

/* ---------- NPC ---------- */
const NPC_SK={1:{err:30,react:[.35,.7],lag:.25},2:{err:11,react:[.47,.59],lag:.1},3:{err:7,react:[.08,.2],lag:.04}};
function npcThink(pl,t){
 const sk=NPC_SK[cfg('npc')]||NPC_SK[2];
 if(pl.st==='hang'&&t>pl.ai.wait){
  startSwing(pl);pl.press=true;
  const g=(Math.random()+Math.random()+Math.random()-1.5)*1.4;
  pl.ai.err=g*sk.err/R;   // 놓는 각도 오차
 }else if(pl.st==='swing'){
  if((pl.th-pl.tgtTh)*pl.dir>=pl.ai.err){pl.press=false;release(pl,t);pl.ai.wait=t+sk.react[0]+Math.random()*(sk.react[1]-sk.react[0])}
 }else if(pl.st!=='swing')pl.press=false;
}

/* ---------- 한 프레임 ---------- */
let last=now(),demo=null;
function update(dt){
 const t=now();
 if(state==='ready'&&G){
  const left=G.goAt-t;
  const b=left<=0?4:left<=1?3:left<=2?2:left<=3?1:0;
  if(b>G.beeps){G.beeps=b;if(b<4)sfx('beep')}
  if(left<=0){state='game';G.startAt=G.goAt;sfx('go');AUDIO.play('race');pushModes();
   for(const pl of G.pl){pl.ai.wait=t+.15+Math.random()*.2;pl.grabT=t;if(pl.press&&!pl.npc)startSwing(pl)}}
 }
 const run=state==='game'&&G&&!G.ended;
 const list=G?G.pl:demo?[demo]:[];
 for(const pl of list){
  if(run&&pl.npc&&!pl.fin)npcThink(pl,t);
  if(!G&&pl===demo)npcThink(pl,t);
  stepPlayer(pl,dt,t,run||(!G&&pl===demo));
 }
 if(run){
  const gt=gameT();
  // 음악은 앞선 사람 높이에 따라 악기가 늘어나요
  const top=Math.max(...G.pl.map(o=>meters(o.maxY)));
  AUDIO.M.level=top>=12?3:top>=8?2:top>=3.5?1:0;
  if(G.mode==='marathon'){
   if(G.pl.every(o=>o.dead&&o.st==='done')){G.ended=true;G.endAt=t;setTimeout(showResult,1500)}
  }else if(G.pl.every(o=>o.fin)||gt>=TMAX){
   G.ended=true;G.endAt=t;
   for(const o of G.pl)if(!o.fin){o.st='done';o.press=false;pop(o,'시간 종료','#fff',2)}
   setTimeout(showResult,G.pl.every(o=>o.fin)?1600:1200);
  }
 }
 if(!G&&demo&&demo.fin&&t-demo.finT>2.5)demo=null;
 if(!G&&!demo&&state==='lobby')demo=mkDemo();
}
function mkDemo(){newRoute();const d=mkPlayer(1,0,true);d.col='#ff7a2f';d.name='';d.ai.wait=now()+1;return d}
function stepPlayer(pl,dt,t,run){
 // 지연 보정용 기록
 if(pl.st==='swing'){
  const w=omega(pl);pl.th+=pl.dir*w*dt;pl.rot+=w*dt;
  pl.hist.push([t,pl.th]);while(pl.hist.length>40)pl.hist.shift();
  if(pl.rot>TAU*2.2&&pl.st==='swing'){pl.slip=1;missFall(pl,null,'팔이 풀렸어요');}
 }else if(pl.st==='hang'||pl.st==='lock'){
  // 매달려 있을 땐 시계추처럼 살랑
  const rest=restAngle(pl);
  pl.th+=((rest-pl.th+Math.PI*3)%TAU-Math.PI)*Math.min(1,dt*4);
  if(pl.st==='lock'&&t>=pl.lockEnd){pl.st='hang';if(pl.press&&!pl.npc&&run)startSwing(pl)}
 }else if(pl.st==='fall'){
  const f=pl.fall,k=(t-f.t0)/f.dur;
  // 마라톤 낙하 중: 바람 줄무늬
  if(f.big&&k<1&&Math.random()<.9){const b=bodyPos(pl);pl.parts.push({x:b.x+(Math.random()-.5)*160,y:b.y-60-Math.random()*120,vx:0,vy:900,life:.25,c:'rgba(255,255,255,.85)',streak:true})}
  if(k>=1){const h=ROUTE[f.to];pl.idx=f.to;pl.pivot={x:h.x,y:h.y};pl.st=pl.dead?'done':'lock';pl.lockEnd=t+.35;pl.fall=null;pl.th=restAngle(pl);pl.grabT=t;
   if(!pl.dead)sfx('regrab');
   else if(f.big){sfx('thud');pl.shake=1;pl.landT=t;chalk(pl,h.x,h.y-80,26)}}
 }
 // 흔들리는 홀드: 오래 있으면 미끄러져요
 const h=ROUTE[pl.idx];
 if(run&&h.type==='wob'&&(pl.st==='hang'||pl.st==='swing')&&t-pl.grabT>1.3){missFall(pl,null,'홀드가 흔들려요!')}
 // 마라톤: 오래 쉬면 손이 미끄러져요
 if(run&&G&&G.mode==='marathon'&&pl.st==='hang'&&!pl.press&&t-pl.grabT>MARA_IDLE+.35){missFall(pl,null,'너무 오래 쉬었어요')}
 // 다리 흔들림
 const target=pl.st==='swing'?-pl.dir*.6:0;
 pl.legV+=(target-pl.legA)*30*dt;pl.legV*=Math.pow(.02,dt);pl.legA+=pl.legV*dt;
 // 카메라
 pl.camY+=(camTarget(pl)-pl.camY)*Math.min(1,dt*(pl.st==='fall'?(pl.fall&&pl.fall.big?14:6):3));
 // 잔상
 if(pl.flowUntil>t&&pl.st==='swing'){pl.trail.push({x:handAt(pl,pl.th).x,y:handAt(pl,pl.th).y,t});}
 pl.trail=pl.trail.filter(o=>t-o.t<.25);
 for(const p of pl.pops)p.age+=dt;pl.pops=pl.pops.filter(p=>p.age<p.life);
 for(const p of pl.parts){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=(p.conf?700:200)*dt;p.vx*=Math.pow(.3,dt)}
 pl.parts=pl.parts.filter(p=>p.life>0);
 pl.shake=Math.max(0,pl.shake-dt);
 if(pl.fin&&!pl.finT)pl.finT=t;
}
function bodyPos(pl){
 if(pl.st==='fall'&&pl.fall){const f=pl.fall,k=clamp((now()-f.t0)/f.dur,0,1),e=f.big?(k<.12?-.25*Math.sin(k/.12*Math.PI)*.15:Math.pow((k-.12)/.88,1.8)):k*k*(3-2*k),h=ROUTE[f.to];
  return{x:lerp(f.from.x,h.x,e),y:lerp(f.from.y,h.y-60,e)}}
 const a=pl.pivot,b=handAt(pl,pl.th);return{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
}
function camTarget(pl){const b=pl.st==='fall'&&pl.fall?bodyPos(pl):pl.pivot;return clamp(b.y-330,-60,MARA()?1e9:WALL+160-(1080-150)/SC)}
// 판정 글자: 홀드를 가리지 않게 레인 아래쪽(이미 지나온 자리)에 고정해서 보여 줘요. dy는 위로 쌓는 간격
function pop(pl,txt,col,life=1,dy=0){pl.pops=pl.pops.filter(p=>p.age<.2);pl.pops.push({txt,col,life,age:0,dy})}
function chalk(pl,x,y,n){for(let i=0;i<n;i++){const a=Math.random()*TAU,s=40+Math.random()*120;pl.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.5+Math.random()*.3,c:'rgba(255,255,255,.9)'})}}

/* ================= 그리기 =================
   그림 파일은 public/art/ (Figma AI로 만든 이미지). 같은 이름으로 덮어쓰면 바로 바뀌어요 */
const SC=1.2;                 // 벽 1px → 화면 1.2px
const VIEW_H=1080/SC;
const LANE_W=520;             // 벽 폭(벽 좌표)
const INK='#4a2a14';          // 외곽선 갈색 (시리즈 공통 느낌)
const ART={};
[...HOLD_SMALL,...HOLD_BIG].filter(n=>n.startsWith('hv_')).map(n=>n+'.png').concat(['arena.jpg','wall_tile.jpg','hold_jug.png','hold_crimp.png','hold_wob.png','hold_star.png','buzzer.png','quickdraw.png','head_1.png','head_2.png','head_3.png','torso_1.png','torso_2.png','torso_3.png'])
 .forEach(f=>{const im=new Image();im.src='/games/speed-climbing/art/'+f;ART[f.split('.')[0]]=im});
const art=n=>{const im=ART[n];return im&&im.complete&&im.naturalWidth?im:null};
function lanesRect(){
 const w=LANE_W*SC;
 if(!G||G.lanes===1)return[{x:960-w/2,w}];
 return[{x:960-55-w,w},{x:960+55,w}];
}
let PAT=null;
function draw(){
 const t=now();
 cx.setTransform(1,0,0,1,0,0);
 const bg=art('arena');if(bg)cx.drawImage(bg,0,0,1920,1080);else{cx.fillStyle='#1d2a52';cx.fillRect(0,0,1920,1080)}
 const rects=lanesRect();
 const list=G?G.pl:demo?[demo]:[];
 rects.forEach((r,i)=>{const pl=list.find(o=>o.lane===i);drawLane(r,pl,i,t)});
 if(G)drawHUD(rects,t);
 if(state==='lobby'){cx.fillStyle='rgba(40,22,10,.35)';cx.fillRect(0,0,1920,1080)}
}
function W2S(r,camY,x,y){return[r.x+r.w/2+x*SC,1080-(y-camY)*SC]}
function outlineText(txt,x,y,size,fill,stroke=INK,lw){cx.font=`${size}px POP,Pretendard,sans-serif`;cx.lineJoin='round';cx.lineWidth=lw||Math.max(6,size*.2);cx.strokeStyle=stroke;cx.strokeText(txt,x,y);cx.fillStyle=fill;cx.fillText(txt,x,y)}
function drawLane(r,pl,lane,t){
 const camY=pl?pl.camY:-60;
 const sh=pl&&pl.shake?Math.sin(t*80)*pl.shake*14:0;
 cx.save();
 // 나무 테두리 그림자
 cx.fillStyle='rgba(0,0,0,.35)';cx.fillRect(r.x-8,0,r.w+28,1080);
 cx.beginPath();cx.rect(r.x,0,r.w,1080);cx.clip();
 cx.translate(sh,0);
 const [,wtop]=W2S(r,camY,0,MARA()?1e7:WALL+150),[,wbot]=W2S(r,camY,0,0);
 // 벽 판넬
 const tile=art('wall_tile');
 if(tile){if(!PAT)PAT=cx.createPattern(tile,'repeat');const k=SC*300/400;PAT.setTransform(new DOMMatrix([k,0,0,k,r.x+r.w/2-150*SC,1080+camY*SC]));cx.fillStyle=PAT}else cx.fillStyle='#f3cf9f';
 cx.fillRect(r.x,Math.max(0,wtop),r.w,Math.min(1080,wbot)-Math.max(0,wtop));
 // 벽 위: 나무 지붕보 + 레인 이름
 if(wtop>0){cx.fillStyle='#2a1a10';cx.fillRect(r.x,0,r.w,wtop);
  cx.fillStyle='#8a5a2b';cx.fillRect(r.x,wtop-34,r.w,34);cx.fillStyle='#a8743f';cx.fillRect(r.x,wtop-34,r.w,8);cx.fillStyle=INK;cx.fillRect(r.x,wtop-4,r.w,4);
  cx.textAlign='center';outlineText(lane===0?'LANE A':'LANE B',r.x+r.w/2,wtop-52,40,'#ffd23f')}
 // 바닥 매트
 if(wbot<1080){cx.fillStyle=INK;cx.fillRect(r.x,wbot,r.w,6);cx.fillStyle='#3f86c9';cx.fillRect(r.x,wbot+6,r.w,1080-wbot);
  cx.fillStyle='#5aa0dd';for(let k=0;k<6;k++)cx.fillRect(r.x,wbot+16+k*34,r.w,10);
  cx.fillStyle='rgba(74,42,20,.25)';for(let x=r.x+r.w/6;x<r.x+r.w;x+=r.w/3)cx.fillRect(x,wbot+6,4,1080-wbot)}
 // 높이 눈금: 왼쪽 나무 자 + 5m·10m·15m 줄
 // (숫자 뒤 흰 상자는 홀드처럼 보여서 없앴어요. 글자만 외곽선으로)
 const m0=Math.max(0,Math.floor((camY-START_Y)/PXM)-1),m1=MARA()?m0+16:15;
 for(let m=m0;m<=m1;m++){const y=START_Y+m*PXM;const [,sy]=W2S(r,camY,0,y);if(sy<-30||sy>1110)continue;
  const big=m%5===0;
  if(big&&m>0){cx.save();cx.setLineDash([22,14]);cx.strokeStyle=m===15&&!MARA()?'rgba(230,57,70,.75)':'rgba(232,110,40,.6)';cx.lineWidth=5;cx.beginPath();cx.moveTo(r.x+70,sy);cx.lineTo(r.x+r.w,sy);cx.stroke();cx.restore()}
  cx.fillStyle=INK;cx.fillRect(r.x,sy-2,big?26:14,4);
  cx.textAlign='left';
  if(big)outlineText(m+'m',r.x+32,sy+9,26,'#ffd9b8',INK,7);
  else{cx.font='20px POP,Pretendard,sans-serif';cx.fillStyle='rgba(74,42,20,.6)';cx.fillText(m+'m',r.x+20,sy+7)}}
 // 자동 빌레이 로프 (빨강·흰 줄무늬 느낌)
 if(pl){const b=bodyPos(pl);const [ax,ay]=W2S(r,camY,0,MARA()?camY+VIEW_H+60:WALL+140),[bx,by]=W2S(r,camY,b.x,b.y-34);
  const qx=(ax+bx)/2+(pl.st==='fall'?0:12),qy=(ay+by)/2;
  cx.lineCap='round';cx.strokeStyle=INK;cx.lineWidth=9;cx.beginPath();cx.moveTo(ax,ay);cx.quadraticCurveTo(qx,qy,bx,by);cx.stroke();
  cx.strokeStyle='#e8573f';cx.lineWidth=5;cx.stroke();
  cx.save();cx.setLineDash([8,10]);cx.strokeStyle='#fff3e0';cx.lineWidth=3;cx.stroke();cx.restore();
  cx.fillStyle='#6b6f7a';cx.strokeStyle=INK;cx.lineWidth=4;rr(ax-24,ay-26,48,30,8);cx.fill();cx.stroke()}
 // 홀드
 const next=pl&&!RF()?Math.min(TOP,pl.idx+1):-1;
 for(const h of ROUTE){const [sx,sy]=W2S(r,camY,h.x,h.y);if(sy<-90||sy>1170)continue;drawHold(h,sx,sy,t,pl,h.i===next)}
 // 팔이 지나갈 원 (누르고 있을 때)
 if(pl&&RF()&&(pl.st==='hang'||pl.st==='lock')&&!pl.fin)drawSpinHint(r,pl,camY,t);
 if(pl&&pl.st==='swing'){const [px,py]=W2S(r,camY,pl.pivot.x,pl.pivot.y);cx.save();cx.setLineDash([4,12]);cx.lineCap='round';cx.strokeStyle='rgba(74,42,20,.35)';cx.lineWidth=5;cx.beginPath();cx.arc(px,py,R*SC,0,TAU);cx.stroke();cx.restore()}
 if(pl){
  for(const tr of pl.trail){const [sx,sy]=W2S(r,camY,tr.x,tr.y);cx.fillStyle=`rgba(127,240,255,${.6*(1-(t-tr.t)/.25)})`;cx.beginPath();cx.arc(sx,sy,18,0,TAU);cx.fill()}
  drawClimber(r,pl,camY,t);
  for(const p of pl.parts){const [sx,sy]=W2S(r,camY,p.x,p.y);cx.globalAlpha=clamp(p.life*2,0,1);cx.fillStyle=p.c;
   if(p.conf){cx.save();cx.translate(sx,sy);cx.rotate(p.life*9);cx.fillRect(-7,-4,14,8);cx.restore()}else if(p.streak){cx.fillRect(sx-2,sy-60,4,60)}else{cx.beginPath();cx.arc(sx,sy,7,0,TAU);cx.fill()}}
  cx.globalAlpha=1;
  for(const p of pl.pops){const sx=r.x+r.w/2,sy=985+p.dy*.8-p.age*25;const k=p.age/p.life;cx.globalAlpha=k>.7?(1-k)/.3:1;
   const s=p.age<.12?1.5-p.age/.12*.5:1;cx.textAlign='center';outlineText(p.txt,sx,sy,Math.round(52*s),p.col,INK,12);cx.globalAlpha=1}
 }
 if(G&&pl&&pl.dead&&pl.st==='done'&&t-(pl.landT||0)>.6){cx.fillStyle='rgba(40,22,10,.45)';cx.fillRect(r.x,0,r.w,1080);cx.textAlign='center';
  outlineText('탈락',r.x+r.w/2,500,110,'#ff5a5a',INK,18);outlineText(`${meters(pl.maxY).toFixed(1)}m · ${pl.endT.toFixed(1)}초`,r.x+r.w/2,580,44,'#fff',INK,10)}
 if(G&&pl&&pl.fin){const k=t-pl.finT;if(k<1.2){cx.fillStyle=`rgba(255,210,63,${.35*(1-k/1.2)})`;cx.fillRect(r.x,0,r.w,1080)}}
 cx.restore();
 // 나무 기둥 테두리
 for(const x of [r.x-14,r.x+r.w]){cx.fillStyle='#8a5a2b';cx.fillRect(x,0,14,1080);cx.fillStyle='#b07a43';cx.fillRect(x+3,0,4,1080);cx.fillStyle=INK;cx.fillRect(x,0,2.5,1080);cx.fillRect(x+11.5,0,2.5,1080)}
}
// 루트 파인딩: 이번에 몸이 어느 쪽으로 돌지 화살표로 보여 줘요 (오른손·왼손 번갈아)
function drawSpinHint(r,pl,camY,t){
 const [px,py]=W2S(r,camY,pl.pivot.x,pl.pivot.y),d=pl.side,R2=R*SC*.62;
 // 화면은 y가 아래로라서 각도 부호가 반대예요
 const a0=Math.PI/2+d*.3,a1=a0-d*1.9;
 cx.save();cx.globalAlpha=.55+.35*Math.sin(t*5);cx.lineCap='round';
 for(const [w,c] of [[13,INK],[7,'#ffd23f']]){cx.strokeStyle=c;cx.lineWidth=w;cx.beginPath();cx.arc(px,py,R2,a0,a1,d>0);cx.stroke()}
 const ex=px+Math.cos(a1)*R2,ey=py+Math.sin(a1)*R2,tg=a1-d*Math.PI/2;
 cx.fillStyle='#ffd23f';cx.strokeStyle=INK;cx.lineWidth=4;cx.beginPath();
 cx.moveTo(ex+Math.cos(tg)*20,ey+Math.sin(tg)*20);cx.lineTo(ex+Math.cos(tg+2.4)*16,ey+Math.sin(tg+2.4)*16);cx.lineTo(ex+Math.cos(tg-2.4)*16,ey+Math.sin(tg-2.4)*16);cx.closePath();cx.fill();cx.stroke();
 cx.restore();
}
const HOLD_IMG={jug:'hold_jug',crimp:'hold_crimp',wob:'hold_wob',star:'hold_star'};
function drawHold(h,x,y,t,pl,isNext){
 const rr2=h.r*SC,vr=h.type==='top'?rr2:27*SC*(h.vs||1);   // vr: 그림 크기 기준 반지름
 cx.save();cx.translate(x,y);
 if(isNext&&pl&&!pl.fin){const k=.5+.5*Math.sin(t*8);cx.strokeStyle=`rgba(255,210,63,${.55+.45*k})`;cx.lineWidth=6;cx.setLineDash([12,9]);cx.lineDashOffset=-t*30;cx.beginPath();cx.arc(0,0,vr+14+k*4,0,TAU);cx.stroke();cx.setLineDash([])}
 if(h.type==='top'){
  const im=art('buzzer'),s=rr2*2.6;
  if(G&&G.lights&&t-G.lights<2){cx.fillStyle=`rgba(255,243,107,${Math.floor(t*8)%2?.8:.2})`;cx.beginPath();cx.arc(0,0,s*.75,0,TAU);cx.fill()}
  if(im)cx.drawImage(im,-s/2,-s/2*im.height/im.width,s,s*im.height/im.width);
  else{cx.fillStyle='#e63946';cx.beginPath();cx.arc(0,0,rr2,0,TAU);cx.fill()}
  cx.textAlign='center';outlineText('BUZZER',0,-s*.62,24,'#fff');cx.restore();return}
 if(h.cp){const q=art('quickdraw'),qh=70*SC,sd=h.x>0?-1:1,qw=q?qh*q.width/q.height:0;   // 벽 가운데 쪽에 달아요
  if(q)cx.drawImage(q,sd>0?vr+4:-vr-4-qw,-qh*.25,qw,qh);
  cx.textAlign=sd>0?'left':'right';outlineText('체크포인트',sd*(vr+qw+8),qh*.45,20,'#ffd23f',INK,6)}
 if(h.type==='wob'&&pl&&pl.idx===h.i)cx.rotate(Math.sin(t*40)*.12);
 cx.rotate(h.rot||0);
 const im=art(h.img||HOLD_IMG[h.type]);
 if(im){const asp=im.width/im.height,w=vr*2.3*Math.sqrt(asp),hh=w/asp;if(h.flip)cx.scale(-1,1);cx.drawImage(im,-w/2,-hh/2,w,hh)}
 else{cx.fillStyle='#e63946';cx.beginPath();cx.arc(0,0,vr,0,TAU);cx.fill()}
 if(h.type==='star'){cx.globalAlpha=.5+.5*Math.sin(t*6);cx.fillStyle='#fff';for(let k=0;k<3;k++){const a=t*2+k*2.1;cx.beginPath();cx.arc(Math.cos(a)*vr*1.3,Math.sin(a)*vr*1.1,4,0,TAU);cx.fill()}cx.globalAlpha=1}
 cx.restore();
}
const SKIN='#ffd7b0',PANTS='#3d3f52';
function drawClimber(r,pl,camY,t){
 const S=(p)=>W2S(r,camY,p.x,p.y);
 let P,F;
 if(pl.st==='fall'&&pl.fall){const b=bodyPos(pl);P={x:b.x-28,y:b.y+72};F={x:b.x+28,y:b.y+72}}
 else{P=pl.pivot;F=handAt(pl,pl.th)}
 const mx=(P.x+F.x)/2,my=(P.y+F.y)/2;
 let nx=-(F.y-P.y),ny=F.x-P.x;const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;if(ny>0){nx=-nx;ny=-ny}
 let dx=nx*.55,dy=ny*.55-.45;const dl=Math.hypot(dx,dy);dx/=dl;dy/=dl;
 const sh={x:mx,y:my},hip={x:sh.x+dx*54,y:sh.y+dy*54},head={x:sh.x-dx*22,y:sh.y-dy*22};
 // 어깨: 몸통 위쪽 양옆. 손에 가까운 쪽 어깨에서 팔이 나가요
 const px_=-dy,py_=dx,sA={x:sh.x+px_*17+dx*8,y:sh.y+py_*17+dy*8},sB={x:sh.x-px_*17+dx*8,y:sh.y-py_*17+dy*8};
 const near=(a,b,h)=>Math.hypot(a.x-h.x,a.y-h.y)<=Math.hypot(b.x-h.x,b.y-h.y);
 const ls=near(sA,sB,P)?sA:sB,rs=ls===sA?sB:sA;
 const ci=pl.npc?3:pl.p;
 const limb=(a,b,w,c,bend)=>{const A=S(a),B=S(b),m2=[(A[0]+B[0])/2,(A[1]+B[1])/2];const ex=-(B[1]-A[1]),ey=B[0]-A[0],el=Math.hypot(ex,ey)||1;
  const K=[m2[0]+ex/el*bend,m2[1]+ey/el*bend];
  for(const [ww,cc] of [[w+9,INK],[w,c]]){cx.strokeStyle=cc;cx.lineWidth=ww;cx.lineCap='round';cx.lineJoin='round';cx.beginPath();cx.moveTo(A[0],A[1]);cx.quadraticCurveTo(K[0],K[1],B[0],B[1]);cx.stroke()}};
 // 다리 + 신발: 매달려 있을 땐 몸 아래 가까운 홀드를 딛고, 돌 때는 발이 떨어져요
 const la=pl.legA+Math.sin(t*3+pl.lane)*.08;
 const legEnd=(off)=>{const a=Math.atan2(dy,dx)+la+off;return{x:hip.x+Math.cos(a)*70,y:hip.y+Math.sin(a)*70}};
 const LEG=50;   // 허벅지·종아리 길이
 if(!pl.feet)pl.feet=[null,null];
 const planted=(pl.st==='hang'||pl.st==='lock'||pl.st==='done'||(pl.st==='swing'&&pl.rot<.5));
 const used=new Set([pl.idx]);
 [[-1,.3,-16],[1,-.24,14]].forEach(([side,off,bend],k)=>{
  const hp={x:hip.x+side*9,y:hip.y};
  let tgt=null;
  if(planted){let best=null,bd=1e9;
   for(const h of ROUTE){if(used.has(h.i)||h.type==='top')continue;const fy=h.y+h.r*.55,ddy=hip.y-fy,ddx=h.x-hp.x,d=Math.hypot(ddx,ddy);
    if(ddy<15||d>LEG*2-6)continue;const sc=d+Math.max(0,-ddx*side)*1.4;if(sc<bd){bd=sc;best=h}}
   if(best){used.add(best.i);tgt={x:best.x+side*best.r*.25,y:best.y+best.r*.55}}}
  if(!tgt)tgt=legEnd(off);
  const f=pl.feet[k];
  if(!f||pl.st==='fall')pl.feet[k]={x:tgt.x,y:tgt.y};
  else{const kk=planted?.35:.25;f.x+=(tgt.x-f.x)*kk;f.y+=(tgt.y-f.y)*kk}
  let ft=pl.feet[k];
  // 다리 길이보다 멀면 잡아당겨요
  const ddx=ft.x-hp.x,ddy=ft.y-hp.y,d=Math.hypot(ddx,ddy)||1,dd=Math.min(d,LEG*2-1);
  const foot={x:hp.x+ddx/d*dd,y:hp.y+ddy/d*dd};
  // 무릎: 바깥쪽 위로 굽혀요 (개구리 자세)
  const mxk=(hp.x+foot.x)/2,myk=(hp.y+foot.y)/2,hgt=Math.sqrt(Math.max(0,LEG*LEG-(dd/2)**2));
  let nx2=-(foot.y-hp.y)/dd,ny2=(foot.x-hp.x)/dd;if(nx2*side<0){nx2=-nx2;ny2=-ny2}
  const knee={x:mxk+nx2*hgt,y:myk+ny2*hgt};
  const A=S(hp),K=S(knee),B=S(foot);
  for(const [ww,cc] of [[26,INK],[17,PANTS]]){cx.strokeStyle=cc;cx.lineWidth=ww;cx.lineCap='round';cx.lineJoin='round';cx.beginPath();cx.moveTo(A[0],A[1]);cx.lineTo(K[0],K[1]);cx.lineTo(B[0],B[1]);cx.stroke()}
  cx.fillStyle='#e8592f';cx.strokeStyle=INK;cx.lineWidth=4;cx.beginPath();cx.ellipse(B[0]+side*5,B[1],15,9,0,0,TAU);cx.fill();cx.stroke();
  cx.fillStyle='#fff';cx.fillRect(B[0]+side*5-9,B[1]-2,18,3);
 });
 // 몸통 (그림)
 const [sx,sy]=S(sh),[hx,hy]=S(hip);
 const ang=Math.atan2(hy-sy,hx-sx)-Math.PI/2;
 const to=art('torso_'+ci);
 if(to){const w=66*SC,hh=w*to.height/to.width;cx.save();cx.translate(sx,sy);cx.rotate(ang);cx.drawImage(to,-w/2,-hh*.08,w,hh);cx.restore()}
 else limb(sh,hip,30,pl.col,0);
 // 팔 (어깨→손), 손
 limb(ls,P,15,SKIN,0);limb(rs,F,15,SKIN,0);
 for(const h of [P,F]){const [x,y]=S(h);cx.fillStyle=SKIN;cx.strokeStyle=INK;cx.lineWidth=4.5;cx.beginPath();cx.arc(x,y,11,0,TAU);cx.fill();cx.stroke();
  cx.fillStyle='rgba(255,255,255,.8)';cx.beginPath();cx.arc(x-3,y-3,3.5,0,TAU);cx.fill()}
 // 머리 (그림). 다음 홀드 쪽을 바라봐요
 const [qx,qy]=S(head);
 const he=art('head_'+ci);
 const look=pl.st==='swing'?pl.dir:(ROUTE[Math.min(TOP,pl.idx+1)].x>=pl.pivot.x?1:-1);
 if(he){const w=64*SC,hh=w*he.height/he.width;cx.save();cx.translate(qx,qy);cx.rotate(ang*.6);if(look<0)cx.scale(-1,1);cx.drawImage(he,-w/2,-hh*.62,w,hh);cx.restore()}
 else{cx.fillStyle=SKIN;cx.beginPath();cx.arc(qx,qy,22,0,TAU);cx.fill()}
 // 땀
 if((pl.st==='swing'&&pl.rot>TAU*1.4)||(ROUTE[pl.idx].type==='wob'&&pl.st!=='fall'&&!pl.fin)){cx.fillStyle='#7fd8ff';cx.strokeStyle=INK;cx.lineWidth=2;for(let k=0;k<3;k++){const a=t*6+k*2;cx.beginPath();cx.arc(qx+34+Math.sin(a)*4,qy-20+((t*90+k*20)%40),6,0,TAU);cx.fill();cx.stroke()}}
 // 이름표
 const lbl=pl.npc?(G?'NPC':''):(pl.name||pl.p+'P');
 if(lbl){cx.font='24px POP,Pretendard,sans-serif';const tw=cx.measureText(lbl).width+24;cx.fillStyle=pl.col;cx.strokeStyle=INK;cx.lineWidth=4;rr(qx-tw/2,qy-104,tw,34,12);cx.fill();cx.stroke();cx.textAlign='center';cx.fillStyle='#fff';cx.fillText(lbl,qx,qy-79)}
}
function fmtT(s){return Math.max(0,s).toFixed(2)}
function card(x,y,w,h,r=22){cx.fillStyle='rgba(74,42,20,.35)';rr(x,y+7,w,h,r);cx.fill();cx.fillStyle='#fff8ea';rr(x,y,w,h,r);cx.fill();cx.strokeStyle=INK;cx.lineWidth=5;cx.stroke()}
function drawHUD(rects,t){
 const gt=Math.min(TMAX,state==='game'||G.ended?(G.ended?G.endAt-G.startAt:gameT()):0);
 if(state==='ready'&&G.mode!=='speed'){cx.textAlign='center';outlineText(MODES[G.mode].name+' 모드',960,300,70,'#7ff0ff',INK,14);
  cx.font='34px POP,Pretendard,sans-serif';outlineText(G.mode==='marathon'?'한 번이라도 놓치면 끝! 3초 넘게 쉬면 미끄러져요':'홀드가 여러 갈래! 가장 빠른 길을 찾아 버저까지',960,360,34,'#fff',INK,8)}
 rects.forEach((r,i)=>{const pl=G.pl.find(o=>o.lane===i);if(!pl)return;
  const x=r.x+12,w=r.w-24,y=14,h=116;
  card(x,y,w,h);
  const tag=pl.npc?'NPC 선수':`${pl.p}P ${pl.name||''}`;
  cx.font='26px POP,Pretendard,sans-serif';const tw=Math.min(w-260,cx.measureText(tag).width+28);cx.fillStyle=pl.col;rr(x+24,y+16,tw,40,20);cx.fill();cx.strokeStyle=INK;cx.lineWidth=4;cx.stroke();
  cx.textAlign='left';cx.save();rr(x+24,y+16,tw,40,20);cx.clip();outlineText(tag,x+38,y+46,26,'#fff',INK,6);cx.restore();
  const m=meters(pl.st==='fall'?bodyPos(pl).y:pl.pivot.y);
  if(G.mode==='marathon'){
   cx.textAlign='left';outlineText(`${meters(pl.maxY).toFixed(1)}m`,x+32,y+98,44,'#ffd23f',INK,9);
   const sc=maraScore(pl,gt);cx.font='22px POP,Pretendard,sans-serif';cx.fillStyle=INK;cx.fillText(`${sc.toLocaleString()}점`,x+190,y+94);
   cx.textAlign='right';outlineText((pl.dead?pl.endT:gt).toFixed(1),x+w-22,y+92,66,pl.dead?'#ff8a8a':'#fff',INK,12);
   cx.font='20px POP,Pretendard,sans-serif';cx.fillStyle=INK;cx.fillText('버틴 시간',x+w-24,y+34);
   // 오래 쉬면 경고
   const idle=t-pl.grabT;
   if(state==='game'&&!pl.dead&&pl.st==='hang'&&!pl.press&&idle>1.4){cx.textAlign='center';outlineText(`빨리 출발! ${Math.max(0,MARA_IDLE+.35-idle).toFixed(1)}`,r.x+r.w/2,y+h+60,40,'#ff5a5a',INK,9)}
   return}
  // 높이 막대
  cx.fillStyle='#ead9bf';rr(x+32,y+66,190,26,13);cx.fill();cx.fillStyle=pl.col;rr(x+32,y+66,Math.max(26,190*m/15),26,13);cx.fill();cx.strokeStyle=INK;cx.lineWidth=3.5;rr(x+32,y+66,190,26,13);cx.stroke();
  cx.font='22px POP,Pretendard,sans-serif';cx.fillStyle=INK;cx.fillText(`${m.toFixed(1)}m`,x+232,y+88);
  if(pl.flowUntil>t){cx.textAlign='left';outlineText('FLOW!',x+310,y+90,26,'#7ff0ff',INK,7)}
  else if(pl.combo>1){cx.textAlign='left';outlineText(`콤보 ${pl.combo}`,x+310,y+90,24,'#ffd23f',INK,7)}
  cx.textAlign='right';
  const shown=pl.fin?pl.time:gt+pl.pen-pl.bonus;
  outlineText(fmtT(shown),x+w-22,y+92,66,pl.fin?'#ffd23f':'#fff',INK,12);
  if(pl.fin){cx.textAlign='right';outlineText(G.lanes>1?(pl.place===1?'1등 완등!':'완등!'):'완등!',x+w-24,y+34,26,'#e8592f',INK,6)}
 });
 if(rects.length===2&&G.mode!=='marathon'){const x=960,y0=980,y1=190;
  card(x-30,y1-44,60,y0-y1+80,30);
  cx.fillStyle='#ead9bf';cx.fillRect(x-7,y1,14,y0-y1);
  for(const m of [5,10]){const y=lerp(y0,y1,m/15);cx.fillStyle='#e8592f';cx.fillRect(x-16,y-3,32,6)}
  const bz=art('buzzer');if(bz)cx.drawImage(bz,x-22,y1-30,44,43);
  G.pl.forEach(pl=>{const m=meters(pl.st==='fall'?bodyPos(pl).y:pl.pivot.y),y=lerp(y0,y1,m/15),dx=pl.lane===0?-1:1;
   cx.fillStyle=pl.col;cx.strokeStyle=INK;cx.lineWidth=4;cx.beginPath();cx.arc(x+dx*14,y,14,0,TAU);cx.fill();cx.stroke()});
 }
 if(state==='ready'){const left=G.goAt-t;
  let txt=left>3?'손을 떼고 준비!':String(Math.ceil(left));
  const k=left>3?0:1-(left%1);
  cx.save();cx.translate(960,470);const s=left>3?1:1+(1-k)*.4;cx.scale(s,s);cx.textAlign='center';
  outlineText(txt,0,70,left>3?90:220,left>3?'#fff':'#ffd23f',INK,left>3?18:28);cx.restore();
  // 신호등
  card(960-170,620,340,110,55);
  for(let i=0;i<3;i++){const on=left<=3-i;cx.fillStyle=on?'#e63946':'#7a5a48';cx.strokeStyle=INK;cx.lineWidth=5;cx.beginPath();cx.arc(960-100+i*100,675,34,0,TAU);cx.fill();cx.stroke();
   if(on){cx.fillStyle='rgba(255,255,255,.6)';cx.beginPath();cx.arc(960-110+i*100,662,10,0,TAU);cx.fill()}}
 }
 if(state==='game'&&gt<.8){cx.save();cx.globalAlpha=1-gt/.8;cx.textAlign='center';outlineText('GO!',960,600,240,'#45d36b',INK,30);cx.restore()}
 if(state==='game'&&!G.ended&&G.mode!=='marathon'&&TMAX-gt<=10){cx.textAlign='center';outlineText(`남은 시간 ${Math.ceil(TMAX-gt)}초`,960,1050,40,'#ff5a5a',INK,10)}
}
function rr(x,y,w,h,r){cx.beginPath();cx.roundRect?cx.roundRect(x,y,w,h,r):cx.rect(x,y,w,h)}

/* ================= 휴대폰에 상태 보내기 ================= */
setInterval(()=>{if(state!=='game'||!G)return;for(const pl of G.pl){if(pl.npc||pl.fin||pl.dead)continue;
 const tm=G.mode==='marathon'?gameT():gameT()+pl.pen-pl.bonus;
 send({to:pl.p,t:'st',m:+meters(G.mode==='marathon'?pl.maxY:pl.pivot.y).toFixed(1),tm:+tm.toFixed(1),c:pl.combo,f:pl.flowUntil>now()?1:0})}},250);

/* ================= 결과 ================= */
function maraScore(pl,gt){const tt=pl.dead?pl.endT:gt;return Math.round(meters(pl.maxY)*MARA_PTS.m+tt*MARA_PTS.s)}
function maraTime(pl){return pl.dead?pl.endT:(G&&G.endAt?G.endAt-G.startAt:gameT())}
function order(a,b){
 if(G&&G.mode==='marathon')return maraScore(b,maraTime(b))-maraScore(a,maraTime(a));
 if(a.fin!==b.fin)return a.fin?-1:1;if(a.fin)return a.time-b.time;return b.maxY-a.maxY}
function scoreOf(pl){
 if(G&&G.mode==='marathon')return maraScore(pl,maraTime(pl));
 return pl.fin?100000-Math.round(pl.time*100):Math.round(meters(pl.maxY)*100)}
function recText(pl){
 if(G.mode==='marathon')return`${meters(pl.maxY).toFixed(1)}<small>m</small> <small>· ${maraTime(pl).toFixed(1)}초</small>`;
 return pl.fin?`${pl.time.toFixed(2)}<small>초</small>`:`${meters(pl.maxY).toFixed(1)}<small>m</small>`}
function showResult(){
 if(state!=='game')return;state='result';
 AUDIO.play('result');
 const mara=G.mode==='marathon',rf=G.mode==='route';
 const ps=G.pl.slice().sort(order);
 const tie=ps.length===2&&order(ps[0],ps[1])===0&&(mara||ps[0].fin===ps[1].fin);
 ps.forEach((pl,i)=>{pl.rank=tie?0:i+1});
 const solo=G.pl.length===1;
 const plan=rf&&ROUTE.plan;
 const col=pl=>{
  const stamp=solo?(mara?['기록','win']:pl.fin?['완등','win']:['도전 끝','']):pl.rank===0?['무승부','tie']:pl.rank===1?['승리','win']:['패배',''];
  const sub=mara?`점수 ${scoreOf(pl).toLocaleString()}점 (1m ${MARA_PTS.m}점 + 1초 ${MARA_PTS.s}점)`:
   (pl.fin?'15m 완등 기록':'시간 종료 · 오른 높이')+(pl.fstart?' · 부정 출발 +0.5초 포함':'');
  const rows=mara?`<div>최고 높이<b>${meters(pl.maxY).toFixed(1)}m</b></div><div>버틴 시간<b>${maraTime(pl).toFixed(1)}초</b></div>
   <div>퍼펙트<b>${pl.perfect}</b></div><div>굿<b>${pl.good}</b></div><div>잡은 홀드<b>${pl.grabs}개</b></div><div>최고 콤보<b>${pl.maxCombo}</b></div>`
   :rf?`<div>잡은 홀드<b>${pl.grabs}개</b></div><div>가장 빠른 길<b>${plan?plan.hops+'개':'-'}</b></div>
   <div>퍼펙트<b>${pl.perfect}</b></div><div>굿<b>${pl.good}</b></div><div>추락<b>${pl.falls}번</b></div><div>최고 콤보<b>${pl.maxCombo}</b></div>`
   :`<div>5m 구간<b>${pl.splits[5]!=null?pl.splits[5].toFixed(2)+'초':'-'}</b></div><div>10m 구간<b>${pl.splits[10]!=null?pl.splits[10].toFixed(2)+'초':'-'}</b></div>
   <div>퍼펙트<b>${pl.perfect}</b></div><div>굿<b>${pl.good}</b></div><div>추락<b>${pl.falls}번</b></div><div>최고 콤보<b>${pl.maxCombo}</b></div>`;
  return`<div class="col" style="--pc:${pl.col}"><div class="stamp ${stamp[1]}">${stamp[0]}</div>
  <div class="nm">${pl.npc?'NPC 선수':`${pl.p}P · ${esc(pl.name||'선수')}`}</div>
  <div class="rec">${recText(pl)}</div><div class="sub">${sub}</div>
  <div class="rows">${rows}</div>
  ${pl.npc?'':`<div class="rk" id="rk${pl.p}"><span>순위 계산 중…</span></div>`}</div>`};
 const el=$('result');
 const anyFin=G.pl.some(o=>o.fin);
 const title=mara?'마라톤 끝!':anyFin?'완등!':'시간 종료!';
 el.innerHTML=`<div class="card panel"><h2>${mara?title:MODES[G.mode].name+' · '+title}</h2><div class="cols">${G.pl.map(col).join('')}</div><div class="foot">15초 뒤 새 QR이 나와요 · 화면을 누르면 바로 넘어가요</div></div>`;
 el.classList.remove('hide');
 const results={};
 G.pl.filter(o=>!o.npc).forEach(pl=>{results[pl.p]={t:'mode',mode:'result',gm:G.mode,solo,rank:pl.rank,fin:pl.fin,time:mara?+maraTime(pl).toFixed(1):pl.time,height:+meters(pl.maxY).toFixed(1),score:scoreOf(pl),grabs:pl.grabs,best:plan?plan.hops:null,perfect:pl.perfect,good:pl.good,falls:pl.falls,combo:pl.maxCombo,split5:pl.splits[5]??null,split10:pl.splits[10]??null}});
 let sent=false;const go=()=>{if(sent)return;sent=true;send({t:'round_end',results})};
 const tm=setTimeout(go,1500);
 saveRecord('done',(pl,m)=>{const r=results[pl.p];if(m&&r){r.todayRank=m.todayRank;r.todayOf=m.todayOf;r.allRank=m.rank;r.allOf=m.of;r.isNew=m.isNew}}).then(()=>{clearTimeout(tm);go()});
 resultTimer=setTimeout(toLobby,15000);
}
function saveRecord(result,onMine){
 if(!G||G.saved)return Promise.resolve();G.saved=true;const done=result==='done';
 const ps=G.pl,mara=G.mode==='marathon',R_=RECS[G.mode];
 return R_.save({mode:G.n,result,dur:mara?gameT():Math.min(TMAX,gameT()),players:ps.map(pl=>({p:pl.p,npc:pl.npc,name:pl.name,profileId:(window.SC_HOST.padProfile&&window.SC_HOST.padProfile(pl.p))||null,score:scoreOf(pl),
  win:G.pl.length<2||!done?null:({0:'tie',1:'win',2:'lose'})[pl.rank],
  stats:mara?{height:+meters(pl.maxY).toFixed(2),time:+maraTime(pl).toFixed(2),perfect:pl.perfect,good:pl.good,grabs:pl.grabs,combo:pl.maxCombo,flow:pl.flowN}
   :{fin:pl.fin?1:0,time:pl.fin?pl.time:0,height:+meters(pl.maxY).toFixed(2),split5:pl.splits[5]??0,split10:pl.splits[10]??0,perfect:pl.perfect,good:pl.good,miss:pl.miss,falls:pl.falls,combo:pl.maxCombo,flow:pl.flowN,fstart:pl.fstart?1:0,
    ...(G.mode==='route'?{grabs:pl.grabs,best:ROUTE.plan?ROUTE.plan.hops:0}:{})}}))})
 .then(s=>{if(!s){ // 저장 실패: 서버가 예전 버전이거나 꺼져 있어요
   if(done)ps.forEach(pl=>{const e=!pl.npc&&$('rk'+pl.p);if(e)e.innerHTML='<span>⚠ 기록 저장 실패 · 게임 창(검은 창)을 껐다 다시 켜 주세요</span>'});return}
  lastId=s.id;renderRank();if(!done||state!=='result')return;
  (s.mine||[]).forEach((m,i)=>{const pl=ps[i],e=pl&&$('rk'+pl.p);if(!pl||!m)return;onMine&&onMine(pl,m);
   if(e)e.innerHTML=m.isNew?'<span class="hot">🏆 역대 1등 새 기록!</span>':`<span class="${m.todayRank<=3?'hot':''}">오늘 ${m.todayRank}위<small>/ ${m.todayOf}명</small></span><span>역대 ${m.rank}위<small>/ ${m.of}명</small></span>`})})
 .catch(()=>{});
}

/* ================= 기록 (서버 records/<게임>/ 폴더, 모드마다 따로) ================= */
function mkRec(url){let S=null;
 async function load(){try{const r=await fetch(url,{cache:'no-store'});if(r.ok){S=await r.json();renderRank()}}catch(e){}return S}
 async function save(o){try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});if(r.ok){S=await r.json();return S}}catch(e){}return null}
 return{load,save,get data(){return S}}}
const RECS={};for(const k in MODES)RECS[k]=mkRec(MODES[k].api);
const REC={load:()=>RECS[GMODE].load(),get data(){return RECS[GMODE].data}};
let rkTab='today',lastId=null,rkHold=0;
const recCell=t=>GMODE==='marathon'?`<span class="sc">${Number(t.height||0).toFixed(1)}m<small>${Number(t.time||0).toFixed(0)}초</small></span>`
 :t.fin?`<span class="sc">${Number(t.time).toFixed(2)}초</span>`:`<span class="sc h">${Number(t.height||0).toFixed(1)}m</span>`;
function bestText(b){if(!b)return'-';if(GMODE==='marathon')return Number(b.height||0).toFixed(1)+'m';return b.fin?Number(b.time).toFixed(2)+'초':Number(b.height||0).toFixed(1)+'m'}
function renderRank(){
 const e=$('recBoard'),S=REC.data;if(!e)return;
 const list=S?(rkTab==='today'?S.todayTop:S.top)||[]:[];
 const rows=list.length?'<ol>'+list.slice(0,10).map((t,i)=>`<li class="r${i+1}${t.id===lastId?' fresh':''}"><i>${i+1}</i><span class="nm">${esc(t.name||t.p+'P 선수')}</span>${recCell(t)}</li>`).join('')+'</ol>'
  :`<div class="empty">${rkTab==='today'?'오늘 첫 기록의 주인공이<br>되어 보세요!':'아직 기록이 없어요'}</div>`;
 const b=S&&S.best;
 e.innerHTML=`<h3>🏆 ${MODES[GMODE].name} 랭킹</h3><div class="tabs"><span data-tab="today" class="${rkTab==='today'?'on':''}">오늘 TOP 10</span><span data-tab="all" class="${rkTab==='all'?'on':''}">역대 TOP 10</span></div>${rows}
  <div class="foot"><span>오늘 <b>${S?S.todayPlays:0}</b>판</span><span>역대 최고 <b>${bestText(b)}</b></span></div>`;
}
// 탭을 누르면 바로 바꿔요 (누른 뒤 20초 동안은 자동으로 넘기지 않아요)
$('recBoard').addEventListener('click',e=>{const tb=e.target.closest('[data-tab]');if(!tb)return;rkTab=tb.dataset.tab;rkHold=now()+20;renderRank()});
setInterval(()=>{if(state==='lobby'&&now()>rkHold){rkTab=rkTab==='today'?'all':'today';renderRank()}},6000);
setInterval(()=>{if(state==='lobby')REC.load()},15000);   // 랭킹 자동 새로고침 (다른 매장 기록은 서버가 2분마다 받아 와요)

/* ================= 로비 ================= */
function updLobby(){
 for(const p of [1,2]){const on=pads[p],e=$('seat'+p);e.classList.toggle('on',on);e.style.setProperty('--pc',PCOL[p]);
  e.innerHTML=`${p}P <small>${on?(names[p]?esc(names[p])+' 참가!':'참가 완료!'):'빈자리'}</small>`}
 const n=(pads[1]?1:0)+(pads[2]?1:0);
 $('padCount').textContent=n?`폰 ${n}대 접속 중`:'먼저 찍은 사람이 1P';
 const npc=cfg('npc')>0&&GMODE!=='marathon';
 $('startHint').innerHTML=pads[1]?(pads[2]?'둘 다 준비 완료!<br>휴대폰의 <b>시작</b>을 누르면 대결':`지금 시작하면 ${npc?'<b>NPC 선수</b>와 대결':'혼자 도전'}<br>기다리면 2P도 들어와요`):'QR을 찍고 휴대폰의 <b>시작</b>을 눌러요';
 $('modeSel').innerHTML=Object.entries(MODES).map(([k,o])=>`<button data-gm="${k}" class="${k===GMODE?'on':''}">${o.name}<small>${o.sub}</small></button>`).join('');
 $('hw3t').innerHTML=GMODE==='marathon'?'한 번도 놓치지 말고<br><b>더 높이, 더 오래!</b>':GMODE==='route'?'갈래길에서 <b>가장 빠른 길</b>로<br>버저까지!':'반복해서 꼭대기<br><b>버저</b>를 치면 완등!';
 $('logoSub').textContent=GMODE==='speed'?'15m 벽, 누가 먼저 버저를 칠까?':MODES[GMODE].sub;
}
// 방법 그림 (작은 캔버스)
function howIcons(){
 const mk=(id,f)=>{const c=document.createElement('canvas');c.width=c.height=168;c.style.width=c.style.height='84px';$(id).appendChild(c);const g=c.getContext('2d');g.scale(2,2);return t=>{g.clearRect(0,0,84,84);f(g,t)}};
 const hold=(g,x,y,r,c='#e63946')=>{const im=art(c==='#ffd23f'?'hold_star':'hold_jug');if(im){const w=r*3.2;g.drawImage(im,x-w/2,y-w/2*im.height/im.width,w,w*im.height/im.width)}else{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}};
 const btn=(g,on)=>{g.fillStyle=on?'#45b36b':'#ff7a2f';g.strokeStyle=INK;g.lineWidth=3;g.beginPath();g.roundRect?g.roundRect(6,52,30,26,7):g.rect(6,52,30,26);g.fill();g.stroke()};
 const a=mk('hw1',(g,t)=>{hold(g,52,30,7);const th=-Math.PI/2+((t*2.4)%TAU);g.strokeStyle=INK;g.lineWidth=4;g.beginPath();g.moveTo(52,30);g.lineTo(52+Math.cos(th)*26,30+Math.sin(th)*26);g.stroke();g.setLineDash([3,4]);g.lineWidth=2;g.beginPath();g.arc(52,30,26,0,TAU);g.stroke();g.setLineDash([]);btn(g,true)});
 const b=mk('hw2',(g,t)=>{const k=(t%1.8)/1.8,e=Math.min(1,k/.55),th=lerp(Math.PI/2,-.76,e),A=[22,58];hold(g,A[0],A[1],7);hold(g,58,25,7,e>=1?'#ffd23f':'#e63946');
  g.strokeStyle=INK;g.lineWidth=4;g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(A[0]+Math.cos(th)*49,A[1]+Math.sin(th)*49);g.stroke()});
 const c=mk('hw3',(g,t)=>{{const bz=art('buzzer');if(bz)g.drawImage(bz,28,0,28,27)}for(let i=0;i<4;i++)hold(g,30+(i%2)*24,74-i*15,5);});
 const loop=()=>{const t=now();a(t);b(t);c(t);if(state==='lobby')requestAnimationFrame(loop);else setTimeout(()=>requestAnimationFrame(loop),500)};loop();
}

/* ================= 게임 모드 고르기 (대형화면) ================= */
function setGMode(k){if(!MODES[k]||state!=='lobby')return;GMODE=k;try{localStorage.setItem('climb-mode',k)}catch(e){}
 rkTab='today';lastId=null;updLobby();renderRank();REC.load();pushModes();sfx('tick')}
$('modeSel').addEventListener('click',e=>{const b=e.target.closest('[data-gm]');if(b)setGMode(b.dataset.gm)});

/* ================= 세부 설정 ================= */
function openSettings(){
 const el=$('settings');
 el.innerHTML=`<div class="panel"><h3>세부 설정</h3>${Object.entries(OPTS).map(([k,o])=>`<div class="row"><span>${o.name}${o.sub?`<small>${o.sub}</small>`:''}</span><div class="opts">${o.list.map((v,i)=>`<button data-k="${k}" data-i="${i}" class="${CFG[k]===i?'on':''}">${v[0]}</button>`).join('')}</div></div>`).join('')}<button class="close">닫기 (Esc)</button></div>`;
 el.classList.remove('hide');
 el.querySelectorAll('.opts button').forEach(b=>b.onclick=()=>{CFG[b.dataset.k]=+b.dataset.i;try{localStorage.setItem(KEY,JSON.stringify(CFG))}catch(e){}openSettings();updLobby()});
 el.querySelector('.close').onclick=closeSettings;
}
function closeSettings(){$('settings').classList.add('hide')}
$('setBtn').onclick=openSettings;

/* ================= 시작 ================= */
function frame(){const t=now(),dt=Math.min(.05,t-last);last=t;update(dt);draw();requestAnimationFrame(frame)}
document.fonts&&Promise.all([document.fonts.load('40px POP'),document.fonts.load('700 20px Pretendard')]).then(()=>{PAT=null});
au();setupQR();connect();updLobby();REC.load();renderRank();howIcons();AUDIO.play('lobby');
requestAnimationFrame(frame);
