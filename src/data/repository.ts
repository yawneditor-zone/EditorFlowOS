import type { Database } from '../types'
import { DB_VERSION, migrate } from './migrate'
import { createSeedDatabase } from './seed'

export interface LoadResult {
  db: Database
  warning?: string
}

/**
 * Ranh giới lưu trữ duy nhất của app. Muốn chuyển sang Supabase/PostgreSQL,
 * viết một class khác cùng interface này rồi đổi dòng `repository` ở cuối file.
 */
export interface Repository {
  load(): Promise<LoadResult>
  save(db: Database): Promise<void>
  /** Báo khi dữ liệu bị đổi từ nơi khác (tab khác, máy khác) */
  subscribe(onChange: (db: Database) => void): () => void
}

const KEY = 'editorflow:db'

class LocalStorageRepository implements Repository {
  async load(): Promise<LoadResult> {
    let raw: string | null = null
    try {
      raw = localStorage.getItem(KEY)
    } catch {
      return { db: createSeedDatabase(), warning: 'Trình duyệt đang chặn localStorage. Dữ liệu sẽ mất khi đóng tab, hãy Export JSON.' }
    }
    if (!raw) {
      const db = createSeedDatabase()
      await this.save(db).catch(() => {})
      return { db }
    }
    try {
      return { db: migrate(JSON.parse(raw)) }
    } catch (e) {
      const backupKey = `editorflow:corrupt:${Date.now()}`
      let kept = false
      try {
        localStorage.setItem(backupKey, raw)
        kept = true
      } catch {
        /* hết dung lượng */
      }
      const reason = e instanceof Error ? e.message : 'không rõ'
      return {
        db: createSeedDatabase(),
        warning: `Không đọc được dữ liệu đã lưu (${reason}). ${kept ? `Bản gốc được giữ tại khóa "${backupKey}".` : 'Không sao lưu được bản gốc.'} Đang hiển thị dữ liệu mẫu.`,
      }
    }
  }

  async save(db: Database): Promise<void> {
    localStorage.setItem(KEY, JSON.stringify({ ...db, version: DB_VERSION }))
  }

  subscribe(onChange: (db: Database) => void) {
    const handler = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return
      try {
        onChange(migrate(JSON.parse(e.newValue)))
      } catch {
        /* bỏ qua dữ liệu hỏng từ tab khác */
      }
    }
    window.addEventListener('storage', handler)
    return () => window.removeEventListener('storage', handler)
  }
}

export const repository: Repository = new LocalStorageRepository()
