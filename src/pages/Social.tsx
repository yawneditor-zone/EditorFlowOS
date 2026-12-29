import { useState } from 'react'
import { Download, Plus, Send, Sprout, Trash2 } from 'lucide-react'
import type { ContentSeed, ContentVariant, FormatId, Hook, SocialAccount, VariantStatus } from '../types'
import { FORMATS, PILLARS, PLATFORMS, VARIANT_STATUSES } from '../types'
import { useDb, getDb } from '../data/store'
import { createSeed, deleteSeed, remove, saveVariant, upsert, variantPayload } from '../data/actions'
import { AUTHORITY_VIDEOS, FOUNDATION_POSTS, type SeedPreset } from '../data/presets'
import { exportContentCsv } from '../lib/export'
import { sendWebhook, type Delivery } from '../lib/webhooks'
import { newDmsToday } from '../lib/logic'
import { addDays, cx, fmtDate, localDay, todayStr, uid, weekStart } from '../lib/utils'
import { Badge, Button, Card, confirmAsk, CopyButton, Empty, ExtLink, Field, Modal, PageHeader, Segmented, Select, type Tone } from '../components/ui'
import { toast } from '../components/toast'
import { PayloadModal } from '../components/PayloadModal'

type Tab = 'accounts' | 'matrix' | 'calendar' | 'hooks'
const STATUS_TONE: Record<VariantStatus, Tone> = { 'Ý tưởng': 'neutral', 'Soạn thảo': 'warn', 'Đang dựng': 'accent', 'Sẵn sàng đăng': 'good', 'Đã đăng': 'good' }
const formatLabel = (id: FormatId) => FORMATS.find((f) => f.id === id)?.label ?? id

function loadPreset(presets: SeedPreset[], gapDays: number) {
  const have = new Set(getDb().seeds.map((s) => s.title))
  const fresh = presets.filter((p) => !have.has(p.title))
  fresh.forEach((p, i) => {
    const id = uid('seed')
    createSeed({ id, title: p.title, angle: p.angle, hook: p.hook, pillar: p.pillar, createdAt: new Date().toISOString(), isSample: false }, p.formats)
    const first = getDb().variants.find((v) => v.seedId === id)
    if (first) upsert('variants', { ...first, scheduledDate: addDays(todayStr(), i * gapDays) })
  })
  toast(fresh.length ? `Đã nạp ${fresh.length} ý tưởng` : 'Bộ này đã được nạp rồi', fresh.length ? 'good' : 'info')
}

