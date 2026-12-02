import type {
  ConflictDetails,
  DashboardStats,
  Employee,
  EmployeePayload,
  Entity,
  Location,
  LocationPayload,
  Shift,
  ShiftAvailability,
  ShiftPayload,
} from './types'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001/api').replace(/\/$/, '')

type ApiEnvelope<T> = { data?: T; error?: ConflictDetails | { message?: string; code?: string } }

export class ApiError extends Error {
  constructor(
    message: string,
    public status = 500,
    public body?: ApiEnvelope<unknown>,
  ) {
    super(message)
  }
  get conflict() {
    const error = this.body?.error
    return error && (error.code === 'SCHEDULING_CONFLICT' || error.code === 'SCHEDULE_CONFLICT')
      ? (error as ConflictDetails)
      : undefined
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiError('Yhteyttä palvelimeen ei saatu. Tarkista verkkoyhteys ja VITE_API_URL.')
  }
  const payload = response.status === 204 ? undefined : await response.json().catch(() => undefined)
  if (!response.ok) {
    const error = payload?.error
    throw new ApiError(
      error?.message || payload?.message || 'Pyyntö epäonnistui. Yritä uudelleen.',
      response.status,
      payload,
    )
  }
  return (payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload) as T
}

export interface SicknessResponse {
  date: string
  employee: Employee
  reason?: string
  affectedShifts: Shift[]
  replacements: Array<{
    shift: Shift
    available: Employee[]
    overlapping: Employee[]
    unavailable: Employee[]
  }>
}

export interface CancelSicknessResponse {
  date: string
  employee: Employee
  message: string
}

export const api = {
  employees: {
    list: () => request<Employee[]>('/employees'),
    create: (value: EmployeePayload) =>
      request<Employee>('/employees', { method: 'POST', body: JSON.stringify(value) }),
    update: (id: number, value: EmployeePayload) =>
      request<Employee>(`/employees/${id}`, { method: 'PUT', body: JSON.stringify(value) }),
    remove: (id: number) => request<void>(`/employees/${id}`, { method: 'DELETE' }),
  },
  locations: {
    list: () => request<Location[]>('/locations'),
    create: (value: LocationPayload) =>
      request<Location>('/locations', { method: 'POST', body: JSON.stringify(value) }),
    update: (id: number, value: LocationPayload) =>
      request<Location>(`/locations/${id}`, { method: 'PUT', body: JSON.stringify(value) }),
    remove: (id: number) => request<void>(`/locations/${id}`, { method: 'DELETE' }),
  },
  shifts: {
    list: () => request<Shift[]>('/shifts'),
    create: (value: ShiftPayload) =>
      request<Shift>('/shifts', { method: 'POST', body: JSON.stringify(value) }),
    update: (id: number, value: ShiftPayload) =>
      request<Shift>(`/shifts/${id}`, { method: 'PUT', body: JSON.stringify(value) }),
    assign: (id: number, employeeId: number) =>
      request<Shift>(`/shifts/${id}/assign`, { method: 'POST', body: JSON.stringify({ employeeId }) }),
    cancel: (id: number) => request<Shift>(`/shifts/${id}/cancel`, { method: 'PATCH' }),
    availability: (value: ShiftPayload & { excludeShiftId?: number }) => {
      const params = new URLSearchParams()
      Object.entries(value).forEach(([key, item]) => {
        if (item !== undefined) params.set(key, String(item))
      })
      return request<ShiftAvailability>(`/shifts/availability?${params}`)
    },
  },
  dashboard: { stats: () => request<DashboardStats>('/dashboard/stats') },
  availability: {
    set: (value: { employeeId: number; date: string; available: boolean; reason?: string }) =>
      request('/availability', { method: 'PUT', body: JSON.stringify(value) }),
  },
  sickness: {
    markSick: (employeeId: number, date: string, reason?: string) =>
      request<SicknessResponse>('/sickness/mark-sick', {
        method: 'POST',
        body: JSON.stringify({ employeeId, date, reason }),
      }),
    cancelSickness: (employeeId: number, date: string) =>
      request<CancelSicknessResponse>('/sickness/cancel-sick', {
        method: 'POST',
        body: JSON.stringify({ employeeId, date }),
      }),
    getAffectedShifts: (employeeId: number, date: string) =>
      request<Shift[]>(`/sickness/affected-shifts?employeeId=${employeeId}&date=${date}`),
    suggestReplacements: (shiftId: number) =>
      request<{ shift: Shift; available: Employee[]; overlapping: Employee[]; unavailable: Employee[] }>(
        `/sickness/replacements/${shiftId}`,
      ),
  },
  skills: {
    list: () => request<string[]>('/skills'),
  },
}

export type ApiEntity = Entity
