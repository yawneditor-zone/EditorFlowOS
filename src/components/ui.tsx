import { useEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Check, X, ExternalLink, Inbox } from 'lucide-react'
import { cx, copyText, safeUrl } from '../lib/utils'
import { toast, toastStore } from './toast'

type Variant = 'default' | 'primary' | 'ghost' | 'danger'
const VARIANTS: Record<Variant, string> = {
  default: 'border-line bg-raised hover:bg-hover text-ink',
  primary: 'border-accent bg-accent hover:bg-accent-strong text-white font-medium',
  ghost: 'border-transparent hover:bg-hover text-sub',
  danger: 'border-bad/40 text-bad hover:bg-bad/10',
}

export function Button({ variant = 'default', small, className, type = 'button', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; small?: boolean }) {
  return (
    <button
      type={type}
      className={cx('inline-flex items-center justify-center gap-1.5 rounded-md border whitespace-nowrap transition-colors disabled:opacity-40', small ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-[13px]', VARIANTS[variant], className)}
      {...p}
    />
  )
}

export function CopyButton({ text, label = 'Copy', onCopied, variant = 'default' }: { text: string; label?: string; onCopied?: () => void; variant?: Variant }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      small
      variant={variant}
      onClick={async () => {
        if (!(await copyText(text))) return toast('Không copy được, hãy bôi đen và copy tay', 'bad')
        setDone(true)
        toast('Đã copy')
        onCopied?.()
        setTimeout(() => setDone(false), 1500)
      }}
    >
      {done ? <Check size={13} /> : <Copy size={13} />}
      {label}
    </Button>
  )
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block min-w-0', className)}>
      <span className="mb-1 block text-xs text-muted">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-bad">{error}</span> : hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  )
}

export function Select<T extends string>({ value, onChange, options, className, ...rest }: { value: T; onChange: (v: T) => void; options: readonly (T | { value: T; label: string })[]; className?: string; 'aria-label'?: string }) {
  return (
    <select className={cx('field', className)} value={value} onChange={(e) => onChange(e.target.value as T)} {...rest}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        return (
          <option key={v} value={v}>
            {typeof o === 'string' ? o : o.label}
          </option>
        )
      })}
    </select>
  )
}

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-lg border border-line bg-panel min-w-0', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <h2 className="text-[13px] font-semibold">{title}</h2>
          <div className="flex flex-wrap items-center gap-1.5">{actions}</div>
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  )
}

export type Tone = 'neutral' | 'accent' | 'good' | 'warn' | 'bad'
const TONES: Record<Tone, string> = {
  neutral: 'border-line-strong text-sub',
  accent: 'border-accent/50 text-accent bg-accent/10',
  good: 'border-good/40 text-good bg-good/10',
  warn: 'border-warn/40 text-warn bg-warn/10',
  bad: 'border-bad/50 text-bad bg-bad/10',
}
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cx('inline-flex items-center gap-1 rounded border px-1.5 py-px text-[11px] leading-4 whitespace-nowrap', TONES[tone])}>{children}</span>
)
export const TierBadge = ({ tier, score }: { tier: string; score: number }) => (
  <Badge tone={tier === 'A' ? 'good' : tier === 'B' ? 'accent' : 'neutral'}>
    <span className="num">
      {tier} · {score}/10
    </span>
  </Badge>
)

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line px-4 py-8 text-center text-muted">
      <Inbox size={20} />
      <p className="text-[13px]">{text}</p>
      {action}
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-md border border-line bg-bg p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('rounded px-2.5 py-1 text-xs whitespace-nowrap', value === o.value ? 'bg-hover text-ink' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
        {sub && <p className="text-[13px] text-muted">{sub}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  )
}

export function ExtLink({ url, children }: { url: string; children?: ReactNode }) {
  const href = safeUrl(url)
  if (!href) return url ? <span className="break-all text-muted">{url}</span> : null
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-accent hover:underline">
      {children ?? 'Mở link'} <ExternalLink size={12} />
    </a>
  )
}

/* ---------- Modal / Drawer ---------- */
const stack: symbol[] = []
export function Modal({ title, onClose, children, footer, side, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; side?: boolean; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const me = Symbol()
    stack.push(me)
    const prev = document.activeElement as HTMLElement | null
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack[stack.length - 1] === me) {
        e.stopPropagation()
        close.current()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(me), 1)
      prev?.focus?.()
    }
  }, [])
  return (
    <div className={cx('fixed inset-0 z-40 flex bg-black/60', side ? 'justify-end' : 'items-start justify-center p-3 sm:pt-[8vh]')} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        className={cx('flex min-h-0 flex-col border-line-strong bg-panel shadow-2xl outline-none', side ? 'h-full w-full max-w-2xl border-l' : cx('max-h-full w-full rounded-xl border sm:max-h-[84vh]', wide ? 'max-w-3xl' : 'max-w-lg'))}
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="min-w-0 truncate text-sm font-semibold">{title}</h2>
          <Button variant="ghost" small onClick={onClose} aria-label="Đóng">
            <X size={15} />
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3">{footer}</footer>}
      </div>
    </div>
  )
}

/* ---------- Xác nhận ---------- */
interface Ask {
  message: string
  confirmLabel: string
  resolve: (v: boolean) => void
}
let ask: Ask | null = null
const askListeners = new Set<() => void>()
const askSubscribe = (l: () => void) => {
  askListeners.add(l)
  return () => void askListeners.delete(l)
}
export function confirmAsk(message: string, confirmLabel = 'Xóa'): Promise<boolean> {
  ask?.resolve(false)
  return new Promise((resolve) => {
    ask = { message, confirmLabel, resolve }
    askListeners.forEach((l) => l())
  })
}
function answer(v: boolean) {
  ask?.resolve(v)
  ask = null
  askListeners.forEach((l) => l())
}

export function ConfirmHost() {
  const current = useSyncExternalStore(askSubscribe, () => ask)
  if (!current) return null
  return (
    <div className="relative z-50">
      <Modal
        title="Xác nhận"
        onClose={() => answer(false)}
        footer={
          <>
            <Button onClick={() => answer(false)}>Hủy</Button>
            <Button variant="danger" onClick={() => answer(true)}>
              {current.confirmLabel}
            </Button>
          </>
        }
      >
        <p className="whitespace-pre-line text-sub">{current.message}</p>
      </Modal>
    </div>
  )
}

export function Toaster() {
  const list = useSyncExternalStore(toastStore.subscribe, toastStore.get)
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-20 z-[60] flex flex-col items-center gap-2 md:inset-x-auto md:right-4 md:bottom-4 md:items-end">
      {list.map((t) => (
        <div key={t.id} className={cx('rounded-md border bg-raised px-3 py-2 text-[13px] shadow-xl', t.tone === 'bad' ? 'border-bad/60' : t.tone === 'good' ? 'border-good/50' : 'border-line-strong')}>
          {t.text}
        </div>
      ))}
    </div>
  )
}

export const PrintSheet = ({ text }: { text: string }) => createPortal(<div className="print-sheet">{text}</div>, document.body)
