export function uid(prefix = 'id'): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6)
  return `${prefix}_${rand}`
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Ngày theo giờ địa phương, dạng YYYY-MM-DD */
export const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayStr = () => toDateStr(new Date())
export function parseDate(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function addDays(s: string, n: number): string {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}
export const diffDays = (a: string, b: string) => Math.round((parseDate(a).getTime() - parseDate(b).getTime()) / 86400000)
export const localDay = (iso: string) => toDateStr(new Date(iso))
export function weekStart(s = todayStr()): string {
  const d = parseDate(s)
  return addDays(s, -((d.getDay() + 6) % 7))
}
export function fmtDate(s: string | null | undefined): string {
  if (!s) return '—'
  const d = s.length > 10 ? new Date(s) : parseDate(s)
  if (Number.isNaN(d.getTime())) return '—'
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}
export function fmtDateTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : `${fmtDate(iso)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export function relDay(s: string): string {
  const n = diffDays(s, todayStr())
  if (n === 0) return 'Hôm nay'
  if (n === 1) return 'Ngày mai'
  return n < 0 ? `Quá hạn ${-n} ngày` : `Còn ${n} ngày`
}

export const fmtUsd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
export const fmtVnd = (usd: number, rate: number) => `${Math.round(usd * rate).toLocaleString('vi-VN')} ₫`
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0)
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** Chỉ cho mở link http(s), tránh javascript: từ dữ liệu nhập vào */
export function safeUrl(url: string): string | null {
  const t = url.trim()
  if (!t) return null
  if (/^https?:\/\//i.test(t)) return t
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(t)) return `https://${t}`
  return null
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

export function download(filename: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
