import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Pause, Play, RotateCcw, Trash2 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Lead } from '../types'
import { useDb, commit } from '../data/store'
import { remove, upsert, saveVariant } from '../data/actions'
import { collectedInMonth, invoiceStatus, leadFunnelStats, outstanding } from '../lib/logic'
import { addDays, cx, fmtUsd, fmtVnd, localDay, pct, relDay, todayStr, uid, weekStart } from '../lib/utils'
import { Badge, Button, Card, Empty, PageHeader } from '../components/ui'
import { toast } from '../components/toast'
import { goTo, openLead, setUi } from '../components/uiStore'
import { snooze } from '../components/LeadDrawer'
import { CHART } from '../components/chart'

export function Dashboard() {
  const db = useDb()
  const today = todayStr()
  const { funnel, sources, replyRate } = leadFunnelStats(db)
  const rate = db.settings.usdToVndRate
  const pursuing = db.leads.filter((l) => l.status !== 'won' && l.status !== 'paused').length
  const weekTouches = db.touchpoints.filter((t) => localDay(t.createdAt) >= weekStart()).length
  const calls = db.leads.filter((l) => l.status === 'call').length
  const running = db.projects.filter((p) => p.stage !== 'Bàn giao & Xin Feedback').length
  const month = collectedInMonth(db.invoices, today.slice(0, 7))
  const unpaid = db.invoices.reduce((s, i) => s + outstanding(i), 0)
  const goalPct = pct(month, db.settings.monthlyRevenueGoalUsd)

  const kpis: { label: string; value: string; sub?: string }[] = [
    { label: 'Lead đang theo đuổi', value: String(pursuing), sub: `${db.leads.length} tổng` },
    { label: 'Lượt chạm tuần này', value: String(weekTouches), sub: 'Từ thứ Hai' },
    { label: 'Tỷ lệ phản hồi', value: `${replyRate}%`, sub: `${funnel[2].value}/${funnel[1].value} lead đã chạm` },
    { label: 'Call / đàm phán', value: String(calls) },
    { label: 'Dự án đang chạy', value: String(running) },
    { label: 'Thu tháng này', value: fmtUsd(month), sub: `${fmtVnd(month, rate)} · ${goalPct}% mục tiêu` },
    { label: 'Chưa thu', value: fmtUsd(unpaid), sub: fmtVnd(unpaid, rate) },
  ]

  return (
    <>
      <PageHeader title="Tổng quan" sub="Nhịp 60 phút mỗi ngày: follow-up trước, outreach sau." />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-lg border border-line bg-panel p-3">
            <p className="text-xs text-muted">{k.label}</p>
            <p className="num mt-1 text-xl font-semibold">{k.value}</p>
            {k.sub && <p className="num mt-0.5 text-[11px] text-muted">{k.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Today />
        <Rhythm />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Phễu chuyển đổi">
          <HBar data={funnel} dataKey="value" nameKey="name" format={(v) => String(v)} label="Số lead" />
        </Card>
        <Card title="Tỷ lệ reply theo nguồn">
          <HBar data={sources.filter((s) => s.touched > 0)} dataKey="replyRate" nameKey="source" format={(v) => `${v}%`} label="Reply rate" />
        </Card>
        <Card title="Doanh thu đã thu theo nguồn">
          <HBar data={sources.filter((s) => s.revenue > 0)} dataKey="revenue" nameKey="source" format={fmtUsd} label="Đã thu" />
        </Card>
      </div>
      {!!sources.length && (
        <details className="mt-3 rounded-lg border border-line bg-panel p-3 text-[13px]">
          <summary className="cursor-pointer text-muted">Bảng số liệu theo nguồn</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="num w-full min-w-[420px] text-xs">
              <thead className="text-muted"><tr>{['Nguồn', 'Lead', 'Đã chạm', 'Phản hồi', 'Reply rate', 'Đã thu'].map((h) => <th key={h} className="py-1 pr-3 text-left font-normal">{h}</th>)}</tr></thead>
              <tbody>{sources.map((s) => <tr key={s.source} className="border-t border-line"><td className="py-1 pr-3">{s.source}</td><td>{s.leads}</td><td>{s.touched}</td><td>{s.replied}</td><td>{s.replyRate}%</td><td>{fmtUsd(s.revenue)}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      )}
    </>
  )
}

function HBar({ data, dataKey, nameKey, format, label }: { data: object[]; dataKey: string; nameKey: string; format: (v: number) => string; label: string }) {
  if (!data.length) return <Empty text="Chưa đủ dữ liệu." />
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 34 + 20)}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 44, top: 0, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke={CHART.grid} />
        <XAxis type="number" hide />
        <YAxis type="category" dataKey={nameKey} width={80} tickLine={false} axisLine={false} tick={CHART.tick} />
        <Tooltip cursor={{ fill: CHART.cursor }} contentStyle={CHART.tooltip} itemStyle={{ color: CHART.ink }} labelStyle={{ color: CHART.ink }} formatter={(v) => [format(Number(v)), label]} />
        <Bar dataKey={dataKey} fill={CHART.series} radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}>
          <LabelList dataKey={dataKey} position="right" formatter={(v) => format(Number(v))} style={CHART.label} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ---------- Hôm nay cần làm ---------- */
function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 flex items-center gap-2 text-xs font-medium text-muted">{title} <span className="num">{count}</span></h3>
      {count ? <ul className="divide-y divide-line">{children}</ul> : <p className="py-1 text-xs text-muted">Không có việc nào.</p>}
    </div>
  )
}

