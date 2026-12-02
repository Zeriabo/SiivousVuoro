import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConflictAlternatives, ShiftForm } from '../pages/Schedule'
import type { Employee, Location, Shift } from '../types'
import { ToastProvider } from '../ui'

const available: Employee = {
  id: 3,
  employeeNumber: 'SV-003',
  firstName: 'Aino',
  lastName: 'Niemi',
  phone: '',
  skills: ['Perussiivous'],
  active: true,
}
const shift: Shift = {
  id: 8,
  date: '2026-11-30',
  startTime: '10:00',
  endTime: '12:00',
  employeeId: 2,
  locationId: 4,
  status: 'SCHEDULED',
}

describe('ristiriidan ratkaisija', () => {
  it('näyttää ristiriidan ajan ja sallii vaihtoehtotyöntekijän', async () => {
    const choose = vi.fn()
    render(<ConflictAlternatives conflictingShift={shift} alternatives={[available]} onSelect={choose} />)
    expect(screen.getByText(/päällekkäinen aika 10:00–12:00/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Aino Niemi/i }))
    expect(choose).toHaveBeenCalledWith(available)
  })

  it('ilmoittaa, kun ehdotuksia ei ole', () => {
    render(<ConflictAlternatives conflictingShift={shift} alternatives={[]} onSelect={vi.fn()} />)
    expect(screen.getByText(/Muita soveltuvia vapaita työntekijöitä ei ole/i)).toBeInTheDocument()
  })

  it('vaihtaa ehdotetun työntekijän ja yrittää luontia uudelleen', async () => {
    const blocked: Employee = {
      ...available,
      id: 2,
      firstName: 'Eemeli',
      lastName: 'Koski',
      employeeNumber: 'SV-002',
    }
    const location: Location = {
      id: 4,
      name: 'Aurinkola',
      address: 'Aurinkotie 12',
      requiredSkills: ['Perussiivous'],
      contactPerson: '',
      defaultStartTime: '10:00',
      defaultEndTime: '12:00',
    }
    let posts = 0
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts += 1
        return Promise.resolve(
          posts === 1
            ? new Response(
                JSON.stringify({
                  error: {
                    code: 'SCHEDULING_CONFLICT',
                    message: 'Vuoro on päällekkäinen',
                    conflictingShift: shift,
                    alternativeEmployees: [available],
                  },
                }),
                { status: 409 },
              )
            : new Response(JSON.stringify({ ...shift, employeeId: available.id }), { status: 201 }),
        )
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({ available: [blocked, available], assigned: [], overlapping: [], unavailable: [] }),
        ),
      )
    })
    vi.stubGlobal('fetch', fetchMock)
    const close = vi.fn()
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ShiftForm
            initial={{
              date: shift.date,
              startTime: shift.startTime,
              endTime: shift.endTime,
              employeeId: blocked.id,
              locationId: location.id,
            }}
            employees={[blocked, available]}
            locations={[location]}
            onClose={close}
          />
        </ToastProvider>
      </QueryClientProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Luo vuoro' }))
    await waitFor(() => expect(screen.getAllByText(/Vuoro on päällekkäinen/).length).toBeGreaterThan(0))
    await userEvent.click(screen.getByRole('button', { name: /Aino Niemi/ }))
    await waitFor(() => expect(posts).toBe(2))
    expect(
      JSON.parse(String(fetchMock.mock.calls.filter(call => call[1]?.method === 'POST')[1][1].body)),
    ).toMatchObject({ employeeId: available.id })
    expect(close).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
