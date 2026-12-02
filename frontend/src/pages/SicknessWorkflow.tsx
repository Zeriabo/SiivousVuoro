import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  Loader,
  MapPin,
  MessageSquare,
  Plus,
  TrendingUp,
  X,
  Trash2,
} from 'lucide-react'
import {
  useEmployees,
  useLocations,
  useMarkSick,
  useCancelSickness,
  useShifts,
  useAssignShift,
  errorMessage,
} from '../hooks'
import { api, type SicknessResponse } from '../api'
import { Button, ConfirmDialog, ErrorState, Field, Loading, Modal, PageTitle, useToast } from '../ui'
import type { Shift, Employee } from '../types'

const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const name = (e?: { firstName: string; lastName: string } | null) =>
  e ? `${e.firstName} ${e.lastName}` : '(Ei osoitettu)'

interface SicknessState {
  step: 'select' | 'confirm' | 'review' | 'results' | 'cancel'
  employeeId?: number
  date?: string
  reason?: string
  affectedShifts?: Shift[]
  replacements?: SicknessResponse['replacements']
  error?: { type: string; message: string }
  cancelSuccess?: boolean
}

interface DemoScenario {
  id: string
  title: string
  description: string
  employeeId: number
  affectedShifts: number
  reason: string
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'scenario-1',
    title: 'Influenssa',
    description: 'Työntekijä on sairastunut influenssaan',
    employeeId: 2,
    affectedShifts: 2,
    reason: 'Influenssa',
  },
  {
    id: 'scenario-2',
    title: 'Sairasloma',
    description: 'Yllättävä sairaus, joka vaatii poissaoloa',
    employeeId: 3,
    affectedShifts: 1,
    reason: 'Sairasloma',
  },
  {
    id: 'scenario-3',
    title: 'Niska-hartia-oireyhtymä',
    description: 'Työntekijä ei pysty tekemään fyysisesti rasittavaa työtä',
    employeeId: 4,
    affectedShifts: 3,
    reason: 'Niska-hartia-oireyhtymä',
  },
]

