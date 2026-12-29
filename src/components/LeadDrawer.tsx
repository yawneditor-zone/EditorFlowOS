import { useState } from 'react'
import { Plus, Trash2, Timer } from 'lucide-react'
import type { Lead, ResearchNote } from '../types'
import { INVOICE_STATUS_LABEL, LEAD_STATUSES, RESPONSE_STATUSES } from '../types'
import { useDb } from '../data/store'
import { deleteLead, remove, saveLead, setLeadStatus, setTouchpointStatus } from '../data/actions'
import { invoiceStatus } from '../lib/logic'
import { addDays, fmtDate, fmtDateTime, fmtUsd, relDay, todayStr } from '../lib/utils'
import { Badge, Button, confirmAsk, CopyButton, Empty, ExtLink, Field, Modal, Segmented, Select, TierBadge } from './ui'
import { TouchpointForm } from './TouchpointForm'
import { confirmIfDuplicate, DuplicateWarning, LeadFields, validateLead } from './LeadForm'
import { toast } from './toast'
import { goTo, setUi } from './uiStore'

type Tab = 'timeline' | 'profile' | 'research' | 'links'

const RESEARCH: { key: keyof ResearchNote; label: string }[] = [
  { key: 'topVideos', label: '3 video nổi tiếng nhất' },
  { key: 'latestVideos', label: '3 video mới nhất' },
  { key: 'oldestVideos', label: '3 video cũ nhất' },
  { key: 'strengths', label: 'Điểm mạnh thực tế đã xem' },
  { key: 'problem', label: '1 vấn đề / cơ hội hậu kỳ quan sát được' },
  { key: 'monetization', label: 'Cách họ kiếm tiền' },
  { key: 'timestamps', label: 'Timestamp gợi ý' },
]

