import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Layout } from '../Layout'

describe('sovelluskehys', () => {
  it('näyttää suomalaiset päävalikot sekä mobiilivalikon', () => {
    render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>,
    )
    expect(screen.getByRole('navigation', { name: 'Päävalikko' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Mobiilinavigaatio' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Työntekijät' })).toHaveLength(2)
    expect(screen.getByText('Mikko Laakso')).toBeInTheDocument()
  })

  it('avaa ja sulkee mobiilin sivupalkin', async () => {
    const user = (await import('@testing-library/user-event')).default.setup()
    render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>,
    )
    await user.click(screen.getByRole('button', { name: 'Avaa valikko' }))
    expect(screen.getByRole('button', { name: 'Sulje sivupalkki' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sulje sivupalkki' }))
  })
})
