import express from "express";
import { errorHandler } from "./lib/errors.js";
import { router } from "./routes/index.js";

export const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use((request, response, next) => {
  const origin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";
  response.setHeader("Access-Control-Allow-Origin", origin);
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type,Accept");
  if (request.method === "OPTIONS") {
    response.sendStatus(204);
    return;
  }
  next();
});
app.use("/api", router);
app.use((_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Reittiä ei löytynyt." } });
});
app.use(errorHandler);