function Row({ urgent, children, actions }: { urgent?: boolean; children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <li className={cx('flex flex-wrap items-center gap-2 py-2 text-[13px]', urgent && '-mx-2 border-l-2 border-l-bad bg-bad/5 px-2')}>
      <div className="min-w-0 flex-1 basis-48">{children}</div>
      <div className="flex gap-1">{actions}</div>
    </li>
  )
}

function Today() {
  const db = useDb()
  const today = todayStr()
  const [task, setTask] = useState('')
  const nameOf = (id?: string) => db.leads.find((l) => l.id === id)?.name ?? 'Không rõ'
  const follow = db.leads.filter((l): l is Lead & { nextFollowupDate: string } => !!l.nextFollowupDate && l.nextFollowupDate <= today).sort((a, b) => a.nextFollowupDate.localeCompare(b.nextFollowupDate))
  const deadlines = db.projects.filter((p) => p.stage !== 'Bàn giao & Xin Feedback' && p.dueDate <= addDays(today, 7)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const bills = db.invoices.filter((i) => ['sent', 'overdue', 'deposit_paid'].includes(invoiceStatus(i)) && outstanding(i) > 0 && !(i.type === 'deposit' && i.status === 'deposit_paid') && i.dueDate <= addDays(today, 7)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const content = db.variants.filter((v) => v.status !== 'Đã đăng' && v.scheduledDate && v.scheduledDate <= today)
  const tasks = db.tasks.filter((t) => !t.done && t.dueDate <= today)

  const addTask = () => {
    if (!task.trim()) return
    upsert('tasks', { id: uid('task'), title: task.trim(), dueDate: today, done: false, isSample: false })
    setTask('')
  }

  return (
    <Card title="Hôm nay cần làm">
      <div className="space-y-4">
        <Section title="Follow-up đến hạn" count={follow.length}>
          {follow.map((l) => (
            <Row key={l.id} urgent={l.nextFollowupDate < today} actions={
              <>
                <Button small variant="primary" onClick={() => setUi({ touch: { leadId: l.id, type: 'Follow-up' } })}><Check size={12} /> Đã follow-up</Button>
                <Button small onClick={() => snooze(l, 2)}>+2 ngày</Button>
              </>
            }>
              <button className="text-left font-medium hover:underline" onClick={() => openLead(l.id)}>{l.name}</button>
              <p className={cx('text-xs', l.nextFollowupDate < today ? 'text-bad' : 'text-warn')}>
                {l.nextFollowupDate < today && <AlertTriangle size={11} className="mr-1 inline" />}
                {relDay(l.nextFollowupDate)} · {l.primaryPlatform}
              </p>
            </Row>
          ))}
        </Section>
        <Section title="Deadline video (7 ngày tới)" count={deadlines.length}>
          {deadlines.map((p) => (
            <Row key={p.id} urgent={p.dueDate < today} actions={<Button small onClick={() => goTo('production')}>Mở</Button>}>
              <p className="font-medium">{p.title}</p>
              <p className="text-xs text-muted">{nameOf(p.leadId)} · {p.stage} · <span className={p.dueDate <= today ? 'text-bad' : ''}>{relDay(p.dueDate)}</span></p>
            </Row>
          ))}
        </Section>
        <Section title="Hóa đơn sắp đến hạn / quá hạn" count={bills.length}>
          {bills.map((i) => (
            <Row key={i.id} urgent={i.dueDate < today} actions={<Button small onClick={() => goTo('finance')}>Mở</Button>}>
              <p><span className="num font-medium">{i.invoiceNumber} · {fmtUsd(outstanding(i))}</span> · {nameOf(i.leadId)}</p>
              <p className={cx('text-xs', i.dueDate < today ? 'text-bad' : 'text-muted')}>{relDay(i.dueDate)}</p>
            </Row>
          ))}
        </Section>
        <Section title="Content cần chuẩn bị / đăng" count={content.length}>
          {content.map((v) => (
            <Row key={v.id} actions={<Button small onClick={() => { saveVariant({ ...v, status: 'Đã đăng' }); toast('Đã đánh dấu đăng. Nhớ dán link trong Social.') }}><Check size={12} /> Đã đăng</Button>}>
              <button className="text-left hover:underline" onClick={() => goTo('social')}>{db.seeds.find((s) => s.id === v.seedId)?.title}</button>
              <p className="text-xs text-muted">{v.platform} · <Badge tone={v.status === 'Sẵn sàng đăng' ? 'good' : 'neutral'}>{v.status}</Badge></p>
            </Row>
          ))}
        </Section>
        <Section title="Task" count={tasks.length}>
          {tasks.map((t) => (
            <Row key={t.id} urgent={t.dueDate < today} actions={<Button small variant="ghost" aria-label="Xóa task" onClick={() => remove('tasks', t.id)}><Trash2 size={13} /></Button>}>
              <label className="flex items-center gap-2"><input type="checkbox" checked={t.done} onChange={() => upsert('tasks', { ...t, done: true })} /> <span>{t.title}</span></label>
              {t.leadId && <button className="ml-6 text-xs text-muted hover:underline" onClick={() => openLead(t.leadId!)}>{nameOf(t.leadId)}</button>}
            </Row>
          ))}
        </Section>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addTask() }}>
          <input className="field" placeholder="Thêm task cho hôm nay..." value={task} onChange={(e) => setTask(e.target.value)} />
          <Button type="submit">Thêm</Button>
        </form>
      </div>
    </Card>
  )
}

