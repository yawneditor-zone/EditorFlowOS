import type { ContentSeed, ContentVariant, Database, Lead, LeadStatus, Project, ResponseStatus, Stage, Touchpoint } from '../types'
import { FORMATS } from '../types'
import { chainCount, invoiceStatus, scoreLead, stageOf, stopsFollowup, suggestFollowup } from '../lib/logic'
import { diffDays, todayStr, uid } from '../lib/utils'
import { sendWebhook } from '../lib/webhooks'
import { commit, getDb } from './store'
import { toast } from '../components/toast'

type CollectionKey = { [K in keyof Database]: Database[K] extends { id: string }[] ? K : never }[keyof Database]
type Item<K extends CollectionKey> = Database[K][number]

export function upsert<K extends CollectionKey>(key: K, item: Item<K>) {
  commit((db) => {
    const list = db[key] as { id: string }[]
    const next = list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]
    return { ...db, [key]: next }
  })
}

export function remove(key: CollectionKey, id: string) {
  commit((db) => ({ ...db, [key]: (db[key] as { id: string }[]).filter((x) => x.id !== id) }))
}

/* ---------- Lead ---------- */
export function saveLead(lead: Lead) {
  const prev = getDb().leads.find((l) => l.id === lead.id)
  const next: Lead = {
    ...lead,
    ...scoreLead(lead.scoreBreakdown),
    furthestStage: Math.max(lead.furthestStage, stageOf(lead.status)),
    nextFollowupDate: stopsFollowup(lead.status) && prev?.status !== lead.status ? null : lead.nextFollowupDate,
  }
  upsert('leads', next)
  if (!prev) {
    void sendWebhook(getDb(), 'lead.created', { leadId: next.id, name: next.name, channel: next.companyOrChannel, platform: next.primaryPlatform, niche: next.niche, url: next.url, score: next.scoreTotal, tier: next.tier }).then(reportFailure)
  }
}

const reportFailure = (d: { url: string; ok: boolean; message: string; event: string }) => {
  if (d.url && !d.ok) toast(`Webhook ${d.event}: ${d.message}`, 'bad')
}

export function setLeadStatus(id: string, status: LeadStatus) {
  const lead = getDb().leads.find((l) => l.id === id)
  if (lead && lead.status !== status) saveLead({ ...lead, status })
}

export function deleteLead(id: string) {
  commit((db) => ({
    ...db,
    leads: db.leads.filter((l) => l.id !== id),
    touchpoints: db.touchpoints.filter((t) => t.leadId !== id),
    projects: db.projects.filter((p) => p.leadId !== id),
    invoices: db.invoices.filter((i) => i.leadId !== id),
    agreements: db.agreements.filter((a) => a.leadId !== id),
    tasks: db.tasks.filter((t) => t.leadId !== id),
  }))
}

/* ---------- Touchpoint ---------- */
export interface TouchInput extends Omit<Touchpoint, 'id' | 'createdAt' | 'responseStatus'> {
  responseStatus?: ResponseStatus
  createdAt?: string
}

/** nextFollowupDate: undefined = tự gợi ý, null = không nhắc, chuỗi = ngày tự chọn */
export function logTouchpoint(input: TouchInput, nextFollowupDate?: string | null): Touchpoint | null {
  const db = getDb()
  const lead = db.leads.find((l) => l.id === input.leadId)
  if (!lead) return null
  const tp: Touchpoint = { ...input, id: uid('tp'), responseStatus: input.responseStatus ?? 'Đã gửi', createdAt: input.createdAt ?? new Date().toISOString() }
  const touchpoints = [tp, ...db.touchpoints]
  const replied = tp.responseStatus === 'Đã trả lời'
  let status = lead.status
  if (replied && stageOf(status) < 2) status = 'replied'
  else if (status === 'new' || status === 'researched') status = 'outreach'
  let next: string | null = null
  if (!replied) {
    if (nextFollowupDate !== undefined) next = nextFollowupDate
    else if (!stopsFollowup(status)) next = suggestFollowup(lead.followupCadence, chainCount(lead.id, touchpoints))
  }
  commit((d) => ({
    ...d,
    touchpoints: [tp, ...d.touchpoints],
    leads: d.leads.map((l) => (l.id === lead.id ? { ...l, status, nextFollowupDate: next, furthestStage: Math.max(l.furthestStage, 1, stageOf(status)) } : l)),
  }))
  void sendWebhook(getDb(), 'touchpoint.logged', { touchpointId: tp.id, leadId: lead.id, leadName: lead.name, platform: tp.platform, type: tp.type, url: tp.url, content: tp.content, responseStatus: tp.responseStatus, nextFollowupDate: next }).then(reportFailure)
  return tp
}

