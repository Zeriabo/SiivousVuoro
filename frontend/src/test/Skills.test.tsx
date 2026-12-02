import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Employees from '../pages/Employees'
import Locations from '../pages/Locations'
import { ToastProvider } from '../ui'

const employee = {
  id: 1,
  employeeNumber: 'SV-001',
  firstName: 'Anna',
  lastName: 'Virtanen',
  phone: '0401234567',
  skills: ['ikkunat'],
  active: true,
}
const location = {
  id: 2,
  name: 'Toimisto',
  address: 'Testikatu 1',
  contactPerson: 'Anna',
  requiredSkills: ['ikkunat'],
  defaultStartTime: '08:00',
  defaultEndTime: '16:00',
}

afterEach(() => vi.unstubAllGlobals())

describe.each([
  {
    Page: Employees,
    endpoint: 'employees',
    entity: employee,
    edit: 'Muokkaa Anna Virtanen',
    label: 'Osaamiset',
    save: 'Tallenna työntekijä',
    field: 'skills',
  },
  {
    Page: Locations,
    endpoint: 'locations',
    entity: location,
    edit: 'Muokkaa Toimisto',
    label: 'Vaaditut osaamiset',
    save: 'Tallenna kohde',
    field: 'requiredSkills',
  },
])('$endpoint skill selection', ({ Page, endpoint, entity, edit, label, save, field }) => {
  it('loads backend options and saves multiple selected skills', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') return Promise.resolve(new Response(JSON.stringify(entity)))
      return Promise.resolve(
        new Response(JSON.stringify(url.endsWith('/skills') ? ['ikkunat', 'lattianhoito'] : [entity])),
      )
    })
    vi.stubGlobal('fetch', fetchMock)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <Page />
        </ToastProvider>
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: edit }))
    const dialog = screen.getByRole('dialog')
    const select = within(dialog).getByRole('listbox', { name: label })
    await within(select).findByRole('option', { name: 'lattianhoito' })
    expect(within(select).getAllByRole('option')).toHaveLength(2)
    expect((within(select).getByRole('option', { name: 'ikkunat' }) as HTMLOptionElement).selected).toBe(true)
    await userEvent.selectOptions(select, 'lattianhoito')
    await userEvent.click(within(dialog).getByRole('button', { name: save }))
    await waitFor(() => {
      const request = fetchMock.mock.calls.find(call => call[1]?.method === 'PUT')
      expect(request).toBeDefined()
      expect(JSON.parse(String(request?.[1]?.body))[field]).toEqual(['ikkunat', 'lattianhoito'])
    })
  })

  it('reports an error when the skills list cannot be loaded', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation((url: string) =>
          Promise.resolve(
            url.endsWith('/skills')
              ? new Response('{}', { status: 500 })
              : new Response(JSON.stringify([entity])),
          ),
        ),
    )
    const client = new QueryClient()
    render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <Page />
        </ToastProvider>
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: edit }))
    expect(
      await screen.findByText(/Osaamisten lataus epäonnistui/, {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('listbox', { name: label })).toBeDisabled()
  })
})
