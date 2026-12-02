import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export class ScheduleConflictError extends ApiError {
  constructor(
    public conflictingShift: unknown,
    public alternativeEmployees: unknown[],
  ) {
    super(409, "SCHEDULE_CONFLICT", "Työntekijällä on jo toinen työvuoro kyseisenä aikana.", {
      conflictingShift,
      alternativeEmployees,
    });
  }
}

export function errorHandler(error: unknown, _request: Request, response: Response, _next: NextFunction) {
  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Syötteen validointi epäonnistui.",
        issues: error.flatten(),
      },
    });
    return;
  }
  if (error instanceof ApiError) {
    const details = error.details && typeof error.details === "object" ? error.details : {};
    response.status(error.status).json({
      error: { code: error.code, message: error.message, ...(error.details as object) },
      ...details,
    });
    return;
  }
  if (error && typeof error === "object" && "code" in error) {
    const prismaError = error as { code: string };
    if (prismaError.code === "P2025") {
      response
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Pyydettyä tietuetta ei löytynyt." } });
      return;
    }
    if (prismaError.code === "P2002") {
      response
        .status(409)
        .json({
          error: { code: "DUPLICATE", message: "Samalla yksilöivällä tiedolla oleva tietue on jo olemassa." },
        });
      return;
    }
    if (prismaError.code === "P2003") {
      response
        .status(409)
        .json({ error: { code: "IN_USE", message: "Tietue on käytössä, eikä sitä voi poistaa." } });
      return;
    }
  }
  console.error(error);
  response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Odottamaton palvelinvirhe." } });
}

export function asyncRoute(
  handler: (request: Request, response: Response, next: NextFunction) => Promise<unknown>,
) {
  return (request: Request, response: Response, next: NextFunction) => {
    void handler(request, response, next).catch(next);
  };
}
