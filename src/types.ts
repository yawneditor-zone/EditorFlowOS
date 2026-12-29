export const PLATFORMS = ['Upwork', 'Email', 'LinkedIn', 'Facebook', 'Instagram', 'X', 'YouTube', 'Reddit', 'WhatsApp', 'Discord', 'TikTok'] as const
export type Platform = (typeof PLATFORMS)[number]

export const TOUCH_TYPES = ['Comment kết nối', 'Comment overflow', 'Story Reply', 'Cold DM', 'Cold Email', 'Upwork Proposal', 'Gửi sample/Loom', 'Follow-up'] as const
export type TouchType = (typeof TOUCH_TYPES)[number]

export const RESPONSE_STATUSES = ['Đã gửi', 'Đã xem', 'Đã trả lời', 'Im lặng'] as const
export type ResponseStatus = (typeof RESPONSE_STATUSES)[number]

export const NICHES = ['YouTube Podcast', 'Talking-head Shorts', 'SaaS/AI Demo', 'VSL/Direct-Response Ads', 'Trading', 'Golf', 'Real Estate', 'Shopify/E-commerce', 'Storytelling', 'Khác'] as const

export const LEAD_STATUSES = [
  { id: 'new', label: 'Mới' },
  { id: 'researched', label: 'Đã nghiên cứu' },
  { id: 'outreach', label: 'Đang outreach/Follow-up' },
  { id: 'replied', label: 'Đã phản hồi' },
  { id: 'call', label: 'Call/Thương lượng' },
  { id: 'won', label: 'Đã chốt' },
  { id: 'paused', label: 'Tạm ngưng/Từ chối' },
] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]['id']

export type Cadence = 'quick' | 'persistent'
export const CADENCE_LABEL: Record<Cadence, string> = {
  quick: 'Chuỗi nhanh (ngày 1, 3, 6 rồi dừng)',
  persistent: 'Chuỗi bền bỉ (48h, 5, 9, 14 ngày rồi dừng)',
}

export type Score = 0 | 1 | 2
export interface ScoreBreakdown {
  consistency: Score
  monetization: Score
  nicheFit: Score
  editingGap: Score
  activity: Score
}
export type Tier = 'A' | 'B' | 'C'

export interface ResearchNote {
  topVideos: string
  latestVideos: string
  oldestVideos: string
  strengths: string
  problem: string
  monetization: string
  timestamps: string
}

export interface Lead {
  id: string
  name: string
  companyOrChannel: string
  handle: string
  email: string
  primaryPlatform: Platform
  niche: string
  url: string
  status: LeadStatus
  scoreBreakdown: ScoreBreakdown
  scoreTotal: number
  tier: Tier
  researchNote: ResearchNote
  followupCadence: Cadence
  nextFollowupDate: string | null
  source: Platform
  createdAt: string
  isSample: boolean
  notes: string
  /** Mốc xa nhất từng đạt trong phễu: 0 lead, 1 đã chạm, 2 phản hồi, 3 call, 4 chốt */
  furthestStage: number
  onboarding: boolean[]
  redFlags: string[]
}

export interface Touchpoint {
  id: string
  leadId: string
  scriptId?: string
  platform: Platform
  type: TouchType
  url: string
  content: string
  responseStatus: ResponseStatus
  createdAt: string
  isSample?: boolean
}

export const SCRIPT_CATEGORIES = [
  { id: 'comment', label: 'Comment' },
  { id: 'warm', label: 'Story Reply & Warm DM' },
  { id: 'cold', label: 'Cold DM / Email' },
  { id: 'upwork', label: 'Upwork Proposal' },
  { id: 'followup', label: 'Follow-up giá trị' },
  { id: 'objection', label: 'Xử lý từ chối' },
  { id: 'discovery', label: 'Discovery Call' },
] as const
export type ScriptCategory = (typeof SCRIPT_CATEGORIES)[number]['id']
export type LabelType = 'connect' | 'overflow' | 'single'

export interface ScriptTemplate {
  id: string
  title: string
  category: ScriptCategory
  channel: string
  nicheTag: string
  labelType: LabelType
  englishBody: string
  vietnameseNote: string
  /** Tự tính lại từ Touchpoint mỗi lần lưu */
  usageCount: number
  replyCount: number
}

export interface SocialAccount {
  id: string
  platform: Platform
  handle: string
  profileUrl: string
  bioStatus: 'todo' | 'doing' | 'done'
  weeklyTargetPosts: number
  dailyDmLimit: number
  notes: string
}

export const PILLARS = ['Kiến thức dựng', 'Before/After', 'Case study', 'Tự động hóa', 'Hậu trường', 'Chuyện nghề'] as const

