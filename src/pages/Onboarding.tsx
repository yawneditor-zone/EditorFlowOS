import { useState } from 'react'
import { Printer, Save, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { Lead } from '../types'
import { useDb } from '../data/store'
import { saveLead, upsert } from '../data/actions'
import { buildAgreement, type AgreementInput } from '../lib/agreement'
import { addDays, cx, todayStr, uid } from '../lib/utils'
import { Button, Card, CopyButton, Empty, Field, PageHeader, PrintSheet, Segmented, Select } from '../components/ui'
import { toast } from '../components/toast'
import { openLead, setUi } from '../components/uiStore'

const STEPS = ['Xác nhận phạm vi & số vòng sửa', 'Ký thỏa thuận ngắn', 'Thu cọc 30-50%', 'Tạo thư mục Google Drive chuẩn & link review', 'Thu thập Brand Kit (font, màu, LUT, SFX, intro/outro)', 'Thống nhất lịch gửi footage & kickoff']

const DRIVE_TREE = `[Client]_[Project]
├── 01_Footage
├── 02_Audio
├── 03_Brand_Kit (fonts, colors, LUT, SFX, intro_outro)
├── 04_Project_Files
├── 05_Review
└── 06_Final`

const FLAGS = [
  { id: 'free_test', label: 'Đòi test miễn phí dài', weight: 3, advice: 'Đề nghị test trả phí nhỏ hoặc gửi sample có sẵn.' },
  { id: 'no_deposit', label: 'Từ chối đặt cọc', weight: 3, advice: 'Không bắt đầu khi chưa có cọc. Có thể chia mốc nhỏ hơn.' },
  { id: 'vague', label: 'Brief mập mờ', weight: 2, advice: 'Yêu cầu video tham chiếu và ghi phạm vi thành văn bản.' },
  { id: 'rush', label: 'Deadline gấp phi thực tế', weight: 2, advice: 'Tính phí gấp và đưa mốc khả thi.' },
  { id: 'price', label: 'Ép giá', weight: 2, advice: 'Giảm phạm vi thay vì giảm đơn giá.' },
]

export function Onboarding() {
  const db = useDb()
  const sorted = [...db.leads].sort((a, b) => Number(b.status === 'won') - Number(a.status === 'won'))
  const [leadId, setLeadId] = useState(sorted[0]?.id ?? '')
  const lead = db.leads.find((l) => l.id === leadId) ?? sorted[0]

  if (!lead) return (<><PageHeader title="Onboarding & Hợp đồng" /><Empty text="Chưa có lead nào để onboard." action={<Button onClick={() => setUi({ newLead: true })}>Thêm lead</Button>} /></>)

  const score = FLAGS.filter((f) => lead.redFlags.includes(f.id)).reduce((s, f) => s + f.weight, 0)
  const level = score >= 5 ? 'red' : score >= 2 ? 'yellow' : 'green'
  const verdict = {
    green: { title: 'Xanh: nhận được', text: 'Đi tiếp theo checklist, vẫn thu cọc trước khi dựng.', cls: 'border-good/40 bg-good/10 text-good' },
    yellow: { title: 'Vàng: nhận có điều kiện', text: 'Chốt điều kiện bằng văn bản và thu cọc 50% trước khi làm.', cls: 'border-warn/40 bg-warn/10 text-warn' },
    red: { title: 'Đỏ: nên từ chối', text: 'Rủi ro mất công và không được trả tiền cao. Từ chối lịch sự, hoặc chỉ nhận nếu trả trước 100%.', cls: 'border-bad/50 bg-bad/10 text-bad' },
  }[level]
  const done = lead.onboarding.filter(Boolean).length

  return (
    <>
      <PageHeader title="Onboarding & Hợp đồng" sub="Nhận khách mới an toàn: rõ phạm vi, có chữ ký, có cọc." actions={
        <>
          <Select aria-label="Chọn khách" className="!w-64" value={lead.id} onChange={setLeadId} options={sorted.map((l) => ({ value: l.id, label: `${l.status === 'won' ? '✓ ' : ''}${l.name}` }))} />
          <Button onClick={() => openLead(lead.id)}>Mở hồ sơ</Button>
        </>
      } />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Checklist 6 bước" actions={<span className="num text-xs text-muted">{done}/6</span>}>
          <div className="mb-3 h-1 overflow-hidden rounded bg-line"><div className="h-full bg-accent" style={{ width: `${(done / 6) * 100}%` }} /></div>
          {STEPS.map((s, i) => (
            <label key={s} className="flex cursor-pointer items-start gap-2.5 py-1.5 text-[13px]">
              <input type="checkbox" className="mt-1" checked={!!lead.onboarding[i]} onChange={(e) => saveLead({ ...lead, onboarding: STEPS.map((_, j) => (j === i ? e.target.checked : !!lead.onboarding[j])) })} />
              <span className={cx(lead.onboarding[i] && 'text-muted line-through')}>{i + 1}. {s}</span>
            </label>
          ))}
          <div className="mt-3 flex items-start justify-between gap-2 rounded-md border border-line bg-bg p-3">
            <pre className="num overflow-x-auto text-xs text-sub">{DRIVE_TREE}</pre>
            <CopyButton text={DRIVE_TREE} />
          </div>
        </Card>
        <Card title="Chấm Red Flags">
          {FLAGS.map((f) => {
            const on = lead.redFlags.includes(f.id)
            return (
              <label key={f.id} className="flex cursor-pointer items-start gap-2.5 py-1.5 text-[13px]">
                <input type="checkbox" className="mt-1" checked={on} onChange={(e) => saveLead({ ...lead, redFlags: e.target.checked ? [...lead.redFlags, f.id] : lead.redFlags.filter((x) => x !== f.id) })} />
                <span>{f.label}{on && <span className="block text-xs text-warn">{f.advice}</span>}</span>
              </label>
            )
          })}
          <div className={cx('mt-3 flex gap-2.5 rounded-md border p-3', verdict.cls)} role="status">
            {level === 'green' ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
            <div><p className="text-[13px] font-semibold">{verdict.title} <span className="num">({score} điểm)</span></p><p className="text-xs text-sub">{verdict.text}</p></div>
          </div>
        </Card>
      </div>
      <Generator key={lead.id} lead={lead} />
    </>
  )
}

function Generator({ lead }: { lead: Lead }) {
  const db = useDb()
  const project = db.projects.find((p) => p.leadId === lead.id)
  const [packageId, setPackageId] = useState(db.packages[0]?.id ?? '')
  const first = db.packages.find((p) => p.id === packageId)
  const [form, setForm] = useState<AgreementInput>(() => ({
    clientName: lead.name.replace(/^\[Mẫu\]\s*/, ''),
    business: lead.companyOrChannel,
    packageName: first?.name.replace(/^\[Mẫu\]\s*/, '') ?? 'Video editing',
    deliverables: first?.deliverables ?? '',
    videoCount: 4,
    totalUsd: first?.priceUsd ?? 400,
    depositPct: 50,
    revisions: project?.revisionsMax ?? 2,
    deadline: project?.dueDate ?? addDays(todayStr(), 14),
    paymentDays: 7,
    lateFeePct: 2,
    portfolio: 'after_publish',
    date: todayStr(),
  }))
  const [lang, setLang] = useState<'en' | 'vi' | 'both'>('en')
  const set = (p: Partial<AgreementInput>) => setForm((f) => ({ ...f, ...p }))
  const n = (v: string, min: number, max = 1e9) => Math.min(max, Math.max(min, Number(v) || 0))
  const { en, vi } = buildAgreement(form)
  const text = lang === 'en' ? en : lang === 'vi' ? vi : `${en}\n\n\n––––––––––––––––––––\n\n\n${vi}`

  const pick = (id: string) => {
    setPackageId(id)
    const p = db.packages.find((x) => x.id === id)
    if (p) set({ packageName: p.name.replace(/^\[Mẫu\]\s*/, ''), deliverables: p.deliverables, totalUsd: p.priceUsd })
  }
  const save = () => {
    if (!form.clientName.trim()) return toast('Cần tên khách', 'bad')
    upsert('agreements', { id: uid('agr'), leadId: lead.id, createdAt: new Date().toISOString(), textEn: en, textVi: vi, isSample: false })
    toast('Đã lưu vào hồ sơ khách')
  }

  return (
    <Card title="Trình tạo thỏa thuận ngắn" className="mt-4" actions={
      <>
        <Segmented value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'vi', label: 'Tiếng Việt' }, { value: 'both', label: 'Song ngữ' }]} />
        <CopyButton text={text} label="Copy văn bản" />
        <Button small onClick={() => window.print()}><Printer size={13} /> In / Xuất PDF</Button>
        <Button small variant="primary" onClick={save}><Save size={13} /> Lưu vào hồ sơ</Button>
      </>
    }>
      <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
        <div className="grid grid-cols-2 content-start gap-3">
          <Field label="Gói" className="col-span-2"><Select value={packageId} onChange={pick} options={db.packages.length ? db.packages.map((p) => ({ value: p.id, label: p.name })) : [{ value: '', label: 'Chưa có gói, nhập tay bên dưới' }]} /></Field>
          <Field label="Tên khách"><input className="field" value={form.clientName} onChange={(e) => set({ clientName: e.target.value })} /></Field>
          <Field label="Công ty / kênh"><input className="field" value={form.business} onChange={(e) => set({ business: e.target.value })} /></Field>
          <Field label="Tên gói (tiếng Anh)" className="col-span-2"><input className="field" value={form.packageName} onChange={(e) => set({ packageName: e.target.value })} /></Field>
          <Field label="Hạng mục bàn giao (tiếng Anh)" className="col-span-2"><textarea className="field" rows={2} value={form.deliverables} onChange={(e) => set({ deliverables: e.target.value })} /></Field>
          <Field label="Số video"><input type="number" min={1} className="field num" value={form.videoCount} onChange={(e) => set({ videoCount: n(e.target.value, 1) })} /></Field>
          <Field label="Tổng giá (USD)"><input type="number" min={0} className="field num" value={form.totalUsd} onChange={(e) => set({ totalUsd: n(e.target.value, 0) })} /></Field>
          <Field label="Cọc (30-50%)"><input type="number" min={30} max={50} className="field num" value={form.depositPct} onChange={(e) => set({ depositPct: Number(e.target.value) })} onBlur={(e) => set({ depositPct: n(e.target.value, 30, 50) })} /></Field>
          <Field label="Số vòng sửa"><input type="number" min={0} className="field num" value={form.revisions} onChange={(e) => set({ revisions: n(e.target.value, 0) })} /></Field>
          <Field label="Deadline"><input type="date" className="field" value={form.deadline} onChange={(e) => set({ deadline: e.target.value })} /></Field>
          <Field label="Hạn trả phần còn lại (ngày)"><input type="number" min={0} className="field num" value={form.paymentDays} onChange={(e) => set({ paymentDays: n(e.target.value, 0) })} /></Field>
          <Field label="Phí chậm trả (%/tuần)"><input type="number" min={0} step={0.5} className="field num" value={form.lateFeePct} onChange={(e) => set({ lateFeePct: n(e.target.value, 0, 100) })} /></Field>
          <Field label="Portfolio / NDA"><Select value={form.portfolio} onChange={(portfolio) => set({ portfolio })} options={[{ value: 'yes', label: 'Được dùng' }, { value: 'after_publish', label: 'Sau khi khách đăng' }, { value: 'nda', label: 'NDA, không công bố' }]} /></Field>
          <p className="col-span-2 text-xs text-muted">Đây là mẫu làm việc, không phải tư vấn pháp lý. Với hợp đồng giá trị lớn, nhờ người có chuyên môn xem lại.</p>
        </div>
        <pre className="max-h-[640px] overflow-auto rounded-md border border-line bg-bg p-4 font-sans text-[13px] whitespace-pre-wrap">{text}</pre>
      </div>
      <PrintSheet text={text} />
    </Card>
  )
}
