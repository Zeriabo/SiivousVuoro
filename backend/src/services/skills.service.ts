import { employeeRepository, locationRepository } from "../repositories/index.js";
import { parseSkills } from "../lib/serialize.js";

export const skillsService = {
  async list(): Promise<string[]> {
    const employees = await employeeRepository.findMany();
    const locations = await locationRepository.findMany();

    return [
      ...new Set([
        ...employees.flatMap((employee) => parseSkills(employee.skills)),
        ...locations.flatMap((location) => parseSkills(location.requiredSkills)),
      ]),
    ].sort();
  },
};
