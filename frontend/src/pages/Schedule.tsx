import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  XCircle,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { ApiError } from '../api'
import {
  useAvailability,
  useCancelShift,
  useEmployees,
  useLocations,
  useSaveShift,
  useShifts,
} from '../hooks'
import type { Employee, Location, Shift, ShiftPayload, ConflictDetails, AlternativeEmployee } from '../types'
import {
  Avatar,
  Button,
  ConfirmDialog,
  Empty,
  ErrorState,
  Field,
  Loading,
  Modal,
  PageTitle,
  Select,
  cx,
  useToast,
} from '../ui'
import { formatDate, shiftStatusLabel } from '../utils'

const todayKey = (offset = 0) => {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}
const employeeName = (employee?: Employee) =>
  employee ? `${employee.firstName} ${employee.lastName}` : 'Tuntematon työntekijä'
const defaultShift = (): ShiftPayload => ({
  date: todayKey(),
  startTime: '08:00',
  endTime: '12:00',
  employeeId: 0,
  locationId: 0,
})
const availabilityEmployee = (item: import('../types').AvailabilityGroup) =>
  'employee' in item ? item.employee : item

export function ConflictAlternatives({
  conflictingShift,
  alternatives,
  onSelect,
}: {
  conflictingShift?: Shift
  alternatives: AlternativeEmployee[]
  onSelect: (employee: Employee) => void
}) {
  return (
    <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <div className="flex gap-2 text-amber-900">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-bold">Työntekijällä on päällekkäinen vuoro</p>
          <p className="mt-1 text-xs text-amber-700">
            {conflictingShift
              ? `Päällekkäinen aika ${conflictingShift.startTime}–${conflictingShift.endTime}.`
              : 'Valitse toinen vapaa työntekijä.'}
          </p>
        </div>
      </div>
      {alternatives.length ? (
        <div className="mt-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-amber-700">
            Ehdotetut vapaat työntekijät
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {alternatives.map(employee => (
              <button
                type="button"
                key={employee.id}
                onClick={() => onSelect(employee)}
                className="flex items-center gap-2 rounded-lg border border-amber-200 bg-white p-2 text-left hover:border-sage-400 hover:ring-2 hover:ring-sage-100"
              >
                <Avatar name={employeeName(employee)} size="sm" />
                <span>
                  <span className="block text-xs font-semibold">{employeeName(employee)}</span>
                  <span className="text-[10px] text-sage-700">
                    {employee.skills.join(' · ') || 'Vapaa tähän vuoroon'}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-amber-800">
          Muita soveltuvia vapaita työntekijöitä ei ole tällä hetkellä.
        </p>
      )}
    </div>
  )
}

export function ShiftForm({
  initial,
  employees,
  locations,
  onClose,
}: {
  initial: ShiftPayload & { id?: number }
  employees: Employee[]
  locations: Location[]
  onClose: () => void
}) {
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState<ConflictDetails | null>(null)
  const save = useSaveShift()
  const toast = useToast()
  const valid =
    !!form.date &&
    !!form.startTime &&
    !!form.endTime &&
    !!form.employeeId &&
    !!form.locationId &&
    form.startTime < form.endTime
  const availability = useAvailability({ ...form, excludeShiftId: initial.id }, valid)
  const set = (key: keyof ShiftPayload, value: string | number) => {
    setForm(previous => ({ ...previous, [key]: value }))
    setConflict(null)
    setError('')
  }
  const selectLocation = (id: number) => {
    const location = locations.find(l => l.id === id)
    set('locationId', id)
    if (location)
      setForm(p => ({ ...p, startTime: location.defaultStartTime, endTime: location.defaultEndTime }))
  }
  const submit = async (event?: FormEvent, retryEmployee?: number) => {
    event?.preventDefault()
    const payload = { ...form, employeeId: retryEmployee || form.employeeId }
    if (!valid) {
      setError('Täytä kaikki kentät. Päättymisajan tulee olla aloituksen jälkeen.')
      return
    }
    try {
      await save.mutateAsync({ id: initial.id, ...payload })
      toast(initial.id ? 'Vuoro päivitettiin.' : 'Vuoro luotiin.')
      onClose()
    } catch (caught) {
      if (caught instanceof ApiError && caught.conflict) {
        setConflict(caught.conflict)
        setError(caught.conflict.message)
        toast(caught.conflict.message, 'error')
      } else {
        const message = caught instanceof Error ? caught.message : 'Vuoron tallennus epäonnistui.'
        setError(message)
        toast(message, 'error')
      }
    }
  }
  const selectAlternative = async (employee: Employee) => {
    setForm(p => ({ ...p, employeeId: employee.id }))
    setConflict(null)
    setError('')
    await submit(undefined, employee.id)
  }
  const availableEmployees = employees.filter(
    e =>
      e.active &&
      (!availability.data ||
        availability.data.available.some(item => availabilityEmployee(item).id === e.id) ||
        availability.data.assigned.some(item => availabilityEmployee(item).id === e.id)),
  )
  return (
    <Modal
      title={initial.id ? 'Muokkaa vuoroa' : 'Luo uusi vuoro'}
      subtitle="Valitse kohde, aika ja pätevä työntekijä."
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Päivämäärä" required>
            <input type="date" required value={form.date} onChange={e => set('date', e.target.value)} />
          </Field>
          <Field label="Siivouskohde" required>
            <select
              required
              value={form.locationId || ''}
              onChange={e => selectLocation(Number(e.target.value))}
            >
              <option value="">Valitse kohde</option>
              {locations.map(location => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {locations.find(l => l.id === form.locationId)?.requiredSkills.length ? (
          <p className="rounded-xl bg-sage-50 p-3 text-xs text-sage-700">
            <b>Vaaditut osaamiset:</b>{' '}
            {locations.find(l => l.id === form.locationId)?.requiredSkills.join(', ')}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Alkaa" required>
            <input
              type="time"
              required
              value={form.startTime}
              onChange={e => set('startTime', e.target.value)}
            />
          </Field>
          <Field label="Päättyy" required>
            <input type="time" required value={form.endTime} onChange={e => set('endTime', e.target.value)} />
          </Field>
        </div>
        <Field label="Työntekijä" required>
          <select
            required
            value={form.employeeId || ''}
            onChange={e => set('employeeId', Number(e.target.value))}
          >
            <option value="">Valitse työntekijä</option>
            {(conflict
              ? conflict.alternativeEmployees.concat(
                  availableEmployees,
                  employees.filter(e => e.id === form.employeeId),
                )
              : availableEmployees.concat(employees.filter(e => e.id === form.employeeId))
            )
              .filter((e, i, all) => all.findIndex(x => x.id === e.id) === i)
              .map(employee => (
                <option key={employee.id} value={employee.id}>
                  {employeeName(employee)} · {employee.employeeNumber}
                </option>
              ))}
          </select>
        </Field>
        {availability.isLoading && form.employeeId > 0 && (
          <p className="text-xs text-zinc-400">Tarkistetaan saatavuutta…</p>
        )}
        {availability.isError && (
          <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
            Saatavuutta ei voitu tarkistaa. Yritä tallennusta uudelleen.
          </p>
        )}
        {conflict && (
          <ConflictAlternatives
            conflictingShift={conflict.conflictingShift}
            alternatives={conflict.alternativeEmployees}
            onSelect={selectAlternative}
          />
        )}
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-zinc-100 pt-5">
          <Button type="button" variant="secondary" onClick={onClose}>
            Peruuta
          </Button>
          <Button disabled={save.isPending || !valid}>
            {save.isPending ? 'Tallennetaan…' : initial.id ? 'Tallenna muutokset' : 'Luo vuoro'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function Schedule() {
  const employees = useEmployees()
  const locations = useLocations()
  const shifts = useShifts()
  const cancel = useCancelShift()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState<(ShiftPayload & { id?: number }) | null>(null)
  const [canceling, setCanceling] = useState<Shift | null>(null)
  const [offset, setOffset] = useState(0)
  const [locationFilter, setLocationFilter] = useState('all')
  useEffect(() => {
    if (params.get('luo') === '1') {
      setForm(defaultShift())
      params.delete('luo')
      setParams(params, { replace: true })
    }
  }, [])
  if (employees.isLoading || locations.isLoading || shifts.isLoading) return <Loading />
  if (employees.isError || locations.isError || shifts.isError)
    return (
      <ErrorState
        onRetry={() => {
          employees.refetch()
          locations.refetch()
          shifts.refetch()
        }}
      />
    )
  const es = employees.data || []
  const ls = locations.data || []
  const ss = shifts.data || []
  const days = Array.from({ length: 7 }, (_, i) => todayKey(offset + i))
  const visible = ss.filter(
    s => days.includes(s.date) && (locationFilter === 'all' || s.locationId === Number(locationFilter)),
  )
  const cancelShift = async () => {
    if (!canceling) return
    try {
      await cancel.mutateAsync(canceling.id)
      setCanceling(null)
      toast('Vuoro peruttiin.')
    } catch {
      toast('Vuoron peruminen epäonnistui.', 'error')
    }
  }
  return (
    <>
      <PageTitle
        title="Vuorosuunnittelu"
        description="Suunnittele ja vahvista tiimisi siivousvuorot."
        action={
          <Button onClick={() => setForm(defaultShift())}>
            <Plus size={17} />
            Luo vuoro
          </Button>
        }
      />
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-1">
          <button
            aria-label="Edellinen viikko"
            className="rounded-lg p-2"
            onClick={() => setOffset(v => v - 7)}
          >
            <ChevronLeft size={17} />
          </button>
          <button className="min-w-44 px-2 text-sm font-semibold" onClick={() => setOffset(0)}>
            {formatDate(days[0])} – {formatDate(days[6])}
          </button>
          <button
            aria-label="Seuraava viikko"
            className="rounded-lg p-2"
            onClick={() => setOffset(v => v + 7)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <Select label="Kohdesuodatin" value={locationFilter} onChange={setLocationFilter}>
          <option value="all">Kaikki kohteet</option>
          {ls.map(l => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </Select>
      </div>
      <section className="card overflow-hidden">
        <div className="hidden grid-cols-7 border-b border-zinc-200 bg-zinc-50 md:grid">
          {days.map(date => (
            <div key={date} className="border-r border-zinc-200 p-3 text-center last:border-0">
              <p className="text-[10px] font-bold uppercase text-zinc-400">
                {new Date(`${date}T12:00`).toLocaleDateString('fi-FI', { weekday: 'short' })}
              </p>
              <p
                className={`mx-auto mt-1 flex h-8 w-8 items-center justify-center rounded-full font-semibold ${date === todayKey() ? 'bg-sage-700 text-white' : ''}`}
              >
                {Number(date.slice(-2))}
              </p>
            </div>
          ))}
        </div>
        <div className="divide-y divide-zinc-100 md:grid md:grid-cols-7 md:divide-x md:divide-y-0">
          {days.map(day => (
            <div key={day} className="min-h-28 p-3 md:min-h-[390px]">
              <div className="mb-3 flex items-center justify-between md:hidden">
                <p className="text-sm font-bold">{formatDate(day, true)}</p>
                <Button
                  variant="ghost"
                  className="!p-1.5"
                  onClick={() => setForm({ ...defaultShift(), date: day })}
                >
                  <Plus size={16} />
                </Button>
              </div>
              <div className="space-y-2">
                {visible
                  .filter(s => s.date === day)
                  .map(shift => {
                    const employee = shift.employee || es.find(e => e.id === shift.employeeId)
                    const location = shift.location || ls.find(l => l.id === shift.locationId)
                    const canceled = shift.status === 'CANCELLED' || shift.status === 'peruttu'
                    return (
                      <article
                        key={shift.id}
                        className={cx(
                          'rounded-xl border p-2.5',
                          canceled ? 'border-zinc-100 bg-zinc-50 opacity-60' : 'border-sage-100 bg-sage-50',
                        )}
                      >
                        <p className="flex items-center justify-between text-[10px] font-bold">
                          <span>
                            {shift.startTime}–{shift.endTime}
                          </span>
                          {canceled ? (
                            <XCircle size={13} />
                          ) : (
                            <button
                              aria-label="Muokkaa vuoroa"
                              onClick={() =>
                                setForm({
                                  date: shift.date,
                                  startTime: shift.startTime,
                                  endTime: shift.endTime,
                                  employeeId: shift.employeeId,
                                  locationId: shift.locationId,
                                  id: shift.id,
                                })
                              }
                            >
                              <Edit3 size={12} />
                            </button>
                          )}
                        </p>{' '}
                        <p className="mt-2 truncate text-xs font-semibold">
                          {location?.name || 'Tuntematon kohde'}
                        </p>
                        <p
                          className={`mt-1 text-[9px] font-bold uppercase tracking-wide ${canceled ? 'text-zinc-400' : shift.status === 'UNASSIGNED' ? 'text-amber-700' : 'text-sage-700'}`}
                        >
                          {shiftStatusLabel(shift.status)}
                        </p>
                        <div className="mt-3 flex items-center justify-between gap-1">
                          <span className="flex min-w-0 items-center gap-1">
                            <Avatar name={employeeName(employee)} size="sm" />
                            <span className="truncate text-[10px]">
                              {employee?.firstName || 'Ei työntekijää'}
                            </span>
                          </span>
                          {!canceled && (
                            <button
                              aria-label="Peru vuoro"
                              onClick={() => setCanceling(shift)}
                              className="rounded p-1 text-zinc-400 hover:text-red-600"
                            >
                              <XCircle size={14} />
                            </button>
                          )}
                        </div>
                      </article>
                    )
                  })}
              </div>
              {!visible.some(s => s.date === day) && (
                <button
                  className="group hidden h-60 w-full flex-col items-center justify-center text-xs text-zinc-300 md:flex"
                  onClick={() => setForm({ ...defaultShift(), date: day })}
                >
                  <Plus size={18} className="mb-1 opacity-0 group-hover:opacity-100" />
                  Ei vuoroja
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
      {form && <ShiftForm initial={form} employees={es} locations={ls} onClose={() => setForm(null)} />}
      <ConfirmDialog
        open={!!canceling}
        title="Perutaanko vuoro?"
        message={`Vuoro ${canceling?.startTime}–${canceling?.endTime} peruutetaan.`}
        onClose={() => setCanceling(null)}
        onConfirm={cancelShift}
        busy={cancel.isPending}
      />
    </>
  )
}
