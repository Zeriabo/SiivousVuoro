import type { z } from "zod";
import { ApiError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { parseSkills, serializeShift } from "../lib/serialize.js";
import { shiftRepository } from "../repositories/index.js";
import { shiftCreateSchema, shiftListSchema, shiftUpdateSchema } from "../schemas/index.js";
import { findShiftOrThrow } from "./crud.service.js";
import { schedulingService } from "./scheduling.service.js";

type ShiftCreate = z.infer<typeof shiftCreateSchema>;
type ShiftUpdate = z.infer<typeof shiftUpdateSchema>;
type ShiftList = z.infer<typeof shiftListSchema>;

function dateValue(date: string) {
  return new Date(`${date}T00:00:00.000`);
}

function validateRange(startTime: string, endTime: string) {
  if (endTime <= startTime) {
    throw new ApiError(400, "INVALID_TIME_RANGE", "Loppuajan pitää olla alkuajan jälkeen.");
  }
}

async function locationOrThrow(id: number) {
  const location = await prisma.location.findUnique({ where: { id } });
  if (!location) throw new ApiError(404, "NOT_FOUND", "Kohdetta ei löytynyt.");
  return location;
}

export const shiftService = {
  async list(filters: ShiftList) {
    const where: Record<string, unknown> = {};
    if (filters.date) where.date = dateValue(filters.date);
    else if (filters.from || filters.to) {
      where.date = {
        ...(filters.from ? { gte: dateValue(filters.from) } : {}),
        ...(filters.to ? { lte: dateValue(filters.to) } : {}),
      };
    }
    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.locationId) where.locationId = filters.locationId;
    if (filters.status) where.status = filters.status;
    return (await shiftRepository.findMany(where)).map(serializeShift);
  },

  async get(id: number) {
    return serializeShift(await findShiftOrThrow(id));
  },

  async create(input: ShiftCreate) {
    validateRange(input.startTime, input.endTime);
    const location = await locationOrThrow(input.locationId);
    const employeeId = input.employeeId ?? null;
    if (employeeId) {
      await schedulingService.assertCanAssign(employeeId, {
        date: dateValue(input.date),
        startTime: input.startTime,
        endTime: input.endTime,
        requiredSkills: parseSkills(location.requiredSkills),
      });
    }
    return serializeShift(
      await shiftRepository.create({
        date: dateValue(input.date),
        startTime: input.startTime,
        endTime: input.endTime,
        status: input.status ?? (employeeId ? "CONFIRMED" : "UNASSIGNED"),
        notes: input.notes ?? null,
        location: { connect: { id: input.locationId } },
        ...(employeeId ? { employee: { connect: { id: employeeId } } } : {}),
      }),
    );
  },

  async update(id: number, input: ShiftUpdate) {
    const existing = await findShiftOrThrow(id);
    const date = input.date ? dateValue(input.date) : existing.date;
    const startTime = input.startTime ?? existing.startTime;
    const endTime = input.endTime ?? existing.endTime;
    validateRange(startTime, endTime);
    const location = input.locationId ? await locationOrThrow(input.locationId) : existing.location;
    const employeeId = input.employeeId === undefined ? existing.employeeId : input.employeeId;
    const status = input.status ?? existing.status;
    if (employeeId && status !== "CANCELLED") {
      await schedulingService.assertCanAssign(employeeId, {
        date,
        startTime,
        endTime,
        requiredSkills: parseSkills(location.requiredSkills),
        excludeShiftId: id,
      });
    }
    return serializeShift(
      await shiftRepository.update(id, {
        date,
        startTime,
        endTime,
        ...(input.locationId ? { location: { connect: { id: input.locationId } } } : {}),
        ...(input.employeeId === undefined
          ? {}
          : input.employeeId === null
            ? { employee: { disconnect: true }, status: input.status ?? "UNASSIGNED" }
            : { employee: { connect: { id: input.employeeId } }, status: input.status ?? "CONFIRMED" }),
        ...(input.status ? { status: input.status } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      }),
    );
  },

  async cancel(id: number) {
    const existing = await findShiftOrThrow(id);
    if (existing.status === "CANCELLED") {
      throw new ApiError(409, "ALREADY_CANCELLED", "Työvuoro on jo peruttu.");
    }
    return serializeShift(await shiftRepository.update(id, { status: "CANCELLED" }));
  },

  async remove(id: number) {
    await findShiftOrThrow(id);
    await shiftRepository.remove(id);
  },
};
