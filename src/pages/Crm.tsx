import { useState } from 'react'
import { ArrowDown, ArrowUp, Download, Plus } from 'lucide-react'
import type { Lead, LeadStatus } from '../types'
import { LEAD_STATUSES, PLATFORMS } from '../types'
import { useDb } from '../data/store'
import { setLeadStatus } from '../data/actions'
import { exportLeadsCsv, exportTouchpointsCsv } from '../lib/export'
import { cx, fmtDate, relDay, todayStr } from '../lib/utils'
import { Badge, Button, Empty, PageHeader, Segmented, Select, TierBadge } from '../components/ui'
import { openLead, setUi } from '../components/uiStore'

type FollowFilter = 'all' | 'overdue' | 'today' | 'upcoming' | 'none'
type SortKey = 'name' | 'status' | 'score' | 'followup' | 'last'

function FollowBadge({ date }: { date: string | null }) {
  if (!date) return null
  const t = todayStr()
  return <Badge tone={date < t ? 'bad' : date === t ? 'warn' : 'neutral'}>{relDay(date)}</Badge>
}

export function Crm() {
  const db = useDb()
  const [view, setView] = useState<'kanban' | 'table'>(() => (window.innerWidth < 768 ? 'table' : 'kanban'))
  const [q, setQ] = useState('')
  const [platform, setPlatform] = useState('')
  const [niche, setNiche] = useState('')
  const [tier, setTier] = useState('')
  const [follow, setFollow] = useState<FollowFilter>('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'score', dir: -1 })
  const [over, setOver] = useState<LeadStatus | null>(null)
  const today = todayStr()

  const lastTouch = new Map<string, string>()
  for (const t of db.touchpoints) if ((lastTouch.get(t.leadId) ?? '') < t.createdAt) lastTouch.set(t.leadId, t.createdAt)

  const needle = q.trim().toLowerCase()
  const leads = db.leads.filter((l) => {
    const d = l.nextFollowupDate
    return (
      (!needle || [l.name, l.companyOrChannel, l.handle, l.email, l.url, l.notes].join(' ').toLowerCase().includes(needle)) &&
      (!platform || l.primaryPlatform === platform) &&
      (!niche || l.niche === niche) &&
      (!tier || l.tier === tier) &&
      (follow === 'all' || (follow === 'overdue' && !!d && d < today) || (follow === 'today' && d === today) || (follow === 'upcoming' && !!d && d > today) || (follow === 'none' && !d))
    )
  })

  const value = (l: Lead): string | number =>
    sort.key === 'name' ? l.name.toLowerCase() : sort.key === 'status' ? LEAD_STATUSES.findIndex((s) => s.id === l.status) : sort.key === 'score' ? l.scoreTotal : sort.key === 'followup' ? (l.nextFollowupDate ?? '9999') : (lastTouch.get(l.id) ?? '')
  const sorted = [...leads].sort((a, b) => (value(a) > value(b) ? sort.dir : value(a) < value(b) ? -sort.dir : 0))

  const niches = [...new Set(db.leads.map((l) => l.niche))]
  const th = (key: SortKey, label: string) => (
    <th className="px-3 py-2 text-left font-normal" aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setSort({ key, dir: sort.key === key ? (-sort.dir as 1 | -1) : 1 })}>
        {label} {sort.key === key && (sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
      </button>
    </th>
  )

  return (
    <>
      <PageHeader
        title="CRM & Lịch sử chạm"
        sub={`${leads.length}/${db.leads.length} lead · ${db.touchpoints.length} lần chạm đã lưu`}
        actions={
          <>
            <Segmented value={view} onChange={setView} options={[{ value: 'kanban', label: 'Kanban' }, { value: 'table', label: 'Bảng' }]} />
            <Button small onClick={() => exportLeadsCsv(db)}><Download size={13} /> Leads CSV</Button>
            <Button small onClick={() => exportTouchpointsCsv(db)}><Download size={13} /> Lịch sử CSV</Button>
            <Button variant="primary" onClick={() => setUi({ newLead: true })}><Plus size={14} /> Thêm lead</Button>
          </>
        }
      />
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-5">
        <input className="field col-span-2 md:col-span-1" placeholder="Tìm tên, handle, email..." value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Lọc nền tảng" value={platform} onChange={setPlatform} options={[{ value: '', label: 'Mọi nền tảng' }, ...PLATFORMS.map((p) => ({ value: p, label: p }))]} />
        <Select aria-label="Lọc ngách" value={niche} onChange={setNiche} options={[{ value: '', label: 'Mọi ngách' }, ...niches.map((n) => ({ value: n, label: n }))]} />
        <Select aria-label="Lọc hạng" value={tier} onChange={setTier} options={[{ value: '', label: 'Mọi điểm số' }, { value: 'A', label: 'Hạng A (8-10)' }, { value: 'B', label: 'Hạng B (5-7)' }, { value: 'C', label: 'Hạng C (<5)' }]} />
        <Select<FollowFilter> aria-label="Lọc follow-up" value={follow} onChange={setFollow} options={[{ value: 'all', label: 'Mọi follow-up' }, { value: 'overdue', label: 'Quá hạn' }, { value: 'today', label: 'Đến hạn hôm nay' }, { value: 'upcoming', label: 'Sắp tới' }, { value: 'none', label: 'Chưa đặt nhắc' }]} />
      </div>

      {!db.leads.length ? (
        <Empty text="Chưa có lead nào. Lưu người đầu tiên bạn vừa tương tác." action={<Button variant="primary" onClick={() => setUi({ capture: true })}>Quick Capture</Button>} />
      ) : view === 'kanban' ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {LEAD_STATUSES.map((s) => {
            const col = leads.filter((l) => l.status === s.id).sort((a, b) => b.scoreTotal - a.scoreTotal)
            return (
              <div
                key={s.id}
                onDragOver={(e) => { e.preventDefault(); setOver(s.id) }}
                onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  setOver(null)
                  setLeadStatus(e.dataTransfer.getData('text/lead'), s.id)
                }}
                className={cx('w-64 shrink-0 rounded-lg border bg-panel p-2', over === s.id ? 'border-accent' : 'border-line')}
              >
                <p className="mb-2 flex justify-between px-1 text-xs text-muted"><span>{s.label}</span><span className="num">{col.length}</span></p>
                <div className="min-h-24 space-y-2">
                  {col.map((l) => (
                    <article key={l.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/lead', l.id)} className="cursor-grab rounded-md border border-line bg-raised p-2.5 hover:border-line-strong">
                      <button className="block w-full text-left" onClick={() => openLead(l.id)}>
                        <span className="block truncate text-[13px] font-medium">{l.name}</span>
                        <span className="block truncate text-xs text-muted">{l.companyOrChannel || l.niche} · {l.primaryPlatform}</span>
                      </button>
                      <div className="mt-2 flex flex-wrap gap-1"><TierBadge tier={l.tier} score={l.scoreTotal} /><FollowBadge date={l.nextFollowupDate} /></div>
                      <Select aria-label={`Chuyển cột cho ${l.name}`} className="mt-2 !py-0.5 text-xs" value={l.status} onChange={(v) => setLeadStatus(l.id, v)} options={LEAD_STATUSES.map((x) => ({ value: x.id, label: x.label }))} />
                    </article>
                  ))}
                  {!col.length && <p className="rounded-md border border-dashed border-line py-6 text-center text-xs text-muted">Kéo thẻ vào đây</p>}
                </div>
              </div>
            )
          })}
        </div>
      ) : !sorted.length ? (
        <Empty text="Không lead nào khớp bộ lọc." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-panel">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead className="border-b border-line text-xs text-muted">
              <tr>{th('name', 'Khách')}<th className="px-3 py-2 text-left font-normal">Nền tảng / Ngách</th>{th('status', 'Trạng thái')}{th('score', 'Điểm')}{th('followup', 'Follow-up')}{th('last', 'Chạm gần nhất')}</tr>
            </thead>
            <tbody>
              {sorted.map((l) => (
                <tr key={l.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-raised" onClick={() => openLead(l.id)}>
                  <td className="px-3 py-2"><button className="text-left font-medium hover:underline">{l.name}</button><p className="text-xs text-muted">{l.companyOrChannel}</p></td>
                  <td className="px-3 py-2">{l.primaryPlatform}<p className="text-xs text-muted">{l.niche}</p></td>
                  <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                    <Select aria-label="Trạng thái" className="!py-1 text-xs" value={l.status} onChange={(v) => setLeadStatus(l.id, v)} options={LEAD_STATUSES.map((x) => ({ value: x.id, label: x.label }))} />
                  </td>
                  <td className="px-3 py-2"><TierBadge tier={l.tier} score={l.scoreTotal} /></td>
                  <td className="px-3 py-2"><FollowBadge date={l.nextFollowupDate} /></td>
                  <td className="num px-3 py-2 text-muted">{lastTouch.has(l.id) ? fmtDate(lastTouch.get(l.id)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
