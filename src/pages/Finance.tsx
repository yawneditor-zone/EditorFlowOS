import { useState } from 'react'
import { Download, Mail, Pencil, Plus, Send, Split, Trash2 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Invoice, InvoiceStatus, InvoiceType, ServicePackage } from '../types'
import { INVOICE_STATUS_LABEL, INVOICE_TYPE_LABEL } from '../types'
import { useDb, getDb, commit } from '../data/store'
import { overduePayload, remove, upsert } from '../data/actions'
import { collected, collectedInMonth, invoiceStatus, outstanding } from '../lib/logic'
import { calcPrice, COMPLEXITY, priceTalk, RUSH, type PriceInput } from '../lib/pricing'
import { exportInvoicesCsv } from '../lib/export'
import { sendWebhook, type Delivery } from '../lib/webhooks'
import { addDays, cx, fmtDate, fmtUsd, fmtVnd, todayStr, uid } from '../lib/utils'
import { Badge, Button, Card, confirmAsk, CopyButton, Empty, Field, Modal, PageHeader, Segmented, Select, type Tone } from '../components/ui'
import { toast } from '../components/toast'
import { PayloadModal } from '../components/PayloadModal'
import { CHART } from '../components/chart'

type Tab = 'invoices' | 'calc' | 'packages'
const TONE: Record<InvoiceStatus, Tone> = { draft: 'neutral', sent: 'accent', deposit_paid: 'warn', paid: 'good', overdue: 'bad' }
const BILLING = { per_video: '/ video', monthly: '/ tháng', one_off: 'một lần' }

function nextNumber(offset = 0): string {
  const year = todayStr().slice(0, 4)
  const max = getDb().invoices.reduce((m, i) => {
    const hit = i.invoiceNumber.match(new RegExp(`^EF-${year}-(\\d+)$`))
    return hit ? Math.max(m, Number(hit[1])) : m
  }, 0)
  return `EF-${year}-${String(max + 1 + offset).padStart(3, '0')}`
}

const blankInvoice = (leadId: string): Invoice => ({ id: '', leadId, invoiceNumber: nextNumber(), type: 'full', amountUsd: 0, status: 'draft', dueDate: addDays(todayStr(), 7), paidDate: null, notes: '', depositPct: 50, isSample: false })

function withStatus(i: Invoice, status: InvoiceStatus): Invoice {
  const today = todayStr()
  if (status === 'paid') return { ...i, status, paidDate: today }
  if (status === 'deposit_paid') return { ...i, status, paidDate: today, depositPaidDate: today }
  return { ...i, status, paidDate: null, depositPaidDate: undefined }
}

export function Finance() {
  const [tab, setTab] = useState<Tab>('invoices')
  return (
    <>
      <PageHeader title="Báo giá & Hóa đơn" sub="Tiền vào, tiền chưa thu và cách nói giá." actions={<Segmented<Tab> value={tab} onChange={setTab} options={[{ value: 'invoices', label: 'Hóa đơn' }, { value: 'calc', label: 'Máy tính báo giá' }, { value: 'packages', label: 'Gói & Add-on' }]} />} />
      {tab === 'invoices' && <Invoices />}
      {tab === 'calc' && <Calculator />}
      {tab === 'packages' && <Packages />}
    </>
  )
}

