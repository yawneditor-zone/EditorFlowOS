import type { Database, Lead, Platform, ResponseStatus, ScoreBreakdown, Touchpoint, TouchType, ContentVariant, FormatId, VariantStatus } from '../types'
import { FORMATS } from '../types'
import { scoreLead, stageOf } from '../lib/logic'
import { addDays, todayStr } from '../lib/utils'
import { DB_VERSION, defaultSettings, emptyResearch, newLead } from './migrate'
import { DEFAULT_SCRIPTS } from './scripts'

const isoAgo = (days: number, hour = 10) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}
const score = (consistency: 0 | 1 | 2, monetization: 0 | 1 | 2, nicheFit: 0 | 1 | 2, editingGap: 0 | 1 | 2, activity: 0 | 1 | 2): ScoreBreakdown => ({ consistency, monetization, nicheFit, editingGap, activity })

function sampleLead(id: string, p: Partial<Lead> & { name: string; scoreBreakdown: ScoreBreakdown }, ageDays: number): Lead {
  const status = p.status ?? 'new'
  return newLead({
    ...p,
    id,
    name: `[Mẫu] ${p.name}`,
    ...scoreLead(p.scoreBreakdown),
    source: p.source ?? p.primaryPlatform ?? 'YouTube',
    createdAt: isoAgo(ageDays),
    furthestStage: stageOf(status),
    isSample: true,
  })
}

