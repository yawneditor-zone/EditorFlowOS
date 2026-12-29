import type { AppSettings, Database, Lead } from '../types'
import { LEAD_STATUSES, PLATFORMS, STAGES, WEBHOOK_EVENTS } from '../types'
import { scoreLead } from '../lib/logic'
import { todayStr, uid } from '../lib/utils'
import { DEFAULT_SCRIPTS } from './scripts'

export const DB_VERSION = 1

export const defaultSettings = (): AppSettings => ({
  usdToVndRate: 25500,
  monthlyRevenueGoalUsd: 3000,
  dailyDmCap: 15,
  defaultCadence: 'persistent',
  n8nWebhooks: { 'lead.created': '', 'touchpoint.logged': '', 'content.ready_to_publish': '', 'invoice.overdue': '' },
  dailyRhythmDate: todayStr(),
  dailyRhythmChecks: [false, false, false, false],
})

export const emptyResearch = () => ({ topVideos: '', latestVideos: '', oldestVideos: '', strengths: '', problem: '', monetization: '', timestamps: '' })

export function newLead(patch: Partial<Lead> = {}): Lead {
  const base: Lead = {
    id: uid('lead'),
    name: '',
    companyOrChannel: '',
    handle: '',
    email: '',
    primaryPlatform: 'YouTube',
    niche: 'YouTube Podcast',
    url: '',
    status: 'new',
    scoreBreakdown: { consistency: 0, monetization: 0, nicheFit: 0, editingGap: 0, activity: 0 },
    scoreTotal: 0,
    tier: 'C',
    researchNote: emptyResearch(),
    followupCadence: 'persistent',
    nextFollowupDate: null,
    source: 'YouTube',
    createdAt: new Date().toISOString(),
    isSample: false,
    notes: '',
    furthestStage: 0,
    onboarding: [false, false, false, false, false, false],
    redFlags: [],
  }
  return { ...base, ...patch }
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Lấy mảng hợp lệ, bù field thiếu bằng giá trị mặc định */
function list<T>(raw: unknown, key: string, defaults: () => object): T[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) throw new Error(`"${key}" phải là một danh sách`)
  return raw.map((item, i) => {
    if (!isObj(item) || typeof item.id !== 'string') throw new Error(`"${key}" dòng ${i + 1} thiếu id`)
    const base = defaults() as Obj
    const out: Obj = { ...base, ...item }
    for (const k of Object.keys(base)) {
      const d = base[k]
      const v = out[k]
      if (d !== null && (v === null || typeof v !== typeof d || Array.isArray(v) !== Array.isArray(d))) out[k] = d
    }
    return out as T
  })
}

