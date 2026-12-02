export type Employee = {
  id: number
  employeeNumber: string
  firstName: string
  lastName: string
  phone: string
  skills: string[]
  active: boolean
}

export type Location = {
  id: number
  name: string
  address: string
  requiredSkills: string[]
  contactPerson: string
  defaultStartTime: string
  defaultEndTime: string
}

export type Shift = {
  id: number
  date: string
  startTime: string
  endTime: string
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | string
  employeeId: number
  locationId: number
  employee?: Employee
  location?: Location
}

export type ShiftPayload = Pick<Shift, 'date' | 'startTime' | 'endTime' | 'employeeId' | 'locationId'>
export type EmployeePayload = Omit<Employee, 'id'>
export type LocationPayload = Omit<Location, 'id'>
export type AvailabilityGroup = Employee | { employee: Employee; available: boolean }
export type ShiftAvailability = {
  available: AvailabilityGroup[]
  assigned: AvailabilityGroup[]
  overlapping: AvailabilityGroup[]
  unavailable: AvailabilityGroup[]
}
export type AlternativeEmployee = Employee & { available?: boolean }
export type ConflictDetails = {
  code: 'SCHEDULING_CONFLICT' | 'SCHEDULE_CONFLICT'
  message: string
  conflictingShift?: Shift
  alternativeEmployees: AlternativeEmployee[]
}
export type DashboardStats = {
  summary: {
    employees: number
    activeEmployees: number
    availableEmployees: number
    locations: number
    todayShifts: number
    unassignedShifts: number
    cancelledShifts: number
    weekShifts: number
    scheduledHours: number
  }
  upcomingShifts: Shift[]
}
export type Entity = 'employees' | 'locations' | 'shifts'