export interface ContentSeed {
  id: string
  title: string
  angle: string
  hook: string
  pillar: string
  createdAt: string
  isSample: boolean
}

export const FORMATS = [
  { id: 'short', label: 'Video ngắn 9:16', platform: 'Instagram' },
  { id: 'linkedin', label: 'Bài viết LinkedIn', platform: 'LinkedIn' },
  { id: 'x', label: 'X Post / Thread', platform: 'X' },
  { id: 'fbgroup', label: 'Bài giá trị Facebook Group', platform: 'Facebook' },
  { id: 'long', label: 'Video Authority / Loom', platform: 'YouTube' },
] as const
export type FormatId = (typeof FORMATS)[number]['id']

export const VARIANT_STATUSES = ['Ý tưởng', 'Soạn thảo', 'Đang dựng', 'Sẵn sàng đăng', 'Đã đăng'] as const
export type VariantStatus = (typeof VARIANT_STATUSES)[number]

export interface ContentVariant {
  id: string
  seedId: string
  platform: Platform
  format: FormatId
  status: VariantStatus
  draftContent: string
  scheduledDate: string | null
  publishedUrl: string
  publishedAt: string | null
  leadsGenerated: number
}

export interface Hook {
  id: string
  text: string
  note: string
  isSample: boolean
}

export const STAGES = ['Chờ footage', 'Rough Cut', 'Fine Cut & Audio', 'Color / Text / Safe Zone', 'Kiểm tra cuối (4x)', 'Chờ khách duyệt', 'Chỉnh sửa', 'Bàn giao & Xin Feedback'] as const
export type Stage = (typeof STAGES)[number]
export const SOFTWARE = ['DaVinci Resolve Studio', 'Premiere Pro', 'After Effects'] as const
export type Software = (typeof SOFTWARE)[number]

export type RetentionStage = 'none' | 'd30' | 'd60' | 'd90'

export interface Project {
  id: string
  leadId: string
  title: string
  formatType: 'long' | 'short'
  software: Software
  stage: Stage
  dueDate: string
  assetUrl: string
  reviewUrl: string
  revisionsUsed: number
  revisionsMax: number
  qaChecklistState: Record<string, boolean>
  startDate: string
  retentionStage: RetentionStage
  isSample: boolean
}

export interface ServicePackage {
  id: string
  name: string
  tier: string
  description: string
  deliverables: string
  priceUsd: number
  billingCycle: 'per_video' | 'monthly' | 'one_off'
  isSample: boolean
}

export type InvoiceType = 'deposit' | 'balance' | 'full' | 'retainer'
export type InvoiceStatus = 'draft' | 'sent' | 'deposit_paid' | 'paid' | 'overdue'
export const INVOICE_TYPE_LABEL: Record<InvoiceType, string> = { deposit: 'Cọc', balance: 'Phần còn lại', full: 'Toàn bộ', retainer: 'Retainer tháng' }
export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = { draft: 'Nháp', sent: 'Đã gửi', deposit_paid: 'Đã cọc', paid: 'Đã thu đủ', overdue: 'Quá hạn' }

export interface Invoice {
  id: string
  leadId: string
  projectId?: string
  invoiceNumber: string
  type: InvoiceType
  amountUsd: number
  status: InvoiceStatus
  dueDate: string
  paidDate: string | null
  /** Ngày nhận cọc của hóa đơn "Toàn bộ", để chia doanh thu đúng tháng */
  depositPaidDate?: string
  notes: string
  /** % đã cọc khi một hóa đơn "Toàn bộ" ở trạng thái Đã cọc */
  depositPct: number
  webhookNotifiedAt?: string
  isSample: boolean
}

export interface Task {
  id: string
  title: string
  dueDate: string
  done: boolean
  leadId?: string
  isSample: boolean
}

export interface Agreement {
  id: string
  leadId: string
  createdAt: string
  textEn: string
  textVi: string
  isSample: boolean
}

export const WEBHOOK_EVENTS = ['lead.created', 'touchpoint.logged', 'content.ready_to_publish', 'invoice.overdue'] as const
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number]

export interface AppSettings {
  usdToVndRate: number
  monthlyRevenueGoalUsd: number
  dailyDmCap: number
  defaultCadence: Cadence
  n8nWebhooks: Record<WebhookEvent, string>
  dailyRhythmDate: string
  dailyRhythmChecks: boolean[]
}

export interface Database {
  version: number
  leads: Lead[]
  touchpoints: Touchpoint[]
  scripts: ScriptTemplate[]
  socialAccounts: SocialAccount[]
  seeds: ContentSeed[]
  variants: ContentVariant[]
  hooks: Hook[]
  projects: Project[]
  packages: ServicePackage[]
  invoices: Invoice[]
  tasks: Task[]
  agreements: Agreement[]
  settings: AppSettings
}
