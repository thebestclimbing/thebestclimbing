/* 배경음악 + 효과음 (파일 없이 브라우저 Web Audio로 직접 연주)
   곡 3개
   - lobby  "초크 업!"     104 BPM, F장조. 느긋하게 몸 푸는 대기실 펑크
   - race   "15미터 질주"  150 BPM, A단조. 높이 올라갈수록 악기가 하나씩 더해져요 (MUSIC.level 0~3)
   - result "버저 비터"    116 BPM, C장조. 짧은 팡파르 뒤에 반복
   악보는 아래 SONGS 안의 숫자(MIDI 음 번호, 60 = 가운데 도, 0 = 쉼)예요 */
const AUDIO=(()=>{
 let AC=null,master=null,bgmBus=null,sfxBus=null,comp=null;
 function ensure(){
  try{
   if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();
    comp=AC.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.connect(AC.destination);
    master=AC.createGain();master.gain.value=1;master.connect(comp);
    bgmBus=AC.createGain();bgmBus.gain.value=0;bgmBus.connect(master);
    sfxBus=AC.createGain();sfxBus.gain.value=.9;sfxBus.connect(master)}
   if(AC.state==='suspended')AC.resume();
  }catch(e){}
  return AC&&AC.state==='running';
 }
 const ok=()=>AC&&AC.state==='running';
 const mf=m=>440*Math.pow(2,(m-69)/12);
 let NOISE=null;
 function noiseBuf(){if(!NOISE){NOISE=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const a=NOISE.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}return NOISE}

 /* ---------- 악기 ---------- */
 function osc(bus,f,t,d,type,v,{a=.006,cut=0,q=1,slide=0,det=0}={}){
  const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(det)o.detune.value=det;
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,f*slide),t+d);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0008,t+d);
  let n=o;if(cut){const fl=AC.createBiquadFilter();fl.type='lowpass';fl.frequency.value=cut;fl.Q.value=q;o.connect(fl);n=fl}
  n.connect(g).connect(bus);o.start(t);o.stop(t+d+.05);
 }
 function nz(bus,t,d,v,type,freq,q=1){const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=noiseBuf();f.type=type;f.frequency.value=freq;f.Q.value=q;
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(f).connect(g).connect(bus);s.start(t,Math.random()*.5);s.stop(t+d+.02)}
 const kick=(t,v=.9)=>osc(bgmBus,150,t,.28,'sine',v,{a:.002,slide:.28});
 const snare=(t,v=.35)=>{nz(bgmBus,t,.16,v,'bandpass',1900,.8);osc(bgmBus,210,t,.09,'triangle',v*.6,{a:.002,slide:.6})};
 const hat=(t,v=.12,d=.035)=>nz(bgmBus,t,d,v,'highpass',8000);
 const clap=(t,v=.3)=>{[0,.012,.024].forEach(o=>nz(bgmBus,t+o,.09,v,'bandpass',1300,1.2))};

 /* ---------- 곡 ---------- */
 const SONGS={
  lobby:{bpm:104,bars:8,
   chords:[[65,69,72,76],[57,60,64,67],[62,65,69,72],[58,62,65,69]],
   bass:[41,45,38,46],
   mel:[[72,0,77,0,76,74,72,0],[69,0,72,76,0,74,72,69],[74,0,72,69,0,65,67,69],[70,0,69,67,65,0,0,0],
        [72,77,0,79,81,0,79,77],[76,0,72,0,76,77,79,0],[81,79,77,0,74,0,77,76],[74,0,72,0,70,69,67,0]],
   step(s,t,e16,lv){const bar=Math.floor(s/16)%8,i=s%16,ch=this.chords[bar%4],r=this.bass[bar%4];
    if(i===0||i===10)kick(t,.55);if(i===4||i===12)clap(t,.13);if(i%2===0)hat(t,i%4?.05:.08);
    if([0,3,6,8,10,14].includes(i))osc(bgmBus,mf(r+(i===6||i===14?12:0)),t,e16*(i===0?3:1.6),'sawtooth',.2,{cut:700,q:3});
    if(i===2||i===8||i===14)ch.forEach(m=>osc(bgmBus,mf(m),t,e16*1.4,'triangle',.045,{a:.004}));
    if(i%2===0){const m=this.mel[bar][i/2];if(m){osc(bgmBus,mf(m),t,e16*2.6,'square',.05,{cut:2600});osc(bgmBus,mf(m+12),t,e16*1.2,'sine',.03)}}
   }},
  race:{bpm:150,bars:8,
   chords:[[57,60,64],[53,57,60],[55,60,64],[55,59,62]],
   bass:[45,41,48,43],
   mel:[[76,0,76,79,0,76,74,72],[72,0,69,0,72,74,0,76],[79,0,79,81,0,79,76,74],[74,0,71,0,74,76,79,0],
        [81,0,81,84,0,81,79,76],[77,0,76,77,0,81,79,77],[76,79,84,0,83,0,79,0],[83,0,81,79,0,74,71,74]],
   step(s,t,e16,lv){const bar=Math.floor(s/16)%8,i=s%16,ch=this.chords[bar%4],r=this.bass[bar%4];
    if(i%4===0)kick(t,.85);
    if(i%4===2)hat(t,.13,.05);else if(lv>=3)hat(t,.05);
    if(lv>=1&&(i===4||i===12))snare(t,.3);
    if(lv>=3&&bar%4===3&&i>=12)snare(t,.12+(i-12)*.05);
    if(i%2===0)osc(bgmBus,mf(r+(i%4===2?12:0)),t,e16*1.7,'sawtooth',.24,{cut:lv>=2?1400:900,q:4});
    if(lv>=1){const arp=[ch[0],ch[1],ch[2],ch[0]+12,ch[1]+12,ch[2]+12,ch[0]+12,ch[2]];osc(bgmBus,mf(arp[i%8]+12),t,e16*.9,'square',.035,{cut:3200})}
    if(lv>=2&&i%2===0){const m=this.mel[bar][i/2];if(m){osc(bgmBus,mf(m),t,e16*2.2,'sawtooth',.06,{cut:3400,det:-6});osc(bgmBus,mf(m),t,e16*2.2,'square',.035,{cut:3000,det:7})}}
    if(i===0&&bar%4===0)ch.forEach(m=>osc(bgmBus,mf(m),t,e16*14,'triangle',.03,{a:.08}));
   }},
  result:{bpm:116,bars:4,
   chords:[[60,64,67],[53,57,60],[55,59,62],[60,64,67]],
   bass:[36,41,43,36],
   mel:[[72,0,72,72,79,0,0,0],[77,0,76,74,72,0,74,0],[74,76,77,0,79,0,74,0],[84,0,79,0,76,0,72,0]],
   step(s,t,e16,lv){const bar=Math.floor(s/16)%4,i=s%16,ch=this.chords[bar],r=this.bass[bar];
    if(i===0||i===8)kick(t,.6);if(i===4||i===12)snare(t,.2);if(i%2===0)hat(t,.06);
    if(i%4===0)osc(bgmBus,mf(r+12),t,e16*3,'triangle',.3);
    if(i===0||i===6||i===12)ch.forEach(m=>osc(bgmBus,mf(m+12),t,e16*(i===0?3:1.5),'sawtooth',.04,{cut:2400}));
    if(i%2===0){const m=this.mel[bar][i/2];if(m){osc(bgmBus,mf(m),t,e16*2.4,'square',.06,{cut:3000});osc(bgmBus,mf(m-12),t,e16*2.4,'triangle',.05)}}
   }}
 };
 const M={song:null,next:0,step:0,vol:.6,sfxVol:.9,level:0,duck:1,cur:0};
 function play(name){if(M.song===name)return;M.song=name;M.step=0;if(AC)M.next=AC.currentTime+.08}
 function stop(){M.song=null}
 function tick(){
  if(!ok())return;
  const target=M.song?M.vol*M.duck*.42:0;
  bgmBus.gain.setTargetAtTime(target,AC.currentTime,M.song?.15:.06);
  const S=SONGS[M.song];if(!S)return;
  const e16=60/S.bpm/4;
  if(M.next<AC.currentTime-.2)M.next=AC.currentTime+.05;
  while(M.next<AC.currentTime+.25){S.step(M.step,M.next,e16,M.level);M.next+=e16;M.step=(M.step+1)%(S.bars*16)}
 }
 setInterval(tick,40);

 /* ---------- 효과음 ---------- */
 const SFX={
  grab:()=>{const t=AC.currentTime;nz(sfxBus,t,.06,.35,'bandpass',1200,1);osc(sfxBus,140,t,.12,'triangle',.4,{a:.002,slide:.6})},
  perfect:()=>{const t=AC.currentTime;SFX.grab();[1047,1319,1568].forEach((f,i)=>osc(sfxBus,f,t+i*.05,.16,'triangle',.16))},
  good:()=>{SFX.grab();osc(sfxBus,660,AC.currentTime,.12,'triangle',.12)},
  miss:()=>{const t=AC.currentTime;osc(sfxBus,700,t,.5,'sawtooth',.08,{cut:1800,slide:.25});nz(sfxBus,t,.6,.12,'bandpass',900,.6)},
  fall:()=>{const t=AC.currentTime;nz(sfxBus,t,.9,.18,'highpass',2500);              // 로프가 쭈르륵
   [0,1,2].forEach(k=>osc(sfxBus,330-k*18,t+.05+k*.02,1.1,'sawtooth',.03,{cut:900,slide:.75}))}, // 관중 "아~"
  regrab:()=>{const t=AC.currentTime;nz(sfxBus,t,1.2,.1,'bandpass',1500,.4)},        // 박수 비슷
  swing:()=>{const t=AC.currentTime;nz(sfxBus,t,.18,.05,'bandpass',600,2)},
  beep:()=>osc(sfxBus,880,AC.currentTime,.32,'square',.16,{cut:4000}),
  go:()=>osc(sfxBus,1760,AC.currentTime,.6,'square',.18,{cut:5000}),
  buzzer:()=>{const t=AC.currentTime;osc(sfxBus,523,t,.9,'square',.15,{cut:3000});osc(sfxBus,659,t,.9,'square',.12,{cut:3000});nz(sfxBus,t+.1,1.8,.14,'bandpass',1800,.3)},
  flow:()=>{const t=AC.currentTime;nz(sfxBus,t,.6,.12,'bandpass',800,.8);[784,988,1175,1568].forEach((f,i)=>osc(sfxBus,f,t+i*.06,.25,'sine',.13))},
  bonus:()=>{const t=AC.currentTime;[1568,2093].forEach((f,i)=>osc(sfxBus,f,t+i*.07,.18,'sine',.12))},
  foul:()=>{const t=AC.currentTime;osc(sfxBus,200,t,.25,'square',.14);osc(sfxBus,150,t+.25,.35,'square',.14)},
  slip:()=>{const t=AC.currentTime;osc(sfxBus,500,t,.3,'triangle',.12,{slide:.5})},
  tick:()=>osc(sfxBus,1200,AC.currentTime,.04,'sine',.06),
  thud:()=>{const t=AC.currentTime;osc(sfxBus,90,t,.5,'sine',.5,{a:.002,slide:.4});nz(sfxBus,t,.35,.3,'lowpass',500,.7)}
 };
 // 효과음 크기는 로비 '세부 설정'의 효과음 (M.sfxVol, 0이면 안 내요)
 function sfx(k){if(!ok()||!SFX[k]||!(M.sfxVol>0))return;try{sfxBus.gain.value=M.sfxVol;SFX[k]()}catch(e){}}
 return{ensure,ok,play,stop,sfx,get M(){return M}};
})();
