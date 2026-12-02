import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '../api'

afterEach(() => vi.unstubAllGlobals())

describe('REST API', () => {
  it('lähettää työntekijän luontipyynnön oikeaan osoitteeseen ja rakenteella', async () => {
    const employee = {
      employeeNumber: 'SV-009',
      firstName: 'Mia',
      lastName: 'Laine',
      phone: '0401',
      skills: ['perussiivous'],
      active: true,
    }
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ ...employee, id: 9 }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)
    await api.employees.create(employee)
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/employees$/),
      expect.objectContaining({ method: 'POST', body: JSON.stringify(employee) }),
    )
  })

  it('muuntaa aikatauluristiriidan backendin muodosta', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 'SCHEDULING_CONFLICT',
              message: 'Vuoro menee päällekkäin',
              conflictingShift: { id: 2 },
              alternativeEmployees: [],
            },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )
    try {
      await api.shifts.create({
        date: '2026-12-01',
        startTime: '08:00',
        endTime: '10:00',
        employeeId: 2,
        locationId: 3,
      })
      throw new Error('odotettiin virhettä')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      expect((error as ApiError).conflict?.code).toBe('SCHEDULING_CONFLICT')
      expect((error as ApiError).conflict?.message).toBe('Vuoro menee päällekkäin')
    }
  })
})
