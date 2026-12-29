import type { Cadence, Database, Invoice, InvoiceStatus, Lead, LeadStatus, ScoreBreakdown, Tier, Touchpoint } from '../types'
import { todayStr, addDays, localDay, pct } from './utils'

export const SCORE_CRITERIA: { key: keyof ScoreBreakdown; label: string; hint: string }[] = [
  { key: 'consistency', label: 'Đăng bài đều đặn', hint: 'Ít nhất 1 video/tuần trong vài tháng gần đây' },
  { key: 'monetization', label: 'Có mô hình kiếm tiền rõ', hint: 'Sản phẩm, khóa học, coaching, dịch vụ, cộng đồng' },
  { key: 'nicheFit', label: 'Hợp ngách chuyên môn', hint: 'Đúng loại video bạn dựng tốt' },
  { key: 'editingGap', label: 'Khoảng trống hậu kỳ rõ rệt', hint: 'Hook yếu, âm thanh, sub sai safe zone, thiếu shorts' },
  { key: 'activity', label: 'Kênh hoạt động gần đây', hint: 'Có nội dung mới trong 30 ngày' },
]

export function scoreLead(b: ScoreBreakdown): { scoreTotal: number; tier: Tier } {
  const scoreTotal = SCORE_CRITERIA.reduce((s, c) => s + (b[c.key] || 0), 0)
  return { scoreTotal, tier: scoreTotal >= 8 ? 'A' : scoreTotal >= 5 ? 'B' : 'C' }
}

/* ---------- Follow-up ---------- */
/** Khoảng cách (ngày) sau lần gửi thứ 1, 2, 3... Hết mảng thì dừng chuỗi. */
const GAPS: Record<Cadence, number[]> = { quick: [2, 3], persistent: [2, 3, 4, 5] }

