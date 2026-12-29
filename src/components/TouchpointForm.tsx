import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { Lead, Platform, ResponseStatus, TouchType } from '../types'
import { PLATFORMS, RESPONSE_STATUSES, TOUCH_TYPES, CADENCE_LABEL } from '../types'
import { useDb } from '../data/store'
import { logTouchpoint } from '../data/actions'
import { chainCount, newDmsToday, stopsFollowup, suggestFollowup } from '../lib/logic'
import { fmtDate } from '../lib/utils'
import { Button, Field, Select } from './ui'
import { toast } from './toast'
import type { TouchPreset } from './uiStore'

export function TouchpointForm({ lead, preset, onDone, onCancel }: { lead: Lead; preset?: TouchPreset; onDone: () => void; onCancel?: () => void }) {
  const db = useDb()
  const [platform, setPlatform] = useState<Platform>(preset?.platform ?? lead.primaryPlatform)
  const [type, setType] = useState<TouchType>(preset?.type ?? (db.touchpoints.some((t) => t.leadId === lead.id) ? 'Follow-up' : 'Comment kết nối'))
  const [url, setUrl] = useState('')
  const [content, setContent] = useState(preset?.content ?? '')
  const [status, setStatus] = useState<ResponseStatus>('Đã gửi')
  const [scriptId, setScriptId] = useState(preset?.scriptId ?? '')
  const [mode, setMode] = useState<'auto' | 'custom' | 'none'>('auto')
  const [custom, setCustom] = useState('')
  const [error, setError] = useState('')

  const sends = chainCount(lead.id, db.touchpoints) + 1
  const suggestion = status === 'Đã trả lời' || stopsFollowup(lead.status) ? null : suggestFollowup(lead.followupCadence, sends)

  const last = db.touchpoints.filter((t) => t.leadId === lead.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const hoursSince = last ? (Date.now() - new Date(last.createdAt).getTime()) / 3600000 : Infinity
  const account = db.socialAccounts.find((a) => a.platform === platform)
  const warnings: string[] = []
  if (hoursSince < 24) warnings.push(`Bạn mới chạm khách này ${hoursSince < 1 ? 'chưa đầy 1 giờ' : `${Math.floor(hoursSince)} giờ`} trước (${last.type}, ${last.platform}). Cân nhắc trước khi gửi tiếp.`)
  if (type === 'Cold DM') {
    const onPlatform = newDmsToday(db.touchpoints, platform)
    if (account && onPlatform >= account.dailyDmLimit) warnings.push(`Đã đủ ${onPlatform}/${account.dailyDmLimit} DM mới trên ${platform} hôm nay. Gửi thêm dễ bị hạn chế tài khoản.`)
    const total = newDmsToday(db.touchpoints)
    if (total >= db.settings.dailyDmCap) warnings.push(`Đã đạt giới hạn chung ${total}/${db.settings.dailyDmCap} DM mới hôm nay.`)
  }

  const submit = () => {
    if (!content.trim()) return setError('Ghi lại nội dung đã gửi để lần sau không nhắn trùng')
    const next = mode === 'auto' ? undefined : mode === 'none' ? null : custom || null
    if (mode === 'custom' && !custom) return setError('Chọn ngày nhắc hoặc đổi chế độ')
    logTouchpoint({ leadId: lead.id, platform, type, url: url.trim(), content: content.trim(), responseStatus: status, scriptId: scriptId || undefined }, next)
    toast(`Đã lưu lần chạm với ${lead.name}`)
    onDone()
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && submit()}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nền tảng">
          <Select value={platform} onChange={setPlatform} options={PLATFORMS.filter((p) => p !== 'TikTok')} />
        </Field>
        <Field label="Loại chạm">
          <Select value={type} onChange={setType} options={TOUCH_TYPES} />
        </Field>
      </div>
      <Field label="Link bài viết / comment gốc">
        <input className="field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." inputMode="url" />
      </Field>
      <Field label="Nội dung thực tế đã gửi *" error={error}>
        <textarea className="field" rows={4} value={content} onChange={(e) => { setContent(e.target.value); setError('') }} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Trạng thái">
          <Select value={status} onChange={setStatus} options={RESPONSE_STATUSES} />
        </Field>
        <Field label="Mẫu kịch bản đã dùng">
          <Select value={scriptId} onChange={setScriptId} options={[{ value: '', label: 'Không dùng mẫu' }, ...db.scripts.map((s) => ({ value: s.id, label: s.title }))]} />
        </Field>
      </div>
      <div className="rounded-md border border-line p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nhắc follow-up">
            <Select value={mode} onChange={setMode} options={[{ value: 'auto', label: 'Tự gợi ý' }, { value: 'custom', label: 'Tự chọn ngày' }, { value: 'none', label: 'Không nhắc' }]} />
          </Field>
          {mode === 'custom' && (
            <Field label="Ngày nhắc">
              <input type="date" className="field" value={custom} onChange={(e) => setCustom(e.target.value)} />
            </Field>
          )}
        </div>
        {mode === 'auto' && (
          <p className="mt-2 text-xs text-muted">
            {suggestion ? (
              <>Lần gửi thứ {sends}. Nhắc lại vào <span className="num text-ink">{fmtDate(suggestion)}</span>. {CADENCE_LABEL[lead.followupCadence]}</>
            ) : status === 'Đã trả lời' || stopsFollowup(lead.status) ? (
              'Khách đã phản hồi hoặc hồ sơ đã đóng chuỗi, không tự nhắc.'
            ) : (
              'Đây là mốc cuối của chuỗi, sẽ dừng nhắc sau tin này.'
            )}
          </p>
        )}
      </div>
      {warnings.map((w) => (
        <p key={w} className="flex gap-2 rounded-md border border-warn/40 bg-warn/10 p-2 text-xs text-warn">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {w}
        </p>
      ))}
      <div className="flex justify-end gap-2">
        {onCancel && <Button onClick={onCancel}>Hủy</Button>}
        <Button variant="primary" type="submit">Lưu lần chạm</Button>
      </div>
    </form>
  )
}
