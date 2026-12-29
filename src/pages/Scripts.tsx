import { useState } from 'react'
import { Pencil, Plus, Send, Trash2 } from 'lucide-react'
import type { LabelType, Platform, ScriptCategory, ScriptTemplate, TouchType } from '../types'
import { NICHES, PLATFORMS, SCRIPT_CATEGORIES } from '../types'
import { useDb } from '../data/store'
import { remove, upsert } from '../data/actions'
import { fillTemplate, VARIABLES } from '../data/scripts'
import { pct, uid } from '../lib/utils'
import { Badge, Button, Card, confirmAsk, CopyButton, Empty, Field, Modal, PageHeader, Segmented, Select } from '../components/ui'
import { toast } from '../components/toast'
import { setUi, setVars, useVars } from '../components/uiStore'

const LABEL: Record<LabelType, string> = { connect: 'Kết nối', overflow: 'Mở cơ hội', single: '' }

function touchTypeOf(s: ScriptTemplate): TouchType {
  if (s.category === 'comment') return s.labelType === 'overflow' ? 'Comment overflow' : 'Comment kết nối'
  if (s.category === 'warm') return /story/i.test(s.title) ? 'Story Reply' : 'Cold DM'
  if (s.category === 'cold') return /email/i.test(s.channel) ? 'Cold Email' : 'Cold DM'
  if (s.category === 'upwork') return 'Upwork Proposal'
  return 'Follow-up'
}

