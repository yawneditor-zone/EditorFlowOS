import { useSyncExternalStore } from 'react'
import type { TouchType, Platform } from '../types'
import type { VarValues } from '../data/scripts'

export const PAGES = ['dashboard', 'crm', 'scripts', 'social', 'onboarding', 'production', 'finance', 'settings'] as const
export type PageId = (typeof PAGES)[number]

export interface TouchPreset {
  leadId?: string
  type?: TouchType
  platform?: Platform
  content?: string
  scriptId?: string
}

interface UiState {
  leadId: string | null
  touch: TouchPreset | null
  capture: boolean
  palette: boolean
  newLead: boolean
}

let ui: UiState = { leadId: null, touch: null, capture: false, palette: false, newLead: false }
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export function setUi(patch: Partial<UiState>) {
  ui = { ...ui, ...patch }
  listeners.forEach((l) => l())
}
export const useUi = () => useSyncExternalStore(subscribe, () => ui)
export const openLead = (leadId: string) => setUi({ leadId, palette: false, newLead: false, capture: false })

const readPage = (): PageId => {
  const p = location.hash.replace(/^#\//, '') as PageId
  return PAGES.includes(p) ? p : 'dashboard'
}
export const usePage = () =>
  useSyncExternalStore((l) => {
    window.addEventListener('hashchange', l)
    return () => window.removeEventListener('hashchange', l)
  }, readPage)
export const goTo = (p: PageId) => {
  location.hash = `/${p}`
}

/** Biến điền kịch bản, dùng chung cho Script Studio và Command Palette */
const VAR_KEY = 'editorflow:vars'
let vars: Partial<VarValues> = (() => {
  try {
    return JSON.parse(localStorage.getItem(VAR_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
})()
export function setVars(next: Partial<VarValues>) {
  vars = next
  try {
    localStorage.setItem(VAR_KEY, JSON.stringify(next))
  } catch {
    /* chỉ là tiện ích, bỏ qua nếu không lưu được */
  }
  listeners.forEach((l) => l())
}
export const useVars = () => useSyncExternalStore(subscribe, () => vars)