export function Social() {
  const db = useDb()
  const [tab, setTab] = useState<Tab>('matrix')
  const [variantId, setVariantId] = useState<string | null>(null)
  const [seedEdit, setSeedEdit] = useState<ContentSeed | null>(null)
  const [result, setResult] = useState<Delivery | null>(null)
  const variant = db.variants.find((v) => v.id === variantId)
  const blankSeed = (hook = ''): ContentSeed => ({ id: '', title: '', angle: '', hook, pillar: PILLARS[0], createdAt: new Date().toISOString(), isSample: false })

  const send = async (v: ContentVariant) => {
    const res = await sendWebhook(getDb(), 'content.ready_to_publish', variantPayload(v))
    if (res.url) toast(res.message, res.ok ? 'good' : 'bad')
    else setResult(res)
  }

  return (
    <>
      <PageHeader
        title="Social & Content"
        sub="Tạo 1 ý tưởng, đăng 5 định dạng."
        actions={
          <>
            <Button small onClick={() => loadPreset(FOUNDATION_POSTS, 2)}><Sprout size={13} /> Nạp 9 bài nền tảng</Button>
            <Button small onClick={() => loadPreset(AUTHORITY_VIDEOS, 10)}><Sprout size={13} /> Nạp 3 Video Authority/tháng</Button>
            <Button variant="primary" onClick={() => setSeedEdit(blankSeed())}><Plus size={14} /> Content Seed</Button>
          </>
        }
      />
      <div className="mb-4"><Segmented<Tab> value={tab} onChange={setTab} options={[{ value: 'accounts', label: 'Tài khoản MXH' }, { value: 'matrix', label: 'Ma trận nội dung' }, { value: 'calendar', label: 'Lịch đăng' }, { value: 'hooks', label: `Kho Hook (${db.hooks.length})` }]} /></div>

      {tab === 'accounts' && <Accounts />}

      {tab === 'matrix' && (
        !db.seeds.length ? <Empty text="Chưa có ý tưởng nào. Nạp lộ trình mẫu hoặc tạo Content Seed đầu tiên." action={<Button onClick={() => loadPreset(FOUNDATION_POSTS, 2)}>Nạp 9 bài nền tảng</Button>} /> : (
          <div className="space-y-3">
            {db.seeds.map((s) => {
              const vs = db.variants.filter((v) => v.seedId === s.id)
              return (
                <Card key={s.id} title={s.title} actions={
                  <>
                    <Badge>{s.pillar}</Badge>
                    <Button small variant="ghost" onClick={() => setSeedEdit(s)}>Sửa</Button>
                    <Button small variant="ghost" aria-label="Xóa ý tưởng" onClick={async () => (await confirmAsk(`Xóa "${s.title}" và toàn bộ biến thể?`)) && deleteSeed(s.id)}><Trash2 size={13} /></Button>
                  </>
                }>
                  <p className="text-[13px]" lang="en">“{s.hook}”</p>
                  {s.angle && <p className="mb-3 text-xs text-muted">{s.angle}</p>}
                  <div className="mt-2 grid gap-2 sm:grid-cols-3 xl:grid-cols-5">
                    {FORMATS.map((f) => {
                      const v = vs.find((x) => x.format === f.id)
                      return v ? (
                        <div key={f.id} className="rounded-md border border-line bg-raised p-2">
                          <button className="block w-full text-left" onClick={() => setVariantId(v.id)}>
                            <span className="block truncate text-xs font-medium">{f.label}</span>
                            <span className="num block text-[11px] text-muted">{v.scheduledDate ? fmtDate(v.scheduledDate) : 'Chưa lên lịch'}{v.leadsGenerated ? ` · ${v.leadsGenerated} lead` : ''}</span>
                          </button>
                          <Select aria-label={`Trạng thái ${f.label}`} className="mt-1.5 !py-0.5 text-xs" value={v.status} onChange={(status) => saveVariant({ ...v, status })} options={VARIANT_STATUSES} />
                        </div>
                      ) : (
                        <button key={f.id} className="rounded-md border border-dashed border-line p-2 text-xs text-muted hover:border-line-strong hover:text-ink" onClick={() => upsertNew(s.id, f.id)}>
                          + {f.label}
                        </button>
                      )
                    })}
                  </div>
                </Card>
              )
            })}
          </div>
        )
      )}

      {tab === 'calendar' && <Calendar onOpen={setVariantId} onSend={send} />}
      {tab === 'hooks' && <Hooks onUse={(h) => setSeedEdit(blankSeed(h))} />}

      {variant && <VariantModal key={variant.id} variant={variant} onClose={() => setVariantId(null)} onSend={send} />}
      {seedEdit && <SeedModal initial={seedEdit} onClose={() => setSeedEdit(null)} />}
      {result && <PayloadModal result={result} onClose={() => setResult(null)} />}
    </>
  )
}

function upsertNew(seedId: string, format: FormatId) {
  const platform = FORMATS.find((f) => f.id === format)!.platform
  upsert('variants', { id: uid('var'), seedId, format, platform, status: 'Ý tưởng', draftContent: '', scheduledDate: null, publishedUrl: '', publishedAt: null, leadsGenerated: 0 })
}

function Accounts() {
  const db = useDb()
  const since = weekStart()
  const bio = { todo: 'Chưa tối ưu', doing: 'Đang sửa', done: 'Đã tối ưu' }
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {db.socialAccounts.map((a) => {
        const posted = db.variants.filter((v) => v.platform === a.platform && v.status === 'Đã đăng' && v.publishedAt && v.publishedAt >= since).length
        const dms = newDmsToday(db.touchpoints, a.platform)
        const set = (p: Partial<SocialAccount>) => upsert('socialAccounts', { ...a, ...p })
        const num = (v: string) => Math.max(0, Math.floor(Number(v)) || 0)
        return (
          <Card key={a.id} title={a.platform} actions={<Badge tone={a.bioStatus === 'done' ? 'good' : a.bioStatus === 'doing' ? 'warn' : 'neutral'}>{bio[a.bioStatus]}</Badge>}>
            <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-md border border-line p-2"><p className="text-muted">Bài tuần này</p><p className={cx('num text-lg', a.weeklyTargetPosts > 0 && posted >= a.weeklyTargetPosts && 'text-good')}>{posted}/{a.weeklyTargetPosts}</p></div>
              <div className="rounded-md border border-line p-2"><p className="text-muted">DM mới hôm nay</p><p className={cx('num text-lg', dms >= a.dailyDmLimit && a.dailyDmLimit > 0 && 'text-bad')}>{dms}/{a.dailyDmLimit}</p></div>
            </div>
            <div className="space-y-2">
              <Field label="Handle / tên hiển thị"><input className="field" value={a.handle} onChange={(e) => set({ handle: e.target.value })} /></Field>
              <Field label="Link profile" hint={a.profileUrl ? <ExtLink url={a.profileUrl}>Mở profile</ExtLink> : undefined}><input className="field" value={a.profileUrl} placeholder="https://..." onChange={(e) => set({ profileUrl: e.target.value })} /></Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Bio / Featured"><Select value={a.bioStatus} onChange={(v) => set({ bioStatus: v })} options={[{ value: 'todo', label: bio.todo }, { value: 'doing', label: bio.doing }, { value: 'done', label: bio.done }]} /></Field>
                <Field label="Bài/tuần"><input type="number" min={0} className="field num" value={a.weeklyTargetPosts} onChange={(e) => set({ weeklyTargetPosts: num(e.target.value) })} /></Field>
                <Field label="DM/ngày"><input type="number" min={0} className="field num" value={a.dailyDmLimit} onChange={(e) => set({ dailyDmLimit: num(e.target.value) })} /></Field>
              </div>
              <Field label="Ghi chú"><textarea className="field" rows={2} value={a.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
            </div>
          </Card>
        )
      })}
    </div>
  )
}