export default function SicknessWorkflow() {
  const toast = useToast()
  const employees = useEmployees()
  const locations = useLocations()
  const shifts = useShifts()
  const markSick = useMarkSick()
  const cancelSickness = useCancelSickness()

  const [state, setState] = useState<SicknessState>({ step: 'select' })
  const [showDemo, setShowDemo] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [assigned, setAssigned] = useState<Record<number, Employee>>({})

  if (employees.isLoading || locations.isLoading || shifts.isLoading) return <Loading />
  if (employees.isError || locations.isError || shifts.isError) {
    return (
      <ErrorState
        onRetry={() => {
          employees.refetch()
          locations.refetch()
          shifts.refetch()
        }}
      />
    )
  }

  const emp = employees.data || []
  const locs = locations.data || []
  const ss = shifts.data || []

  const handleSelectEmployee = (employeeId: number) => {
    setState({ step: 'confirm', employeeId, date: today() })
  }

  const handleDemoScenario = (scenario: DemoScenario) => {
    setState({
      step: 'confirm',
      employeeId: scenario.employeeId,
      date: today(),
      reason: scenario.reason,
    })
    setShowDemo(false)
  }

  const handleMarkSick = async () => {
    if (!state.employeeId || !state.date) {
      setState(s => ({ ...s, error: { type: 'error', message: 'Valitse työntekijä ja päivämäärä' } }))
      return
    }

    try {
      const employee = emp.find(e => e.id === state.employeeId)
      if (!employee) {
        setState(s => ({
          ...s,
          error: { type: 'error', message: 'Työntekijää ei löytynyt' },
        }))
        return
      }

      const response = await markSick.mutateAsync({
        employeeId: state.employeeId,
        date: state.date,
        reason: state.reason || 'Merkitty poissa olevaksi',
      })

      setState(s => ({
        ...s,
        step: 'results',
        affectedShifts: response.affectedShifts,
        replacements: response.replacements,
        error: undefined,
      }))
      setAssigned({})
      setShowConfirm(false)

      toast(`${name(employee)} merkitty poissa olevaksi.`, 'success')
    } catch (err) {
      const message = errorMessage(err)
      setState(s => ({
        ...s,
        error: { type: 'error', message },
      }))
      toast(message, 'error')
    }
  }

  const handleCancelSickness = async () => {
    if (!state.employeeId || !state.date) {
      setState(s => ({ ...s, error: { type: 'error', message: 'Valitse työntekijä ja päivämäärä' } }))
      return
    }

    try {
      const employee = emp.find(e => e.id === state.employeeId)
      if (!employee) {
        setState(s => ({
          ...s,
          error: { type: 'error', message: 'Työntekijää ei löytynyt' },
        }))
        return
      }

      await cancelSickness.mutateAsync({
        employeeId: state.employeeId,
        date: state.date,
      })

      setState(s => ({
        ...s,
        step: 'select',
        cancelSuccess: true,
      }))

      toast(`${name(employee)} merkitty jälleen saatavilla olevaksi.`, 'success')
    } catch (err) {
      const message = errorMessage(err)
      setState(s => ({
        ...s,
        error: { type: 'error', message },
      }))
      toast(message, 'error')
    }
  }

  const handleReset = () => {
    setState({ step: 'select' })
    setAssigned({})
  }

  const getAffectedShiftsByDay = (): Record<string, Shift[]> => {
    const grouped: Record<string, Shift[]> = {}
    state.affectedShifts?.forEach(shift => {
      if (!grouped[shift.date]) grouped[shift.date] = []
      grouped[shift.date].push(shift)
    })
    return grouped
  }

  const shiftsByDay = getAffectedShiftsByDay()
  const selectedEmp = state.employeeId ? emp.find(e => e.id === state.employeeId) : null

  return (
    <>
      <PageTitle
        title="Sairauksien hallinta"
        description="Hallitse työntekijöiden poissaoloja ja löydä korvikkeita."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowDemo(true)}>
              <TrendingUp size={16} />
              Demo-skenaariot
            </Button>
            {state.step !== 'select' && (
              <Button variant="secondary" onClick={handleReset}>
                <X size={16} />
                Peruuta
              </Button>
            )}
          </div>
        }
      />

      {state.step === 'select' && (
        <>
          <section className="card mb-6 p-6">
            <h2 className="mb-4 text-lg font-bold">Merkitse poissa olevaksi</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {emp
                .filter(e => e.active)
                .map(employee => (
                  <button
                    key={employee.id}
                    onClick={() => handleSelectEmployee(employee.id)}
                    className="rounded-xl border border-zinc-200 p-4 text-left transition hover:border-sage-500 hover:bg-sage-50"
                  >
                    <p className="font-semibold">{name(employee)}</p>
                    <p className="mt-1 text-xs text-zinc-500">{employee.skills.join(', ')}</p>
                    <p className="mt-2 text-[10px] text-zinc-400">#{employee.employeeNumber}</p>
                  </button>
                ))}
            </div>
          </section>

          <section className="card p-6">
            <h2 className="mb-4 text-lg font-bold">Peruuta poissaolo</h2>
            <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              <p className="font-semibold mb-3">Merkitse työntekijä jälleen saatavilla olevaksi</p>
              <div className="space-y-3">
                <Field label="Valitse työntekijä">
                  <select
                    value={state.employeeId || ''}
                    onChange={e => setState(s => ({ ...s, employeeId: parseInt(e.target.value) }))}
                    className="w-full"
                  >
                    <option value="">Valitse työntekijä...</option>
                    {emp
                      .filter(e => e.active)
                      .map(employee => (
                        <option key={employee.id} value={employee.id}>
                          {name(employee)}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Päivämäärä">
                  <input
                    type="date"
                    value={state.date || today()}
                    onChange={e => setState(s => ({ ...s, date: e.target.value }))}
                  />
                </Field>
              </div>
              <div className="mt-4 flex gap-3">
                <Button
                  variant="secondary"
                  onClick={() => setState(s => ({ ...s, employeeId: undefined, date: undefined }))}
                >
                  Tyhjennä
                </Button>
                <Button
                  onClick={() => setShowCancelConfirm(true)}
                  disabled={!state.employeeId || !state.date || cancelSickness.isPending}
                  className="bg-amber-600 hover:bg-amber-700"
                >
                  {cancelSickness.isPending ? (
                    <>
                      <Loader className="animate-spin" size={16} />
                      Käsitellään...
                    </>
                  ) : (
                    <>
                      <Trash2 size={16} />
                      Peruuta poissaolo
                    </>
                  )}
                </Button>
              </div>
            </div>
          </section>
        </>
      )}

      {state.step === 'confirm' && (
        <section className="card mb-6 space-y-6 p-6">
          <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-800">
            <p className="font-semibold">Merkitse {name(selectedEmp)} poissa olevaksi</p>
          </div>

          <Field label="Poissaolon päivämäärä" required>
            <input
              type="date"
              value={state.date ?? ''}
              onChange={e => setState(s => ({ ...s, date: e.target.value }))}
            />
          </Field>

          <div>
            <Field label="Poissaolon syy (valinnainen)">
              <input
                type="text"
                placeholder="esim. Influenssa, Sairasloma, Päänsärky"
                value={state.reason || ''}
                onChange={e => setState(s => ({ ...s, reason: e.target.value }))}
              />
            </Field>
          </div>

          {state.error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <div className="flex gap-3">
                <AlertTriangle className="shrink-0 text-red-700" size={18} />
                <div>
                  <p className="font-semibold text-red-900">{state.error.type}</p>
                  <p className="text-sm text-red-800">{state.error.message}</p>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={handleReset}>
              Peruuta
            </Button>
            <Button onClick={() => setShowConfirm(true)} disabled={!state.date || markSick.isPending}>
              {markSick.isPending ? (
                <>
                  <Loader className="animate-spin" size={16} />
                  Käsitellään...
                </>
              ) : (
                <>
                  <Plus size={16} />
                  Merkitse poissa
                </>
              )}
            </Button>
          </div>
        </section>
      )}

      {state.step === 'results' && (
        <div className="space-y-6">
          <section className="card overflow-hidden border-green-200 bg-green-50 p-6">
            <div className="flex gap-3">
              <CheckCircle2 className="shrink-0 text-green-700" size={24} />
              <div>
                <p className="font-bold text-green-900">{name(selectedEmp)} merkitty poissa olevaksi</p>
                <p className="mt-1 text-sm text-green-800">Päivämäärä: {state.date}</p>
                <p className="mt-1 text-sm text-green-800">
                  Järjestelmä tunnisti {state.affectedShifts?.length || 0} vaikuttavaa vuoroa ja ehdotti
                  korvikkeita.
                </p>
              </div>
            </div>
          </section>

          {state.affectedShifts && state.affectedShifts.length > 0 ? (
            <section className="card p-6">
              <h2 className="mb-4 text-lg font-bold">Vaikuttavat vuorot ({state.affectedShifts.length})</h2>
              <div className="space-y-6">
                {Object.entries(shiftsByDay)
                  .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
                  .map(([date, dayShifts]) => (
                    <div key={date}>
                      <h3 className="mb-3 font-semibold text-zinc-700">
                        {new Date(`${date}T12:00`).toLocaleDateString('fi-FI', {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </h3>
                      <div className="space-y-3">
                        {dayShifts.map(shift => {
                          const location = locs.find(l => l.id === shift.locationId)
                          const replacement = state.replacements?.find(r => r.shift.id === shift.id)

                          return (
                            <div
                              key={shift.id}
                              className="rounded-xl border border-amber-200 bg-amber-50 p-4"
                            >
                              <div className="mb-3 flex items-start justify-between">
                                <div>
                                  <p className="font-semibold text-amber-900">
                                    {shift.startTime}–{shift.endTime} · {location?.name}
                                  </p>
                                  <p className="mt-1 text-sm text-amber-800">
                                    <MapPin className="mb-0.5 inline" size={14} /> {location?.address}
                                  </p>
                                </div>
                                <span className="rounded-full bg-amber-200 px-2 py-1 text-xs font-semibold text-amber-900">
                                  {shift.status}
                                </span>
                              </div>

                              {assigned[shift.id] ? (
                                <p className="mt-4 text-sm font-semibold text-green-700">
                                  Sijainen: {name(assigned[shift.id])}
                                </p>
                              ) : replacement ? (
                                <ReplacementOptions
                                  replacement={replacement}
                                  onAssigned={employee =>
                                    setAssigned(current => ({ ...current, [shift.id]: employee }))
                                  }
                                />
                              ) : (
                                <p className="mt-4 text-sm text-red-700">
                                  Sijaisehdotuksia ei saatu tälle vuorolle.
                                </p>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          ) : (
            <section className="card rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-8 text-center">
              <MessageSquare className="mb-3 inline-block text-zinc-400" size={28} />
              <p className="font-semibold text-zinc-700">Ei vaikuttuvia vuoroja</p>
              <p className="mt-1 text-sm text-zinc-500">
                {name(selectedEmp)}lla ei ole osoitettuja vuoroja tälle päivälle.
              </p>
            </section>
          )}

          <div className="flex justify-center">
            <Button onClick={handleReset}>Valmis</Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={showConfirm}
        title="Vahvista poissaolo"
        message={`Merkitään ${name(selectedEmp)} poissa olevaksi ${state.date}. Järjestelmä tunnistaa vaikuttavat vuorot ja ehdottaa korvikkeita.`}
        onConfirm={handleMarkSick}
        onClose={() => setShowConfirm(false)}
        busy={markSick.isPending}
      />

      <ConfirmDialog
        open={showCancelConfirm}
        title="Vahvista poissaolon peruutus"
        message={`Merkitään ${name(selectedEmp)} jälleen saatavilla olevaksi ${state.date}. Poissaolomerkintä poistetaan järjestelmästä.`}
        onConfirm={handleCancelSickness}
        onClose={() => setShowCancelConfirm(false)}
        busy={cancelSickness.isPending}
      />

      <DemoModal
        open={showDemo}
        onClose={() => setShowDemo(false)}
        scenarios={DEMO_SCENARIOS}
        onSelectScenario={handleDemoScenario}
      />
    </>
  )
}

function ReplacementOptions({
  replacement,
  onAssigned,
}: {
  replacement: SicknessResponse['replacements'][number]
  onAssigned: (employee: Employee) => void
}) {
  const toast = useToast()
  const [employeeId, setEmployeeId] = useState('')
  const assign = useAssignShift()
  const suggestions = useQuery({
    queryKey: ['sickness', 'replacements', replacement.shift.id],
    queryFn: () => api.sickness.suggestReplacements(replacement.shift.id),
    initialData: replacement,
  })
  const selected = suggestions.data.available.find(employee => employee.id === Number(employeeId))

  const handleAssign = async () => {
    if (!selected) return
    try {
      await assign.mutateAsync({ shiftId: replacement.shift.id, employeeId: selected.id })
      onAssigned(selected)
      toast(`${name(selected)} osoitettu vuoroon.`, 'success')
    } catch (error) {
      toast(errorMessage(error), 'error')
    }
  }

  return (
    <div className="mt-4 space-y-3">
      {suggestions.isError ? (
        <div role="alert" className="text-sm text-red-700">
          <p>Sijaisten hakeminen epäonnistui.</p>
          <Button variant="secondary" onClick={() => suggestions.refetch()}>
            Yritä uudelleen
          </Button>
        </div>
      ) : suggestions.data.available.length ? (
        <div className="flex flex-wrap items-end gap-3">
          <Field label={`Valitse sijainen (${replacement.shift.startTime}–${replacement.shift.endTime})`}>
            <select
              value={selected ? employeeId : ''}
              onChange={event => setEmployeeId(event.target.value)}
              disabled={suggestions.isFetching || assign.isPending}
            >
              <option value="">Valitse käytettävissä oleva työntekijä...</option>
              {suggestions.data.available.map(employee => (
                <option key={employee.id} value={employee.id}>
                  {name(employee)}
                </option>
              ))}
            </select>
          </Field>
          <Button onClick={handleAssign} disabled={!selected || suggestions.isFetching || assign.isPending}>
            {assign.isPending ? 'Osoitetaan...' : 'Osoita sijainen'}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-zinc-600">Ei käytettävissä olevia sijaisia tälle vuorolle.</p>
      )}

      {suggestions.data.overlapping.length > 0 && (
        <p className="text-xs font-semibold text-amber-700">
          ⚠ Päällekkäisiä vuoroja: {suggestions.data.overlapping.map(name).join(', ')}
        </p>
      )}
      {suggestions.data.unavailable.length > 0 && (
        <details className="cursor-pointer text-xs text-zinc-500">
          <summary>Ei saatavilla ({suggestions.data.unavailable.length})</summary>
          <p className="mt-2">{suggestions.data.unavailable.map(name).join(', ')}</p>
        </details>
      )}
    </div>
  )
}

function DemoModal({
  open,
  onClose,
  scenarios,
  onSelectScenario,
}: {
  open: boolean
  onClose: () => void
  scenarios: DemoScenario[]
  onSelectScenario: (scenario: DemoScenario) => void
}) {
  if (!open) return null

  return (
    <Modal
      title="Demo-skenaariot"
      subtitle="Testaa sairaudenahallintaa ennalta määritetyillä tilanteilla."
      onClose={onClose}
    >
      <div className="space-y-3">
        {scenarios.map(scenario => (
          <button
            key={scenario.id}
            onClick={() => onSelectScenario(scenario)}
            className="w-full rounded-xl border border-zinc-200 p-4 text-left transition hover:border-sage-500 hover:bg-sage-50"
          >
            <p className="font-semibold">{scenario.title}</p>
            <p className="mt-1 text-sm text-zinc-600">{scenario.description}</p>
            <p className="mt-2 text-xs text-zinc-400">
              Vaikutus: {scenario.affectedShifts} vuoro{scenario.affectedShifts !== 1 ? 'a' : ''}
            </p>
          </button>
        ))}
      </div>
    </Modal>
  )
}