/** Toàn bộ bản ghi mẫu, ngày tháng tính tương đối theo hôm nay */
export function sampleData(): Omit<Database, 'version' | 'settings' | 'scripts' | 'socialAccounts'> {
  const t = todayStr()
  const d = (n: number) => addDays(t, n)

  const leads: Lead[] = [
    sampleLead('s_lead_podcast', {
      name: 'Jordan Hale', companyOrChannel: 'The Hale Hour', handle: '@halehour', email: 'jordan@example.com', primaryPlatform: 'YouTube', niche: 'YouTube Podcast', url: 'https://youtube.com/@halehour-sample',
      status: 'outreach', scoreBreakdown: score(2, 2, 2, 2, 1), nextFollowupDate: d(-2),
      researchNote: { ...emptyResearch(), topVideos: 'Hiring your first employee; Pricing mistakes; The burnout episode', latestVideos: 'Ep 61, 60, 59', oldestVideos: 'Ep 1-3', strengths: 'Khách mời tốt, câu hỏi thẳng', problem: 'Âm lượng 2 mic lệch, chưa có Shorts', monetization: 'Coaching + sponsor', timestamps: '12:40 đoạn doanh thu, làm clip được' },
    }, 9),
    sampleLead('s_lead_saas', {
      name: 'Priya Nair', companyOrChannel: 'Loopdesk AI', handle: '@loopdesk', email: 'priya@example.com', primaryPlatform: 'LinkedIn', niche: 'SaaS/AI Demo', url: 'https://linkedin.com/in/priya-sample',
      status: 'replied', scoreBreakdown: score(1, 2, 2, 2, 2),
    }, 12),
    sampleLead('s_lead_trading', {
      name: 'Marcus Webb', companyOrChannel: 'Webb Trades', handle: '@webbtrades', primaryPlatform: 'X', niche: 'Trading', url: 'https://x.com/webbtrades-sample',
      status: 'outreach', scoreBreakdown: score(2, 2, 1, 1, 2), nextFollowupDate: t, followupCadence: 'quick',
    }, 5),
    sampleLead('s_lead_estate', {
      name: 'Dana Ortiz', companyOrChannel: 'Ortiz Homes', handle: '@ortizhomes', email: 'dana@example.com', primaryPlatform: 'Instagram', niche: 'Real Estate', url: 'https://instagram.com/ortizhomes-sample',
      status: 'won', scoreBreakdown: score(2, 2, 1, 2, 2), onboarding: [true, true, true, false, false, false],
    }, 40),
    sampleLead('s_lead_upwork', {
      name: 'Sam Whitfield', companyOrChannel: 'VSL cho khóa học', primaryPlatform: 'Upwork', niche: 'VSL/Direct-Response Ads', url: 'https://www.upwork.com/jobs/sample-vsl',
      status: 'call', scoreBreakdown: score(1, 2, 2, 1, 2), redFlags: ['rush'],
    }, 6),
    sampleLead('s_lead_reddit', {
      name: 'u/fairway_fixer', companyOrChannel: 'Fairway Fixer Golf', handle: 'fairway_fixer', primaryPlatform: 'Reddit', niche: 'Golf', url: 'https://reddit.com/user/fairway_fixer_sample',
      status: 'researched', scoreBreakdown: score(1, 1, 2, 2, 1),
    }, 2),
    sampleLead('s_lead_coach', {
      name: 'Elena Brooks', companyOrChannel: 'Brooks Coaching', handle: '@elenabrooks', email: 'elena@example.com', primaryPlatform: 'LinkedIn', niche: 'Talking-head Shorts', url: 'https://linkedin.com/in/elena-sample',
      status: 'outreach', scoreBreakdown: score(2, 1, 2, 1, 2), nextFollowupDate: d(2), source: 'Facebook',
    }, 4),
    sampleLead('s_lead_shop', {
      name: 'Theo Lindqvist', companyOrChannel: 'Northpine Goods', handle: '@northpine', primaryPlatform: 'Email', niche: 'Shopify/E-commerce', url: 'https://northpine-sample.example.com',
      status: 'won', scoreBreakdown: score(1, 2, 1, 1, 2), onboarding: [true, true, true, true, true, true],
    }, 75),
  ]

  let n = 0
  const tp = (leadId: string, platform: Platform, type: TouchType, ago: number, content: string, responseStatus: ResponseStatus = 'Đã gửi', scriptId?: string): Touchpoint => ({
    id: `s_tp_${++n}`, leadId, platform, type, url: '', content, responseStatus, scriptId, createdAt: isoAgo(ago, 9 + (n % 8)), isSample: true,
  })
  const touchpoints: Touchpoint[] = [
    tp('s_lead_podcast', 'YouTube', 'Comment kết nối', 6, 'The part where you shared real revenue numbers kept me watching.', 'Đã xem', 'sc_yt-connect'),
    tp('s_lead_podcast', 'Email', 'Cold Email', 4, 'Hi Jordan, I watched the hiring episode. The two mics sit at very different levels...', 'Im lặng', 'sc_cold-email'),
    tp('s_lead_saas', 'LinkedIn', 'Comment kết nối', 11, 'Good point on onboarding demos. Did you script that or find it in the edit?', 'Đã xem', 'sc_li-connect'),
    tp('s_lead_saas', 'LinkedIn', 'Cold DM', 8, 'Hi Priya, your demo gets to the product at 0:42. I would open on it.', 'Đã trả lời', 'sc_cold-dm-obs'),
    tp('s_lead_trading', 'X', 'Cold DM', 2, 'Hey Marcus, is turning your streams into clips eating your evenings?', 'Đã gửi', 'sc_cold-dm-pain'),
    tp('s_lead_estate', 'Instagram', 'Story Reply', 38, 'This listing looks great. Is the walkthrough going up this week?', 'Đã trả lời', 'sc_story-reply'),
    tp('s_lead_estate', 'Instagram', 'Gửi sample/Loom', 36, 'Sent a 90s Loom on pacing for walkthroughs.', 'Đã trả lời'),
    tp('s_lead_upwork', 'Upwork', 'Upwork Proposal', 5, 'Hi Sam, you need a VSL editor who can tighten the first 30 seconds...', 'Đã trả lời', 'sc_up-general'),
    tp('s_lead_coach', 'Facebook', 'Comment overflow', 0, 'If the editing piles up, I take overflow work for coaches.', 'Đã gửi', 'sc_fb-overflow'),
    tp('s_lead_shop', 'Email', 'Cold Email', 72, 'Hi Theo, your product videos cut off the text on mobile...', 'Đã trả lời', 'sc_cold-email'),
  ]

  const seed = (id: string, title: string, angle: string, hook: string, pillar: string, ago: number) => ({ id, title, angle, hook, pillar, createdAt: isoAgo(ago), isSample: true })
  const seeds = [
    seed('s_seed_safezone', '[Mẫu] Safe zone phụ đề', 'Ảnh chụp chỗ UI che chữ, kèm khung chuẩn', 'Your captions are hiding behind the like button.', 'Kiến thức dựng', 3),
    seed('s_seed_case', '[Mẫu] Mini case study 400K views', 'Bối cảnh, 3 quyết định dựng, kết quả', 'This video passed 400K views in under 2 months. Here is what we cut.', 'Case study', 2),
    seed('s_seed_lua', '[Mẫu] Mẹo Lua trong DaVinci', 'Script đặt marker hàng loạt', 'I wrote 20 lines of Lua so I never place these by hand again.', 'Tự động hóa', 1),
  ]
  const va = (seedId: string, format: FormatId, status: VariantStatus, scheduledDate: string | null = null, draftContent = '', publishedAt: string | null = null, leadsGenerated = 0): ContentVariant => ({
    id: `s_var_${seedId}_${format}`, seedId, format, platform: FORMATS.find((f) => f.id === format)!.platform, status, scheduledDate, draftContent, publishedAt,
    publishedUrl: publishedAt ? 'https://example.com/sample-post' : '', leadsGenerated,
  })
  const variants: ContentVariant[] = [
    va('s_seed_safezone', 'short', 'Đang dựng', t, 'Hook on screen, then show the covered caption, then the fix.'),
    va('s_seed_safezone', 'linkedin', 'Sẵn sàng đăng', t, 'Your captions are hiding behind the like button.\n\nCheck your last Short on a phone. Keep text above the bottom 20% and clear of the right edge.'),
    va('s_seed_safezone', 'x', 'Đã đăng', d(0), 'Check your last Short on a phone. Can you read every caption?', t, 1),
    va('s_seed_safezone', 'fbgroup', 'Soạn thảo', d(2)),
    va('s_seed_safezone', 'long', 'Ý tưởng'),
    va('s_seed_case', 'short', 'Soạn thảo', d(3)),
    va('s_seed_case', 'linkedin', 'Ý tưởng', d(4)),
    va('s_seed_case', 'x', 'Ý tưởng'),
    va('s_seed_case', 'fbgroup', 'Ý tưởng'),
    va('s_seed_case', 'long', 'Ý tưởng', d(10)),
    va('s_seed_lua', 'short', 'Ý tưởng', d(5)),
    va('s_seed_lua', 'x', 'Soạn thảo', d(1)),
  ]

  return {
    leads,
    touchpoints,
    seeds,
    variants,
    hooks: [
      { id: 's_hook_1', text: 'Your captions are hiding behind the like button.', note: '[Mẫu] Nỗi đau thấy được ngay', isSample: true },
      { id: 's_hook_2', text: 'Same clip. Same words. One of them loses you at second 4.', note: '[Mẫu] Before/After', isSample: true },
      { id: 's_hook_3', text: 'People forgive soft video. They leave when the audio jumps.', note: '[Mẫu] Podcast', isSample: true },
    ],
    projects: [
      { id: 's_proj_estate', leadId: 's_lead_estate', title: '[Mẫu] 8 Reels walkthrough tháng này', formatType: 'short', software: 'DaVinci Resolve Studio', stage: 'Color / Text / Safe Zone', dueDate: d(2), assetUrl: 'https://drive.google.com/sample-ortiz', reviewUrl: 'https://f.io/sample-ortiz', revisionsUsed: 1, revisionsMax: 2, qaChecklistState: { filler: true, jlcut: true }, startDate: d(-10), retentionStage: 'none', isSample: true },
      { id: 's_proj_shop', leadId: 's_lead_shop', title: '[Mẫu] Video ra mắt sản phẩm', formatType: 'long', software: 'Premiere Pro', stage: 'Chỉnh sửa', dueDate: d(5), assetUrl: 'https://drive.google.com/sample-northpine', reviewUrl: '', revisionsUsed: 2, revisionsMax: 2, qaChecklistState: {}, startDate: d(-65), retentionStage: 'd60', isSample: true },
    ],
    packages: [
      { id: 's_pkg_short', name: '[Mẫu] Short-form Pack', tier: 'Starter', description: 'Cắt clip 9:16 từ footage có sẵn', deliverables: '8 videos under 60s with animated captions, 2 revision rounds', priceUsd: 400, billingCycle: 'monthly', isSample: true },
      { id: 's_pkg_long', name: '[Mẫu] Long-form Podcast', tier: 'Standard', description: 'Dựng full tập + clip', deliverables: '1 episode up to 60 minutes, 3 Shorts, 2 revision rounds', priceUsd: 250, billingCycle: 'per_video', isSample: true },
      { id: 's_pkg_vsl', name: '[Mẫu] VSL / Direct-Response', tier: 'Premium', description: 'VSL có motion graphics', deliverables: 'VSL up to 10 minutes, 3 hook variations, source files', priceUsd: 900, billingCycle: 'one_off', isSample: true },
      { id: 's_pkg_rush', name: '[Mẫu] Add-on: Giao gấp 48h', tier: 'Add-on', description: 'Ưu tiên hàng đợi', deliverables: 'Delivery within 48 hours', priceUsd: 80, billingCycle: 'per_video', isSample: true },
    ],
    invoices: [
      { id: 's_inv_1', leadId: 's_lead_estate', projectId: 's_proj_estate', invoiceNumber: 'EF-MAU-001', type: 'deposit', amountUsd: 200, status: 'deposit_paid', dueDate: d(-9), paidDate: t.slice(0, 8) + '01', notes: '50% cọc', depositPct: 50, isSample: true },
      { id: 's_inv_2', leadId: 's_lead_estate', projectId: 's_proj_estate', invoiceNumber: 'EF-MAU-002', type: 'balance', amountUsd: 200, status: 'sent', dueDate: d(3), paidDate: null, notes: 'Thu khi bàn giao', depositPct: 50, isSample: true },
      { id: 's_inv_3', leadId: 's_lead_shop', projectId: 's_proj_shop', invoiceNumber: 'EF-MAU-003', type: 'balance', amountUsd: 450, status: 'sent', dueDate: d(-4), paidDate: null, notes: '', depositPct: 50, isSample: true },
    ],
    tasks: [{ id: 's_task_1', title: '[Mẫu] Gửi link review bản color cho Dana', dueDate: t, done: false, leadId: 's_lead_estate', isSample: true }],
    agreements: [],
  }
}

