export function parseSkills(value: string): string[] {
  const parsed: unknown = JSON.parse(value);
  return Array.isArray(parsed) && parsed.every((item) => typeof item === "string") ? parsed : [];
}

export function serializeEmployee<T extends { skills: string }>(employee: T) {
  return { ...employee, skills: parseSkills(employee.skills) };
}

export function serializeShift<
  T extends {
    date: Date;
    startTime: string;
    endTime: string;
    employee?: ({ skills: string } | null) | undefined;
    location?: { requiredSkills: string } | null | undefined;
  },
>(shift: T) {
  const { date, ...rest } = shift;
  return {
    ...rest,
    date: formatDate(date),
    location: shift.location ? serializeLocation(shift.location) : shift.location,
    employee: shift.employee ? serializeEmployee(shift.employee) : shift.employee,
  };
}

export function serializeLocation<T extends { requiredSkills: string }>(location: T) {
  return { ...location, requiredSkills: parseSkills(location.requiredSkills) };
}

export function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
