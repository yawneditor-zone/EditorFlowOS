import { useRef, useState } from 'react'
import { Download, FlaskConical, Upload } from 'lucide-react'
import type { AppSettings, WebhookEvent } from '../types'
import { WEBHOOK_EVENTS } from '../types'
import { commit, useDb, getDb } from '../data/store'
import { migrate } from '../data/migrate'
import { removeSamples, restoreSamples } from '../data/seed'
import { exportContentCsv, exportInvoicesCsv, exportJson, exportLeadsCsv, exportTouchpointsCsv } from '../lib/export'
import { buildPayload, deliveries, SAMPLE_DATA, sendWebhook, type Delivery } from '../lib/webhooks'
import { fmtDateTime } from '../lib/utils'
import { Button, Card, confirmAsk, CopyButton, Field, PageHeader, Select } from '../components/ui'
import { toast } from '../components/toast'
import { PayloadModal } from '../components/PayloadModal'

const EVENT_NOTE: Record<WebhookEvent, string> = {
  'lead.created': 'Khi thêm lead mới. Dùng để đồng bộ Google Sheets.',
  'touchpoint.logged': 'Khi ghi một lần chạm. Dùng để nhắc Telegram/Email theo nextFollowupDate.',
  'content.ready_to_publish': 'Khi biến thể chuyển "Sẵn sàng đăng". Dùng để đẩy sang công cụ scheduling.',
  'invoice.overdue': 'Khi mở app và phát hiện hóa đơn thật quá hạn (mỗi hóa đơn một lần).',
}

function inferSchema(value: unknown): object {
  if (Array.isArray(value)) return { type: 'array', items: value.length ? inferSchema(value[0]) : {} }
  if (value === null) return { type: 'null' }
  if (typeof value === 'object') {
    const entries = Object.entries(value as object)
    return { type: 'object', properties: Object.fromEntries(entries.map(([k, v]) => [k, inferSchema(v)])), required: entries.map(([k]) => k) }
  }
  return { type: typeof value }
}
const schemaFor = (e: WebhookEvent) => JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: e, ...inferSchema(buildPayload(e, SAMPLE_DATA[e])) }, null, 2)