/** Nhận dữ liệu bất kỳ, trả về Database hợp lệ hoặc throw */
export function migrate(raw: unknown): Database {
  if (!isObj(raw)) throw new Error('File không phải dữ liệu EditorFlow')
  if (!Array.isArray(raw.leads) || !isObj(raw.settings)) throw new Error('Thiếu "leads" hoặc "settings"')
  if (typeof raw.version === 'number' && raw.version > DB_VERSION) throw new Error(`Dữ liệu thuộc phiên bản mới hơn (v${raw.version})`)

  const base = defaultSettings()
  const s = raw.settings as Obj
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d)
  const hooksIn = isObj(s.n8nWebhooks) ? s.n8nWebhooks : {}
  const settings: AppSettings = {
    usdToVndRate: num(s.usdToVndRate, base.usdToVndRate),
    monthlyRevenueGoalUsd: num(s.monthlyRevenueGoalUsd, base.monthlyRevenueGoalUsd),
    dailyDmCap: num(s.dailyDmCap, base.dailyDmCap),
    defaultCadence: s.defaultCadence === 'quick' ? 'quick' : 'persistent',
    n8nWebhooks: Object.fromEntries(WEBHOOK_EVENTS.map((e) => [e, typeof hooksIn[e] === 'string' ? hooksIn[e] : ''])) as AppSettings['n8nWebhooks'],
    dailyRhythmDate: typeof s.dailyRhythmDate === 'string' ? s.dailyRhythmDate : base.dailyRhythmDate,
    dailyRhythmChecks: Array.isArray(s.dailyRhythmChecks) ? [0, 1, 2, 3].map((i) => !!(s.dailyRhythmChecks as unknown[])[i]) : base.dailyRhythmChecks,
  }

  const platform = (v: string) => ((PLATFORMS as readonly string[]).includes(v) ? v : 'Email')
  const leads = list<Lead>(raw.leads, 'leads', () => ({ ...newLead(), id: '' })).map((l) => {
    const scoreBreakdown = { ...newLead().scoreBreakdown, ...l.scoreBreakdown }
    return {
      ...l,
      scoreBreakdown,
      ...scoreLead(scoreBreakdown),
      researchNote: { ...emptyResearch(), ...l.researchNote },
      status: LEAD_STATUSES.some((x) => x.id === l.status) ? l.status : 'new',
      primaryPlatform: platform(l.primaryPlatform) as Lead['primaryPlatform'],
      source: platform(l.source) as Lead['source'],
    }
  })

  const db: Database = {
    version: DB_VERSION,
    settings,
    leads,
    touchpoints: list(raw.touchpoints, 'touchpoints', () => ({ leadId: '', platform: 'Email', type: 'Follow-up', url: '', content: '', responseStatus: 'Đã gửi', createdAt: new Date().toISOString() })),
    scripts: raw.scripts === undefined ? DEFAULT_SCRIPTS() : list(raw.scripts, 'scripts', () => ({ title: '', category: 'cold', channel: '', nicheTag: '', labelType: 'single', englishBody: '', vietnameseNote: '', usageCount: 0, replyCount: 0 })),
    socialAccounts: list(raw.socialAccounts, 'socialAccounts', () => ({ platform: 'LinkedIn', handle: '', profileUrl: '', bioStatus: 'todo', weeklyTargetPosts: 0, dailyDmLimit: 10, notes: '' })),
    seeds: list(raw.seeds, 'seeds', () => ({ title: '', angle: '', hook: '', pillar: '', createdAt: new Date().toISOString(), isSample: false })),
    variants: list(raw.variants, 'variants', () => ({ seedId: '', platform: 'LinkedIn', format: 'linkedin', status: 'Ý tưởng', draftContent: '', scheduledDate: null, publishedUrl: '', publishedAt: null, leadsGenerated: 0 })),
    hooks: list(raw.hooks, 'hooks', () => ({ text: '', note: '', isSample: false })),
    projects: list<Database['projects'][number]>(raw.projects, 'projects', () => ({ leadId: '', title: '', formatType: 'long', software: 'DaVinci Resolve Studio', stage: 'Chờ footage', dueDate: todayStr(), assetUrl: '', reviewUrl: '', revisionsUsed: 0, revisionsMax: 2, qaChecklistState: {}, startDate: todayStr(), retentionStage: 'none', isSample: false })).map((p) => ({ ...p, stage: STAGES.includes(p.stage) ? p.stage : 'Chờ footage' })),
    packages: list(raw.packages, 'packages', () => ({ name: '', tier: '', description: '', deliverables: '', priceUsd: 0, billingCycle: 'per_video', isSample: false })),
    invoices: list(raw.invoices, 'invoices', () => ({ leadId: '', invoiceNumber: '', type: 'full', amountUsd: 0, status: 'draft', dueDate: todayStr(), paidDate: null, notes: '', depositPct: 50, isSample: false })),
    tasks: list(raw.tasks, 'tasks', () => ({ title: '', dueDate: todayStr(), done: false, isSample: false })),
    agreements: list(raw.agreements, 'agreements', () => ({ leadId: '', createdAt: new Date().toISOString(), textEn: '', textVi: '', isSample: false })),
  }
  return db
}