/* ---------- Đồng hồ 60 phút ---------- */
const BLOCKS = [
  { min: 10, title: 'Xử lý toàn bộ Follow-up đến hạn', hint: 'Bấm "Đã follow-up" trong danh sách bên cạnh' },
  { min: 25, title: 'Nghiên cứu 7 phút & gửi outreach / comment chất lượng', hint: 'Ít nhưng cụ thể' },
  { min: 15, title: 'Đóng gói 1 ý tưởng content thành biến thể đa kênh', hint: 'Social → Ma trận nội dung' },
  { min: 10, title: 'Cập nhật CRM, dọn inbox, rà KPI', hint: 'Đổi trạng thái lead đã trả lời' },
]
interface TimerState { step: number; endsAt: number | null; left: number }
const TIMER_KEY = 'editorflow:timer'
const readTimer = (): TimerState => {
  try {
    const t = JSON.parse(localStorage.getItem(TIMER_KEY) ?? '')
    if (BLOCKS[t.step]) return t
  } catch { /* chưa có */ }
  return { step: 0, endsAt: null, left: BLOCKS[0].min * 60 }
}

function Rhythm() {
  const db = useDb()
  const today = todayStr()
  const checks = db.settings.dailyRhythmDate === today ? db.settings.dailyRhythmChecks : [false, false, false, false]
  const [timer, setTimer] = useState(readTimer)
  const [now, setNow] = useState(Date.now())
  const running = timer.endsAt !== null
  const left = running ? Math.max(0, Math.round((timer.endsAt! - now) / 1000)) : timer.left

  useEffect(() => {
    try { localStorage.setItem(TIMER_KEY, JSON.stringify(timer)) } catch { /* bỏ qua */ }
  }, [timer])
  useEffect(() => {
    if (!running) return
    setNow(Date.now())
    const h = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(h)
  }, [running])

  const setCheck = (i: number, v: boolean) =>
    commit((d) => {
      const base = d.settings.dailyRhythmDate === today ? d.settings.dailyRhythmChecks : [false, false, false, false]
      return { ...d, settings: { ...d.settings, dailyRhythmDate: today, dailyRhythmChecks: base.map((c, j) => (j === i ? v : c)) } }
    })
  const select = (step: number) => setTimer({ step, endsAt: null, left: BLOCKS[step].min * 60 })

  useEffect(() => {
    if (!running || left > 0) return
    setCheck(timer.step, true)
    toast(`Xong khối ${timer.step + 1}: ${BLOCKS[timer.step].title}`, 'info')
    select(Math.min(timer.step + 1, BLOCKS.length - 1))
  })

  const done = checks.filter(Boolean).length
  return (
    <Card title="Nhịp làm việc 60 phút" actions={<span className="num text-xs text-muted">{done}/4 khối</span>}>
      <div className="mb-3 text-center">
        <p className="num text-5xl font-semibold tracking-tight" role="timer">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</p>
        <p className="mt-1 text-xs text-muted">Khối {timer.step + 1}: {BLOCKS[timer.step].title}</p>
        <div className="mx-auto mt-2 h-1 max-w-xs overflow-hidden rounded bg-line"><div className="h-full bg-accent" style={{ width: `${100 - (left / (BLOCKS[timer.step].min * 60)) * 100}%` }} /></div>
        <div className="mt-3 flex justify-center gap-2">
          <Button variant="primary" onClick={() => setTimer(running ? { ...timer, endsAt: null, left } : { ...timer, endsAt: Date.now() + left * 1000 })}>
            {running ? <><Pause size={14} /> Tạm dừng</> : <><Play size={14} /> Bắt đầu</>}
          </Button>
          <Button onClick={() => select(timer.step)}><RotateCcw size={14} /> Đặt lại</Button>
        </div>
      </div>
      <ol className="space-y-1">
        {BLOCKS.map((b, i) => (
          <li key={b.title} className={cx('flex items-start gap-2.5 rounded-md border p-2', i === timer.step ? 'border-accent/60 bg-accent/5' : 'border-line')}>
            <input type="checkbox" className="mt-1" checked={checks[i]} onChange={(e) => setCheck(i, e.target.checked)} aria-label={`Hoàn thành khối ${i + 1}`} />
            <button className="min-w-0 flex-1 text-left" onClick={() => select(i)}>
              <span className={cx('block text-[13px]', checks[i] && 'text-muted line-through')}>{b.title}</span>
              <span className="block text-xs text-muted">{b.hint}</span>
            </button>
            <span className="num text-xs text-muted">{b.min}′</span>
          </li>
        ))}
      </ol>
    </Card>
  )
}