export function LeadDrawer({ id }: { id: string }) {
  const db = useDb()
  const lead = db.leads.find((l) => l.id === id)
  const [tab, setTab] = useState<Tab>('timeline')
  const close = () => setUi({ leadId: null })
  if (!lead) return null

  const touches = db.touchpoints.filter((t) => t.leadId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const due = lead.nextFollowupDate

  return (
    <Modal side title={<span className="flex items-center gap-2">{lead.name} <TierBadge tier={lead.tier} score={lead.scoreTotal} /></span>} onClose={close}>
      <div className="mb-4 space-y-3">
        <p className="text-[13px] text-muted">
          {[lead.companyOrChannel, lead.handle, lead.primaryPlatform, lead.niche].filter(Boolean).join(' · ')} {lead.url && <ExtLink url={lead.url}>Mở profile</ExtLink>}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Trạng thái">
            <Select value={lead.status} onChange={(v) => setLeadStatus(id, v)} options={LEAD_STATUSES.map((s) => ({ value: s.id, label: s.label }))} />
          </Field>
          <Field label="Follow-up tiếp theo" hint={due ? <span className={due <= todayStr() ? 'text-bad' : ''}>{relDay(due)}</span> : 'Chưa đặt nhắc'}>
            <input type="date" className="field" value={due ?? ''} onChange={(e) => saveLead({ ...lead, nextFollowupDate: e.target.value || null })} />
          </Field>
        </div>
        <Segmented<Tab> value={tab} onChange={setTab} options={[{ value: 'timeline', label: `Lịch sử (${touches.length})` }, { value: 'profile', label: 'Hồ sơ & điểm' }, { value: 'research', label: "Nghiên cứu 7'" }, { value: 'links', label: 'Dự án & tiền' }]} />
      </div>

      {tab === 'timeline' && <Timeline lead={lead} />}
      {tab === 'profile' && <Profile key={lead.id} lead={lead} />}
      {tab === 'research' && <Research lead={lead} />}
      {tab === 'links' && <Links lead={lead} />}

      <div className="mt-6 flex justify-end border-t border-line pt-3">
        <Button
          variant="danger"
          small
          onClick={async () => {
            if (!(await confirmAsk(`Xóa "${lead.name}" cùng toàn bộ lịch sử chạm, dự án, hóa đơn và thỏa thuận liên quan? Không thể hoàn tác.`))) return
            close()
            deleteLead(id)
            toast('Đã xóa lead')
          }}
        >
          <Trash2 size={13} /> Xóa lead
        </Button>
      </div>
    </Modal>
  )
}

function Timeline({ lead }: { lead: Lead }) {
  const db = useDb()
  const [adding, setAdding] = useState(false)
  const touches = db.touchpoints.filter((t) => t.leadId === lead.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <div className="space-y-3">
      {adding ? (
        <div className="rounded-lg border border-line-strong p-3">
          <TouchpointForm lead={lead} onDone={() => setAdding(false)} onCancel={() => setAdding(false)} />
        </div>
      ) : (
        <Button variant="primary" onClick={() => setAdding(true)}><Plus size={14} /> Ghi lần chạm</Button>
      )}
      {!touches.length && !adding && <Empty text="Chưa có lần chạm nào. Ghi lại comment hoặc DM đầu tiên." />}
      <ol className="ml-1.5 border-l border-line">
        {touches.map((t) => (
          <li key={t.id} className="relative pb-4 pl-4">
            <span className={`absolute top-1.5 -left-[4.5px] size-2 rounded-full ${t.responseStatus === 'Đã trả lời' ? 'bg-good' : 'bg-line-strong'}`} />
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="num text-muted">{fmtDateTime(t.createdAt)}</span>
              <Badge>{t.platform}</Badge>
              <Badge tone="accent">{t.type}</Badge>
              {t.url && <ExtLink url={t.url}>Bài gốc</ExtLink>}
            </div>
            <p className="mt-1.5 rounded-md border border-line bg-bg p-2.5 text-[13px] whitespace-pre-wrap break-words">{t.content}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Select aria-label="Trạng thái lần chạm" className="!w-auto !py-1 text-xs" value={t.responseStatus} onChange={(v) => setTouchpointStatus(t.id, v)} options={RESPONSE_STATUSES} />
              <CopyButton text={t.content} />
              {t.scriptId && <span className="text-xs text-muted">Mẫu: {db.scripts.find((s) => s.id === t.scriptId)?.title ?? 'đã xóa'}</span>}
              <Button small variant="ghost" aria-label="Xóa lần chạm" onClick={async () => (await confirmAsk('Xóa lần chạm này?')) && remove('touchpoints', t.id)}>
                <Trash2 size={13} />
              </Button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Profile({ lead }: { lead: Lead }) {
  const db = useDb()
  const [draft, setDraft] = useState(lead)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = async () => {
    const e = validateLead(draft)
    setErrors(e)
    if (Object.keys(e).length) return
    const changedIdentity = (['name', 'handle', 'email', 'url'] as const).some((k) => draft[k] !== lead[k])
    if (changedIdentity && !(await confirmIfDuplicate(draft, db.leads))) return
    const { name, companyOrChannel, handle, email, url, primaryPlatform, source, niche, followupCadence, scoreBreakdown, notes } = draft
    saveLead({ ...lead, name: name.trim(), companyOrChannel, handle, email: email.trim(), url, primaryPlatform, source, niche, followupCadence, scoreBreakdown, notes })
    toast('Đã lưu hồ sơ')
  }
  return (
    <div className="space-y-3">
      <DuplicateWarning input={draft} />
      <LeadFields lead={draft} set={(p) => setDraft((d) => ({ ...d, ...p }))} errors={errors} />
      <div className="flex justify-end"><Button variant="primary" onClick={save}>Lưu thay đổi</Button></div>
    </div>
  )
}

function Research({ lead }: { lead: Lead }) {
  const [until, setUntil] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const left = until ? Math.max(0, Math.round((until - now) / 1000)) : 420
  const start = () => {
    const end = Date.now() + 420000
    setUntil(end)
    setNow(Date.now())
    const h = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= end) {
        clearInterval(h)
        toast('Hết 7 phút nghiên cứu. Gửi outreach thôi.', 'info')
      }
    }, 500)
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-md border border-line p-2.5">
        <span className="num text-lg">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</span>
        <Button small onClick={start} disabled={!!until && left > 0}><Timer size={13} /> {until && left > 0 ? 'Đang đếm' : 'Bắt đầu 7 phút'}</Button>
      </div>
      {RESEARCH.map((f) => (
        <Field key={f.key} label={f.label}>
          <textarea
            className="field"
            rows={2}
            value={lead.researchNote[f.key]}
            onChange={(e) => saveLead({ ...lead, researchNote: { ...lead.researchNote, [f.key]: e.target.value }, status: lead.status === 'new' && e.target.value ? 'researched' : lead.status })}
          />
        </Field>
      ))}
      <p className="text-xs text-muted">Tự lưu khi gõ.</p>
    </div>
  )
}

function Links({ lead }: { lead: Lead }) {
  const db = useDb()
  const projects = db.projects.filter((p) => p.leadId === lead.id)
  const invoices = db.invoices.filter((i) => i.leadId === lead.id)
  const agreements = db.agreements.filter((a) => a.leadId === lead.id)
  const go = (page: 'production' | 'finance' | 'onboarding') => {
    setUi({ leadId: null })
    goTo(page)
  }
  return (
    <div className="space-y-4 text-[13px]">
      <div>
        <div className="mb-1.5 flex items-center justify-between"><h3 className="font-semibold">Dự án</h3><Button small onClick={() => go('production')}>Mở Production</Button></div>
        {projects.length ? projects.map((p) => <p key={p.id} className="border-b border-line py-1.5">{p.title} <Badge>{p.stage}</Badge> <span className="text-muted">hạn {fmtDate(p.dueDate)}</span></p>) : <p className="text-muted">Chưa có dự án.</p>}
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between"><h3 className="font-semibold">Hóa đơn</h3><Button small onClick={() => go('finance')}>Mở Tài chính</Button></div>
        {invoices.length ? invoices.map((i) => <p key={i.id} className="border-b border-line py-1.5"><span className="num">{i.invoiceNumber} · {fmtUsd(i.amountUsd)}</span> <Badge tone={invoiceStatus(i) === 'overdue' ? 'bad' : 'neutral'}>{INVOICE_STATUS_LABEL[invoiceStatus(i)]}</Badge></p>) : <p className="text-muted">Chưa có hóa đơn.</p>}
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between"><h3 className="font-semibold">Thỏa thuận đã lưu</h3><Button small onClick={() => go('onboarding')}>Mở Onboarding</Button></div>
        {agreements.length ? agreements.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-2 border-b border-line py-1.5">
            <span className="num">{fmtDateTime(a.createdAt)}</span>
            <CopyButton text={a.textEn} label="Copy EN" />
            <CopyButton text={a.textVi} label="Copy VI" />
            <Button small variant="ghost" aria-label="Xóa thỏa thuận" onClick={async () => (await confirmAsk('Xóa thỏa thuận này?')) && remove('agreements', a.id)}><Trash2 size={13} /></Button>
          </div>
        )) : <p className="text-muted">Chưa lưu thỏa thuận nào.</p>}
      </div>
    </div>
  )
}

/** Dời nhắc follow-up nhanh từ danh sách */
export function snooze(lead: Lead, days: number) {
  saveLead({ ...lead, nextFollowupDate: addDays(todayStr(), days) })
  toast(`Dời nhắc ${days} ngày`, 'info')
}
