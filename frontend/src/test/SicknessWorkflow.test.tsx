import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import SicknessWorkflow from '../pages/SicknessWorkflow'
import { ToastProvider } from '../ui'

const employee = {
  id: 2,
  employeeNumber: 'SV-002',
  firstName: 'Mikko',
  lastName: 'Laine',
  phone: '',
  skills: [],
  active: true,
}
const candidates = ['Aino', 'Anna', 'Sara', 'Laura'].map((firstName, index) => ({
  ...employee,
  id: index + 10,
  firstName,
  lastName: 'Testinen',
}))
const shift = {
  id: 42,
  date: '2099-12-03',
  startTime: '08:00',
  endTime: '12:00',
  employeeId: employee.id,
  locationId: 1,
  status: 'CONFIRMED',
}
const replacement = { shift, available: candidates, overlapping: [], unavailable: [] }

async function showReplacementResults(fetchMock: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('fetch', fetchMock)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <SicknessWorkflow />
      </ToastProvider>
    </QueryClientProvider>,
  )
  await userEvent.click(await screen.findByRole('button', { name: /Mikko Laine/ }))
  fireEvent.change(screen.getByLabelText(/Poissaolon päivämäärä/), { target: { value: shift.date } })
  await userEvent.click(screen.getByRole('button', { name: 'Merkitse poissa' }))
  await userEvent.click(
    within(screen.getByRole('dialog', { name: 'Vahvista poissaolo' })).getByRole('button', {
      name: 'Vahvista',
    }),
  )
  const select = await screen.findByLabelText(/Valitse sijainen/)
  await waitFor(() => expect(select).toBeEnabled())
  return select
}

function replacementFetch(assignStatus = 200) {
  return vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    if (url.endsWith('/sickness/mark-sick')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            date: shift.date,
            employee,
            affectedShifts: [shift],
            replacements: [replacement],
          }),
        ),
      )
    }
    if (url.endsWith('/shifts/42/assign')) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            assignStatus === 200
              ? { ...shift, employeeId: candidates[3].id }
              : { error: { message: 'Työntekijä ei ole enää saatavilla.' } },
          ),
          { status: assignStatus },
        ),
      )
    }
    if (url.endsWith('/sickness/replacements/42'))
      return Promise.resolve(new Response(JSON.stringify(replacement)))
    return Promise.resolve(new Response(JSON.stringify(url.endsWith('/employees') ? [employee] : [])))
  })
}

describe('sairauksien hallinta', () => {
  it('sends the chosen future date and shows the results', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              date: '2099-12-03',
              employee,
              affectedShifts: [],
              replacements: [],
            }),
          ),
        )
      }
      return Promise.resolve(new Response(JSON.stringify(url.endsWith('/employees') ? [employee] : [])))
    })
    vi.stubGlobal('fetch', fetchMock)
    try {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      render(
        <QueryClientProvider client={client}>
          <ToastProvider>
            <SicknessWorkflow />
          </ToastProvider>
        </QueryClientProvider>,
      )
      await userEvent.click(await screen.findByRole('button', { name: /Mikko Laine/ }))

      const date = screen.getByLabelText(/Poissaolon päivämäärä/)
      fireEvent.change(date, { target: { value: '' } })
      expect(screen.getByRole('button', { name: 'Merkitse poissa' })).toBeDisabled()
      fireEvent.change(date, { target: { value: '2099-12-03' } })
      await userEvent.click(screen.getByRole('button', { name: 'Merkitse poissa' }))
      const dialog = screen.getByRole('dialog', { name: 'Vahvista poissaolo' })
      expect(within(dialog).getByText(/2099-12-03/)).toBeInTheDocument()
      await userEvent.click(within(dialog).getByRole('button', { name: 'Vahvista' }))

      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          expect.stringContaining('/sickness/mark-sick'),
          expect.objectContaining({ method: 'POST', body: expect.stringContaining('"date":"2099-12-03"') }),
        ),
      )
      expect(await screen.findByText('Päivämäärä: 2099-12-03')).toBeInTheDocument()
      expect(screen.queryByRole('dialog', { name: 'Vahvista poissaolo' })).not.toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('assigns any selected available replacement to the affected shift', async () => {
    const fetchMock = replacementFetch()
    try {
      const select = await showReplacementResults(fetchMock)
      await userEvent.selectOptions(select, String(candidates[3].id))
      await userEvent.click(screen.getByRole('button', { name: 'Osoita sijainen' }))
      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          expect.stringContaining('/shifts/42/assign'),
          expect.objectContaining({ method: 'POST', body: JSON.stringify({ employeeId: candidates[3].id }) }),
        ),
      )
      expect(await screen.findByText('Sijainen: Laura Testinen')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Osoita sijainen' })).not.toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('shows assignment errors and leaves the shift available for retry', async () => {
    const fetchMock = replacementFetch(409)
    try {
      const select = await showReplacementResults(fetchMock)
      await userEvent.selectOptions(select, String(candidates[0].id))
      await userEvent.click(screen.getByRole('button', { name: 'Osoita sijainen' }))
      expect(await screen.findByText('Työntekijä ei ole enää saatavilla.')).toBeInTheDocument()
      expect(screen.queryByText(/Sijainen:/)).not.toBeInTheDocument()
      await waitFor(() =>
        expect(
          fetchMock.mock.calls.filter(call => String(call[0]).endsWith('/sickness/replacements/42')).length,
        ).toBeGreaterThan(1),
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
