import { ApiError } from "../lib/errors.js";
import { serializeEmployee, serializeLocation, serializeShift } from "../lib/serialize.js";
import { employeeRepository, locationRepository, shiftRepository } from "../repositories/index.js";
import type { z } from "zod";
import {
  employeeCreateSchema,
  employeeUpdateSchema,
  locationCreateSchema,
  locationUpdateSchema,
} from "../schemas/index.js";

type EmployeeCreate = z.infer<typeof employeeCreateSchema>;
type EmployeeUpdate = z.infer<typeof employeeUpdateSchema>;
type LocationCreate = z.infer<typeof locationCreateSchema>;
type LocationUpdate = z.infer<typeof locationUpdateSchema>;

export const employeeService = {
  async list() {
    return (await employeeRepository.findMany()).map(serializeEmployee);
  },
  async get(id: number) {
    const employee = await employeeRepository.findUnique(id);
    if (!employee) throw new ApiError(404, "NOT_FOUND", "Työntekijää ei löytynyt.");
    return serializeEmployee(employee);
  },
  async create(input: EmployeeCreate) {
    return serializeEmployee(
      await employeeRepository.create({
        ...input,
        skills: JSON.stringify(input.skills),
      }),
    );
  },
  async update(id: number, input: EmployeeUpdate) {
    await this.get(id);
    const { skills, ...fields } = input;
    return serializeEmployee(
      await employeeRepository.update(id, {
        ...fields,
        ...(skills !== undefined ? { skills: JSON.stringify(skills) } : {}),
      }),
    );
  },
  async remove(id: number) {
    await this.get(id);
    await employeeRepository.remove(id);
  },
};

export const locationService = {
  async list() {
    return (await locationRepository.findMany()).map(serializeLocation);
  },
  async get(id: number) {
    const location = await locationRepository.findUnique(id);
    if (!location) throw new ApiError(404, "NOT_FOUND", "Kohdetta ei löytynyt.");
    return serializeLocation(location);
  },
  async create(input: LocationCreate) {
    return serializeLocation(
      await locationRepository.create({
        ...input,
        requiredSkills: JSON.stringify(input.requiredSkills),
      }),
    );
  },
  async update(id: number, input: LocationUpdate) {
    await this.get(id);
    const { requiredSkills, ...fields } = input;
    return serializeLocation(
      await locationRepository.update(id, {
        ...fields,
        ...(requiredSkills !== undefined ? { requiredSkills: JSON.stringify(requiredSkills) } : {}),
      }),
    );
  },
  async remove(id: number) {
    await this.get(id);
    await locationRepository.remove(id);
  },
};

export async function findShiftOrThrow(id: number) {
  const shift = await shiftRepository.findUnique(id);
  if (!shift) throw new ApiError(404, "NOT_FOUND", "Työvuoroa ei löytynyt.");
  return shift;
}

export const serializedShift = serializeShift;
