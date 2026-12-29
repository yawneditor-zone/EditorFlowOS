import { useState } from 'react'
import { AlertTriangle, Minus, Plus, Trash2 } from 'lucide-react'
import type { Project, RetentionStage, Stage } from '../types'
import { SOFTWARE, STAGES } from '../types'
import { useDb, getDb } from '../data/store'
import { remove, saveProject, setProjectStage } from '../data/actions'
import { addDays, cx, diffDays, relDay, todayStr, uid } from '../lib/utils'
import { Badge, Button, Card, confirmAsk, Empty, ExtLink, Field, Modal, PageHeader, Select } from '../components/ui'
import { toast } from '../components/toast'
import { openLead, setUi } from '../components/uiStore'

const QA_COMMON = [
  { id: 'filler', label: 'Lọc từ thừa và duyệt tốc độ 2x' },
  { id: 'jlcut', label: 'J/L cut mượt, room tone lấp khoảng cắt' },
  { id: 'dialog', label: 'Thoại quanh -3 dB' },
  { id: 'music', label: 'Nhạc nền khoảng 63% thời lượng, có khoảng lặng chiến lược 30-60s' },
  { id: 'export4x', label: 'Duyệt file export ở 4x, bắt glitch / pop / chớp khung' },
]
const QA_SHORT = [{ id: 'safezone', label: 'Phụ đề nằm trong Safe Zone, không bị UI TikTok/Reels/Shorts che' }]
const qaItems = (p: Pick<Project, 'formatType'>) => (p.formatType === 'short' ? [...QA_COMMON, ...QA_SHORT] : QA_COMMON)
const qaDone = (p: Project) => qaItems(p).filter((i) => p.qaChecklistState[i.id]).length

const PANIC = [
  { title: 'Export kẹt 0%', steps: ['Đổi codec hoặc tắt hardware encoding rồi thử lại', 'Xóa render cache / media cache', 'Export từng đoạn để tìm clip hoặc effect gây lỗi', 'Kiểm tra ổ đích còn trống và không bị phần mềm đồng bộ khóa'] },
  { title: 'Mất plugin', steps: ['Xác nhận plugin còn license và đúng phiên bản phần mềm', 'Cài lại, khởi động lại máy', 'Tắt tạm effect, ghi lại timecode', 'Render-in-place các đoạn dùng plugin khi đã chạy lại'] },
  { title: 'Offline media', steps: ['Relink theo thư mục gốc 01_Footage', 'Kiểm tra ổ ngoài và ký tự ổ đĩa', 'Tải file OneDrive/Drive về máy (bỏ chế độ online-only)', 'Không đổi tên file sau khi đã import'] },
  { title: 'Crash liên tục', steps: ['Mở bản auto-save / project backup gần nhất', 'Cập nhật driver GPU', 'Bật proxy, hạ timeline resolution', 'Copy timeline sang project mới'] },
]

const MILESTONES: { id: Exclude<RetentionStage, 'none'>; day: number; text: string }[] = [
  { id: 'd30', day: 30, text: 'Vượt kỳ vọng. Gửi video 90s giải thích quyết định cắt dựng. Chưa upsell.' },
  { id: 'd60', day: 60, text: 'Rà kết quả cùng khách: video nào giữ chân tốt, vì sao. Đề xuất 1 cải tiến nhỏ.' },
  { id: 'd90', day: 90, text: 'Đề xuất chuyển sang retainer tháng và lộ trình tăng giá.' },
]
const rank: Record<RetentionStage, number> = { none: 0, d30: 1, d60: 2, d90: 3 }

