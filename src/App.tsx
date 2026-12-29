import { useEffect } from 'react'
import { Command, Plus, Zap, X } from 'lucide-react'
import { initStore, dismissWarning, useDb, useStoreReady, useWarning } from './data/store'
import { notifyOverdueInvoices } from './data/actions'
import { cx, todayStr } from './lib/utils'
import { setUi, usePage, useUi, type PageId } from './components/uiStore'
import { NAV } from './components/nav'
import { Button, ConfirmHost, Modal, Toaster } from './components/ui'
import { CommandPalette } from './components/CommandPalette'
import { QuickCapture } from './components/QuickCapture'
import { LeadDrawer } from './components/LeadDrawer'
import { NewLeadModal } from './components/LeadForm'
import { TouchpointForm } from './components/TouchpointForm'
import { Dashboard } from './pages/Dashboard'
import { Crm } from './pages/Crm'
import { Scripts } from './pages/Scripts'
import { Social } from './pages/Social'
import { Onboarding } from './pages/Onboarding'
import { Production } from './pages/Production'
import { Finance } from './pages/Finance'
import { Settings } from './pages/Settings'

const VIEWS: Record<PageId, () => React.JSX.Element> = { dashboard: Dashboard, crm: Crm, scripts: Scripts, social: Social, onboarding: Onboarding, production: Production, finance: Finance, settings: Settings }

export function App() {
  const ready = useStoreReady()
  useEffect(() => void initStore(), [])
  return ready ? <Shell /> : <div className="p-6 text-muted">Đang tải dữ liệu...</div>
}

function Shell() {
  const db = useDb()
  const page = usePage()
  const ui = useUi()
  const warning = useWarning()
  const View = VIEWS[page]
  const due = db.leads.filter((l) => l.nextFollowupDate && l.nextFollowupDate <= todayStr()).length
  const touchLead = db.leads.find((l) => l.id === ui.touch?.leadId)

  useEffect(() => {
    void notifyOverdueInvoices()
    const h = setInterval(() => void notifyOverdueInvoices(), 3600000)
    return () => clearInterval(h)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setUi({ palette: true })
        return
      }
      const el = e.target as HTMLElement
      const typing = el.closest('input, textarea, select, [contenteditable], [role="dialog"]')
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        setUi({ capture: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    document.getElementById('main')?.scrollTo(0, 0)
  }, [page])

  const link = (n: (typeof NAV)[number], mobile = false) => (
    <a
      key={n.id}
      href={`#/${n.id}`}
      aria-current={page === n.id ? 'page' : undefined}
      title={n.label}
      className={cx(
        'relative rounded-md',
        mobile ? 'flex min-w-16 flex-1 flex-col items-center gap-0.5 py-1.5 text-[10px]' : 'flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] md:justify-center lg:justify-start',
        page === n.id ? 'bg-hover text-ink' : 'text-muted hover:bg-raised hover:text-ink',
      )}
    >
      <n.icon size={mobile ? 18 : 16} />
      <span className={mobile ? '' : 'hidden lg:inline'}>{mobile ? n.short : n.label}</span>
      {n.id === 'dashboard' && due > 0 && <span className={cx('num rounded bg-bad/20 px-1 text-[10px] text-bad', mobile ? 'absolute top-0.5 right-2' : 'absolute top-0 right-0 lg:static lg:ml-auto')}>{due}</span>}
    </a>
  )

  return (
    <div className="flex h-full">
      <aside className="hidden w-14 shrink-0 flex-col gap-0.5 border-r border-line bg-panel p-2 md:flex lg:w-56">
        <div className="mb-3 flex items-center gap-2 px-1.5 py-1">
          <span className="grid size-6 place-items-center rounded-md bg-accent text-[11px] font-bold text-white">EF</span>
          <span className="hidden text-sm font-semibold lg:block">EditorFlow</span>
        </div>
        {NAV.map((n) => link(n))}
        <p className="mt-auto hidden px-2 text-[11px] text-muted lg:block">Thuy D. · @yawn.editor<br />Phím C: Quick Capture</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-line bg-panel px-3 py-2">
          <button onClick={() => setUi({ palette: true })} className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1.5 text-left text-[13px] text-muted hover:border-line-strong sm:max-w-sm">
            <Command size={13} />
            <span className="truncate">Tìm hoặc gõ lệnh...</span>
            <kbd className="num ml-auto hidden text-[11px] sm:block">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex gap-2">
            <Button onClick={() => setUi({ newLead: true })} className="max-sm:hidden"><Plus size={14} /> Lead</Button>
            <Button variant="primary" onClick={() => setUi({ capture: true })}><Zap size={14} /> Quick Capture</Button>
          </div>
        </header>
        {warning && (
          <div role="alert" className="flex items-start gap-2 border-b border-warn/40 bg-warn/10 px-4 py-2 text-xs text-warn">
            <span className="flex-1">{warning}</span>
            <button onClick={dismissWarning} aria-label="Đóng cảnh báo"><X size={14} /></button>
          </div>
        )}
        <main id="main" className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1400px] p-3 pb-6 sm:p-5">
            <View />
          </div>
        </main>
        <nav className="flex overflow-x-auto border-t border-line bg-panel px-1 pb-[env(safe-area-inset-bottom)] md:hidden">{NAV.map((n) => link(n, true))}</nav>
      </div>

      {ui.leadId && <LeadDrawer key={ui.leadId} id={ui.leadId} />}
      {ui.newLead && <NewLeadModal onClose={() => setUi({ newLead: false })} />}
      {ui.capture && <QuickCapture onClose={() => setUi({ capture: false })} />}
      {ui.palette && <CommandPalette />}
      {touchLead && (
        <Modal title={`Ghi lần chạm: ${touchLead.name}`} onClose={() => setUi({ touch: null })}>
          <TouchpointForm lead={touchLead} preset={ui.touch ?? undefined} onDone={() => setUi({ touch: null })} onCancel={() => setUi({ touch: null })} />
        </Modal>
      )}
      <ConfirmHost />
      <Toaster />
    </div>
  )
}
