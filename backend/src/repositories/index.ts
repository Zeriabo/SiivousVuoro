import { prisma } from "../lib/prisma.js";

export const employeeRepository = {
  findMany: () => prisma.employee.findMany({ orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
  findUnique: (id: number) => prisma.employee.findUnique({ where: { id } }),
  create: (data: any) => prisma.employee.create({ data }),
  update: (id: number, data: any) => prisma.employee.update({ where: { id }, data }),
  remove: (id: number) => prisma.employee.delete({ where: { id } }),
};

export const locationRepository = {
  findMany: () => prisma.location.findMany({ orderBy: { name: "asc" } }),
  findUnique: (id: number) => prisma.location.findUnique({ where: { id } }),
  create: (data: any) => prisma.location.create({ data }),
  update: (id: number, data: any) => prisma.location.update({ where: { id }, data }),
  remove: (id: number) => prisma.location.delete({ where: { id } }),
};

export const shiftRepository = {
  findMany: (where: any = {}) =>
    prisma.shift.findMany({
      where,
      include: { employee: true, location: true },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
  findUnique: (id: number) =>
    prisma.shift.findUnique({
      where: { id },
      include: { employee: true, location: true },
    }),
  create: (data: any) =>
    prisma.shift.create({
      data,
      include: { employee: true, location: true },
    }),
  update: (id: number, data: any) =>
    prisma.shift.update({
      where: { id },
      data,
      include: { employee: true, location: true },
    }),
  remove: (id: number) => prisma.shift.delete({ where: { id } }),
};
