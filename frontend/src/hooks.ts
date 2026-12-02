import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './api'
import type { EmployeePayload, LocationPayload, ShiftPayload } from './types'

export const useEmployees = () => useQuery({ queryKey: ['employees'], queryFn: api.employees.list, retry: 1 })
export const useLocations = () => useQuery({ queryKey: ['locations'], queryFn: api.locations.list, retry: 1 })
export const useShifts = () => useQuery({ queryKey: ['shifts'], queryFn: api.shifts.list, retry: 1 })
export const useDashboardStats = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard.stats, retry: 1 })
export const useSkills = () => useQuery({ queryKey: ['skills'], queryFn: api.skills.list, retry: 1 })
export const useAvailability = (value: ShiftPayload & { excludeShiftId?: number }, enabled: boolean) =>
  useQuery({
    queryKey: ['availability', value],
    queryFn: () => api.shifts.availability(value),
    enabled,
    retry: false,
  })

export function useSaveEmployee() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }: EmployeePayload & { id?: number }) =>
      id ? api.employees.update(id, payload) : api.employees.create(payload),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['employees'] })
      client.invalidateQueries({ queryKey: ['availability'] })
      client.invalidateQueries({ queryKey: ['dashboard'] })
      client.invalidateQueries({ queryKey: ['skills'] })
    },
  })
}
export function useDeleteEmployee() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: api.employees.remove,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['employees'] })
      client.invalidateQueries({ queryKey: ['skills'] })
    },
  })
}
export function useSaveLocation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }: LocationPayload & { id?: number }) =>
      id ? api.locations.update(id, payload) : api.locations.create(payload),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['locations'] })
      client.invalidateQueries({ queryKey: ['dashboard'] })
      client.invalidateQueries({ queryKey: ['skills'] })
    },
  })
}
export function useDeleteLocation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: api.locations.remove,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['locations'] })
      client.invalidateQueries({ queryKey: ['skills'] })
    },
  })
}
export function useSaveShift() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }: ShiftPayload & { id?: number }) =>
      id ? api.shifts.update(id, payload) : api.shifts.create(payload),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['shifts'] })
      client.invalidateQueries({ queryKey: ['dashboard'] })
      client.invalidateQueries({ queryKey: ['availability'] })
    },
  })
}
export function useCancelShift() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: api.shifts.cancel,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['shifts'] })
      client.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
export function useAssignShift() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ shiftId, employeeId }: { shiftId: number; employeeId: number }) =>
      api.shifts.assign(shiftId, employeeId),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['shifts'] })
      client.invalidateQueries({ queryKey: ['dashboard'] })
      client.invalidateQueries({ queryKey: ['availability'] })
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: ['sickness', 'replacements'] })
    },
  })
}
export function useSetAvailability() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: api.availability.set,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['availability'] })
      client.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useMarkSick() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ employeeId, date, reason }: { employeeId: number; date: string; reason?: string }) =>
      api.sickness.markSick(employeeId, date, reason),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['shifts'] })
      client.invalidateQueries({ queryKey: ['dashboard'] })
      client.invalidateQueries({ queryKey: ['sickness'] })
    },
  })
}

export function useCancelSickness() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ employeeId, date }: { employeeId: number; date: string }) =>
      api.sickness.cancelSickness(employeeId, date),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['shifts'] })
      client.invalidateQueries({ queryKey: ['dashboard'] })
      client.invalidateQueries({ queryKey: ['sickness'] })
    },
  })
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Toiminto epäonnistui. Yritä uudelleen.'
