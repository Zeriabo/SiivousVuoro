import { Router } from "express";
import { asyncRoute } from "../lib/errors.js";
import {
  availabilityController,
  dashboardController,
  employeeController,
  locationController,
  shiftController,
  sicknessController,
  skillsController,
} from "../controllers/index.js";

export const router = Router();

router.get("/health", (_request, response) => {
  response.json({ status: "ok", service: "siivousvuoro-api" });
});

router.get("/employees", asyncRoute(employeeController.list));
router.post("/employees", asyncRoute(employeeController.create));
router.get("/employees/:id", asyncRoute(employeeController.get));
router.patch("/employees/:id", asyncRoute(employeeController.update));
router.put("/employees/:id", asyncRoute(employeeController.update));
router.delete("/employees/:id", asyncRoute(employeeController.remove));

router.get("/locations", asyncRoute(locationController.list));
router.post("/locations", asyncRoute(locationController.create));
router.get("/locations/:id", asyncRoute(locationController.get));
router.patch("/locations/:id", asyncRoute(locationController.update));
router.put("/locations/:id", asyncRoute(locationController.update));
router.delete("/locations/:id", asyncRoute(locationController.remove));

router.get("/shifts", asyncRoute(shiftController.list));
router.get("/shifts/availability", asyncRoute(availabilityController.forDate));
router.post("/shifts", asyncRoute(shiftController.create));
router.patch("/shifts/:id/cancel", asyncRoute(shiftController.cancel));
router.get("/shifts/:id", asyncRoute(shiftController.get));
router.patch("/shifts/:id", asyncRoute(shiftController.update));
router.put("/shifts/:id", asyncRoute(shiftController.update));
router.post("/shifts/:id/assign", asyncRoute(shiftController.assign));
router.delete("/shifts/:id", asyncRoute(shiftController.remove));

router.get("/availability", asyncRoute(availabilityController.forDate));
router.get("/availability/records", asyncRoute(availabilityController.list));
router.put("/availability", asyncRoute(availabilityController.upsert));
router.post("/availability", asyncRoute(availabilityController.upsert));

router.post("/sickness/mark-sick", asyncRoute(sicknessController.markSick));
router.post("/sickness/cancel-sick", asyncRoute(sicknessController.cancelSickness));
router.get("/sickness/affected-shifts", asyncRoute(sicknessController.getAffectedShifts));
router.get("/sickness/replacements/:id", asyncRoute(sicknessController.suggestReplacements));

router.get("/skills", asyncRoute(skillsController.list));

router.get("/dashboard", asyncRoute(dashboardController.get));
router.get("/dashboard/stats", asyncRoute(dashboardController.get));
