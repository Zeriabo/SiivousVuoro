import type { Shift } from './types'

export const formatDate = (date: string, long = false) =>
  new Intl.DateTimeFormat(
    'fi-FI',
    long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' },
  ).format(new Date(`${date}T12:00:00`))

export const initials = (name: string) =>
  name
    .split(' ')
    .map(word => word[0])
    .join('')
    .slice(0, 2)

export const shiftStatusLabel = (status: string) =>
  ({
    CONFIRMED: 'Vahvistettu',
    UNASSIGNED: 'Osoittamaton',
    CANCELLED: 'Peruttu',
  })[status] ?? 'Suunniteltu'
export const overlaps = (a: Shift, b: Shift) =>
  a.id !== b.id &&
  a.date === b.date &&
  a.employeeId === b.employeeId &&
  a.startTime < b.endTime &&
  b.startTime < a.endTime &&
  b.status !== 'CANCELLED'
