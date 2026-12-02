import { ApiError, ScheduleConflictError } from "../lib/errors.js";
import { parseSkills, serializeEmployee, serializeShift } from "../lib/serialize.js";
import { prisma } from "../lib/prisma.js";
import { shiftRepository } from "../repositories/index.js";

export interface ShiftWindow {
  date: Date;
  startTime: string;
  endTime: string;
  requiredSkills: string[];
  excludeShiftId?: number;
}

function overlaps(startTime: string, endTime: string, otherStart: string, otherEnd: string) {
  return startTime < otherEnd && endTime > otherStart;
}

function validRange(startTime: string, endTime: string) {
  return startTime < endTime;
}

async function employeeForScheduling(employeeId: number) {
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) throw new ApiError(404, "NOT_FOUND", "Työntekijää ei löytynyt.");
  return employee;
}

async function findConflicts(employeeId: number, window: ShiftWindow) {
  const shifts = await prisma.shift.findMany({
    where: {
      employeeId,
      date: window.date,
      id: window.excludeShiftId ? { not: window.excludeShiftId } : undefined,
      status: { not: "CANCELLED" },
    },
    include: { location: true },
    orderBy: { startTime: "asc" },
  });
  return shifts.filter((shift: (typeof shifts)[0]) =>
    overlaps(window.startTime, window.endTime, shift.startTime, shift.endTime),
  );
}

async function alternatives(window: ShiftWindow) {
  const employees = await prisma.employee.findMany({
    where: { active: true },
    include: {
      availabilities: { where: { date: window.date } },
      shifts: {
        where: {
          date: window.date,
          id: window.excludeShiftId ? { not: window.excludeShiftId } : undefined,
          status: { not: "CANCELLED" },
        },
      },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
  return employees
    .filter(
      (employee: (typeof employees)[0]) =>
        window.requiredSkills.every((skill) => parseSkills(employee.skills).includes(skill)) &&
        employee.availabilities.every((entry: any) => entry.available) &&
        !employee.shifts.some((shift: any) =>
          overlaps(window.startTime, window.endTime, shift.startTime, shift.endTime),
        ),
    )
    .map(serializeEmployee);
}

export const schedulingService = {
  async assertCanAssign(employeeId: number, window: ShiftWindow) {
    if (!validRange(window.startTime, window.endTime)) {
      throw new ApiError(400, "INVALID_TIME_RANGE", "Loppuajan pitää olla alkuajan jälkeen.");
    }
    const employee = await employeeForScheduling(employeeId);
    if (!employee.active) {
      throw new ApiError(422, "EMPLOYEE_UNAVAILABLE", "Työntekijä ei ole aktiivinen.");
    }
    const employeeSkills = parseSkills(employee.skills);
    if (!window.requiredSkills.every((skill) => employeeSkills.includes(skill))) {
      throw new ApiError(422, "SKILL_MISMATCH", "Työntekijältä puuttuu työvuoron vaatima osaaminen.");
    }
    const availability = await prisma.availability.findUnique({
      where: { employeeId_date: { employeeId, date: window.date } },
    });
    if (availability && !availability.available) {
      throw new ApiError(
        422,
        "EMPLOYEE_UNAVAILABLE",
        "Työntekijä on merkitty poissa olevaksi valitulle päivälle.",
      );
    }
    const conflicts = await findConflicts(employeeId, window);
    if (conflicts[0]) {
      throw new ScheduleConflictError(serializeShift(conflicts[0]), await alternatives(window));
    }
    return employee;
  },

  async assign(shiftId: number, employeeId: number) {
    const shift = await shiftRepository.findUnique(shiftId);
    if (!shift) throw new ApiError(404, "NOT_FOUND", "Työvuoroa ei löytynyt.");
    if (shift.status === "CANCELLED") {
      throw new ApiError(422, "SHIFT_CANCELLED", "Peruttua työvuoroa ei voi osoittaa.");
    }
    if (shift.employeeId === employeeId) {
      throw new ApiError(409, "DUPLICATE_ASSIGNMENT", "Työntekijä on jo osoitettu tähän työvuoroon.");
    }
    const requiredSkills = parseSkills(shift.location.requiredSkills);
    await this.assertCanAssign(employeeId, {
      date: shift.date,
      startTime: shift.startTime,
      endTime: shift.endTime,
      requiredSkills,
      excludeShiftId: shiftId,
    });
    return serializeShift(
      await shiftRepository.update(shiftId, {
        employee: { connect: { id: employeeId } },
        status: "CONFIRMED",
      }),
    );
  },

  async availability(input: {
    date: string;
    locationId?: number;
    startTime?: string;
    endTime?: string;
    shiftId?: number;
  }) {
    const date = new Date(`${input.date}T00:00:00.000`);
    let startTime = input.startTime;
    let endTime = input.endTime;
    let requiredSkills: string[] = [];
    let targetShift: Awaited<ReturnType<typeof shiftRepository.findUnique>> = null;
    if (input.shiftId) {
      targetShift = await shiftRepository.findUnique(input.shiftId);
      if (!targetShift) throw new ApiError(404, "NOT_FOUND", "Työvuoroa ei löytynyt.");
      startTime ??= targetShift.startTime;
      endTime ??= targetShift.endTime;
      requiredSkills = parseSkills(targetShift.location.requiredSkills);
    } else if (input.locationId) {
      const location = await prisma.location.findUnique({ where: { id: input.locationId } });
      if (!location) throw new ApiError(404, "NOT_FOUND", "Kohdetta ei löytynyt.");
      startTime ??= location.defaultStartTime;
      endTime ??= location.defaultEndTime;
      requiredSkills = parseSkills(location.requiredSkills);
    }
    startTime ??= "00:00";
    endTime ??= "23:59";
    if (!validRange(startTime, endTime)) {
      throw new ApiError(400, "INVALID_TIME_RANGE", "Loppuajan pitää olla alkuajan jälkeen.");
    }
    const employees = await prisma.employee.findMany({
      include: {
        availabilities: { where: { date } },
        shifts: {
          where: {
            date,
            id: targetShift ? { not: targetShift.id } : undefined,
            status: { not: "CANCELLED" },
          },
          include: { location: true },
          orderBy: { startTime: "asc" },
        },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
    const result = {
      date: input.date,
      available: [] as unknown[],
      assigned: [] as unknown[],
      overlapping: [] as unknown[],
      unavailable: [] as unknown[],
    };
    for (const employee of employees) {
      const serialized = serializeEmployee(employee);
      const hasSkills = requiredSkills.every((skill) => parseSkills(employee.skills).includes(skill));
      const dayUnavailable = employee.availabilities.some((entry: any) => !entry.available);
      const conflicts = employee.shifts.filter((shift: any) =>
        overlaps(startTime, endTime, shift.startTime, shift.endTime),
      );
      if (!employee.active || dayUnavailable || !hasSkills) {
        result.unavailable.push(serialized);
      } else if (targetShift?.employeeId === employee.id) {
        result.assigned.push(serialized);
      } else if (conflicts.length) {
        result.overlapping.push({ ...serialized, conflictingShifts: conflicts.map(serializeShift) });
      } else {
        result.available.push(serialized);
      }
    }
    return result;
  },
};
