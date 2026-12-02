import { CalendarCheck, CheckCircle2, Clock3, MapPin, Plus, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDashboardStats, useEmployees, useLocations, useShifts } from '../hooks'
import { Avatar, Button, ErrorState, Loading, PageTitle } from '../ui'
import { formatDate, shiftStatusLabel } from '../utils'
const today = () => new Date().toISOString().slice(0, 10)
const name = (employee?: { firstName: string; lastName: string }) =>
  employee ? `${employee.firstName} ${employee.lastName}` : 'Ei työntekijää'
export default function Dashboard() {
  const stats = useDashboardStats()
  const shifts = useShifts()
  const employees = useEmployees()
  const locations = useLocations()
  if (stats.isLoading || shifts.isLoading || employees.isLoading || locations.isLoading) return <Loading />
  if (stats.isError || shifts.isError || employees.isError || locations.isError)
    return (
      <ErrorState
        onRetry={() => {
          stats.refetch()
          shifts.refetch()
          employees.refetch()
          locations.refetch()
        }}
      />
    )
  const s = stats.data,
    ss = shifts.data || [],
    es = employees.data || [],
    ls = locations.data || []
  const todayShifts = ss.filter(shift => shift.date === today() && shift.status !== 'CANCELLED')
  const cards = [
    {
      label: 'Työntekijät yhteensä',
      value: s?.summary.employees ?? es.length,
      detail: `${s?.summary.activeEmployees ?? es.filter(e => e.active).length} aktiivista`,
      icon: Users,
      color: 'text-violet-600 bg-violet-100',
    },
    {
      label: 'Vuorot tänään',
      value: s?.summary.todayShifts ?? todayShifts.length,
      detail: `${s?.summary.weekShifts ?? 0} vuoroa tällä viikolla`,
      icon: CalendarCheck,
      color: 'text-sage-700 bg-sage-100',
    },
    {
      label: 'Osoittamattomat vuorot',
      value: s?.summary.unassignedShifts ?? 0,
      detail: `${s?.summary.scheduledHours ?? 0} tuntia suunniteltu`,
      icon: Clock3,
      color: 'text-orange-700 bg-orange-100',
    },
    {
      label: 'Käytettävissä nyt',
      value: s?.summary.availableEmployees ?? 0,
      detail: `${s?.summary.locations ?? ls.length} siivouskohdetta`,
      icon: MapPin,
      color: 'text-sky-700 bg-sky-100',
    },
  ]
  return (
    <>
      <PageTitle
        title="Hyvää päivää!"
        description="Tässä on tiimisi ajantasainen tilanne."
        action={
          <Link to="/vuorosuunnittelu?luo=1">
            <Button>
              <Plus size={17} />
              Luo vuoro
            </Button>
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(stat => (
          <article key={stat.label} className="card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-zinc-500">{stat.label}</p>
              <span className={`rounded-xl p-2.5 ${stat.color}`}>
                <stat.icon size={18} />
              </span>
            </div>
            <p className="mt-4 text-3xl font-bold tracking-tight">{stat.value}</p>
            <p className="mt-2 text-xs text-zinc-400">{stat.detail}</p>
          </article>
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-100 p-5 sm:px-6">
            <div>
              <h2 className="font-bold">Tulevat vuorot</h2>
              <p className="mt-1 text-xs text-zinc-400">Suoraan vuoropalvelusta</p>
            </div>
            <Link to="/vuorosuunnittelu" className="text-xs font-semibold text-sage-700">
              Avaa kalenteri
            </Link>
          </div>
          <div className="space-y-3 p-5 sm:p-6">
            {ss
              .filter(shift => shift.date >= today() && shift.status !== 'CANCELLED')
              .slice(0, 6)
              .map(shift => {
                const emp = shift.employee || es.find(e => e.id === shift.employeeId)
                const loc = shift.location || ls.find(l => l.id === shift.locationId)
                return (
                  <div
                    key={shift.id}
                    className="flex items-center gap-3 rounded-xl border border-zinc-100 p-3"
                  >
                    <div className="w-14 rounded-lg bg-zinc-50 py-2 text-center">
                      <p className="text-[10px] font-semibold uppercase text-zinc-400">
                        {new Date(`${shift.date}T12:00`).toLocaleDateString('fi-FI', { weekday: 'short' })}
                      </p>
                      <p className="text-sm font-bold">{Number(shift.date.slice(-2))}.</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{loc?.name || 'Kohde'}</p>
                      <p className="mt-0.5 truncate text-xs text-zinc-400">
                        {shift.startTime}–{shift.endTime} · {loc?.address}
                      </p>
                    </div>
                    {emp && (
                      <div className="hidden items-center gap-2 sm:flex">
                        <Avatar name={name(emp)} size="sm" />
                        <span className="text-xs text-zinc-500">{emp.firstName}</span>
                      </div>
                    )}{' '}
                    <span
                      className={`rounded-full px-2 py-1 text-[10px] font-semibold ${shift.status === 'UNASSIGNED' ? 'bg-amber-50 text-amber-700' : 'bg-sage-50 text-sage-700'}`}
                    >
                      {shiftStatusLabel(shift.status)}
                    </span>
                  </div>
                )
              })}
            {!ss.some(shift => shift.date >= today() && shift.status !== 'CANCELLED') && (
              <p className="py-12 text-center text-sm text-zinc-400">Ei tulevia vuoroja.</p>
            )}
          </div>
        </section>
        <section className="card p-5 sm:p-6">
          <h2 className="font-bold">Tämän päivän vuorot</h2>
          <p className="mt-1 text-xs text-zinc-400">{formatDate(today(), true)}</p>
          <div className="my-5 flex items-center gap-3 rounded-xl bg-sage-50 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-sage-700">
              <CheckCircle2 size={21} />
            </div>
            <div>
              {' '}
              <p className="text-sm font-bold text-sage-700">
                {s?.summary.todayShifts ?? todayShifts.length} vuoroa tänään
              </p>
              <p className="text-xs text-sage-600">Ajantasainen palvelintieto</p>
            </div>
          </div>
          <div className="space-y-5">
            {todayShifts.map(shift => (
              <div key={shift.id} className="flex gap-3">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-sage-500" />
                <div>
                  <p className="text-xs font-semibold">
                    {shift.startTime}–{shift.endTime}
                  </p>
                  <p className="mt-1 text-sm font-medium">
                    {(shift.location || ls.find(l => l.id === shift.locationId))?.name}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {name(shift.employee || es.find(e => e.id === shift.employeeId))}
                  </p>
                </div>
              </div>
            ))}
            {!todayShifts.length && (
              <p className="py-8 text-center text-sm text-zinc-400">Ei vuoroja tänään.</p>
            )}
          </div>
        </section>
      </div>
    </>
  )
}
