import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import SicknessWorkflow from '../pages/SicknessWorkflow'
import { ToastProvider } from '../ui'

const employee = { id: 2, employeeNumber: 'SV-002', firstName: 'Mikko', lastName: 'Laine', phone: '', skills: [], active: true }

describe('sairauksien hallinta', () => {
  it('sends the chosen future date and shows the results', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return Promise.resolve(new Response(JSON.stringify({
          date: '2099-12-03', employee, affectedShifts: [], replacements: [],
        })))
      }
      return Promise.resolve(new Response(JSON.stringify(url.endsWith('/employees') ? [employee] : [])))
    })
    vi.stubGlobal('fetch', fetchMock)
    try {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      render(<QueryClientProvider client={client}><ToastProvider><SicknessWorkflow /></ToastProvider></QueryClientProvider>)
      await userEvent.click(await screen.findByRole('button', { name: /Mikko Laine/ }))

      const date = screen.getByLabelText(/Poissaolon päivämäärä/)
      fireEvent.change(date, { target: { value: '' } })
      expect(screen.getByRole('button', { name: 'Merkitse poissa' })).toBeDisabled()
      fireEvent.change(date, { target: { value: '2099-12-03' } })
      await userEvent.click(screen.getByRole('button', { name: 'Merkitse poissa' }))
      const dialog = screen.getByRole('dialog', { name: 'Vahvista poissaolo' })
      expect(within(dialog).getByText(/2099-12-03/)).toBeInTheDocument()
      await userEvent.click(within(dialog).getByRole('button', { name: 'Vahvista' }))

      await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/sickness/mark-sick'),
        expect.objectContaining({ method: 'POST', body: expect.stringContaining('"date":"2099-12-03"') }),
      ))
      expect(await screen.findByText('Päivämäärä: 2099-12-03')).toBeInTheDocument()
      expect(screen.queryByRole('dialog', { name: 'Vahvista poissaolo' })).not.toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
