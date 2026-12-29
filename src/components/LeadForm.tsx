import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { Lead, Platform, Score } from '../types'
import { CADENCE_LABEL, NICHES, PLATFORMS } from '../types'
import { useDb } from '../data/store'
import { saveLead } from '../data/actions'
import { newLead } from '../data/migrate'
import { findDuplicates, SCORE_CRITERIA, scoreLead } from '../lib/logic'
import { cx } from '../lib/utils'
import { Button, confirmAsk, Field, Modal, Select, TierBadge } from './ui'
import { toast } from './toast'
import { openLead } from './uiStore'

export function DuplicateWarning({ input, action = 'Mở hồ sơ cũ', onPick }: { input: Parameters<typeof findDuplicates>[0]; action?: string; onPick?: (lead: Lead) => void }) {
  const db = useDb()
  const hits = findDuplicates(input, db.leads)
  if (!hits.length) return null
  return (
    <div className="rounded-md border border-warn/50 bg-warn/10 p-3 text-xs" role="alert">
      <p className="mb-2 flex items-center gap-1.5 font-medium text-warn">
        <AlertTriangle size={14} /> Có thể bạn đã lưu người này rồi
      </p>
      {hits.slice(0, 3).map((h) => (
        <div key={h.lead.id} className="flex items-center justify-between gap-2 py-0.5">
          <span className="min-w-0 truncate">
            {h.lead.name} <span className="text-muted">(trùng {h.fields.join(', ')})</span>
          </span>
          <Button small onClick={() => (onPick ?? ((l) => openLead(l.id)))(h.lead)}>{action}</Button>
        </div>
      ))}
    </div>
  )
}

export function LeadFields({ lead, set, errors }: { lead: Lead; set: (patch: Partial<Lead>) => void; errors: Record<string, string> }) {
  const { scoreTotal, tier } = scoreLead(lead.scoreBreakdown)
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tên khách *" error={errors.name}>
          <input className="field" autoFocus value={lead.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Công ty / Kênh">
          <input className="field" value={lead.companyOrChannel} onChange={(e) => set({ companyOrChannel: e.target.value })} />
        </Field>
        <Field label="Handle (@)">
          <input className="field" value={lead.handle} onChange={(e) => set({ handle: e.target.value })} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input className="field" type="email" value={lead.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="Link kênh / profile" className="sm:col-span-2">
          <input className="field" inputMode="url" value={lead.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://..." />
        </Field>
        <Field label="Nền tảng chính">
          <Select<Platform> value={lead.primaryPlatform} onChange={(v) => set({ primaryPlatform: v })} options={PLATFORMS} />
        </Field>
        <Field label="Tìm thấy ở đâu (nguồn)">
          <Select<Platform> value={lead.source} onChange={(v) => set({ source: v })} options={PLATFORMS} />
        </Field>
        <Field label="Ngách">
          <Select value={lead.niche} onChange={(v) => set({ niche: v })} options={NICHES.includes(lead.niche as (typeof NICHES)[number]) ? NICHES : [...NICHES, lead.niche]} />
        </Field>
        <Field label="Chế độ follow-up">
          <Select value={lead.followupCadence} onChange={(v) => set({ followupCadence: v })} options={[{ value: 'persistent', label: CADENCE_LABEL.persistent }, { value: 'quick', label: CADENCE_LABEL.quick }]} />
        </Field>
      </div>
      <fieldset className="rounded-md border border-line p-3">
        <legend className="flex items-center gap-2 px-1 text-xs text-muted">
          Chấm điểm <TierBadge tier={tier} score={scoreTotal} />
        </legend>
        {SCORE_CRITERIA.map((c) => (
          <div key={c.key} className="flex items-center justify-between gap-3 py-1">
            <div className="min-w-0">
              <p className="text-[13px]">{c.label}</p>
              <p className="text-xs text-muted">{c.hint}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              {([0, 1, 2] as Score[]).map((v) => (
                <button key={v} type="button" aria-label={`${c.label}: ${v} điểm`} aria-pressed={lead.scoreBreakdown[c.key] === v} onClick={() => set({ scoreBreakdown: { ...lead.scoreBreakdown, [c.key]: v } })} className={cx('num size-7 rounded border text-xs', lead.scoreBreakdown[c.key] === v ? 'border-accent bg-accent/20 text-ink' : 'border-line text-muted hover:bg-hover')}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <Field label="Ghi chú">
        <textarea className="field" rows={2} value={lead.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </div>
  )
}

export function validateLead(lead: Lead) {
  const errors: Record<string, string> = {}
  if (!lead.name.trim()) errors.name = 'Cần nhập tên'
  if (lead.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email.trim())) errors.email = 'Email chưa đúng định dạng'
  return errors
}

export async function confirmIfDuplicate(lead: Lead, leads: Lead[]) {
  const hits = findDuplicates(lead, leads)
  if (!hits.length) return true
  return confirmAsk(`Trùng ${hits[0].fields.join(', ')} với "${hits[0].lead.name}". Vẫn lưu thành hồ sơ riêng?`, 'Vẫn lưu')
}

export function NewLeadModal({ onClose }: { onClose: () => void }) {
  const db = useDb()
  const [lead, setLead] = useState(() => newLead({ followupCadence: db.settings.defaultCadence }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = async () => {
    const e = validateLead(lead)
    setErrors(e)
    if (Object.keys(e).length || !(await confirmIfDuplicate(lead, db.leads))) return
    saveLead({ ...lead, name: lead.name.trim(), email: lead.email.trim() })
    toast('Đã thêm lead')
    onClose()
    openLead(lead.id)
  }
  return (
    <Modal title="Thêm lead" onClose={onClose} wide footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu lead</Button></>}>
      <div className="space-y-3">
        <DuplicateWarning input={lead} />
        <LeadFields lead={lead} set={(p) => setLead((l) => ({ ...l, ...p }))} errors={errors} />
      </div>
    </Modal>
  )
}
