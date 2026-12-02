import { useState, type FormEvent } from 'react'
import { Check, MoreHorizontal, Phone, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { errorMessage, useDeleteEmployee, useEmployees, useSaveEmployee } from '../hooks'
import type { Employee, EmployeePayload } from '../types'
import { Avatar, Button, ConfirmDialog, Empty, ErrorState, Field, Loading, Modal, PageTitle, SearchInput, Select, useToast } from '../ui'

const blank: EmployeePayload = { employeeNumber: '', firstName: '', lastName: '', phone: '', skills: [], active: true }
const fullName = (employee: Employee) => `${employee.firstName} ${employee.lastName}`

function EmployeeForm({ initial, onClose }: { initial: Partial<Employee>; onClose: () => void }) {
  const [form, setForm] = useState<EmployeePayload & { id?: number }>({ ...blank, ...initial })
  const [skills, setSkills] = useState((initial.skills || []).join(', '))
  const [error, setError] = useState('')
  const save = useSaveEmployee(); const toast = useToast()
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const payload = { ...form, skills: skills.split(',').map(v => v.trim()).filter(Boolean) }
    if (!payload.firstName.trim() || !payload.lastName.trim() || !payload.employeeNumber.trim()) { setError('Täytä työntekijän numero, etu- ja sukunimi.'); return }
    try { await save.mutateAsync(payload); toast(initial.id ? 'Työntekijän tiedot päivitettiin.' : 'Työntekijä lisättiin.'); onClose() }
    catch (error) { const message = errorMessage(error); setError(message); toast(message, 'error') }
  }
  const set = (key: keyof Employee, value: unknown) => setForm(previous => ({ ...previous, [key]: value }))
  return <Modal title={initial.id ? 'Muokkaa työntekijää' : 'Lisää työntekijä'} subtitle="Hallitse tiimisi yhteystietoja ja osaamisia." onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Etunimi" required><input autoFocus required value={form.firstName} onChange={e => set('firstName', e.target.value)} /></Field><Field label="Sukunimi" required><input required value={form.lastName} onChange={e => set('lastName', e.target.value)} /></Field></div>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Työntekijänumero" required><input required value={form.employeeNumber} onChange={e => set('employeeNumber', e.target.value)} placeholder="SV-001" /></Field><Field label="Puhelin"><input value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+358 40 000 0000" /></Field></div>
      <Field label="Osaamiset"><input value={skills} onChange={e => setSkills(e.target.value)} placeholder="perussiivous, ikkunoiden pesu" /></Field><p className="!-mt-2 text-xs text-zinc-400">Erota osaamiset pilkulla.</p>
      <label className="flex items-center gap-3 rounded-xl border border-zinc-200 p-3 text-sm"><input type="checkbox" checked={form.active} onChange={e => set('active', e.target.checked)} className="h-4 w-4 accent-sage-700" /><span><b>Aktiivinen työntekijä</b><span className="block text-xs text-zinc-400">Näkyy uusissa vuoroissa</span></span></label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-3 border-t border-zinc-100 pt-5"><Button variant="secondary" type="button" onClick={onClose}>Peruuta</Button><Button disabled={save.isPending}>{save.isPending ? 'Tallennetaan…' : 'Tallenna työntekijä'}</Button></div>
    </form>
  </Modal>
}

