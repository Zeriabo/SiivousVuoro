import type { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../lib/errors.js";
import { formatDate, serializeEmployee } from "../lib/serialize.js";
import { availabilityUpsertSchema } from "../schemas/index.js";
import { schedulingService } from "./scheduling.service.js";

type UpsertInput = z.infer<typeof availabilityUpsertSchema>;

export const availabilityService = {
  forDate: schedulingService.availability.bind(schedulingService),
  async upsert(input: UpsertInput) {
    const employee = await prisma.employee.findUnique({ where: { id: input.employeeId } });
    if (!employee) throw new ApiError(404, "NOT_FOUND", "Työntekijää ei löytynyt.");
    const date = new Date(`${input.date}T00:00:00.000`);
    const availability = await prisma.availability.upsert({
      where: { employeeId_date: { employeeId: input.employeeId, date } },
      create: {
        employeeId: input.employeeId,
        date,
        available: input.available,
        reason: input.reason ?? null,
      },
      update: { available: input.available, reason: input.reason ?? null },
      include: { employee: true },
    });
    return serializeAvailability(availability);
  },
  async list(date?: string) {
    const rows = await prisma.availability.findMany({
      ...(date ? { where: { date: new Date(`${date}T00:00:00.000`) } } : {}),
      include: { employee: true },
      orderBy: [{ date: "asc" }, { employeeId: "asc" }],
    });
    return rows.map(serializeAvailability);
  },
};

function serializeAvailability<
  T extends {
    id: number;
    employee: Parameters<typeof serializeEmployee>[0];
    date: Date;
    available: boolean;
    reason: string | null;
  },
>(row: T) {
  return {
    id: row.id,
    employee: serializeEmployee(row.employee),
    date: formatDate(row.date),
    available: row.available,
    reason: row.reason,
  };
}
