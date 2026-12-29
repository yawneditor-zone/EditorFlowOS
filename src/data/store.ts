import { useSyncExternalStore } from 'react'
import type { Database } from '../types'
import { repository } from './repository'
import { toast } from '../components/toast'

let state: Database | null = null
let warning: string | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export async function initStore() {
  if (state) return
  const res = await repository.load()
  if (state) return
  state = res.db
  warning = res.warning ?? null
  repository.subscribe((db) => {
    state = db
    emit()
  })
  emit()
}

/** Cập nhật số lần dùng/phản hồi của mẫu từ Touchpoint */
function derive(db: Database, prev: Database): Database {
  if (db.touchpoints === prev.touchpoints && db.scripts === prev.scripts) return db
  const use = new Map<string, [number, number]>()
  for (const t of db.touchpoints) {
    if (!t.scriptId) continue
    const [u, r] = use.get(t.scriptId) ?? [0, 0]
    use.set(t.scriptId, [u + 1, r + (t.responseStatus === 'Đã trả lời' ? 1 : 0)])
  }
  return {
    ...db,
    scripts: db.scripts.map((s) => {
      const [usageCount, replyCount] = use.get(s.id) ?? [0, 0]
      return s.usageCount === usageCount && s.replyCount === replyCount ? s : { ...s, usageCount, replyCount }
    }),
  }
}

export function getDb(): Database {
  if (!state) throw new Error('Store chưa sẵn sàng')
  return state
}

export function commit(fn: (db: Database) => Database) {
  const prev = getDb()
  state = derive(fn(prev), prev)
  emit()
  repository.save(state).catch(() => toast('Không lưu được (bộ nhớ trình duyệt đầy?). Hãy Export JSON ngay.', 'bad'))
}

export const useStoreReady = () => useSyncExternalStore(subscribe, () => state !== null)
export const useDb = () => useSyncExternalStore(subscribe, getDb)
export const useWarning = () => useSyncExternalStore(subscribe, () => warning)
export function dismissWarning() {
  warning = null
  emit()
}
