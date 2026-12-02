import { prisma } from "../lib/prisma.js";
import { serializeShift } from "../lib/serialize.js";

function minutesSinceMidnight(time: string) {
  const [hours = "0", minutes = "0"] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

export const dashboardService = {
  async get() {
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextSevenDays = new Date(today);
    nextSevenDays.setDate(nextSevenDays.getDate() + 7);

    const [
      employeeCount,
      activeEmployeeCount,
      locationCount,
      unassignedCount,
      todayShiftCount,
      cancelledCount,
      upcomingShifts,
      availableEmployees,
      weekShifts,
    ] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { active: true } }),
      prisma.location.count(),
      prisma.shift.count({ where: { status: "UNASSIGNED", date: { gte: today } } }),
      prisma.shift.count({ where: { date: { gte: today, lt: tomorrow }, status: { not: "CANCELLED" } } }),
      prisma.shift.count({ where: { status: "CANCELLED", date: { gte: today } } }),
      prisma.shift.findMany({
        where: { date: { gte: today, lt: nextSevenDays }, status: { not: "CANCELLED" } },
        include: { employee: true, location: true },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        take: 10,
      }),
      prisma.employee.count({
        where: {
          active: true,
          availabilities: { none: { date: today, available: false } },
        },
      }),
      prisma.shift.findMany({
        where: { date: { gte: today, lt: nextSevenDays }, status: { not: "CANCELLED" } },
        select: { startTime: true, endTime: true },
      }),
    ]);
    const scheduledHours = weekShifts.reduce(
      (total: any, shift: any) =>
        total + (minutesSinceMidnight(shift.endTime) - minutesSinceMidnight(shift.startTime)) / 60,
      0,
    );
    return {
      generatedAt: now,
      summary: {
        employees: employeeCount,
        activeEmployees: activeEmployeeCount,
        locations: locationCount,
        todayShifts: todayShiftCount,
        unassignedShifts: unassignedCount,
        cancelledShifts: cancelledCount,
        availableEmployees,
        weekShifts: weekShifts.length,
        scheduledHours,
      },
      upcomingShifts: upcomingShifts.map(serializeShift),
    };
  },
};
