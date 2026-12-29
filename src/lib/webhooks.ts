import type { Database, WebhookEvent } from '../types'

export interface Delivery {
  event: WebhookEvent
  at: string
  url: string
  ok: boolean
  message: string
  payload: string
}

export const deliveries: Delivery[] = []

export function buildPayload(event: WebhookEvent, data: unknown) {
  return { event, occurredAt: new Date().toISOString(), app: 'EditorFlow', version: 1, data }
}

export const SAMPLE_DATA: Record<WebhookEvent, unknown> = {
  'lead.created': { leadId: 'lead_abc123', name: 'Jordan Hale', channel: 'The Hale Hour', platform: 'YouTube', niche: 'YouTube Podcast', url: 'https://youtube.com/@halehour', score: 9, tier: 'A' },
  'touchpoint.logged': { touchpointId: 'tp_abc123', leadId: 'lead_abc123', leadName: 'Jordan Hale', platform: 'Email', type: 'Cold Email', content: 'Hey Jordan, ...', responseStatus: 'Đã gửi', nextFollowupDate: '2027-01-02' },
  'content.ready_to_publish': { variantId: 'var_abc123', seedId: 'seed_abc123', title: 'Safe zone phụ đề', platform: 'LinkedIn', format: 'linkedin', content: 'Your captions are hiding behind the like button...', scheduledDate: '2027-01-05' },
  'invoice.overdue': { invoiceId: 'inv_abc123', invoiceNumber: 'EF-2026-003', client: 'Jordan Hale', clientEmail: 'jordan@example.com', amountUsd: 450, dueDate: '2026-12-20', daysOverdue: 8 },
}

/** Gửi webhook nếu đã cấu hình URL. Không bao giờ throw. */
export async function sendWebhook(db: Database, event: WebhookEvent, data: unknown): Promise<Delivery> {
  const url = db.settings.n8nWebhooks[event]?.trim() ?? ''
  const payload = JSON.stringify(buildPayload(event, data), null, 2)
  const result: Delivery = { event, at: new Date().toISOString(), url, ok: false, message: 'Chưa cấu hình endpoint', payload }
  if (url) {
    if (!/^https?:\/\//i.test(url)) {
      result.message = 'URL phải bắt đầu bằng http:// hoặc https://'
    } else {
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, signal: AbortSignal.timeout(10000) })
        result.ok = res.ok
        result.message = res.ok ? `Đã gửi (HTTP ${res.status})` : `Máy chủ trả về HTTP ${res.status}`
      } catch {
        result.message = 'Không gửi được. Kiểm tra mạng, URL và cấu hình CORS của n8n.'
      }
    }
    deliveries.unshift(result)
    deliveries.length = Math.min(deliveries.length, 20)
  }
  return result
}
