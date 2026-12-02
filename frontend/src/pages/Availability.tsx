import { useState } from 'react'
import { Check, Clock3, Info, Search, Users } from 'lucide-react'
import { useAvailability, useEmployees, useLocations, useSetAvailability } from '../hooks'
import type { ShiftAvailability } from '../types'
import { Avatar, Button, ErrorState, Field, Loading, PageTitle, useToast } from '../ui'
const today = () => new Date().toISOString().slice(0, 10)
const name = (employee: { firstName: string; lastName: string }) =>
  `${employee.firstName} ${employee.lastName}`
const employeeFrom = (item: import('../types').AvailabilityGroup) =>
  'employee' in item ? item.employee : item
export default function Availability() {
  const toast = useToast()
  const employees = useEmployees()
  const locations = useLocations()
  const [date, setDate] = useState(today())
  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('16:00')
  const [employeeId, setEmployeeId] = useState(0)
  const [locationId, setLocationId] = useState(0)
  const [search, setSearch] = useState(false)
  const setAvailability = useSetAvailability()
  const value = {
    date,
    startTime,
    endTime,
    employeeId: employeeId || employees.data?.find(e => e.active)?.id || 0,
    locationId: locationId || locations.data?.[0]?.id || 0,
  }
  const availability = useAvailability(
    value,
    search && !!value.employeeId && !!value.locationId && startTime < endTime,
  )
  if (employees.isLoading || locations.isLoading) return <Loading />
  if (employees.isError || locations.isError)
    return (
      <ErrorState
        onRetry={() => {
          employees.refetch()
          locations.refetch()
        }}
      />
    )
  const data: ShiftAvailability | undefined = availability.data
  const selectedEmployee = employees.data?.find(employee => employee.id === value.employeeId)
  const selectedUnavailable = data?.unavailable.some(item => employeeFrom(item).id === value.employeeId)
  const updateAvailability = async (available: boolean) => {
    try {
      await setAvailability.mutateAsync({
        employeeId: value.employeeId,
        date,
        available,
        ...(!available ? { reason: 'Merkitty poissa olevaksi' } : {}),
      })
      await availability.refetch()
      toast(available ? 'Työntekijä merkitty käytettäväksi.' : 'Työntekijä merkitty poissa olevaksi.')
    } catch {
      toast('Saatavuuden päivittäminen epäonnistui.', 'error')
    }
  }
  const groups = [
    {
      key: 'available',
      title: 'Käytettävissä',
      values: data?.available || [],
      color: 'text-sage-700 bg-sage-50',
    },
    {
      key: 'assigned',
      title: 'Valittu työntekijä',
      values: data?.assigned || [],
      color: 'text-blue-700 bg-blue-50',
    },
    {
      key: 'overlapping',
      title: 'Päällekkäinen vuoro',
      values: data?.overlapping || [],
      color: 'text-amber-700 bg-amber-50',
    },
    {
      key: 'unavailable',
      title: 'Ei saatavilla',
      values: data?.unavailable || [],
      color: 'text-zinc-500 bg-zinc-100',
    },
  ]
  return (
    <>
      <PageTitle title="Saatavuus" description="Tarkista työntekijöiden saatavuus tiettyyn siivousvuoroon." />
      <section className="card mb-6 p-5">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr_1fr_1.3fr_1.3fr_auto]">
          <Field label="Päivämäärä">
            <input
              type="date"
              value={date}
              onChange={e => {
                setDate(e.target.value)
                setSearch(false)
              }}
            />
          </Field>
          <Field label="Alkaa">
            <input
              type="time"
              value={startTime}
              onChange={e => {
                setStartTime(e.target.value)
                setSearch(false)
              }}
            />
          </Field>
          <Field label="Päättyy">
            <input
              type="time"
              value={endTime}
              onChange={e => {
                setEndTime(e.target.value)
                setSearch(false)
              }}
            />
          </Field>
          <Field label="Kohde">
            <select
              value={value.locationId || ''}
              onChange={e => {
                setLocationId(Number(e.target.value))
                setSearch(false)
              }}
            >
              <option value="">Valitse kohde</option>
              {(locations.data || []).map(l => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Työntekijä">
            <select
              value={value.employeeId || ''}
              onChange={e => {
                setEmployeeId(Number(e.target.value))
                setSearch(false)
              }}
            >
              <option value="">Valitse työntekijä</option>
              {(employees.data || []).map(e => (
                <option key={e.id} value={e.id}>
                  {name(e)}
                </option>
              ))}
            </select>
          </Field>{' '}
          <div className="flex items-end">
            <Button
              onClick={() => setSearch(true)}
              disabled={!value.employeeId || !value.locationId || startTime >= endTime}
            >
              <Search size={16} />
              Tarkista
            </Button>
          </div>
        </div>
        {search && selectedEmployee && selectedEmployee.active && (
          <div className="mt-4 flex justify-end">
            <Button
              variant={selectedUnavailable ? 'primary' : 'secondary'}
              disabled={setAvailability.isPending}
              onClick={() => updateAvailability(!!selectedUnavailable)}
            >
              {selectedUnavailable ? 'Merkitse käytettäväksi' : 'Merkitse poissa olevaksi'}
            </Button>
          </div>
        )}
      </section>
      {availability.isLoading ? (
        <Loading />
      ) : availability.isError ? (
        <ErrorState onRetry={availability.refetch} />
      ) : !search ? (
        <div className="card flex min-h-72 flex-col items-center justify-center p-8 text-center">
          <div className="mb-4 rounded-2xl bg-sage-50 p-4 text-sage-700">
            <Clock3 size={26} />
          </div>
          <h2 className="font-bold">Hallitse vuoron saatavuutta</h2>
          <p className="mt-1 max-w-md text-sm text-zinc-400">
            Valitse kohde, päivämäärä, aika ja työntekijä, jonka jälkeen tarkistamme tiedon palvelimelta.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {groups.map(group => (
            <section className="card overflow-hidden" key={group.key}>
              <div className={`flex items-center justify-between p-4 ${group.color}`}>
                <h2 className="text-sm font-semibold">{group.title}</h2>
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-bold">
                  {group.values.length}
                </span>
              </div>
              <div className="space-y-3 p-4">
                {group.values.map(item => {
                  const employee = employeeFrom(item)
                  return (
                    <div key={employee.id} className="flex items-center gap-3">
                      <Avatar name={name(employee)} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{name(employee)}</p>
                        <p className="text-[10px] text-zinc-400">
                          {employee.skills.join(', ') || employee.employeeNumber}
                        </p>
                      </div>
                    </div>
                  )
                })}
                {!group.values.length && (
                  <p className="py-5 text-center text-xs text-zinc-400">Ei työntekijöitä</p>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
