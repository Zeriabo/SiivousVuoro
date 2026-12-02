import { z } from "zod";

const id = z.coerce.number().int().positive();
const skills = z.array(z.string().trim().min(1)).max(30).default([]);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ajan muoto on HH:mm.");

export const idParamsSchema = z.object({ id });

export const employeeCreateSchema = z.object({
  employeeNumber: z.string().trim().min(1).max(40),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(1).max(40),
  skills,
  active: z.boolean().default(true),
});
export const employeeUpdateSchema = employeeCreateSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0);

export const locationCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  address: z.string().trim().min(2).max(300),
  requiredSkills: skills,
  contactPerson: z.string().trim().min(2).max(160),
  defaultStartTime: time,
  defaultEndTime: time,
});
export const locationUpdateSchema = locationCreateSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0);

export const shiftCreateSchema = z.object({
  date: z.string().date(),
  startTime: time,
  endTime: time,
  locationId: id,
  employeeId: id.nullable().optional(),
  status: z.enum(["CONFIRMED", "CANCELLED", "UNASSIGNED"]).optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
});
export const shiftUpdateSchema = shiftCreateSchema.partial().refine((body) => Object.keys(body).length > 0);
export const shiftAssignSchema = z.object({ employeeId: id });

export const shiftListSchema = z.object({
  date: z.string().date().optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  employeeId: id.optional(),
  locationId: id.optional(),
  status: z.enum(["CONFIRMED", "CANCELLED", "UNASSIGNED"]).optional(),
});

export const availabilityUpsertSchema = z.object({
  employeeId: id,
  date: z.string().date(),
  available: z.boolean(),
  reason: z.string().trim().max(300).optional().nullable(),
});
export const availabilityQuerySchema = z
  .object({
    date: z.string().date(),
    locationId: id.optional(),
    startTime: time.optional(),
    endTime: time.optional(),
    shiftId: id.optional(),
  })
  .refine((value) => !(value.startTime && !value.endTime) && !(!value.startTime && value.endTime), {
    message: "Sekä alku- että loppuaika vaaditaan.",
  });