function Calendar({ onOpen, onSend }: { onOpen: (id: string) => void; onSend: (v: ContentVariant) => void }) {
  const db = useDb()
  const rows = db.variants.filter((v) => v.scheduledDate || v.status === 'Sẵn sàng đăng' || v.publishedAt).sort((a, b) => (a.scheduledDate ?? '9999').localeCompare(b.scheduledDate ?? '9999'))
  const ready = db.variants.filter((v) => v.status === 'Sẵn sàng đăng')
  return (
    <Card title="Lịch đăng" actions={
      <>
        <Button small onClick={() => exportContentCsv(db)}><Download size={13} /> Xuất CSV lịch đăng</Button>
        <Button small disabled={!ready.length} onClick={() => ready.forEach(onSend)}><Send size={13} /> Gửi Webhook n8n ({ready.length} bài sẵn sàng)</Button>
      </>
    }>
      {!rows.length ? <Empty text="Chưa có bài nào được lên lịch. Mở một biến thể và chọn ngày." /> : (
        <ul className="divide-y divide-line">
          {rows.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-2 py-2 text-[13px]">
              <span className={cx('num w-24 text-xs', v.scheduledDate && v.scheduledDate < todayStr() && v.status !== 'Đã đăng' ? 'text-bad' : 'text-muted')}>{fmtDate(v.scheduledDate ?? (v.publishedAt ? localDay(v.publishedAt) : null))}</span>
              <button className="min-w-0 flex-1 basis-48 truncate text-left hover:underline" onClick={() => onOpen(v.id)}>{db.seeds.find((s) => s.id === v.seedId)?.title}</button>
              <Badge>{v.platform}</Badge>
              <Badge tone={STATUS_TONE[v.status]}>{v.status}</Badge>
              {v.publishedUrl && <ExtLink url={v.publishedUrl}>Bài đã đăng</ExtLink>}
              <Button small onClick={() => onSend(v)}><Send size={12} /> n8n</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function VariantModal({ variant, onClose, onSend }: { variant: ContentVariant; onClose: () => void; onSend: (v: ContentVariant) => void }) {
  const db = useDb()
  const seed = db.seeds.find((s) => s.id === variant.seedId)
  const [v, setV] = useState(variant)
  const set = (p: Partial<ContentVariant>) => setV((x) => ({ ...x, ...p }))
  return (
    <Modal title={`${formatLabel(v.format)}: ${seed?.title ?? ''}`} onClose={onClose} wide footer={
      <>
        <Button variant="danger" className="mr-auto" onClick={async () => { if (await confirmAsk('Xóa biến thể này?')) { remove('variants', v.id); onClose() } }}><Trash2 size={13} /> Xóa</Button>
        <Button onClick={() => onSend(v)}><Send size={13} /> Gửi Webhook n8n</Button>
        <CopyButton text={v.draftContent || seed?.hook || ''} label="Copy nội dung" />
        <Button variant="primary" onClick={() => { saveVariant(v); toast('Đã lưu'); onClose() }}>Lưu</Button>
      </>
    }>
      <div className="space-y-3">
        <p className="rounded-md border border-line bg-bg p-2.5 text-[13px]" lang="en">Hook: {seed?.hook}</p>
        <Field label="Nội dung / kịch bản"><textarea className="field" rows={8} value={v.draftContent} onChange={(e) => set({ draftContent: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Nền tảng"><Select value={v.platform} onChange={(platform) => set({ platform })} options={PLATFORMS} /></Field>
          <Field label="Trạng thái"><Select value={v.status} onChange={(status) => set({ status })} options={VARIANT_STATUSES} /></Field>
          <Field label="Ngày lên lịch"><input type="date" className="field" value={v.scheduledDate ?? ''} onChange={(e) => set({ scheduledDate: e.target.value || null })} /></Field>
          <Field label="Link bài đã đăng" className="sm:col-span-2"><input className="field" value={v.publishedUrl} placeholder="https://..." onChange={(e) => set({ publishedUrl: e.target.value })} /></Field>
          <Field label="Số lead kéo về"><input type="number" min={0} className="field num" value={v.leadsGenerated} onChange={(e) => set({ leadsGenerated: Math.max(0, Math.floor(Number(e.target.value)) || 0) })} /></Field>
        </div>
      </div>
    </Modal>
  )
}

function SeedModal({ initial, onClose }: { initial: ContentSeed; onClose: () => void }) {
  const [s, setS] = useState(initial)
  const [formats, setFormats] = useState<string[]>(FORMATS.map((f) => f.id))
  const [error, setError] = useState('')
  const set = (p: Partial<ContentSeed>) => setS((x) => ({ ...x, ...p }))
  const save = () => {
    if (!s.title.trim()) return setError('Cần tên ý tưởng')
    if (initial.id) upsert('seeds', s)
    else createSeed({ ...s, id: uid('seed') }, formats)
    toast(initial.id ? 'Đã lưu' : `Đã tạo ý tưởng và ${formats.length} biến thể`)
    onClose()
  }
  return (
    <Modal title={initial.id ? 'Sửa Content Seed' : 'Content Seed mới'} onClose={onClose} footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu</Button></>}>
      <div className="space-y-3">
        <Field label="Ý tưởng gốc *" error={error}><input className="field" autoFocus value={s.title} onChange={(e) => { set({ title: e.target.value }); setError('') }} placeholder="Vd: lỗi cắt tiếng podcast" /></Field>
        <Field label="Góc khai thác"><input className="field" value={s.angle} onChange={(e) => set({ angle: e.target.value })} /></Field>
        <Field label="Hook (tiếng Anh)"><textarea className="field" rows={2} value={s.hook} onChange={(e) => set({ hook: e.target.value })} /></Field>
        <Field label="Trụ nội dung"><Select value={s.pillar} onChange={(pillar) => set({ pillar })} options={PILLARS} /></Field>
        {!initial.id && (
          <fieldset className="space-y-1 text-[13px]">
            <legend className="mb-1 text-xs text-muted">Tạo biến thể</legend>
            {FORMATS.map((f) => (
              <label key={f.id} className="flex items-center gap-2"><input type="checkbox" checked={formats.includes(f.id)} onChange={(e) => setFormats(e.target.checked ? [...formats, f.id] : formats.filter((x) => x !== f.id))} /> {f.label}</label>
            ))}
          </fieldset>
        )}
      </div>
    </Modal>
  )
}

function Hooks({ onUse }: { onUse: (hook: string) => void }) {
  const db = useDb()
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [editing, setEditing] = useState<Hook | null>(null)
  const save = () => {
    if (!text.trim()) return toast('Nhập câu mở đầu trước', 'bad')
    upsert('hooks', editing ? { ...editing, text: text.trim(), note } : { id: uid('hook'), text: text.trim(), note, isSample: false })
    setText(''); setNote(''); setEditing(null)
  }
  return (
    <Card title="Kho Hook">
      <form className="mb-3 grid gap-2 sm:grid-cols-[2fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); save() }}>
        <input className="field" placeholder="Câu mở đầu hiệu quả (tiếng Anh)" value={text} onChange={(e) => setText(e.target.value)} />
        <input className="field" placeholder="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button type="submit" variant="primary">{editing ? 'Cập nhật' : 'Lưu hook'}</Button>
      </form>
      {!db.hooks.length ? <Empty text="Kho hook đang trống." /> : (
        <ul className="divide-y divide-line">
          {db.hooks.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-0 flex-1 basis-56"><p className="text-[13px]" lang="en">{h.text}</p><p className="text-xs text-muted">{h.note}</p></div>
              <CopyButton text={h.text} />
              <Button small onClick={() => onUse(h.text)}>Tạo seed</Button>
              <Button small variant="ghost" onClick={() => { setEditing(h); setText(h.text); setNote(h.note) }}>Sửa</Button>
              <Button small variant="ghost" aria-label="Xóa hook" onClick={async () => (await confirmAsk('Xóa hook này?')) && remove('hooks', h.id)}><Trash2 size={13} /></Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