/** Số lần đã gửi kể từ lần khách trả lời gần nhất */
export function chainCount(leadId: string, touchpoints: Touchpoint[]): number {
  const list = touchpoints.filter((t) => t.leadId === leadId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  let n = 0
  for (const t of list) n = t.responseStatus === 'Đã trả lời' ? 0 : n + 1
  return n
}

export function suggestFollowup(cadence: Cadence, sendsInChain: number, sentOn = todayStr()): string | null {
  const gap = GAPS[cadence][sendsInChain - 1]
  return gap === undefined ? null : addDays(sentOn, gap)
}

export const stopsFollowup = (s: LeadStatus) => s === 'replied' || s === 'call' || s === 'won' || s === 'paused'

export const stageOf = (s: LeadStatus): number => ({ new: 0, researched: 0, outreach: 1, replied: 2, call: 3, won: 4, paused: 0 })[s]

/* ---------- Chống trùng ---------- */
const normName = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\[mẫu\]|\[mau\]/g, '').replace(/[^a-z0-9]/g, '')
const normHandle = (s: string) => s.trim().toLowerCase().replace(/^@+/, '')
export function normUrl(s: string): string {
  let u = s.trim().toLowerCase()
  if (!u) return ''
  u = u.replace(/^https?:\/\//, '').replace(/^(www|m)\./, '').replace(/#.*$/, '')
  const [path, query = ''] = u.split('?')
  const kept = query.split('&').filter((p) => p && !/^(utm_|fbclid|igsh|igshid|si=|ref=|trk)/.test(p))
  return path.replace(/\/+$/, '') + (kept.length ? `?${kept.join('&')}` : '')
}

export interface DuplicateHit {
  lead: Lead
  fields: string[]
}

export function findDuplicates(
  input: { id?: string; name?: string; handle?: string; email?: string; url?: string },
  leads: Lead[],
): DuplicateHit[] {
  const name = normName(input.name ?? '')
  const handle = normHandle(input.handle ?? '')
  const email = (input.email ?? '').trim().toLowerCase()
  const url = normUrl(input.url ?? '')
  const hits: DuplicateHit[] = []
  for (const lead of leads) {
    if (lead.id === input.id) continue
    const fields: string[] = []
    if (name.length >= 3 && normName(lead.name) === name) fields.push('tên')
    if (handle && normHandle(lead.handle) === handle) fields.push('handle')
    if (email && lead.email.trim().toLowerCase() === email) fields.push('email')
    // Link chỉ có tên miền (vd youtube.com) không đủ để kết luận trùng
    if (url.includes('/') && normUrl(lead.url) === url) fields.push('URL')
    if (fields.length) hits.push({ lead, fields })
  }
  return hits
}

/* ---------- Hóa đơn ---------- */
export function invoiceStatus(inv: Invoice): InvoiceStatus {
  const waiting = inv.status === 'sent' || inv.status === 'overdue' || (inv.status === 'deposit_paid' && inv.type !== 'deposit')
  if (waiting && inv.dueDate && inv.dueDate < todayStr()) return 'overdue'
  return inv.status
}
export function collected(inv: Invoice): number {
  if (inv.status === 'paid') return inv.amountUsd
  if (inv.status === 'deposit_paid') return inv.type === 'deposit' ? inv.amountUsd : (inv.amountUsd * inv.depositPct) / 100
  return 0
}
export const outstanding = (inv: Invoice) => (inv.status === 'draft' ? 0 : inv.amountUsd - collected(inv))

/** Tiền thực thu trong một tháng (YYYY-MM) */
export function collectedInMonth(invoices: Invoice[], month: string): number {
  return invoices.reduce((sum, i) => {
    const got = collected(i)
    if (!got) return sum
    const dep = i.type === 'full' && i.depositPaidDate ? (i.amountUsd * i.depositPct) / 100 : 0
    let v = 0
    if (dep && i.depositPaidDate!.startsWith(month)) v += dep
    if (i.paidDate?.startsWith(month)) v += i.status === 'paid' ? got - dep : dep ? 0 : got
    return sum + v
  }, 0)
}

/* ---------- Thống kê ---------- */
export function leadFunnelStats(db: Database) {
  const touched = new Set(db.touchpoints.map((t) => t.leadId))
  const replied = new Set(db.touchpoints.filter((t) => t.responseStatus === 'Đã trả lời').map((t) => t.leadId))
  const rows = db.leads.map((l) => {
    let stage = Math.max(l.furthestStage, stageOf(l.status))
    if (touched.has(l.id)) stage = Math.max(stage, 1)
    if (replied.has(l.id)) stage = Math.max(stage, 2)
    return { lead: l, stage }
  })
  const funnel = ['Lead', 'Đã chạm', 'Phản hồi', 'Call', 'Chốt khách'].map((name, i) => ({
    name,
    value: rows.filter((r) => r.stage >= i).length,
  }))
  const bySource = new Map<string, { source: string; leads: number; touched: number; replied: number; revenue: number }>()
  for (const { lead, stage } of rows) {
    const row = bySource.get(lead.source) ?? { source: lead.source, leads: 0, touched: 0, replied: 0, revenue: 0 }
    row.leads++
    if (stage >= 1) row.touched++
    if (stage >= 2) row.replied++
    row.revenue += db.invoices.filter((i) => i.leadId === lead.id).reduce((s, i) => s + collected(i), 0)
    bySource.set(lead.source, row)
  }
  const sources = [...bySource.values()]
    .map((r) => ({ ...r, replyRate: pct(r.replied, r.touched) }))
    .sort((a, b) => b.revenue - a.revenue || b.replyRate - a.replyRate)
  return { funnel, sources, replyRate: pct(funnel[2].value, funnel[1].value) }
}

export const newDmsToday = (touchpoints: Touchpoint[], platform?: string) =>
  touchpoints.filter((t) => t.type === 'Cold DM' && localDay(t.createdAt) === todayStr() && (!platform || t.platform === platform)).length