export function Production() {
  const db = useDb()
  const [editing, setEditing] = useState<Project | null>(null)
  const [over, setOver] = useState<Stage | null>(null)
  const nameOf = (id: string) => db.leads.find((l) => l.id === id)?.name ?? 'Không rõ'

  const move = (id: string, stage: Stage) => {
    const p = getDb().projects.find((x) => x.id === id)
    if (!p || p.stage === stage) return
    setProjectStage(id, stage)
    if (STAGES.indexOf(stage) >= STAGES.indexOf('Chờ khách duyệt') && stage !== 'Chỉnh sửa' && qaDone(p) < qaItems(p).length) toast(`QA mới xong ${qaDone(p)}/${qaItems(p).length} mục`, 'info')
    if (stage === 'Chỉnh sửa') toast('Nhớ cộng vòng sửa nếu đây là đợt góp ý mới', 'info')
  }

  const create = () => {
    const lead = db.leads.find((l) => l.status === 'won') ?? db.leads[0]
    if (!lead) return toast('Thêm lead trước khi tạo dự án', 'bad')
    setEditing({ id: '', leadId: lead.id, title: '', formatType: 'long', software: 'DaVinci Resolve Studio', stage: 'Chờ footage', dueDate: addDays(todayStr(), 7), assetUrl: '', reviewUrl: '', revisionsUsed: 0, revisionsMax: 2, qaChecklistState: {}, startDate: todayStr(), retentionStage: 'none', isSample: false })
  }

  /* Mỗi khách một mốc chăm sóc, tính từ dự án đầu tiên */
  const clients = new Map<string, Project>()
  for (const p of db.projects) {
    const cur = clients.get(p.leadId)
    if (!cur || p.startDate < cur.startDate) clients.set(p.leadId, p)
  }

  return (
    <>
      <PageHeader title="Sản xuất & QA" sub="Kanban hậu kỳ, vòng sửa và checklist trước khi giao." actions={<Button variant="primary" onClick={create}><Plus size={14} /> Dự án</Button>} />
      {!db.projects.length ? <Empty text="Chưa có dự án nào." action={<Button onClick={create}>Tạo dự án</Button>} /> : (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {STAGES.map((stage) => {
            const col = db.projects.filter((p) => p.stage === stage).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            return (
              <div key={stage} className={cx('w-60 shrink-0 rounded-lg border bg-panel p-2', over === stage ? 'border-accent' : 'border-line')}
                onDragOver={(e) => { e.preventDefault(); setOver(stage) }}
                onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
                onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData('text/project'), stage) }}>
                <p className="mb-2 flex justify-between gap-2 px-1 text-xs text-muted"><span>{stage}</span><span className="num">{col.length}</span></p>
                <div className="min-h-24 space-y-2">
                  {col.map((p) => (
                    <article key={p.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/project', p.id)} className="cursor-grab rounded-md border border-line bg-raised p-2.5">
                      <button className="block w-full text-left" onClick={() => setEditing(p)}>
                        <span className="block text-[13px] font-medium">{p.title}</span>
                        <span className="block truncate text-xs text-muted">{nameOf(p.leadId)}</span>
                      </button>
                      <div className="mt-2 flex flex-wrap gap-1">
                        <Badge tone={stage !== 'Bàn giao & Xin Feedback' && p.dueDate <= todayStr() ? 'bad' : 'neutral'}>{stage === 'Bàn giao & Xin Feedback' ? 'Đã giao' : relDay(p.dueDate)}</Badge>
                        <Revisions p={p} />
                        <Badge><span className="num">QA {qaDone(p)}/{qaItems(p).length}</span></Badge>
                      </div>
                      <Select aria-label={`Chuyển giai đoạn ${p.title}`} className="mt-2 !py-0.5 text-xs" value={p.stage} onChange={(v) => move(p.id, v)} options={STAGES} />
                    </article>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Chăm sóc 90 ngày">
          {!clients.size ? <Empty text="Mốc chăm sóc xuất hiện khi có dự án." /> : [...clients.values()].map((p) => {
            const days = diffDays(todayStr(), p.startDate)
            return (
              <div key={p.id} className="mb-3 border-b border-line pb-3 last:mb-0 last:border-0 last:pb-0">
                <p className="mb-1.5 text-[13px]"><button className="font-medium hover:underline" onClick={() => openLead(p.leadId)}>{nameOf(p.leadId)}</button> <span className="num text-xs text-muted">ngày {Math.max(0, days)}</span></p>
                {MILESTONES.map((m, i) => {
                  const done = rank[p.retentionStage] >= i + 1
                  const dueNow = !done && days >= m.day
                  return (
                    <label key={m.id} className="flex items-start gap-2 py-1 text-xs">
                      <input type="checkbox" className="mt-0.5" checked={done} onChange={(e) => saveProject({ ...p, retentionStage: e.target.checked ? m.id : i === 0 ? 'none' : MILESTONES[i - 1].id })} />
                      <span className={cx(done && 'text-muted line-through')}>
                        <b>{m.day} ngày</b> {dueNow ? <Badge tone="warn">Đến hạn</Badge> : !done && <span className="num text-muted">còn {m.day - days} ngày</span>}<br />{m.text}
                      </span>
                    </label>
                  )
                })}
              </div>
            )
          })}
        </Card>
        <Card title="Panic Room: xử lý sự cố nhanh">
          {PANIC.map((p) => (
            <details key={p.title} className="border-b border-line py-2">
              <summary className="cursor-pointer text-[13px] font-medium">{p.title}</summary>
              <div className="mt-1.5 space-y-1">{p.steps.map((s) => <label key={s} className="flex gap-2 text-xs text-sub"><input type="checkbox" className="mt-0.5" /> {s}</label>)}</div>
            </details>
          ))}
          <p className="mt-3 flex gap-2 rounded-md border border-warn/40 bg-warn/10 p-2.5 text-xs text-warn"><AlertTriangle size={14} className="shrink-0" /> Đang quá mệt và bản dựng đã đạt 9/10: ngừng sửa, xuất file, ngủ, rồi xem lại bằng mắt mới.</p>
        </Card>
      </div>
      {editing && <ProjectModal initial={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function Revisions({ p }: { p: Project }) {
  const tone = p.revisionsUsed >= p.revisionsMax ? 'bad' : p.revisionsUsed === p.revisionsMax - 1 ? 'warn' : 'neutral'
  return <Badge tone={tone}><span className="num">Sửa {p.revisionsUsed}/{p.revisionsMax}</span></Badge>
}

function ProjectModal({ initial, onClose }: { initial: Project; onClose: () => void }) {
  const db = useDb()
  const [p, setP] = useState(initial)
  const [error, setError] = useState('')
  const set = (patch: Partial<Project>) => setP((x) => ({ ...x, ...patch }))
  const count = (v: string) => Math.max(0, Math.floor(Number(v)) || 0)
  const save = () => {
    if (!p.title.trim()) return setError('Cần tên dự án')
    if (!p.dueDate) return toast('Chọn deadline', 'bad')
    saveProject({ ...p, id: p.id || uid('proj') })
    toast('Đã lưu dự án')
    onClose()
  }
  const over = p.revisionsUsed >= p.revisionsMax
  return (
    <Modal title={initial.id ? 'Chi tiết dự án' : 'Dự án mới'} onClose={onClose} wide footer={
      <>
        {initial.id && <Button variant="danger" className="mr-auto" onClick={async () => { if (await confirmAsk('Xóa dự án này? Hóa đơn liên quan vẫn được giữ.')) { remove('projects', p.id); onClose() } }}><Trash2 size={13} /> Xóa</Button>}
        <Button onClick={() => { onClose(); setUi({ leadId: p.leadId }) }}>Hồ sơ khách</Button>
        <Button variant="primary" onClick={save}>Lưu</Button>
      </>
    }>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tên dự án *" error={error}><input className="field" autoFocus value={p.title} onChange={(e) => { set({ title: e.target.value }); setError('') }} /></Field>
          <Field label="Khách hàng"><Select value={p.leadId} onChange={(leadId) => set({ leadId })} options={db.leads.map((l) => ({ value: l.id, label: l.name }))} /></Field>
          <Field label="Loại video"><Select value={p.formatType} onChange={(formatType) => set({ formatType })} options={[{ value: 'long', label: 'Long-form Podcast / YouTube' }, { value: 'short', label: 'Short-form 9:16' }]} /></Field>
          <Field label="Phần mềm dựng"><Select value={p.software} onChange={(software) => set({ software })} options={SOFTWARE} /></Field>
          <Field label="Giai đoạn"><Select value={p.stage} onChange={(stage) => set({ stage })} options={STAGES} /></Field>
          <Field label="Deadline"><input type="date" className="field" value={p.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
          <Field label="Ngày bắt đầu"><input type="date" className="field" value={p.startDate} onChange={(e) => set({ startDate: e.target.value || todayStr() })} /></Field>
          <Field label="Link Google Drive" hint={p.assetUrl && <ExtLink url={p.assetUrl} />}><input className="field" value={p.assetUrl} onChange={(e) => set({ assetUrl: e.target.value })} /></Field>
          <Field label="Link Frame.io / review" hint={p.reviewUrl && <ExtLink url={p.reviewUrl} />}><input className="field" value={p.reviewUrl} onChange={(e) => set({ reviewUrl: e.target.value })} /></Field>
        </div>
        <div className={cx('flex flex-wrap items-center gap-3 rounded-md border p-3', over ? 'border-bad/50 bg-bad/10' : p.revisionsUsed === p.revisionsMax - 1 ? 'border-warn/40 bg-warn/10' : 'border-line')}>
          <span className="text-[13px]">Vòng sửa đã dùng</span>
          <Button small aria-label="Bớt vòng sửa" onClick={() => set({ revisionsUsed: Math.max(0, p.revisionsUsed - 1) })}><Minus size={12} /></Button>
          <span className="num text-lg">{p.revisionsUsed} / {p.revisionsMax}</span>
          <Button small aria-label="Thêm vòng sửa" onClick={() => set({ revisionsUsed: p.revisionsUsed + 1 })}><Plus size={12} /></Button>
          <label className="ml-auto flex items-center gap-2 text-xs text-muted">Tối đa <input type="number" min={0} className="field num !w-16" value={p.revisionsMax} onChange={(e) => set({ revisionsMax: count(e.target.value) })} /></label>
          {over && <p className="w-full text-xs text-bad">{p.revisionsUsed > p.revisionsMax ? 'Đã vượt hạn mức hợp đồng. Báo giá vòng phát sinh trước khi làm.' : 'Đã dùng hết vòng sửa. Đợt tiếp theo phải tính phí.'}</p>}
        </div>
        <fieldset className="rounded-md border border-line p-3">
          <legend className="px-1 text-xs text-muted">Checklist QA {p.formatType === 'short' ? 'Short-form' : 'Long-form'} <span className="num">{qaDone(p)}/{qaItems(p).length}</span></legend>
          {qaItems(p).map((i) => (
            <label key={i.id} className="flex items-start gap-2 py-1 text-[13px]">
              <input type="checkbox" className="mt-1" checked={!!p.qaChecklistState[i.id]} onChange={(e) => set({ qaChecklistState: { ...p.qaChecklistState, [i.id]: e.target.checked } })} /> {i.label}
            </label>
          ))}
        </fieldset>
      </div>
    </Modal>
  )
}