export function Settings() {
  const db = useDb()
  const s = db.settings
  const set = (p: Partial<AppSettings>) => commit((d) => ({ ...d, settings: { ...d.settings, ...p } }))
  const num = (v: string) => Math.max(0, Number(v) || 0)
  const file = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<Delivery | null>(null)
  const sampleCount = db.leads.filter((l) => l.isSample).length + db.seeds.filter((l) => l.isSample).length + db.packages.filter((l) => l.isSample).length + db.invoices.filter((l) => l.isSample).length + db.projects.filter((l) => l.isSample).length + db.hooks.filter((l) => l.isSample).length

  const importFile = async (f: File) => {
    try {
      const next = migrate(JSON.parse(await f.text()))
      if (!(await confirmAsk(`Thay TOÀN BỘ dữ liệu hiện tại bằng file này?\nFile có ${next.leads.length} lead, ${next.touchpoints.length} lần chạm, ${next.invoices.length} hóa đơn.\n\nNên Export JSON bản hiện tại trước. Webhook URL trong file cũng sẽ được dùng, chỉ import file bạn tin cậy.`, 'Thay dữ liệu'))) return
      commit(() => next)
      toast('Đã khôi phục dữ liệu')
    } catch (e) {
      toast(`Không import được: ${e instanceof SyntaxError ? 'file không phải JSON hợp lệ' : (e as Error).message}`, 'bad')
    }
  }

  const test = async (event: WebhookEvent) => {
    const res = await sendWebhook(getDb(), event, SAMPLE_DATA[event])
    setResult(res)
  }

  return (
    <>
      <PageHeader title="Tự động hóa & Cài đặt" sub="Mọi dữ liệu nằm trong trình duyệt này. Sao lưu JSON định kỳ." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Thiết lập chung">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tỷ giá USD → VND"><input type="number" min={0} className="field num" value={s.usdToVndRate} onChange={(e) => set({ usdToVndRate: num(e.target.value) })} /></Field>
            <Field label="Mục tiêu doanh thu tháng (USD)"><input type="number" min={0} className="field num" value={s.monthlyRevenueGoalUsd} onChange={(e) => set({ monthlyRevenueGoalUsd: num(e.target.value) })} /></Field>
            <Field label="Giới hạn DM mới an toàn / ngày" hint="Tài khoản ấm nên giữ 10-15"><input type="number" min={0} className="field num" value={s.dailyDmCap} onChange={(e) => set({ dailyDmCap: num(e.target.value) })} /></Field>
            <Field label="Chế độ follow-up mặc định"><Select value={s.defaultCadence} onChange={(defaultCadence) => set({ defaultCadence })} options={[{ value: 'persistent', label: 'Bền bỉ giá trị' }, { value: 'quick', label: 'Chuỗi nhanh' }]} /></Field>
          </div>
        </Card>

        <Card title="Dữ liệu & Sao lưu">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => exportJson(db)}><Download size={14} /> Export JSON</Button>
            <Button onClick={() => file.current?.click()}><Upload size={14} /> Import JSON</Button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importFile(f) }} />
          </div>
          <p className="mt-3 mb-1.5 text-xs text-muted">Xuất CSV</p>
          <div className="flex flex-wrap gap-2">
            <Button small onClick={() => exportLeadsCsv(db)}>Leads</Button>
            <Button small onClick={() => exportTouchpointsCsv(db)}>Lịch sử Touchpoint</Button>
            <Button small onClick={() => exportContentCsv(db)}>Lịch Content</Button>
            <Button small onClick={() => exportInvoicesCsv(db)}>Hóa đơn</Button>
          </div>
          <p className="mt-4 mb-1.5 text-xs text-muted">Dữ liệu mẫu</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" disabled={!sampleCount} onClick={async () => {
              if (!(await confirmAsk('Xóa toàn bộ dữ liệu [Mẫu] và mọi bản ghi bạn đã gắn vào lead mẫu? Dữ liệu thật, kịch bản và tài khoản MXH được giữ.', 'Xóa mẫu'))) return
              commit(removeSamples)
              toast('Đã xóa dữ liệu mẫu. Bắt đầu dùng thật.')
            }}>Xóa toàn bộ dữ liệu [Mẫu]</Button>
            <Button onClick={() => { commit(restoreSamples); toast('Đã khôi phục dữ liệu mẫu') }}>Khôi phục dữ liệu mẫu</Button>
          </div>
        </Card>
      </div>

      <Card title="Webhook n8n" className="mt-4">
        <div className="space-y-4">
          {WEBHOOK_EVENTS.map((e) => (
            <div key={e} className="border-b border-line pb-4 last:border-0 last:pb-0">
              <p className="num text-[13px] font-medium">{e}</p>
              <p className="mb-2 text-xs text-muted">{EVENT_NOTE[e]}</p>
              <div className="flex flex-wrap gap-2">
                <input className="field min-w-0 flex-1 basis-72" aria-label={`URL webhook ${e}`} placeholder="https://your-n8n.example.com/webhook/..." value={s.n8nWebhooks[e]} onChange={(ev) => set({ n8nWebhooks: { ...s.n8nWebhooks, [e]: ev.target.value } })} />
                <CopyButton text={schemaFor(e)} label="Copy JSON schema" />
                <CopyButton text={JSON.stringify(buildPayload(e, SAMPLE_DATA[e]), null, 2)} label="Copy payload mẫu" />
                <Button small onClick={() => test(e)}><FlaskConical size={13} /> Test payload</Button>
              </div>
            </div>
          ))}
        </div>
        {!!deliveries.length && (
          <div className="mt-4 border-t border-line pt-3">
            <p className="mb-1 text-xs text-muted">Lần gửi gần đây (phiên này)</p>
            {deliveries.slice(0, 6).map((d, i) => <p key={i} className="num text-xs"><span className={d.ok ? 'text-good' : 'text-bad'}>●</span> {fmtDateTime(d.at)} {d.event}: {d.message}</p>)}
          </div>
        )}
      </Card>
      {result && <PayloadModal result={result} onClose={() => setResult(null)} />}
    </>
  )
}
