import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

function localDate(offset = 0) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

describe("SiivousVuoro API", () => {
  it("1. reports API health", async () => {
    const response = await request(app).get("/api/health").expect(200);
    expect(response.body).toEqual({ status: "ok", service: "siivousvuoro-api" });
  });

  it("2. manages employees and keeps skills as JSON arrays in responses", async () => {
    const list = await request(app).get("/api/employees").expect(200);
    expect(list.body).toHaveLength(8);
    expect(
      list.body.find(
        (employee: { firstName: string; lastName: string }) =>
          employee.firstName === "Oskari" && employee.lastName === "Lehto",
      ),
    ).toMatchObject({
      active: false,
    });
    expect(list.body[0]).toEqual(
      expect.not.objectContaining({
        name: expect.anything(),
        email: expect.anything(),
        available: expect.anything(),
      }),
    );
    const created = await request(app)
      .post("/api/employees")
      .send({
        employeeNumber: "SV-TEST",
        firstName: "Kaisa",
        lastName: "Testinen",
        phone: "+358401110099",
        skills: ["ikkunat"],
      })
      .expect(201);
    expect(created.body.skills).toEqual(["ikkunat"]);
    const updated = await request(app)
      .patch(`/api/employees/${created.body.id}`)
      .send({ active: false })
      .expect(200);
    expect(updated.body.active).toBe(false);
    await request(app).delete(`/api/employees/${created.body.id}`).expect(204);
    await request(app).get(`/api/employees/${created.body.id}`).expect(404);
  });

  it("3. lists exactly five locations and supports location CRUD", async () => {
    const list = await request(app).get("/api/locations").expect(200);
    expect(list.body).toHaveLength(5);
    const created = await request(app)
      .post("/api/locations")
      .send({
        name: "Testikohde",
        address: "Testikatu 2, Helsinki",
        requiredSkills: ["ikkunat"],
        contactPerson: "Taru Testinen",
        defaultStartTime: "08:00",
        defaultEndTime: "16:00",
      })
      .expect(201);
    expect(created.body.requiredSkills).toEqual(["ikkunat"]);
    await request(app).put(`/api/locations/${created.body.id}`).send({ name: "Uusi Testikohde" }).expect(200);
    await request(app).delete(`/api/locations/${created.body.id}`).expect(204);
  });

  it("lists distinct skills from both employees and locations", async () => {
    const employee = await request(app)
      .post("/api/employees")
      .send({
        employeeNumber: "SV-SKILLS",
        firstName: "Testi",
        lastName: "Osaaminen",
        phone: "0401234567",
        skills: ["testi-työntekijä", "testi-yhteinen"],
      })
      .expect(201);
    const location = await request(app)
      .post("/api/locations")
      .send({
        name: "Testikohde",
        address: "Testikatu 2",
        contactPerson: "Testi",
        requiredSkills: ["testi-kohde", "testi-yhteinen"],
        defaultStartTime: "08:00",
        defaultEndTime: "16:00",
      })
      .expect(201);
    const response = await request(app).get("/api/skills").expect(200);
    expect(response.body).toEqual(
      expect.arrayContaining(["testi-työntekijä", "testi-kohde", "testi-yhteinen"]),
    );
    expect(response.body.filter((skill: string) => skill === "testi-yhteinen")).toHaveLength(1);
    await request(app).delete(`/api/employees/${employee.body.id}`).expect(204);
    await request(app).delete(`/api/locations/${location.body.id}`).expect(204);
  });

  it("4. seeds varied shifts, including Anna 08-12 today and no invalid overlap", async () => {
    const shifts = await request(app).get(`/api/shifts?date=${localDate()}`).expect(200);
    expect(shifts.body).toHaveLength(4);
    expect(shifts.body.map((shift: { status: string }) => shift.status)).toEqual(
      expect.arrayContaining(["CONFIRMED", "CANCELLED", "UNASSIGNED"]),
    );
    const anna = shifts.body.find(
      (shift: { employee?: { firstName: string; lastName: string }; status: string }) =>
        shift.employee?.firstName === "Anna" &&
        shift.employee?.lastName === "Virtanen" &&
        shift.status !== "CANCELLED",
    );
    expect(anna.date).toBe(localDate());
    expect(anna.startTime).toBe("08:00");
    expect(anna.endTime).toBe("12:00");
    expect(anna).not.toHaveProperty("startsAt");
    expect(anna).not.toHaveProperty("endsAt");
  });

  it("5. rejects overlapping assignments with a Finnish conflict and alternatives", async () => {
    const unassigned = (await request(app).get(`/api/shifts?date=${localDate()}&status=UNASSIGNED`)).body[0];
    const annaResponse = await request(app).get("/api/employees");
    const anna = annaResponse.body.find((employee: { firstName: string }) => employee.firstName === "Anna");
    const response = await request(app)
      .post(`/api/shifts/${unassigned.id}/assign`)
      .send({ employeeId: anna.id })
      .expect(409);
    expect(response.body.error.message).toBe("Työntekijällä on jo toinen työvuoro kyseisenä aikana.");
    expect(response.body.conflictingShift.employeeId).toBe(anna.id);
    expect(response.body.alternativeEmployees).toEqual(expect.any(Array));
    expect(response.body.alternativeEmployees).not.toContainEqual(expect.objectContaining({ id: anna.id }));
    expect(response.body.alternativeEmployees).not.toContainEqual(expect.objectContaining({ active: false }));
    const alternative = response.body.alternativeEmployees[0];
    const assigned = await request(app)
      .post(`/api/shifts/${unassigned.id}/assign`)
      .send({ employeeId: alternative.id })
      .expect(200);
    expect(assigned.body.employeeId).toBe(alternative.id);
    expect(assigned.body.status).toBe("CONFIRMED");
    await request(app)
      .post(`/api/shifts/${unassigned.id}/assign`)
      .send({ employeeId: alternative.id })
      .expect(409);
  });

  it("6. uses strict interval edges and ignores cancelled shifts", async () => {
    const locations = (await request(app).get("/api/locations")).body;
    const employees = (await request(app).get("/api/employees")).body;
    const anna = employees.find((employee: { firstName: string }) => employee.firstName === "Anna");
    const jussi = employees.find((employee: { firstName: string }) => employee.firstName === "Jussi");
    const edgeShift = await request(app)
      .post("/api/shifts")
      .send({
        date: localDate(),
        startTime: "12:00",
        endTime: "14:00",
        locationId: locations[0].id,
        employeeId: anna.id,
      })
      .expect(201);
    expect(edgeShift.body.status).toBe("CONFIRMED");
    const overCancelled = await request(app)
      .post("/api/shifts")
      .send({
        date: localDate(),
        startTime: "18:00",
        endTime: "20:00",
        locationId: locations.find((location: { name: string }) => location.name === "Lääkärikeskus E").id,
        employeeId: jussi.id,
      })
      .expect(201);
    expect(overCancelled.body.employeeId).toBe(jussi.id);
    const cancelled = await request(app).patch(`/api/shifts/${edgeShift.body.id}/cancel`).expect(200);
    expect(cancelled.body.status).toBe("CANCELLED");
    await request(app).patch(`/api/shifts/${edgeShift.body.id}/cancel`).expect(409);
  });

  it("7. categorizes selected-date availability with skills and conflicts", async () => {
    const target = (await request(app).get(`/api/shifts?date=${localDate()}&status=UNASSIGNED`)).body[0];
    const response = await request(app)
      .get("/api/shifts/availability")
      .query({
        date: localDate(),
        shiftId: target.id,
      })
      .expect(200);
    expect(response.body).toMatchObject({
      date: localDate(),
      available: expect.any(Array),
      assigned: expect.any(Array),
      overlapping: expect.any(Array),
      unavailable: expect.any(Array),
    });
    expect(response.body.overlapping).toContainEqual(
      expect.objectContaining({ firstName: "Anna", lastName: "Virtanen" }),
    );
    expect(
      response.body.unavailable.map(
        (employee: { firstName: string; lastName: string }) => `${employee.firstName} ${employee.lastName}`,
      ),
    ).toEqual(expect.arrayContaining(["Laura Mäkelä", "Oskari Lehto"]));
    expect(
      response.body.available.every((employee: { skills: string[] }) =>
        employee.skills.includes("lattianhoito"),
      ),
    ).toBe(true);
  });

  it("8. validates input centrally and persists availability records", async () => {
    await request(app).post("/api/shifts").send({ date: "not-a-date", startTime: "99:00" }).expect(400);
    const employee = (await request(app).get("/api/employees")).body[0];
    const saved = await request(app)
      .put("/api/availability")
      .send({
        employeeId: employee.id,
        date: localDate(2),
        available: false,
        reason: "Testipoissaolo",
      })
      .expect(200);
    expect(saved.body.available).toBe(false);
    const records = await request(app)
      .get(`/api/availability/records?date=${localDate(2)}`)
      .expect(200);
    expect(records.body).toContainEqual(
      expect.objectContaining({ date: localDate(2), reason: "Testipoissaolo" }),
    );
  });

  it("9. rejects an inactive employee", async () => {
    const [employees, locations] = await Promise.all([
      request(app).get("/api/employees"),
      request(app).get("/api/locations"),
    ]);
    const oskari = employees.body.find((employee: { firstName: string }) => employee.firstName === "Oskari");
    const office = locations.body.find((location: { name: string }) => location.name === "Toimistotalo A");
    const response = await request(app)
      .post("/api/shifts")
      .send({
        date: localDate(2),
        startTime: "08:00",
        endTime: "12:00",
        locationId: office.id,
        employeeId: oskari.id,
      })
      .expect(422);
    expect(response.body.error.code).toBe("EMPLOYEE_UNAVAILABLE");
  });

  it("10. rejects an employee lacking the location's required skill", async () => {
    const [employees, locations] = await Promise.all([
      request(app).get("/api/employees"),
      request(app).get("/api/locations"),
    ]);
    const jussi = employees.body.find((employee: { firstName: string }) => employee.firstName === "Jussi");
    const office = locations.body.find((location: { name: string }) => location.name === "Toimistotalo A");
    const response = await request(app)
      .post("/api/shifts")
      .send({
        date: localDate(2),
        startTime: "08:00",
        endTime: "12:00",
        locationId: office.id,
        employeeId: jussi.id,
      })
      .expect(422);
    expect(response.body.error.code).toBe("SKILL_MISMATCH");
  });

  it("11. rejects invalid working hours", async () => {
    const location = (await request(app).get("/api/locations")).body[0];
    const response = await request(app)
      .post("/api/shifts")
      .send({
        date: localDate(2),
        startTime: "12:00",
        endTime: "12:00",
        locationId: location.id,
      })
      .expect(400);
    expect(response.body.error.code).toBe("INVALID_TIME_RANGE");
  });

  it("12. rejects an employee marked unavailable for the selected date", async () => {
    const [employees, locations] = await Promise.all([
      request(app).get("/api/employees"),
      request(app).get("/api/locations"),
    ]);
    const laura = employees.body.find((employee: { firstName: string }) => employee.firstName === "Laura");
    const clinic = locations.body.find((location: { name: string }) => location.name === "Lääkärikeskus E");
    const response = await request(app)
      .post("/api/shifts")
      .send({
        date: localDate(),
        startTime: "18:00",
        endTime: "20:00",
        locationId: clinic.id,
        employeeId: laura.id,
      })
      .expect(422);
    expect(response.body.error.code).toBe("EMPLOYEE_UNAVAILABLE");
  });

  it("13. supplies a useful dashboard summary and upcoming shifts", async () => {
    const response = await request(app).get("/api/dashboard/stats").expect(200);
    expect(response.body.summary).toMatchObject({
      employees: 8,
      activeEmployees: 7,
      locations: 5,
    });
    expect(response.body.summary.todayShifts).toBe(3);
    expect(response.body.summary.unassignedShifts).toBeGreaterThan(0);
    expect(response.body.upcomingShifts.length).toBeGreaterThan(0);
  });

  it("assigns an available replacement to a sick employee's future shift", async () => {
    const employees = (await request(app).get("/api/employees").expect(200)).body;
    const anna = employees.find((employee: { firstName: string }) => employee.firstName === "Anna");
    const response = await request(app)
      .post("/api/sickness/mark-sick")
      .send({ employeeId: anna.id, date: localDate(3) })
      .expect(200);
    const shift = response.body.affectedShifts[0];
    const [unavailable, candidate] = response.body.replacements[0].available;
    expect(shift.employeeId).toBe(anna.id);
    expect(candidate).toBeDefined();

    await request(app)
      .put("/api/availability")
      .send({ employeeId: unavailable.id, date: localDate(3), available: false })
      .expect(200);
    await request(app)
      .post(`/api/shifts/${shift.id}/assign`)
      .send({ employeeId: unavailable.id })
      .expect(422);
    await request(app).post(`/api/shifts/${shift.id}/assign`).send({ employeeId: candidate.id }).expect(200);
    const saved = await request(app).get(`/api/shifts/${shift.id}`).expect(200);
    expect(saved.body.employeeId).toBe(candidate.id);
    expect(saved.body.status).toBe("CONFIRMED");
    const remaining = await request(app)
      .get("/api/sickness/affected-shifts")
      .query({ employeeId: anna.id, date: localDate(3) })
      .expect(200);
    expect(remaining.body).toEqual([]);
  });
});
