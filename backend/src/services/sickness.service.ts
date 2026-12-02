import { prisma } from "../lib/prisma.js";
import { ApiError } from "../lib/errors.js";
import { serializeShift, serializeEmployee, formatDate } from "../lib/serialize.js";
import { schedulingService } from "./scheduling.service.js";

export const sicknessService = {
  async getAffectedShifts(employeeId: number, date: string) {
    const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee) throw new ApiError(404, "NOT_FOUND", "Työntekijää ei löytynyt.");

    const dateObj = new Date(`${date}T00:00:00.000`);
    const shifts = await prisma.shift.findMany({
      where: {
        employeeId,
        date: dateObj,
        status: { not: "CANCELLED" },
      },
      include: { location: true, employee: true },
      orderBy: { startTime: "asc" },
    });

    return shifts.map(serializeShift);
  },

  async suggestReplacements(shiftId: number) {
    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      include: { location: true, employee: true },
    });

    if (!shift) throw new ApiError(404, "NOT_FOUND", "Työvuoroa ei löytynyt.");
    if (shift.status === "CANCELLED") {
      throw new ApiError(422, "SHIFT_CANCELLED", "Peruttua työvuoroa ei voi osoittaa.");
    }

    const alternatives = await schedulingService.availability({
      date: formatDate(shift.date),
      shiftId,
    });

    return {
      shift: serializeShift(shift),
      available: alternatives.available,
      overlapping: alternatives.overlapping,
      unavailable: alternatives.unavailable,
    };
  },

  async markSick(employeeId: number, date: string, reason?: string) {
    const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee) throw new ApiError(404, "NOT_FOUND", "Työntekijää ei löytynyt.");

    const dateObj = new Date(`${date}T00:00:00.000`);

    const availability = await prisma.availability.upsert({
      where: { employeeId_date: { employeeId, date: dateObj } },
      create: {
        employeeId,
        date: dateObj,
        available: false,
        reason: reason ?? "Sairasloma",
      },
      update: {
        available: false,
        reason: reason ?? "Sairasloma",
      },
    });

    const affectedShifts = await this.getAffectedShifts(employeeId, date);
    const replacements = await Promise.all(affectedShifts.map((shift) => this.suggestReplacements(shift.id)));

    return {
      date,
      employee: serializeEmployee(employee),
      reason: availability.reason,
      affectedShifts,
      replacements,
    };
  },

  async cancelSickness(employeeId: number, date: string) {
    const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee) throw new ApiError(404, "NOT_FOUND", "Työntekijää ei löytynyt.");

    const dateObj = new Date(`${date}T00:00:00.000`);
    const availability = await prisma.availability.findUnique({
      where: { employeeId_date: { employeeId, date: dateObj } },
    });

    if (!availability) {
      throw new ApiError(
        404,
        "NOT_FOUND",
        "Ei olemassa olevaa sairauspoissaoloa tälle työntekijälle tällä päivämäärällä.",
      );
    }

    if (availability.available) {
      throw new ApiError(422, "NOT_SICK", "Työntekijä ei ole merkitty poissaolevaksi.");
    }

    await prisma.availability.update({
      where: { employeeId_date: { employeeId, date: dateObj } },
      data: { available: true, reason: null },
    });

    return {
      date,
      employee: serializeEmployee(employee),
      message: "Poissaolo peruutettu onnistuneesti",
    };
  },
};
