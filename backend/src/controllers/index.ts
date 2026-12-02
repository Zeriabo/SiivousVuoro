import type { Request, Response } from "express";
import { z } from "zod";
import { availabilityService } from "../services/availability.service.js";
import { dashboardService } from "../services/dashboard.service.js";
import { schedulingService } from "../services/scheduling.service.js";
import { sicknessService } from "../services/sickness.service.js";
import { employeeService, locationService } from "../services/crud.service.js";
import { skillsService } from "../services/skills.service.js";
import { shiftService } from "../services/shift.service.js";
import {
  availabilityQuerySchema,
  availabilityUpsertSchema,
  employeeCreateSchema,
  employeeUpdateSchema,
  idParamsSchema,
  locationCreateSchema,
  locationUpdateSchema,
  shiftAssignSchema,
  shiftCreateSchema,
  shiftListSchema,
  shiftUpdateSchema,
} from "../schemas/index.js";

function id(request: Request) {
  return idParamsSchema.parse(request.params).id;
}

export const employeeController = {
  async list(_request: Request, response: Response) {
    response.json(await employeeService.list());
  },
  async get(request: Request, response: Response) {
    response.json(await employeeService.get(id(request)));
  },
  async create(request: Request, response: Response) {
    response.status(201).json(await employeeService.create(employeeCreateSchema.parse(request.body)));
  },
  async update(request: Request, response: Response) {
    response.json(await employeeService.update(id(request), employeeUpdateSchema.parse(request.body)));
  },
  async remove(request: Request, response: Response) {
    await employeeService.remove(id(request));
    response.status(204).send();
  },
};

export const locationController = {
  async list(_request: Request, response: Response) {
    response.json(await locationService.list());
  },
  async get(request: Request, response: Response) {
    response.json(await locationService.get(id(request)));
  },
  async create(request: Request, response: Response) {
    response.status(201).json(await locationService.create(locationCreateSchema.parse(request.body)));
  },
  async update(request: Request, response: Response) {
    response.json(await locationService.update(id(request), locationUpdateSchema.parse(request.body)));
  },
  async remove(request: Request, response: Response) {
    await locationService.remove(id(request));
    response.status(204).send();
  },
};

export const shiftController = {
  async list(request: Request, response: Response) {
    response.json(await shiftService.list(shiftListSchema.parse(request.query)));
  },
  async get(request: Request, response: Response) {
    response.json(await shiftService.get(id(request)));
  },
  async create(request: Request, response: Response) {
    response.status(201).json(await shiftService.create(shiftCreateSchema.parse(request.body)));
  },
  async update(request: Request, response: Response) {
    response.json(await shiftService.update(id(request), shiftUpdateSchema.parse(request.body)));
  },
  async remove(request: Request, response: Response) {
    await shiftService.remove(id(request));
    response.status(204).send();
  },
  async assign(request: Request, response: Response) {
    const { employeeId } = shiftAssignSchema.parse(request.body);
    response.json(await schedulingService.assign(id(request), employeeId));
  },
  async cancel(request: Request, response: Response) {
    response.json(await shiftService.cancel(id(request)));
  },
};

export const availabilityController = {
  async list(request: Request, response: Response) {
    const date = z.object({ date: z.string().date().optional() }).parse(request.query).date;
    response.json(await availabilityService.list(date));
  },
  async forDate(request: Request, response: Response) {
    const query = availabilityQuerySchema.parse(request.query);
    response.json(await availabilityService.forDate(query));
  },
  async upsert(request: Request, response: Response) {
    response.status(200).json(await availabilityService.upsert(availabilityUpsertSchema.parse(request.body)));
  },
};

export const dashboardController = {
  async get(_request: Request, response: Response) {
    response.json(await dashboardService.get());
  },
};

export const sicknessController = {
  async markSick(request: Request, response: Response) {
    const { employeeId, date, reason } = z
      .object({
        employeeId: z.number(),
        date: z.string().date(),
        reason: z.string().optional(),
      })
      .parse(request.body);
    response.json(await sicknessService.markSick(employeeId, date, reason));
  },
  async cancelSickness(request: Request, response: Response) {
    const { employeeId, date } = z
      .object({
        employeeId: z.number(),
        date: z.string().date(),
      })
      .parse(request.body);
    response.json(await sicknessService.cancelSickness(employeeId, date));
  },
  async getAffectedShifts(request: Request, response: Response) {
    const { employeeId, date } = z
      .object({
        employeeId: z.coerce.number(),
        date: z.string().date(),
      })
      .parse(request.query);
    response.json(await sicknessService.getAffectedShifts(employeeId, date));
  },
  async suggestReplacements(request: Request, response: Response) {
    const shiftId = z.object({ id: z.coerce.number() }).parse(request.params).id;
    response.json(await sicknessService.suggestReplacements(shiftId));
  },
};

export const skillsController = {
  async list(_request: Request, response: Response) {
    response.json(await skillsService.list());
  },
};
