import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Copy, ListPlus, User, Zap, UserPlus } from 'lucide-react'
import { useDb } from '../data/store'
import { upsert } from '../data/actions'
import { fillTemplate } from '../data/scripts'
import { copyText, cx, todayStr, uid } from '../lib/utils'
import { Modal } from './ui'
import { toast } from './toast'
import { goTo, openLead, setUi, useVars } from './uiStore'
import { NAV } from './nav'

interface Cmd {
  key: string
  group: string
  label: string
  hint?: string
  icon: typeof User
  run: () => void
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

export function CommandPalette() {
  const db = useDb()
  const vars = useVars()
  const [q, setQ] = useState('')
  const [index, setIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const close = () => setUi({ palette: false })

  const all: Cmd[] = [
    { key: 'qc', group: 'Hành động', label: 'Quick Capture', icon: Zap, run: () => setUi({ capture: true }) },
    { key: 'nl', group: 'Hành động', label: 'Thêm lead mới', icon: UserPlus, run: () => setUi({ newLead: true }) },
    ...NAV.map((n) => ({ key: n.id, group: 'Chuyển module', label: n.label, icon: ArrowRight, run: () => goTo(n.id) })),
    ...db.leads.map((l) => ({ key: l.id, group: 'Khách hàng', label: l.name, hint: [l.companyOrChannel, l.handle, l.email].filter(Boolean).join(' · '), icon: User, run: () => openLead(l.id) })),
    ...db.scripts.map((s) => ({
      key: s.id, group: 'Copy kịch bản', label: s.title, hint: s.channel, icon: Copy,
      run: () => void copyText(fillTemplate(s.englishBody, vars)).then((ok) => toast(ok ? `Đã copy: ${s.title}` : 'Không copy được', ok ? 'good' : 'bad')),
    })),
  ]
  const words = fold(q).split(/\s+/).filter(Boolean)
  const matched = all.filter((c) => words.every((w) => fold(`${c.group} ${c.label} ${c.hint ?? ''}`).includes(w)))
  const limited = q ? matched.slice(0, 30) : matched.filter((c) => c.group !== 'Copy kịch bản').slice(0, 16)
  const items: Cmd[] = q.trim()
    ? [...limited, {
        key: 'task', group: 'Hành động', label: `Tạo task: "${q.trim()}"`, hint: 'Hạn hôm nay', icon: ListPlus,
        run: () => {
          upsert('tasks', { id: uid('task'), title: q.trim(), dueDate: todayStr(), done: false, isSample: false })
          toast('Đã tạo task cho hôm nay')
        },
      }]
    : limited

  const active = Math.min(index, items.length - 1)
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const run = (c?: Cmd) => {
    if (!c) return
    close()
    c.run()
  }

  return (
    <Modal title="Lệnh nhanh" onClose={close}>
      <input
        autoFocus
        className="field mb-2"
        placeholder="Tìm khách, module, kịch bản... hoặc gõ tên task"
        value={q}
        onChange={(e) => { setQ(e.target.value); setIndex(0) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(Math.min(active + 1, items.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(Math.max(active - 1, 0)) }
          if (e.key === 'Enter') { e.preventDefault(); run(items[active]) }
        }}
      />
      <div ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto">
        {items.map((c, i) => (
          <div key={c.key}>
            {c.group !== items[i - 1]?.group && <p className="px-2 pt-2 pb-1 text-[11px] text-muted">{c.group}</p>}
            <button role="option" aria-selected={i === active} onMouseMove={() => setIndex(i)} onClick={() => run(c)} className={cx('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px]', i === active && 'bg-hover')}>
              <c.icon size={14} className="shrink-0 text-muted" />
              <span className="min-w-0 truncate">{c.label}</span>
              {c.hint && <span className="ml-auto max-w-[40%] shrink-0 truncate text-xs text-muted">{c.hint}</span>}
            </button>
          </div>
        ))}
      </div>
    </Modal>
  )
}