function Invoices() {
  const db = useDb()
  const rate = db.settings.usdToVndRate
  const [editing, setEditing] = useState<Invoice | null>(null)
  const [remind, setRemind] = useState<Invoice | null>(null)
  const [splitting, setSplitting] = useState(false)
  const [filter, setFilter] = useState<'' | InvoiceStatus>('')
  const [result, setResult] = useState<Delivery | null>(null)
  const leadOf = (id: string) => db.leads.find((l) => l.id === id)

  const months = Array.from({ length: 6 }, (_, k) => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - (5 - k))
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return { month: `${key.slice(5)}/${key.slice(2, 4)}`, usd: collectedInMonth(db.invoices, key) }
  })
  const unpaid = db.invoices.reduce((s, i) => s + outstanding(i), 0)
  const overdue = db.invoices.filter((i) => invoiceStatus(i) === 'overdue').reduce((s, i) => s + outstanding(i), 0)
  const total = db.invoices.reduce((s, i) => s + collected(i), 0)
  const list = db.invoices.filter((i) => !filter || invoiceStatus(i) === filter).sort((a, b) => b.dueDate.localeCompare(a.dueDate))
  const create = () => (db.leads.length ? setEditing(blankInvoice((db.leads.find((l) => l.status === 'won') ?? db.leads[0]).id)) : toast('Thêm lead trước', 'bad'))

  const push = async (i: Invoice) => {
    const res = await sendWebhook(getDb(), 'invoice.overdue', overduePayload(i.id))
    if (res.url) toast(res.message, res.ok ? 'good' : 'bad')
    else setResult(res)
  }

  return (
    <>
      <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_1.4fr]">
        <div className="grid grid-cols-2 gap-2">
          {[
            ['Thu tháng này', months[5].usd, `Mục tiêu ${fmtUsd(db.settings.monthlyRevenueGoalUsd)}`],
            ['Tổng đã thu', total, ''],
            ['Chưa thu', unpaid, ''],
            ['Trong đó quá hạn', overdue, ''],
          ].map(([label, value, sub]) => (
            <div key={label as string} className="rounded-lg border border-line bg-panel p-3">
              <p className="text-xs text-muted">{label}</p>
              <p className={cx('num text-xl font-semibold', label === 'Trong đó quá hạn' && overdue > 0 && 'text-bad')}>{fmtUsd(value as number)}</p>
              <p className="num text-[11px] text-muted">{fmtVnd(value as number, rate)}</p>
              {sub && <p className="num text-[11px] text-muted">{sub}</p>}
            </div>
          ))}
        </div>
        <Card title="Thu nhập 6 tháng (USD)">
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={months} margin={{ left: 0, right: 4, top: 4, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={CHART.tick} />
              <YAxis width={44} tickLine={false} axisLine={false} tick={CHART.tick} />
              <Tooltip cursor={{ fill: CHART.cursor }} contentStyle={CHART.tooltip} itemStyle={{ color: CHART.ink }} labelStyle={{ color: CHART.ink }} formatter={(v) => [`${fmtUsd(Number(v))} · ${fmtVnd(Number(v), rate)}`, 'Đã thu']} />
              <Bar dataKey="usd" fill={CHART.series} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card title="Hóa đơn" actions={
        <>
          <Select aria-label="Lọc trạng thái" className="!w-auto !py-1 text-xs" value={filter} onChange={setFilter} options={[{ value: '', label: 'Mọi trạng thái' }, ...Object.entries(INVOICE_STATUS_LABEL).map(([value, label]) => ({ value: value as InvoiceStatus, label }))]} />
          <Button small onClick={() => exportInvoicesCsv(db)}><Download size={13} /> CSV</Button>
          <Button small onClick={() => (db.leads.length ? setSplitting(true) : toast('Thêm lead trước', 'bad'))}><Split size={13} /> Tạo cọc + phần còn lại</Button>
          <Button small variant="primary" onClick={create}><Plus size={13} /> Hóa đơn</Button>
        </>
      }>
        {!list.length ? <Empty text="Không có hóa đơn nào." /> : (
          <ul className="divide-y divide-line">
            {list.map((i) => {
              const status = invoiceStatus(i)
              return (
                <li key={i.id} className={cx('flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 text-[13px]', status === 'overdue' && '-mx-2 bg-bad/5 px-2')}>
                  <div className="min-w-0 flex-1 basis-56">
                    <p><span className="num font-medium">{i.invoiceNumber}</span> · {leadOf(i.leadId)?.name}</p>
                    <p className="text-xs text-muted">{INVOICE_TYPE_LABEL[i.type]} · hạn <span className="num">{fmtDate(i.dueDate)}</span>{i.paidDate && <> · nhận <span className="num">{fmtDate(i.paidDate)}</span></>} {db.projects.find((p) => p.id === i.projectId)?.title}</p>
                  </div>
                  <div className="num text-right"><p>{fmtUsd(i.amountUsd)}</p><p className="text-[11px] text-muted">{fmtVnd(i.amountUsd, rate)}</p></div>
                  <Badge tone={TONE[status]}>{INVOICE_STATUS_LABEL[status]}</Badge>
                  <Select aria-label="Đổi trạng thái" className="!w-32 !py-1 text-xs" value={i.status} onChange={(v) => upsert('invoices', withStatus(i, v))} options={Object.entries(INVOICE_STATUS_LABEL).map(([value, label]) => ({ value: value as InvoiceStatus, label }))} />
                  <Button small onClick={() => setRemind(i)}><Mail size={12} /> Email nhắc</Button>
                  {status === 'overdue' && <Button small onClick={() => push(i)}><Send size={12} /> n8n</Button>}
                  <Button small variant="ghost" aria-label="Sửa hóa đơn" onClick={() => setEditing(i)}><Pencil size={13} /></Button>
                  <Button small variant="ghost" aria-label="Xóa hóa đơn" onClick={async () => (await confirmAsk(`Xóa hóa đơn ${i.invoiceNumber}?`)) && remove('invoices', i.id)}><Trash2 size={13} /></Button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      {editing && <InvoiceModal initial={editing} onClose={() => setEditing(null)} />}
      {splitting && <SplitModal onClose={() => setSplitting(false)} />}
      {remind && <ReminderModal invoice={remind} onClose={() => setRemind(null)} />}
      {result && <PayloadModal result={result} onClose={() => setResult(null)} />}
    </>
  )
}

function ClientFields({ leadId, projectId, onChange }: { leadId: string; projectId?: string; onChange: (p: { leadId?: string; projectId?: string }) => void }) {
  const db = useDb()
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Khách hàng"><Select value={leadId} onChange={(v) => onChange({ leadId: v, projectId: undefined })} options={db.leads.map((l) => ({ value: l.id, label: l.name }))} /></Field>
      <Field label="Dự án"><Select value={projectId ?? ''} onChange={(v) => onChange({ projectId: v || undefined })} options={[{ value: '', label: 'Không gắn dự án' }, ...db.projects.filter((p) => p.leadId === leadId).map((p) => ({ value: p.id, label: p.title }))]} /></Field>
    </div>
  )
}

function InvoiceModal({ initial, onClose }: { initial: Invoice; onClose: () => void }) {
  const db = useDb()
  const [i, setI] = useState(initial)
  const [error, setError] = useState('')
  const set = (p: Partial<Invoice>) => setI((x) => ({ ...x, ...p }))
  const save = () => {
    if (!(i.amountUsd > 0)) return setError('Số tiền phải lớn hơn 0')
    if (!i.invoiceNumber.trim() || db.invoices.some((x) => x.id !== i.id && x.invoiceNumber === i.invoiceNumber.trim())) return toast('Số hóa đơn trống hoặc đã tồn tại', 'bad')
    if (!i.dueDate) return toast('Chọn hạn thanh toán', 'bad')
    upsert('invoices', { ...i, id: i.id || uid('inv'), invoiceNumber: i.invoiceNumber.trim() })
    toast('Đã lưu hóa đơn')
    onClose()
  }
  return (
    <Modal title={initial.id ? 'Sửa hóa đơn' : 'Hóa đơn mới'} onClose={onClose} footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu</Button></>}>
      <div className="space-y-3">
        <ClientFields leadId={i.leadId} projectId={i.projectId} onChange={set} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Số hóa đơn"><input className="field num" value={i.invoiceNumber} onChange={(e) => set({ invoiceNumber: e.target.value })} /></Field>
          <Field label="Loại"><Select<InvoiceType> value={i.type} onChange={(type) => set({ type })} options={Object.entries(INVOICE_TYPE_LABEL).map(([value, label]) => ({ value: value as InvoiceType, label }))} /></Field>
          <Field label="Số tiền (USD)" error={error} hint={<span className="num">{fmtVnd(i.amountUsd, db.settings.usdToVndRate)}</span>}><input type="number" min={0} className="field num" value={i.amountUsd || ''} onChange={(e) => { set({ amountUsd: Math.max(0, Number(e.target.value) || 0) }); setError('') }} /></Field>
          <Field label="Hạn thanh toán"><input type="date" className="field" value={i.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
          <Field label="Trạng thái"><Select<InvoiceStatus> value={i.status} onChange={(s) => setI(withStatus(i, s))} options={Object.entries(INVOICE_STATUS_LABEL).map(([value, label]) => ({ value: value as InvoiceStatus, label }))} /></Field>
          {i.type === 'full' && <Field label="% cọc (khi Đã cọc)"><input type="number" min={30} max={50} className="field num" value={i.depositPct} onChange={(e) => set({ depositPct: Number(e.target.value) || 0 })} onBlur={() => set({ depositPct: Math.min(50, Math.max(30, i.depositPct)) })} /></Field>}
          {(i.status === 'paid' || i.status === 'deposit_paid') && <Field label="Ngày nhận tiền"><input type="date" className="field" value={i.paidDate ?? ''} onChange={(e) => set({ paidDate: e.target.value || null })} /></Field>}
        </div>
        <Field label="Ghi chú"><textarea className="field" rows={2} value={i.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function SplitModal({ onClose }: { onClose: () => void }) {
  const db = useDb()
  const [client, setClient] = useState<{ leadId: string; projectId?: string }>({ leadId: (db.leads.find((l) => l.status === 'won') ?? db.leads[0]).id })
  const [total, setTotal] = useState(500)
  const [percent, setPercent] = useState(50)
  const [balanceDue, setBalanceDue] = useState(addDays(todayStr(), 14))
  const deposit = Math.round(total * percent) / 100
  const save = () => {
    if (!(total > 0) || !balanceDue) return toast('Nhập tổng tiền và hạn thu', 'bad')
    const base = { ...client, status: 'draft' as const, paidDate: null, depositPct: percent, isSample: false }
    const a: Invoice = { ...base, id: uid('inv'), invoiceNumber: nextNumber(), type: 'deposit', amountUsd: deposit, dueDate: todayStr(), notes: `${percent}% cọc` }
    const b: Invoice = { ...base, id: uid('inv'), invoiceNumber: nextNumber(1), type: 'balance', amountUsd: total - deposit, dueDate: balanceDue, notes: 'Thu khi bàn giao' }
    commit((d) => ({ ...d, invoices: [a, b, ...d.invoices] }))
    toast('Đã tạo 2 hóa đơn nháp')
    onClose()
  }
  return (
    <Modal title="Tách cọc và phần còn lại" onClose={onClose} footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Tạo 2 hóa đơn</Button></>}>
      <div className="space-y-3">
        <ClientFields leadId={client.leadId} projectId={client.projectId} onChange={(p) => setClient((c) => ({ ...c, ...p }))} />
        <div className="grid grid-cols-3 gap-3">
          <Field label="Tổng (USD)"><input type="number" min={0} className="field num" value={total} onChange={(e) => setTotal(Math.max(0, Number(e.target.value) || 0))} /></Field>
          <Field label="Cọc"><Select value={String(percent)} onChange={(v) => setPercent(Number(v))} options={['30', '40', '50'].map((v) => ({ value: v, label: `${v}%` }))} /></Field>
          <Field label="Hạn phần còn lại"><input type="date" className="field" value={balanceDue} onChange={(e) => setBalanceDue(e.target.value)} /></Field>
        </div>
        <p className="num text-[13px] text-sub">Cọc {fmtUsd(deposit)} · Còn lại {fmtUsd(total - deposit)}</p>
      </div>
    </Modal>
  )
}

function ReminderModal({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const db = useDb()
  const lead = db.leads.find((l) => l.id === invoice.leadId)
  const first = lead?.name.replace(/^\[Mẫu\]\s*/, '').split(' ')[0] ?? 'there'
  const late = invoiceStatus(invoice) === 'overdue'
  const due = new Date(`${invoice.dueDate}T00:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
  const amount = `$${outstanding(invoice).toLocaleString('en-US') || invoice.amountUsd}`
  const subject = late ? `Invoice ${invoice.invoiceNumber} is past due` : `Invoice ${invoice.invoiceNumber}, due ${due}`
  const [body, setBody] = useState(
    late
      ? `Hi ${first},\n\nInvoice ${invoice.invoiceNumber} for ${amount} was due on ${due} and I haven't seen it come through yet.\n\nCould you send it in the next 3 days, or tell me the date it will go out? If it's already paid, just reply with the reference and I'll match it.\n\nThanks,\nThuy D.`
      : `Hi ${first},\n\nA quick heads up that invoice ${invoice.invoiceNumber} for ${amount} is due on ${due}.\n\nLet me know if you need anything on your side to process it.\n\nThanks,\nThuy D.`,
  )
  const full = `Subject: ${subject}\n\n${body}`
  return (
    <Modal title="Email nhắc thanh toán" onClose={onClose} wide footer={
      <>
        {lead?.email && <a className="self-center text-[13px] text-accent hover:underline" href={`mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>Mở trong ứng dụng email</a>}
        <CopyButton text={full} label="Copy email" variant="primary" />
      </>
    }>
      <p className="mb-2 text-[13px] text-muted">Tiêu đề: <span className="text-ink">{subject}</span></p>
      <textarea className="field" rows={11} value={body} onChange={(e) => setBody(e.target.value)} />
    </Modal>
  )
}

function Calculator() {
  const db = useDb()
  const [i, setI] = useState<PriceInput>({ format: 'long', videoCount: 1, rawMinutes: 60, finalMinutes: 12, complexity: 'standard', rush: 'normal', sourceFiles: false, hourlyRate: 20 })
  const set = (p: Partial<PriceInput>) => setI((x) => ({ ...x, ...p }))
  const n = (v: string) => Math.max(0, Number(v) || 0)
  const p = calcPrice(i)
  const rate = db.settings.usdToVndRate
  const talk = priceTalk(p, i)
  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <Card title="Thông số công việc">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Loại video" className="col-span-2"><Select value={i.format} onChange={(format) => set(format === 'short' ? { format, finalMinutes: 1, rawMinutes: 15 } : { format, finalMinutes: 12, rawMinutes: 60 })} options={[{ value: 'long', label: 'Long-form' }, { value: 'short', label: 'Short-form 9:16' }]} /></Field>
          <Field label="Số video"><input type="number" min={1} className="field num" value={i.videoCount} onChange={(e) => set({ videoCount: Math.max(1, Math.floor(n(e.target.value))) })} /></Field>
          <Field label="Footage thô (phút/video)"><input type="number" min={0} className="field num" value={i.rawMinutes} onChange={(e) => set({ rawMinutes: n(e.target.value) })} /></Field>
          <Field label="Thành phẩm (phút/video)"><input type="number" min={0} step={0.5} className="field num" value={i.finalMinutes} onChange={(e) => set({ finalMinutes: n(e.target.value) })} /></Field>
          <Field label="Chi phí thời gian (USD/giờ)"><input type="number" min={0} className="field num" value={i.hourlyRate} onChange={(e) => set({ hourlyRate: n(e.target.value) })} /></Field>
          <Field label="Độ phức tạp hậu kỳ" className="col-span-2"><Select value={i.complexity} onChange={(complexity) => set({ complexity })} options={Object.entries(COMPLEXITY).map(([value, c]) => ({ value: value as PriceInput['complexity'], label: c.label }))} /></Field>
          <Field label="Tốc độ giao" className="col-span-2"><Select value={i.rush} onChange={(rush) => set({ rush })} options={Object.entries(RUSH).map(([value, c]) => ({ value: value as PriceInput['rush'], label: c.label }))} /></Field>
          <label className="col-span-2 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={i.sourceFiles} onChange={(e) => set({ sourceFiles: e.target.checked })} /> Bàn giao source / project file (+20%)</label>
        </div>
      </Card>
      <div className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-3">
          {([['Giá Neo cao (Anchor)', p.anchor, 'Nói ra đầu tiên'], ['Giá Mục tiêu (Target)', p.target, 'Mức muốn chốt'], ['Giá Sàn (Walk-away)', p.floor, 'Thấp hơn thì từ chối']] as const).map(([label, value, sub], k) => (
            <div key={label} className={cx('rounded-lg border bg-panel p-4', k === 1 ? 'border-accent' : 'border-line')}>
              <p className="text-xs text-muted">{label}</p>
              <p className="num text-3xl font-semibold">{fmtUsd(value)}</p>
              <p className="num text-xs text-muted">{fmtVnd(value, rate)}</p>
              <p className="mt-1 text-xs text-sub">{sub}</p>
            </div>
          ))}
        </div>
        <p className="num text-xs text-muted">Ước tính {p.hours.toFixed(1)} giờ (gồm xem footage, dựng và 25% đệm cho sửa, quản lý). Ước tính chỉ là điểm khởi đầu, hãy chỉnh theo tốc độ thật của bạn.</p>
        <Card title="Câu thoại khi nói giá">
          <div className="space-y-3">
            {talk.map((t) => (
              <div key={t.label}>
                <p className="mb-1 text-xs text-muted">{t.label}</p>
                <div className="flex items-start justify-between gap-2 rounded-md border border-line bg-bg p-2.5"><p className="text-[13px]" lang="en">{t.line}</p><CopyButton text={t.line} /></div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}

function Packages() {
  const db = useDb()
  const [editing, setEditing] = useState<ServicePackage | null>(null)
  const blank: ServicePackage = { id: '', name: '', tier: 'Standard', description: '', deliverables: '', priceUsd: 0, billingCycle: 'per_video', isSample: false }
  return (
    <>
      <div className="mb-3 flex justify-end"><Button variant="primary" onClick={() => setEditing(blank)}><Plus size={14} /> Gói / Add-on</Button></div>
      {!db.packages.length && <Empty text="Chưa có gói dịch vụ nào." />}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {db.packages.map((p) => (
          <Card key={p.id} title={p.name} actions={<Badge>{p.tier}</Badge>}>
            <p className="num text-2xl font-semibold">{fmtUsd(p.priceUsd)} <span className="text-xs text-muted">{BILLING[p.billingCycle]}</span></p>
            <p className="num mb-2 text-xs text-muted">{fmtVnd(p.priceUsd, db.settings.usdToVndRate)}</p>
            <p className="text-[13px]">{p.description}</p>
            <p className="mb-3 text-xs text-muted">{p.deliverables}</p>
            <div className="flex gap-1.5">
              <Button small onClick={() => setEditing(p)}><Pencil size={12} /> Sửa</Button>
              <Button small variant="ghost" onClick={async () => (await confirmAsk(`Xóa gói "${p.name}"?`)) && remove('packages', p.id)}><Trash2 size={12} /> Xóa</Button>
            </div>
          </Card>
        ))}
      </div>
      {editing && <PackageModal initial={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function PackageModal({ initial, onClose }: { initial: ServicePackage; onClose: () => void }) {
  const db = useDb()
  const rate = db.settings.usdToVndRate
  const [p, setP] = useState(initial)
  const set = (x: Partial<ServicePackage>) => setP((y) => ({ ...y, ...x }))
  const save = () => {
    if (!p.name.trim()) return toast('Cần tên gói', 'bad')
    upsert('packages', { ...p, id: p.id || uid('pkg') })
    onClose()
  }
  return (
    <Modal title={initial.id ? 'Sửa gói' : 'Gói mới'} onClose={onClose} footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tên gói *" className="col-span-2"><input className="field" autoFocus value={p.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Phân hạng"><input className="field" value={p.tier} onChange={(e) => set({ tier: e.target.value })} /></Field>
        <Field label="Chu kỳ"><Select value={p.billingCycle} onChange={(billingCycle) => set({ billingCycle })} options={[{ value: 'per_video', label: 'Theo video' }, { value: 'monthly', label: 'Theo tháng' }, { value: 'one_off', label: 'Một lần' }]} /></Field>
        <Field label="Đơn giá USD"><input type="number" min={0} className="field num" value={p.priceUsd} onChange={(e) => set({ priceUsd: Math.max(0, Number(e.target.value) || 0) })} /></Field>
        <Field label="Đơn giá VND" hint="Quy đổi hai chiều theo tỷ giá"><input type="number" min={0} step={1000} className="field num" value={Math.round(p.priceUsd * rate)} onChange={(e) => set({ priceUsd: rate ? Math.round((Math.max(0, Number(e.target.value) || 0) / rate) * 100) / 100 : 0 })} /></Field>
        <Field label="Phạm vi" className="col-span-2"><input className="field" value={p.description} onChange={(e) => set({ description: e.target.value })} /></Field>
        <Field label="Hạng mục bàn giao (tiếng Anh, đưa vào thỏa thuận)" className="col-span-2"><textarea className="field" rows={3} value={p.deliverables} onChange={(e) => set({ deliverables: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
