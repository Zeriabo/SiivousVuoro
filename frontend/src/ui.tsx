import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, ChevronDown, LoaderCircle, Search, X } from 'lucide-react'

export const cx = (...values: (string | false | undefined)[]) => values.filter(Boolean).join(' ')

export function Button({
  variant = 'primary',
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
}) {
  return (
    <button
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:ring-offset-2',
        variant === 'primary' && 'bg-sage-700 text-white hover:bg-sage-600',
        variant === 'secondary' && 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50',
        variant === 'ghost' && 'text-zinc-600 hover:bg-zinc-100',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
}) {
  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', escape)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', escape)
      document.body.style.overflow = ''
    }
  }, [onClose])
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'max-h-[94vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
        )}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
          </div>
          <button
            aria-label="Sulje"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  onConfirm,
  onClose,
  busy = false,
}: {
  open: boolean
  title: string
  message: string
  onConfirm: () => void
  onClose: () => void
  busy?: boolean
}) {
  if (!open) return null
  return (
    <Modal title={title} onClose={onClose}>
      <div className="mb-5 flex gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800">
        <AlertTriangle className="mt-0.5 shrink-0" size={18} />
        <p>{message}</p>
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Peruuta
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Peruutetaan…' : 'Vahvista'}
        </Button>
      </div>
    </Modal>
  )
}

const ToastContext = createContext<(text: string, kind?: 'success' | 'error') => void>(() => undefined)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; kind: 'success' | 'error' } | null>(null)
  const show = (text: string, kind: 'success' | 'error' = 'success') => setToast({ text, kind })
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(id)
  }, [toast])
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div
          role="status"
          className={cx(
            'fixed bottom-24 right-4 z-[60] flex max-w-sm items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl md:bottom-6',
            toast.kind === 'error' ? 'bg-red-600' : 'bg-zinc-900',
          )}
        >
          {toast.kind === 'success' ? <Check size={17} /> : <AlertTriangle size={17} />}
          {toast.text}
          <button aria-label="Sulje ilmoitus" onClick={() => setToast(null)}>
            <X size={15} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  )
}
export const useToast = () => useContext(ToastContext)

export function Field({
  label,
  children,
  error,
  required,
}: {
  label: string
  children: ReactNode
  error?: string
  required?: boolean
}) {
  return (
    <label className="block text-sm font-medium text-zinc-700">
      {label}
      {required && <span className="text-red-500"> *</span>}
      <span className="mt-1.5 block [&_input]:field-input [&_select]:field-input [&_textarea]:field-input">
        {children}
      </span>
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <div className="relative min-w-0 sm:max-w-xs">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={17} />
      <input
        aria-label={placeholder}
        className="field-input w-full pl-9"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  )
}

export function Select({
  value,
  onChange,
  children,
  label,
}: {
  value: string
  onChange: (value: string) => void
  children: ReactNode
  label: string
}) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="field-input appearance-none pr-9"
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400"
        size={15}
      />
    </div>
  )
}

export function MultiSelect({
  value,
  onChange,
  suggestions,
  disabled = false,
}: {
  value: string[]
  onChange: (value: string[]) => void
  suggestions: string[]
  disabled?: boolean
}) {
  const options = [...new Set([...suggestions, ...value])]
  return (
    <select
      multiple
      size={Math.max(3, Math.min(options.length, 6))}
      value={value}
      disabled={disabled}
      onChange={e => onChange(Array.from(e.target.selectedOptions, option => option.value))}
    >
      {options.map(item => (
        <option key={item} value={item}>
          {item}
        </option>
      ))}
    </select>
  )
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
        <Search size={22} />
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-500">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Loading() {
  return (
    <div
      role="status"
      aria-label="Ladataan"
      className="flex min-h-56 items-center justify-center text-zinc-400"
    >
      <LoaderCircle className="animate-spin" size={28} />
      <span className="sr-only">Ladataan</span>
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
      <h3 className="font-semibold text-red-900">Tietojen lataus epäonnistui</h3>
      <p className="mb-4 text-sm text-red-700">Tarkista yhteys tai yritä uudelleen.</p>
      <Button variant="secondary" onClick={onRetry}>
        Yritä uudelleen
      </Button>
    </div>
  )
}

export function PageTitle({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-zinc-500">{description}</p>
      </div>
      {action}
    </header>
  )
}

export function Avatar({
  name,
  color = '#6f927e',
  size = 'md',
}: {
  name: string
  color?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const initialsText = initials(name)
  return (
    <span
      style={{ background: `${color}1f`, color }}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold',
        size === 'sm' && 'h-8 w-8 text-xs',
        size === 'md' && 'h-10 w-10 text-xs',
        size === 'lg' && 'h-14 w-14 text-sm',
      )}
    >
      {initialsText}
    </span>
  )
}
const initials = (name: string) =>
  name
    .split(' ')
    .map(v => v[0])
    .join('')
    .slice(0, 2)
