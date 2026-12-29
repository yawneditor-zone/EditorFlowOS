export interface PriceInput {
  format: 'short' | 'long'
  videoCount: number
  rawMinutes: number
  finalMinutes: number
  complexity: 'basic' | 'standard' | 'advanced'
  rush: 'normal' | 'fast' | 'urgent'
  sourceFiles: boolean
  hourlyRate: number
}

export const COMPLEXITY = { basic: { label: 'Cơ bản (cắt, sub, nhạc)', x: 0.75 }, standard: { label: 'Tiêu chuẩn (B-roll, zoom, SFX)', x: 1 }, advanced: { label: 'Nâng cao (motion, Fusion/AE)', x: 1.7 } }
export const RUSH = { normal: { label: 'Bình thường', x: 1 }, fast: { label: 'Gấp (48 giờ)', x: 1.25 }, urgent: { label: 'Rất gấp (24 giờ)', x: 1.5 } }

/** Giờ dựng ước tính cho 1 phút thành phẩm ở độ khó tiêu chuẩn */
const HOURS_PER_FINAL_MIN = { short: 2, long: 0.5 }

const round5 = (n: number) => Math.round(n / 5) * 5

export function calcPrice(i: PriceInput) {
  const count = Math.max(1, i.videoCount || 1)
  const review = (Math.max(0, i.rawMinutes) / 60) * 1.2
  const edit = Math.max(0, i.finalMinutes) * HOURS_PER_FINAL_MIN[i.format] * COMPLEXITY[i.complexity].x
  const buffer = (review + edit) * 0.25
  const hours = (review + edit + buffer) * count
  const base = hours * Math.max(0, i.hourlyRate)
  const target = base * RUSH[i.rush].x * (i.sourceFiles ? 1.2 : 1)
  return { hours, anchor: round5(target * 1.4), target: round5(target), floor: round5(target * 0.8) }
}

export function priceTalk(p: { anchor: number; target: number; floor: number }, i: PriceInput): { label: string; line: string }[] {
  const n = Math.max(1, i.videoCount || 1)
  const scope = `${n} ${i.format === 'short' ? 'short-form' : 'long-form'} video${n > 1 ? 's' : ''}`
  const usd = (v: number) => `$${v.toLocaleString('en-US')}`
  return [
    { label: 'Mở giá (Anchor)', line: `For ${scope} with the extra polish, custom graphics and priority in my queue, it's ${usd(p.anchor)}.` },
    { label: 'Giá mục tiêu', line: `For what you described, ${scope} comes to ${usd(p.target)}. That covers the edit, captions, audio cleanup and two rounds of revisions.` },
    { label: 'Khi khách chê cao', line: `I can get it to ${usd(p.floor)} if we trim the scope, for example one revision round and no custom motion graphics. Which of those matters least to you?` },
    { label: 'Sau khi nói giá', line: `How does that sit with what you had in mind?` },
  ]
}