const ACCOUNTS: [Platform, string, string, number, number][] = [
  ['LinkedIn', 'Thuy D.', '', 3, 15],
  ['Instagram', '@yawn.editor', 'https://instagram.com/yawn.editor', 4, 12],
  ['YouTube', '', '', 1, 10],
  ['X', '', '', 5, 12],
  ['Facebook', '', '', 2, 10],
  ['Upwork', 'Thuy D.', '', 0, 10],
  ['Reddit', '', '', 2, 10],
]

export function createSeedDatabase(): Database {
  return {
    version: DB_VERSION,
    settings: defaultSettings(),
    scripts: DEFAULT_SCRIPTS(),
    socialAccounts: ACCOUNTS.map(([platform, handle, profileUrl, weeklyTargetPosts, dailyDmLimit]) => ({
      id: `acc_${platform.toLowerCase()}`, platform, handle, profileUrl, weeklyTargetPosts, dailyDmLimit, bioStatus: 'todo', notes: '',
    })),
    ...sampleData(),
  }
}

const SAMPLE_KEYS = ['leads', 'touchpoints', 'seeds', 'hooks', 'projects', 'packages', 'invoices', 'tasks', 'agreements'] as const

/** Xóa mẫu, kèm mọi bản ghi con gắn vào lead/seed mẫu */
export function removeSamples(db: Database): Database {
  const leadIds = new Set(db.leads.filter((l) => l.isSample).map((l) => l.id))
  const seedIds = new Set(db.seeds.filter((s) => s.isSample).map((s) => s.id))
  return {
    ...db,
    leads: db.leads.filter((l) => !l.isSample),
    touchpoints: db.touchpoints.filter((t) => !t.isSample && !leadIds.has(t.leadId)),
    seeds: db.seeds.filter((s) => !s.isSample),
    variants: db.variants.filter((v) => !seedIds.has(v.seedId)),
    hooks: db.hooks.filter((h) => !h.isSample),
    projects: db.projects.filter((p) => !p.isSample && !leadIds.has(p.leadId)),
    packages: db.packages.filter((p) => !p.isSample),
    invoices: db.invoices.filter((i) => !i.isSample && !leadIds.has(i.leadId)),
    tasks: db.tasks.filter((t) => !t.isSample && !(t.leadId && leadIds.has(t.leadId))),
    agreements: db.agreements.filter((a) => !a.isSample && !leadIds.has(a.leadId)),
  }
}

/** Nạp lại mẫu mà không đụng tới dữ liệu thật */
export function restoreSamples(db: Database): Database {
  const fresh = sampleData()
  const next: Database = { ...db }
  for (const key of [...SAMPLE_KEYS, 'variants'] as const) {
    const incoming = fresh[key] as { id: string }[]
    const ids = new Set(incoming.map((x) => x.id))
    ;(next[key] as { id: string }[]) = [...incoming, ...(db[key] as { id: string }[]).filter((x) => !ids.has(x.id))]
  }
  return next
}
