import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Bell,
  AlertCircle,
  Building2,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  LayoutDashboard,
  Menu,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { cx } from './ui'

const navigation = [
  { to: '/', label: 'Yleiskatsaus', icon: LayoutDashboard, end: true },
  { to: '/tyontekijat', label: 'Työntekijät', icon: Users },
  { to: '/siivouskohteet', label: 'Siivouskohteet', icon: Building2 },
  { to: '/vuorosuunnittelu', label: 'Vuorosuunnittelu', icon: CalendarDays },
  { to: '/saatavuus', label: 'Saatavuus', icon: CalendarRange },
  { to: '/sairauksien-hallinta', label: 'Sairauksien hallinta', icon: AlertCircle },
]

export function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  return (
    <div className="min-h-screen bg-[#f7f8f7]">
      {open && (
        <button
          aria-label="Sulje valikko"
          className="fixed inset-0 z-40 bg-zinc-950/30 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={cx(
          'fixed inset-y-0 left-0 z-50 flex w-[254px] flex-col border-r border-zinc-200 bg-white px-4 py-6 transition-transform lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="mb-9 flex items-center justify-between px-3">
          <a href="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime text-sage-700">
              <Sparkles size={19} />
            </span>
            Siivousvuoro
          </a>
          <button className="p-2 lg:hidden" aria-label="Sulje sivupalkki" onClick={() => setOpen(false)}>
            <X size={20} />
          </button>
        </div>
        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-zinc-400">Hallinta</p>
        <nav className="space-y-1" aria-label="Päävalikko">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition',
                  isActive
                    ? 'bg-sage-50 text-sage-700'
                    : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900',
                )
              }
            >
              <Icon size={19} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto">
          <div className="mb-5 rounded-2xl bg-sage-50 p-4">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white text-sage-600">
              <Sparkles size={16} />
            </div>
            <p className="text-sm font-semibold text-sage-700">Sujuvampi viikko</p>
            <p className="mt-1 text-xs leading-relaxed text-sage-600">
              Täytä avoimet vuorot ajoissa ja pidä tiimi aikataulussa.
            </p>
          </div>
          <button className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-zinc-50">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-800 text-xs font-bold text-white">
              ML
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Mikko Laakso</span>
              <span className="block text-xs text-zinc-400">Esihenkilö</span>
            </span>
            <ChevronDown size={15} className="text-zinc-400" />
          </button>
        </div>
      </aside>
      <div className="lg:pl-[254px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-200/70 bg-[#f7f8f7]/90 px-4 backdrop-blur-md sm:px-7 lg:px-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              aria-label="Avaa valikko"
              className="rounded-lg p-2 hover:bg-zinc-100 lg:hidden"
            >
              <Menu size={20} />
            </button>
            <span className="text-sm font-medium text-zinc-500">
              {navigation.find(item => item.to === pathname)?.label || 'Hallinta'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button aria-label="Asetukset" className="rounded-lg p-2 text-zinc-500 hover:bg-white">
              <Settings size={19} />
            </button>
            <button aria-label="Ilmoitukset" className="relative rounded-lg p-2 text-zinc-500 hover:bg-white">
              <Bell size={19} />
              <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full border-2 border-[#f7f8f7] bg-amber-500" />
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] p-4 pb-24 sm:p-7 lg:p-10">
          <Outlet />
        </main>
        <nav
          aria-label="Mobiilinavigaatio"
          className="fixed inset-x-0 bottom-0 z-40 overflow-x-auto border-t border-zinc-200 bg-white px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 lg:hidden"
        >
          <div className="flex gap-1">
            {navigation.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                end={end}
                key={to}
                to={to}
                className={({ isActive }) =>
                  cx(
                    'flex flex-col items-center gap-1 rounded-lg py-1.5 px-2 text-[9px] whitespace-nowrap',
                    isActive ? 'bg-sage-50 font-semibold text-sage-700' : 'text-zinc-400',
                  )
                }
              >
                <Icon size={20} strokeWidth={1.8} />
                <span className="max-w-[64px] truncate">{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}
