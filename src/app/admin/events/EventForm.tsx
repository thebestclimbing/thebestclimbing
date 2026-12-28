'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { area, button, card, ErrorText, field, fieldLabel, Select, Tag } from '@/components/ui/kit'
import { getTodayISOKST } from '@/lib/date'
import { WALL_TYPE_LABELS } from '@/types/database'

type Route = { id: string; name: string; wall_type: string; grade_value: string; grade_detail: string }

type EventInitial = {
  id: string
  title: string
  description: string
  prize_description: string
  mission_type: 'route_completion' | 'hold_count'
  required_count: number
  start_date: string
  end_date: string
  status: 'draft' | 'active' | 'ended'
  selectedRoutes: { route_id: string; target_count: number }[]
}

export function EventForm({ routes, event, busyRouteIds = [] }: { routes: Route[]; event?: EventInitial; busyRouteIds?: string[] }) {
  const router = useRouter()
  const isEdit = Boolean(event?.id)
  const [title, setTitle] = useState(event?.title ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [prizeDescription, setPrizeDescription] = useState(event?.prize_description ?? '')
  const [missionType, setMissionType] = useState<'route_completion' | 'hold_count'>(event?.mission_type ?? 'route_completion')
  const [requiredCount, setRequiredCount] = useState(event?.required_count ?? 1)
  const [startDate, setStartDate] = useState(event?.start_date ?? getTodayISOKST())
  const [endDate, setEndDate] = useState(event?.end_date ?? '')
  const [status, setStatus] = useState<'draft' | 'active' | 'ended'>(event?.status ?? 'draft')
  const [selectedRoutes, setSelectedRoutes] = useState<Map<string, number>>(
    new Map((event?.selectedRoutes ?? []).map(({ route_id, target_count }) => [route_id, target_count]))
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const toggleRoute = (routeId: string) => {
    setSelectedRoutes((prev) => {
      const next = new Map(prev)
      if (next.has(routeId)) { next.delete(routeId) } else { next.set(routeId, 0) }
      return next
    })
  }

  const setRouteCount = (routeId: string, count: number) => {
    setSelectedRoutes((prev) => new Map(prev).set(routeId, count))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (missionType === 'route_completion' && selectedRoutes.size === 0) {
      setError('완등할 루트를 1개 이상 선택해주세요.')
      return
    }
    if (endDate < startDate) {
      setError('종료일은 시작일 이후여야 합니다.')
      return
    }
    setLoading(true)
    const supabase = createClient()

    const payload = {
      title: title.trim(),
      description: description.trim(),
      prize_description: prizeDescription.trim(),
      mission_type: missionType,
      required_count: requiredCount,
      start_date: startDate,
      end_date: endDate,
      status,
    }

    if (isEdit) {
      const { error: err } = await supabase.from('events').update(payload).eq('id', event!.id)
      if (err) { setError(err.message); setLoading(false); return }

      if (missionType === 'route_completion') {
        await supabase.from('event_routes').delete().eq('event_id', event!.id)
        const rows = Array.from(selectedRoutes.entries()).map(([route_id, target_count]) => ({ event_id: event!.id, route_id, target_count }))
        if (rows.length > 0) {
          const { error: routeErr } = await supabase.from('event_routes').insert(rows)
          if (routeErr) { setError(routeErr.message); setLoading(false); return }
        }
      }
    } else {
      const { data: newEvent, error: err } = await supabase.from('events').insert(payload).select('id').single()
      if (err || !newEvent) { setError(err?.message ?? '오류 발생'); setLoading(false); return }

      if (missionType === 'route_completion' && selectedRoutes.size > 0) {
        const rows = Array.from(selectedRoutes.entries()).map(([route_id, target_count]) => ({ event_id: newEvent.id, route_id, target_count }))
        const { error: routeErr } = await supabase.from('event_routes').insert(rows)
        if (routeErr) { setError(routeErr.message); setLoading(false); return }
      }
    }

    setLoading(false)
    router.push('/admin/events')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="block"><span className={fieldLabel}>제목</span><input value={title} onChange={(e) => setTitle(e.target.value)} required className={field} /></label>
      <label className="block"><span className={fieldLabel}>설명</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} required rows={3} className={area} /></label>
      <label className="block"><span className={fieldLabel}>상품 설명</span><input value={prizeDescription} onChange={(e) => setPrizeDescription(e.target.value)} required className={field} /></label>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block min-w-0"><span className={fieldLabel}>시작일</span><input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required className={field} /></label>
        <label className="block min-w-0"><span className={fieldLabel}>종료일</span><input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required className={field} /></label>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block min-w-0"><span className={fieldLabel}>상태</span>
          <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="draft">임시저장</option><option value="active">진행중</option><option value="ended">종료</option></Select>
        </label>
        <label className="block min-w-0"><span className={fieldLabel}>미션</span>
          <Select value={missionType} onChange={(e) => setMissionType(e.target.value as typeof missionType)}><option value="route_completion">지정 루트 완등</option><option value="hold_count">홀드 수 달성</option></Select>
        </label>
      </div>
      {missionType === 'hold_count' && (
        <label className="block"><span className={fieldLabel}>목표 개수</span><input type="number" min={1} required value={requiredCount || ''} onChange={(e) => setRequiredCount(Number(e.target.value) || 0)} className={field} /></label>
      )}
      {missionType === 'route_completion' && (
        <section className={`${card} p-[18px] md:p-[22px]`}>
          <h2 className="text-[18px] font-semibold text-[var(--chalk)]">완등할 루트 {selectedRoutes.size}개</h2>
          <p className="mt-1 text-[13px] text-[var(--chalk-muted)]">고른 루트마다 목표 인원을 적을 수 있어요</p>
          <div className="mt-3 grid gap-x-6 gap-y-4 md:grid-cols-3">
            {(['10', '11', '12'] as const).map((grade) => {
              const gradeRoutes = routes.filter((r) => r.grade_value === grade).sort((a, b) => a.grade_detail.localeCompare(b.grade_detail))
              return (
                <div key={grade} className="min-w-0">
                  <h3 className="mb-1 text-[14px] font-semibold text-[var(--primary)]">{grade}급</h3>
                  {gradeRoutes.length === 0 ? <p className="text-[13px] text-[var(--chalk-muted)]">루트가 없어요</p> : (
                    <ul className="max-h-64 divide-y divide-[#e3e9e5] overflow-y-auto overscroll-contain">
                      {gradeRoutes.map((route) => {
                        const on = selectedRoutes.has(route.id)
                        const busy = busyRouteIds.includes(route.id) && !on
                        return (
                          <li key={route.id} className="py-2.5">
                            <label className={`flex items-center gap-2.5 ${busy ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                              <input type="checkbox" checked={on} disabled={busy} onChange={() => toggleRoute(route.id)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14px] font-semibold text-[var(--chalk)]">{route.name}</span>
                                <span className="block text-[12px] text-[var(--chalk-muted)]">{WALL_TYPE_LABELS[route.wall_type as keyof typeof WALL_TYPE_LABELS] ?? route.wall_type} · {route.grade_value}{route.grade_detail}</span>
                              </span>
                              {busy && <Tag muted>진행중</Tag>}
                            </label>
                            {on && (
                              <label className="ml-[30px] mt-2 flex items-center gap-2 text-[13px] text-[var(--chalk-muted)]">목표
                                <input type="number" min={0} value={selectedRoutes.get(route.id) || ''} onChange={(e) => setRouteCount(route.id, Number(e.target.value) || 0)} className="h-9 w-16 rounded-xl border border-[#d9e0dc] bg-white px-2 text-center text-[14px] text-[var(--chalk)] outline-none focus:border-[var(--primary)]" />명
                              </label>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={loading} className={button.primary}>{loading ? '저장 중...' : '저장하기'}</button>
      <Link href="/admin/events" className={button.ghost}>목록으로</Link>
    </form>
  )
}
