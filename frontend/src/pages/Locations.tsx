import { useState, type FormEvent } from 'react'
import { Building2, Clock, MapPin, MoreHorizontal, Plus, Trash2, Users } from 'lucide-react'
import { errorMessage, useDeleteLocation, useLocations, useSaveLocation, useSkills } from '../hooks'
import type { Location, LocationPayload } from '../types'
import {
  Button,
  ConfirmDialog,
  Empty,
  ErrorState,
  Field,
  Loading,
  Modal,
  MultiSelect,
  PageTitle,
  SearchInput,
  Select,
  useToast,
} from '../ui'

const blank: LocationPayload = {
  name: '',
  address: '',
  requiredSkills: [],
  contactPerson: '',
  defaultStartTime: '08:00',
  defaultEndTime: '16:00',
}
function LocationForm({ initial, onClose }: { initial: Partial<Location>; onClose: () => void }) {
  const [form, setForm] = useState<LocationPayload & { id?: number }>({ ...blank, ...initial })
  const [requiredSkills, setRequiredSkills] = useState<string[]>(initial.requiredSkills || [])
  const [error, setError] = useState('')
  const save = useSaveLocation()
  const toast = useToast()
  const skillsQuery = useSkills()
  const set = (key: keyof Location, value: unknown) => setForm(p => ({ ...p, [key]: value }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.address.trim()) {
      setError('Nimi ja osoite ovat pakollisia.')
      return
    }
    if (form.defaultStartTime >= form.defaultEndTime) {
      setError('Päättymisajan tulee olla aloituksen jälkeen.')
      return
    }
    try {
      await save.mutateAsync({ ...form, requiredSkills })
      toast(initial.id ? 'Kohteen tiedot päivitettiin.' : 'Siivouskohde lisättiin.')
      onClose()
    } catch (e) {
      const message = errorMessage(e)
      setError(message)
      toast(message, 'error')
    }
  }
  return (
    <Modal
      title={initial.id ? 'Muokkaa kohdetta' : 'Lisää siivouskohde'}
      subtitle="Määritä kohteen perustiedot, ajat ja vaaditut osaamiset."
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Kohteen nimi" required>
          <input autoFocus required value={form.name} onChange={e => set('name', e.target.value)} />
        </Field>
        <Field label="Osoite" required>
          <input required value={form.address} onChange={e => set('address', e.target.value)} />
        </Field>
        <Field label="Yhteyshenkilö">
          <input value={form.contactPerson} onChange={e => set('contactPerson', e.target.value)} />
        </Field>
        <Field label="Vaaditut osaamiset">
          <MultiSelect
            value={requiredSkills}
            onChange={setRequiredSkills}
            suggestions={skillsQuery.data || []}
            disabled={skillsQuery.isLoading || skillsQuery.isError}
          />
        </Field>
        <p className="text-xs text-zinc-500">
          Valitse useita osaamisia pitämällä Ctrl- tai Cmd-näppäintä painettuna.
        </p>
        {skillsQuery.isLoading && <p className="text-xs text-zinc-500">Ladataan osaamisia…</p>}
        {skillsQuery.isError && (
          <p role="alert" className="text-sm text-red-600">
            Osaamisten lataus epäonnistui.{' '}
            <button type="button" className="underline" onClick={() => skillsQuery.refetch()}>
              Yritä uudelleen
            </button>
          </p>
        )}
        {skillsQuery.isSuccess && skillsQuery.data.length === 0 && (
          <p className="text-xs text-zinc-500">Ei saatavilla olevia osaamisia.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vuoron oletusalku" required>
            <input
              type="time"
              required
              value={form.defaultStartTime}
              onChange={e => set('defaultStartTime', e.target.value)}
            />
          </Field>
          <Field label="Vuoron oletuspääte" required>
            <input
              type="time"
              required
              value={form.defaultEndTime}
              onChange={e => set('defaultEndTime', e.target.value)}
            />
          </Field>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-zinc-100 pt-5">
          <Button type="button" variant="secondary" onClick={onClose}>
            Peruuta
          </Button>
          <Button disabled={save.isPending}>{save.isPending ? 'Tallennetaan…' : 'Tallenna kohde'}</Button>
        </div>
      </form>
    </Modal>
  )
}
export default function Locations() {
  const { data = [], isLoading, isError, refetch } = useLocations()
  const [query, setQuery] = useState('')
  const [skill, setSkill] = useState('kaikki')
  const [form, setForm] = useState<Partial<Location> | null>(null)
  const [deleting, setDeleting] = useState<Location | null>(null)
  const remove = useDeleteLocation()
  const toast = useToast()
  if (isLoading) return <Loading />
  if (isError) return <ErrorState onRetry={refetch} />
  const skills = [...new Set(data.flatMap(l => l.requiredSkills))]
  const filtered = data.filter(
    l =>
      `${l.name} ${l.address} ${l.contactPerson}`.toLowerCase().includes(query.toLowerCase()) &&
      (skill === 'kaikki' || l.requiredSkills.includes(skill)),
  )
  const deleteLocation = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      setDeleting(null)
      toast('Siivouskohde poistettiin.')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }
  return (
    <>
      <PageTitle
        title="Siivouskohteet"
        description={`${data.length} kohdetta hallinnassa`}
        action={
          <Button onClick={() => setForm({ ...blank })}>
            <Plus size={17} />
            Lisää kohde
          </Button>
        }
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <SearchInput value={query} onChange={setQuery} placeholder="Etsi kohdetta tai osoitetta…" />
        <Select label="Osaamissuodatin" value={skill} onChange={setSkill}>
          <option value="kaikki">Kaikki osaamiset</option>
          {skills.map(s => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </div>
      {filtered.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(location => (
            <article className="card overflow-hidden" key={location.id}>
              <div className="relative h-28 bg-gradient-to-br from-sage-100 to-amber-50 p-5">
                <Building2 size={34} strokeWidth={1.2} className="text-sage-700 opacity-60" />
                <span className="absolute right-4 top-4 rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-semibold text-sage-700">
                  Siivouskohde
                </span>
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-bold">{location.name}</h2>
                    <p className="mt-1 flex items-center gap-1 text-xs text-zinc-400">
                      <MapPin size={13} />
                      {location.address}
                    </p>
                  </div>
                  <button
                    aria-label={`Muokkaa ${location.name}`}
                    className="rounded-lg p-1.5 text-zinc-400"
                    onClick={() => setForm(location)}
                  >
                    <MoreHorizontal size={18} />
                  </button>
                </div>
                <div className="my-4 flex flex-wrap gap-1.5">
                  {location.requiredSkills.map(s => (
                    <span className="rounded-full bg-sage-50 px-2 py-1 text-[10px] text-sage-700" key={s}>
                      {s}
                    </span>
                  ))}
                </div>
                <div className="space-y-2 rounded-xl bg-zinc-50 p-3 text-xs">
                  <p className="flex items-center gap-2 text-zinc-500">
                    <Clock size={14} />
                    Oletus {location.defaultStartTime}–{location.defaultEndTime}
                  </p>
                  <p className="flex items-center gap-2 text-zinc-500">
                    <Users size={14} />
                    {location.contactPerson || 'Ei yhteyshenkilöä'}
                  </p>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setForm(location)}>
                    Muokkaa
                  </Button>
                  <button
                    aria-label="Poista kohde"
                    className="rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                    onClick={() => setDeleting(location)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty title="Kohteita ei löytynyt" text="Muuta hakua tai lisää ensimmäinen kohde." />
      )}
      {form && <LocationForm initial={form} onClose={() => setForm(null)} />}
      <ConfirmDialog
        open={!!deleting}
        title="Poistetaanko kohde?"
        message={`“${deleting?.name}” poistetaan pysyvästi.`}
        onConfirm={deleteLocation}
        onClose={() => setDeleting(null)}
        busy={remove.isPending}
      />
    </>
  )
}
