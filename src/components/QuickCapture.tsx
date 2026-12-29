import { useState } from 'react'
import type { Lead, Platform, TouchType } from '../types'
import { PLATFORMS, TOUCH_TYPES } from '../types'
import { useDb } from '../data/store'
import { logTouchpoint, saveLead } from '../data/actions'
import { newLead } from '../data/migrate'
import { findDuplicates } from '../lib/logic'
import { Button, Field, Modal, Select } from './ui'
import { DuplicateWarning } from './LeadForm'
import { toast } from './toast'
import { openLead } from './uiStore'

const HOSTS: [RegExp, Platform][] = [
  [/upwork\.com/, 'Upwork'], [/linkedin\.com|lnkd\.in/, 'LinkedIn'], [/facebook\.com|fb\.(com|watch)/, 'Facebook'], [/instagram\.com/, 'Instagram'],
  [/(^|\/|\.)(x|twitter)\.com/, 'X'], [/youtube\.com|youtu\.be/, 'YouTube'], [/reddit\.com|redd\.it/, 'Reddit'], [/wa\.me|whatsapp/, 'WhatsApp'], [/discord\.(gg|com)/, 'Discord'], [/tiktok\.com/, 'TikTok'],
]

/** Đoán handle từ link profile, không đoán từ link bài viết */
function handleFromUrl(url: string): string {
  const m = url.match(/(?:instagram\.com|x\.com|twitter\.com|tiktok\.com|youtube\.com)\/(@?[\w.-]+)\/?(?:\?.*)?$/i)
  if (!m || /^(watch|p|reel|status|shorts|home|explore)$/i.test(m[1])) return ''
  return m[1].startsWith('@') ? m[1] : `@${m[1]}`
}

export function QuickCapture({ onClose }: { onClose: () => void }) {
  const db = useDb()
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [platform, setPlatform] = useState<Platform>('Facebook')
  const [type, setType] = useState<TouchType | ''>('Comment kết nối')
  const [content, setContent] = useState('')
  const [targetId, setTargetId] = useState('')
  const [error, setError] = useState('')
  const target = db.leads.find((l) => l.id === targetId)

  const onUrl = (v: string) => {
    setUrl(v)
    const hit = HOSTS.find(([re]) => re.test(v.toLowerCase()))
    if (hit) setPlatform(hit[1])
  }

  const save = () => {
    if (!target && !name.trim()) return setError('Cần tên khách')
    if (type && !content.trim()) return setError('Dán nội dung đã comment/DM, hoặc chọn "Chưa chạm"')
    let lead: Lead | undefined = target
    if (!lead) {
      const handle = handleFromUrl(url)
      const dup = findDuplicates({ name, handle, url }, db.leads)[0]
      if (dup) return setError(`Trùng với "${dup.lead.name}". Bấm "Ghi vào hồ sơ này" ở trên.`)
      lead = newLead({ name: name.trim(), url: url.trim(), handle, primaryPlatform: platform, source: platform, niche: 'Khác', followupCadence: db.settings.defaultCadence })
      saveLead(lead)
    }
    if (type) logTouchpoint({ leadId: lead.id, platform: platform === 'TikTok' ? 'Instagram' : platform, type, url: url.trim(), content: content.trim() })
    toast(target ? `Đã ghi thêm vào ${lead.name}` : `Đã lưu ${lead.name}`)
    onClose()
  }

  return (
    <Modal
      title="Quick Capture"
      onClose={onClose}
      footer={<><span className="mr-auto hidden self-center text-xs text-muted sm:block">Ctrl/⌘ + Enter để lưu</span><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu</Button></>}
    >
      <div className="space-y-3" onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && save()}>
        {target ? (
          <div className="flex items-center justify-between gap-2 rounded-md border border-accent/50 bg-accent/10 p-2.5 text-[13px]">
            <span className="min-w-0 truncate">Ghi vào hồ sơ: <b>{target.name}</b></span>
            <span className="flex gap-1">
              <Button small onClick={() => openLead(target.id)}>Xem</Button>
              <Button small onClick={() => setTargetId('')}>Bỏ chọn</Button>
            </span>
          </div>
        ) : (
          <>
            <Field label="Tên khách / kênh">
              <input className="field" autoFocus value={name} onChange={(e) => { setName(e.target.value); setError('') }} list="qc-leads" />
              <datalist id="qc-leads">{db.leads.map((l) => <option key={l.id} value={l.name} />)}</datalist>
            </Field>
            <DuplicateWarning input={{ name, url, handle: handleFromUrl(url) }} action="Ghi vào hồ sơ này" onPick={(l) => { setTargetId(l.id); if (!url) setPlatform(l.primaryPlatform); setError('') }} />
          </>
        )}
        <Field label="Link bài viết / kênh">
          <input className="field" inputMode="url" value={url} onChange={(e) => onUrl(e.target.value)} placeholder="Dán link, nền tảng tự nhận" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nền tảng"><Select value={platform} onChange={setPlatform} options={PLATFORMS} /></Field>
          <Field label="Vừa làm gì">
            <Select<TouchType | ''> value={type} onChange={setType} options={[{ value: '', label: 'Chưa chạm, chỉ lưu' }, ...TOUCH_TYPES.map((t) => ({ value: t, label: t }))]} />
          </Field>
        </div>
        {type && (
          <Field label="Nội dung vừa comment / DM">
            <textarea className="field" rows={3} value={content} onChange={(e) => { setContent(e.target.value); setError('') }} />
          </Field>
        )}
        {error && <p className="text-xs text-bad" role="alert">{error}</p>}
      </div>
    </Modal>
  )
}