export function setTouchpointStatus(id: string, responseStatus: ResponseStatus) {
  commit((db) => {
    const tp = db.touchpoints.find((t) => t.id === id)
    if (!tp) return db
    return {
      ...db,
      touchpoints: db.touchpoints.map((t) => (t.id === id ? { ...t, responseStatus } : t)),
      leads: db.leads.map((l) => {
        if (l.id !== tp.leadId || responseStatus !== 'Đã trả lời') return l
        const status = stageOf(l.status) < 2 ? 'replied' : l.status
        return { ...l, status, nextFollowupDate: null, furthestStage: Math.max(l.furthestStage, 2) }
      }),
    }
  })
}

/* ---------- Content ---------- */
export function createSeed(seed: ContentSeed, formats: readonly string[] = FORMATS.map((f) => f.id)) {
  const variants: ContentVariant[] = FORMATS.filter((f) => formats.includes(f.id)).map((f) => ({
    id: uid('var'), seedId: seed.id, platform: f.platform, format: f.id, status: 'Ý tưởng', draftContent: '', scheduledDate: null, publishedUrl: '', publishedAt: null, leadsGenerated: 0,
  }))
  commit((db) => ({ ...db, seeds: [seed, ...db.seeds], variants: [...db.variants, ...variants] }))
}

export function deleteSeed(id: string) {
  commit((db) => ({ ...db, seeds: db.seeds.filter((s) => s.id !== id), variants: db.variants.filter((v) => v.seedId !== id) }))
}

export function variantPayload(v: ContentVariant) {
  const seed = getDb().seeds.find((s) => s.id === v.seedId)
  return { variantId: v.id, seedId: v.seedId, title: seed?.title, hook: seed?.hook, platform: v.platform, format: v.format, content: v.draftContent, scheduledDate: v.scheduledDate }
}

export function saveVariant(v: ContentVariant) {
  const prev = getDb().variants.find((x) => x.id === v.id)
  const publishedAt = v.status === 'Đã đăng' ? (v.publishedAt ?? todayStr()) : null
  upsert('variants', { ...v, publishedAt })
  if (v.status === 'Sẵn sàng đăng' && prev?.status !== v.status) void sendWebhook(getDb(), 'content.ready_to_publish', variantPayload(v)).then(reportFailure)
}

/* ---------- Dự án ---------- */
export function setProjectStage(id: string, stage: Stage) {
  const p = getDb().projects.find((x) => x.id === id)
  if (p && p.stage !== stage) saveProject({ ...p, stage })
}
export function saveProject(p: Project) {
  upsert('projects', p)
}

/* ---------- Hóa đơn quá hạn ---------- */
export function overduePayload(invoiceId: string) {
  const db = getDb()
  const inv = db.invoices.find((i) => i.id === invoiceId)
  if (!inv) return null
  const lead = db.leads.find((l) => l.id === inv.leadId)
  return { invoiceId: inv.id, invoiceNumber: inv.invoiceNumber, client: lead?.name, clientEmail: lead?.email, amountUsd: inv.amountUsd, dueDate: inv.dueDate, daysOverdue: diffDays(todayStr(), inv.dueDate) }
}

let checking = false
/** Mỗi hóa đơn thật chỉ tự bắn webhook quá hạn một lần */
export async function notifyOverdueInvoices() {
  if (checking || !getDb().settings.n8nWebhooks['invoice.overdue']) return
  checking = true
  try {
    for (const inv of getDb().invoices) {
      if (inv.isSample || inv.webhookNotifiedAt || invoiceStatus(inv) !== 'overdue') continue
      const res = await sendWebhook(getDb(), 'invoice.overdue', overduePayload(inv.id))
      if (!res.ok) {
        reportFailure(res)
        break
      }
      const current = getDb().invoices.find((i) => i.id === inv.id)
      if (current) upsert('invoices', { ...current, webhookNotifiedAt: new Date().toISOString() })
    }
  } finally {
    checking = false
  }
}
