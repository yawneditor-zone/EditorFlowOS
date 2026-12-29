export interface Toast {
  id: number
  text: string
  tone: 'good' | 'bad' | 'info'
}

let toasts: Toast[] = []
let seq = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const toastStore = {
  get: () => toasts,
  subscribe: (l: () => void) => {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

export function toast(text: string, tone: Toast['tone'] = 'good') {
  const id = ++seq
  toasts = [...toasts.slice(-3), { id, text, tone }]
  emit()
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    emit()
  }, tone === 'bad' ? 6000 : 2600)
}
