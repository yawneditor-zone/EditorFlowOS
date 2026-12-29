import type { Database } from '../types'
import { FORMATS, INVOICE_STATUS_LABEL, INVOICE_TYPE_LABEL, LEAD_STATUSES } from '../types'
import { collected, invoiceStatus } from './logic'
import { download, todayStr } from './utils'

type Cell = string | number | boolean | null | undefined

function cell(v: Cell): string {
  let s = v == null ? '' : String(v)
  // Chặn công thức khi mở bằng Excel/Sheets
  if (/^[=+\t\r]/.test(s) || /^-(?!\d)/.test(s) || /^@.*\(/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCsv = (header: string[], rows: Cell[][]) => [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')

function saveCsv(name: string, header: string[], rows: Cell[][]) {
  download(`editorflow-${name}-${todayStr()}.csv`, '\ufeff' + toCsv(header, rows), 'text/csv;charset=utf-8')
}

const leadName = (db: Database, id: string) => db.leads.find((l) => l.id === id)?.name ?? ''

export function exportLeadsCsv(db: Database) {
  saveCsv(
    'leads',
    ['id', 'name', 'company_or_channel', 'handle', 'email', 'platform', 'source', 'niche', 'url', 'status', 'score', 'tier', 'cadence', 'next_followup', 'created_at', 'notes'],
    db.leads.map((l) => [l.id, l.name, l.companyOrChannel, l.handle, l.email, l.primaryPlatform, l.source, l.niche, l.url, LEAD_STATUSES.find((s) => s.id === l.status)?.label, l.scoreTotal, l.tier, l.followupCadence, l.nextFollowupDate, l.createdAt, l.notes]),
  )
}

export function exportTouchpointsCsv(db: Database) {
  saveCsv(
    'touchpoints',
    ['id', 'created_at', 'lead_id', 'lead_name', 'platform', 'type', 'url', 'content', 'response_status', 'script'],
    db.touchpoints.map((t) => [t.id, t.createdAt, t.leadId, leadName(db, t.leadId), t.platform, t.type, t.url, t.content, t.responseStatus, db.scripts.find((s) => s.id === t.scriptId)?.title]),
  )
}

export function exportContentCsv(db: Database) {
  const rows = [...db.variants].sort((a, b) => (a.scheduledDate ?? '9999').localeCompare(b.scheduledDate ?? '9999'))
  saveCsv(
    'content-calendar',
    ['scheduled_date', 'platform', 'format', 'status', 'title', 'hook', 'content', 'published_url', 'leads_generated'],
    rows.map((v) => {
      const seed = db.seeds.find((s) => s.id === v.seedId)
      return [v.scheduledDate, v.platform, FORMATS.find((f) => f.id === v.format)?.label, v.status, seed?.title, seed?.hook, v.draftContent, v.publishedUrl, v.leadsGenerated]
    }),
  )
}

export function exportInvoicesCsv(db: Database) {
  saveCsv(
    'invoices',
    ['invoice_number', 'client', 'project', 'type', 'amount_usd', 'amount_vnd', 'collected_usd', 'status', 'due_date', 'paid_date', 'notes'],
    db.invoices.map((i) => [i.invoiceNumber, leadName(db, i.leadId), db.projects.find((p) => p.id === i.projectId)?.title, INVOICE_TYPE_LABEL[i.type], i.amountUsd, Math.round(i.amountUsd * db.settings.usdToVndRate), collected(i), INVOICE_STATUS_LABEL[invoiceStatus(i)], i.dueDate, i.paidDate, i.notes]),
  )
}

export function exportJson(db: Database) {
  download(`editorflow-backup-${todayStr()}.json`, JSON.stringify(db, null, 2), 'application/json')
}