export function Scripts() {
  const db = useDb()
  const vars = useVars()
  const [category, setCategory] = useState<ScriptCategory>('comment')
  const [niche, setNiche] = useState('')
  const [q, setQ] = useState('')
  const [leadId, setLeadId] = useState('')
  const [editing, setEditing] = useState<ScriptTemplate | null>(null)

  const list = db.scripts.filter((s) => (q.trim() ? `${s.title} ${s.englishBody} ${s.channel} ${s.vietnameseNote}`.toLowerCase().includes(q.toLowerCase()) : s.category === category) && (!niche || !s.nicheTag || s.nicheTag === niche))

  const pickLead = (id: string) => {
    setLeadId(id)
    const l = db.leads.find((x) => x.id === id)
    if (!l) return
    setVars({
      ...vars,
      name: l.name.replace(/^\[Mẫu\]\s*/, '').split(' ')[0],
      channel: l.companyOrChannel,
      platform: l.primaryPlatform,
      niche: l.niche === 'Khác' ? '' : l.niche,
      // Ghi chú nghiên cứu thường bằng tiếng Việt, nên 3 ô nội dung phải tự viết tiếng Anh
      video_detail: '', praise: '', problem: '',
    })
  }

  const push = (s: ScriptTemplate) => {
    if (!leadId) return toast('Chọn lead ở thanh biến trước', 'bad')
    const ch = PLATFORMS.find((p) => p === s.channel)
    setUi({ touch: { leadId, content: fillTemplate(s.englishBody, vars), scriptId: s.id, type: touchTypeOf(s), platform: ch as Platform | undefined } })
  }

  const blank: ScriptTemplate = { id: '', title: '', category, channel: 'Email', nicheTag: '', labelType: 'single', englishBody: '', vietnameseNote: '', usageCount: 0, replyCount: 0 }

  return (
    <>
      <PageHeader title="Kịch bản & Proposal" sub="Mẫu tiếng Anh, nói như người thật. Điền biến một lần, mọi mẫu cập nhật theo." actions={<Button variant="primary" onClick={() => setEditing(blank)}><Plus size={14} /> Thêm mẫu</Button>} />
      <Card title="Biến điền trực tiếp" className="mb-4" actions={<Button small variant="ghost" onClick={() => { setVars({}); setLeadId('') }}>Xóa biến</Button>}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Gắn với Lead (để đẩy vào lịch sử)">
            <Select value={leadId} onChange={pickLead} options={[{ value: '', label: 'Chưa chọn' }, ...db.leads.map((l) => ({ value: l.id, label: l.name }))]} />
          </Field>
          {VARIABLES.map((v) => (
            <Field key={v.key} label={v.label}>
              <input className="field" value={vars[v.key] ?? ''} placeholder={v.fallback} onChange={(e) => setVars({ ...vars, [v.key]: e.target.value })} />
            </Field>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Ô để trống sẽ dùng chữ mờ làm ví dụ. Hãy thay bằng điều bạn thật sự đã xem trước khi gửi.</p>
      </Card>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented value={category} onChange={(c) => { setCategory(c); setQ('') }} options={SCRIPT_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} />
        <Select aria-label="Lọc ngách" className="!w-auto" value={niche} onChange={setNiche} options={[{ value: '', label: 'Mọi ngách' }, ...NICHES.map((n) => ({ value: n, label: n }))]} />
        <input className="field !w-56" placeholder="Tìm trong mọi mẫu..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {!list.length && <Empty text="Không có mẫu nào khớp." action={<Button onClick={() => setEditing(blank)}>Thêm mẫu</Button>} />}
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((s) => {
          const text = fillTemplate(s.englishBody, vars)
          return (
            <Card key={s.id} title={s.title} actions={<><Badge>{s.channel}</Badge>{LABEL[s.labelType] && <Badge tone={s.labelType === 'connect' ? 'good' : 'accent'}>{LABEL[s.labelType]}</Badge>}{s.nicheTag && <Badge>{s.nicheTag}</Badge>}</>} className="flex flex-col">
              {s.vietnameseNote && <p className="mb-2 text-xs text-muted">{s.vietnameseNote}</p>}
              <p className="rounded-md border border-line bg-bg p-3 text-[13px] whitespace-pre-wrap" lang="en">{text}</p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <CopyButton text={text} variant="primary" />
                <Button small onClick={() => push(s)}><Send size={12} /> Đẩy vào Touchpoint</Button>
                <Button small variant="ghost" aria-label="Sửa mẫu" onClick={() => setEditing(s)}><Pencil size={13} /></Button>
                <Button small variant="ghost" aria-label="Xóa mẫu" onClick={async () => (await confirmAsk(`Xóa mẫu "${s.title}"? Lịch sử chạm vẫn được giữ.`)) && remove('scripts', s.id)}><Trash2 size={13} /></Button>
                <span className="num ml-auto text-xs text-muted">{s.usageCount ? `Reply ${pct(s.replyCount, s.usageCount)}% (${s.replyCount}/${s.usageCount})` : 'Chưa dùng'}</span>
              </div>
            </Card>
          )
        })}
      </div>
      {editing && <Editor initial={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function Editor({ initial, onClose }: { initial: ScriptTemplate; onClose: () => void }) {
  const [s, setS] = useState(initial)
  const [error, setError] = useState('')
  const set = (p: Partial<ScriptTemplate>) => setS((x) => ({ ...x, ...p }))
  const banned = s.englishBody.match(/\b(delve|elevate|game[- ]changer|synergy|revolutioni[sz]e|unlock|leverage|tapestry)\b|—/gi)
  const save = () => {
    if (!s.title.trim() || !s.englishBody.trim()) return setError('Cần tiêu đề và nội dung tiếng Anh')
    upsert('scripts', { ...s, id: s.id || uid('sc') })
    toast('Đã lưu mẫu')
    onClose()
  }
  return (
    <Modal title={initial.id ? 'Sửa mẫu' : 'Thêm mẫu'} onClose={onClose} wide footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu</Button></>}>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tiêu đề *"><input className="field" value={s.title} onChange={(e) => set({ title: e.target.value })} /></Field>
          <Field label="Kênh"><input className="field" value={s.channel} onChange={(e) => set({ channel: e.target.value })} /></Field>
          <Field label="Nhóm"><Select value={s.category} onChange={(v) => set({ category: v })} options={SCRIPT_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} /></Field>
          <Field label="Kiểu"><Select<LabelType> value={s.labelType} onChange={(v) => set({ labelType: v })} options={[{ value: 'single', label: 'Đơn' }, { value: 'connect', label: 'Kết nối nhẹ' }, { value: 'overflow', label: 'Mở cơ hội overflow' }]} /></Field>
          <Field label="Tag ngách"><Select value={s.nicheTag} onChange={(v) => set({ nicheTag: v })} options={[{ value: '', label: 'Dùng chung' }, ...NICHES.map((n) => ({ value: n, label: n }))]} /></Field>
        </div>
        <Field label="Nội dung tiếng Anh *" error={error} hint={`Biến: ${VARIABLES.map((v) => `{${v.key}}`).join(' ')}`}>
          <textarea className="field" rows={9} value={s.englishBody} onChange={(e) => { set({ englishBody: e.target.value }); setError('') }} />
        </Field>
        {banned && <p className="text-xs text-warn">Nghe giống AI viết, nên sửa: {[...new Set(banned)].join(', ')}</p>}
        <Field label="Ghi chú tiếng Việt"><textarea className="field" rows={2} value={s.vietnameseNote} onChange={(e) => set({ vietnameseNote: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
