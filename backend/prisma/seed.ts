import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";

const prisma = new PrismaClient();

function dayAt(offset: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
}

export async function seedDatabase() {
  await prisma.availability.deleteMany();
  await prisma.shift.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.location.deleteMany();

  const employees = await prisma.employee.createManyAndReturn({
    data: [
      {
        employeeNumber: "SV-001",
        firstName: "Anna",
        lastName: "Virtanen",
        phone: "+358401110001",
        skills: JSON.stringify(["toimistosiivous", "lattianhoito"]),
      },
      {
        employeeNumber: "SV-002",
        firstName: "Mikko",
        lastName: "Laine",
        phone: "+358401110002",
        skills: JSON.stringify(["toimistosiivous", "ikkunat"]),
      },
      {
        employeeNumber: "SV-003",
        firstName: "Sara",
        lastName: "Niemi",
        phone: "+358401110003",
        skills: JSON.stringify(["lattianhoito", "desinfiointi"]),
      },
      {
        employeeNumber: "SV-004",
        firstName: "Jussi",
        lastName: "Korhonen",
        phone: "+358401110004",
        skills: JSON.stringify(["ikkunat", "desinfiointi"]),
      },
      {
        employeeNumber: "SV-005",
        firstName: "Emilia",
        lastName: "Salonen",
        phone: "+358401110005",
        skills: JSON.stringify(["toimistosiivous", "lattianhoito", "desinfiointi"]),
      },
      {
        employeeNumber: "SV-006",
        firstName: "Antti",
        lastName: "Heikkinen",
        phone: "+358401110006",
        skills: JSON.stringify(["ikkunat", "lattianhoito"]),
      },
      {
        employeeNumber: "SV-007",
        firstName: "Laura",
        lastName: "Mäkelä",
        phone: "+358401110007",
        skills: JSON.stringify(["toimistosiivous", "desinfiointi"]),
      },
      {
        employeeNumber: "SV-008",
        firstName: "Oskari",
        lastName: "Lehto",
        phone: "+358401110008",
        skills: JSON.stringify(["toimistosiivous", "ikkunat"]),
        active: false,
      },
    ],
  });

  const locations = await prisma.location.createManyAndReturn({
    data: [
      {
        name: "Toimistotalo A",
        address: "Keskuskatu 1, Helsinki",
        requiredSkills: JSON.stringify(["toimistosiivous"]),
        contactPerson: "Kaisa Järvinen",
        defaultStartTime: "08:00",
        defaultEndTime: "12:00",
      },
      {
        name: "Kauppakeskus B",
        address: "Torikatu 4, Espoo",
        requiredSkills: JSON.stringify(["ikkunat"]),
        contactPerson: "Teemu Aalto",
        defaultStartTime: "15:00",
        defaultEndTime: "19:00",
      },
      {
        name: "Hotelli C",
        address: "Majatalokuja 12, Vantaa",
        requiredSkills: JSON.stringify(["lattianhoito"]),
        contactPerson: "Marja Kuusisto",
        defaultStartTime: "09:00",
        defaultEndTime: "13:00",
      },
      {
        name: "Koulurakennus D",
        address: "Koulukuja 6, Turku",
        requiredSkills: JSON.stringify(["toimistosiivous"]),
        contactPerson: "Helmi Puro",
        defaultStartTime: "08:00",
        defaultEndTime: "12:00",
      },
      {
        name: "Lääkärikeskus E",
        address: "Satamatie 8, Helsinki",
        requiredSkills: JSON.stringify(["desinfiointi"]),
        contactPerson: "Olli Merilä",
        defaultStartTime: "18:00",
        defaultEndTime: "20:00",
      },
    ],
  });
  const [anna, mikko, sara, jussi, emilia, antti, laura, oskari] = employees;
  const [office, mall, hotel, school, clinic] = locations;

  await prisma.availability.createMany({
    data: [
      { employeeId: oskari!.id, date: dayAt(0), available: false, reason: "Ei aktiivinen työntekijä" },
      { employeeId: laura!.id, date: dayAt(0), available: false, reason: "Vuosiloma" },
      { employeeId: sara!.id, date: dayAt(1), available: false, reason: "Sairauspoissaolo" },
    ],
  });

  const rows = [
    [0, "08:00", "12:00", anna, office, "CONFIRMED"],
    [0, "15:00", "19:00", mikko, mall, "CONFIRMED"],
    [0, "09:00", "13:00", null, hotel, "UNASSIGNED"],
    [0, "18:00", "20:00", jussi, clinic, "CANCELLED"],
    [1, "07:00", "11:00", sara, clinic, "CONFIRMED"],
    [1, "12:00", "16:00", emilia, office, "CONFIRMED"],
    [1, "08:00", "10:00", null, school, "UNASSIGNED"],
    [2, "08:00", "12:00", antti, mall, "CONFIRMED"],
    [2, "13:00", "17:00", laura, clinic, "CONFIRMED"],
    [3, "06:00", "10:00", anna, school, "CONFIRMED"],
    [3, "10:00", "14:00", mikko, office, "CANCELLED"],
    [4, "09:00", "13:00", null, hotel, "UNASSIGNED"],
    [5, "07:00", "11:00", emilia, clinic, "CONFIRMED"],
    [6, "12:00", "16:00", antti, mall, "CONFIRMED"],
  ] as const;

  for (const [offset, startTime, endTime, employee, location, status] of rows) {
    await prisma.shift.create({
      data: {
        date: dayAt(offset),
        startTime,
        endTime,
        status,
        employeeId: employee?.id ?? null,
        locationId: location!.id,
      },
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDatabase()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