export default function Employees() {
  const { data = [], isLoading, isError, refetch } = useEmployees()
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState('kaikki')
  const [form, setForm] = useState<Partial<Employee> | null>(null); const [detail, setDetail] = useState<Employee | null>(null)
  const [deleting, setDeleting] = useState<Employee | null>(null)
  const save = useSaveEmployee(); const remove = useDeleteEmployee(); const toast = useToast()
  if (isLoading) return <Loading />; if (isError) return <ErrorState onRetry={refetch} />
  const filtered = data.filter(e => `${e.firstName} ${e.lastName} ${e.employeeNumber} ${e.skills.join(' ')}`.toLowerCase().includes(query.toLowerCase()) && (filter === 'kaikki' || (filter === 'aktiiviset' ? e.active : !e.active)))
  const removeEmployee = async () => { if (!deleting) return; try { await remove.mutateAsync(deleting.id); setDeleting(null); toast('Työntekijä poistettiin.') } catch (e) { toast(errorMessage(e), 'error') } }
  const toggle = async (employee: Employee) => { try { await save.mutateAsync({ ...employee, active: !employee.active }); toast(employee.active ? 'Työntekijä poistettiin käytöstä.' : 'Työntekijä aktivoitiin.') } catch (e) { toast(errorMessage(e), 'error') } }
  return <>
    <PageTitle title="Työntekijät" description={`${data.length} työntekijää · ${data.filter(e => e.active).length} aktiivista`} action={<Button onClick={() => setForm({ ...blank })}><Plus size={17} />Lisää työntekijä</Button>} />
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:justify-between"><SearchInput value={query} onChange={setQuery} placeholder="Etsi työntekijää tai osaamista…" /><Select label="Työntekijäsuodatin" value={filter} onChange={setFilter}><option value="kaikki">Kaikki työntekijät</option><option value="aktiiviset">Aktiiviset</option><option value="poissa">Poissa käytöstä</option></Select></div>
    {filtered.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map(employee => <article key={employee.id} className="card p-5">
      <div className="flex items-start"><Avatar name={fullName(employee)} size="lg" /><div className="ml-3 min-w-0 flex-1"><button className="truncate font-semibold" onClick={() => setDetail(employee)}>{fullName(employee)}</button><p className="text-xs text-zinc-400">{employee.employeeNumber}</p></div><button aria-label={`Muokkaa ${fullName(employee)}`} onClick={() => setForm(employee)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-50"><MoreHorizontal size={18} /></button></div>
      <p className="mt-5 flex items-center gap-2 text-xs text-zinc-500"><Phone size={14} />{employee.phone || 'Ei puhelinnumeroa'}</p><div className="my-4 flex min-h-8 flex-wrap gap-1.5">{employee.skills.map(skill => <span key={skill} className="rounded-full bg-sage-50 px-2.5 py-1 text-[10px] font-medium text-sage-700">{skill}</span>)}</div>
      <div className="flex items-center justify-between border-t border-zinc-100 pt-4"><span className={`flex items-center gap-1.5 text-xs font-semibold ${employee.active ? 'text-sage-700' : 'text-zinc-400'}`}><ShieldCheck size={15} />{employee.active ? 'Aktiivinen' : 'Poissa käytöstä'}</span><div className="flex gap-2"><button onClick={() => toggle(employee)} className="text-xs text-zinc-400 hover:text-zinc-700">{employee.active ? 'Poista käytöstä' : 'Aktivoi'}</button><button aria-label="Poista työntekijä" onClick={() => setDeleting(employee)} className="text-zinc-400 hover:text-red-600"><Trash2 size={15} /></button></div></div>
    </article>)}</div> : <Empty title="Työntekijöitä ei löytynyt" text="Muuta hakua tai lisää uusi työntekijä." />}
    {form && <EmployeeForm initial={form} onClose={() => setForm(null)} />}
    {detail && <Modal title="Työntekijän tiedot" onClose={() => setDetail(null)}><div className="flex items-center gap-4"><Avatar name={fullName(detail)} size="lg" /><div><h3 className="font-bold">{fullName(detail)}</h3><p className="text-sm text-zinc-400">{detail.employeeNumber}</p></div></div><div className="mt-5 space-y-2 rounded-xl bg-zinc-50 p-4 text-sm"><p>{detail.phone || 'Ei puhelinnumeroa'}</p><p>{detail.skills.join(', ') || 'Osaamisia ei ole määritetty'}</p><p className={detail.active ? 'text-sage-700' : 'text-zinc-400'}>{detail.active ? 'Aktiivinen' : 'Poissa käytöstä'}</p></div><Button className="mt-5 w-full" onClick={() => { setForm(detail); setDetail(null) }}>Muokkaa tietoja</Button></Modal>}
    <ConfirmDialog open={!!deleting} title="Poistetaanko työntekijä?" message={`${deleting ? fullName(deleting) : ''} poistetaan pysyvästi. Tätä toimintoa ei voi perua.`} onConfirm={removeEmployee} onClose={() => setDeleting(null)} busy={remove.isPending} />
  </>
}
