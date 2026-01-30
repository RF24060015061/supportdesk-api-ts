import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";
import authRoutes from "./routes/auth.routes";
import ticketRoutes from "./routes/ticket.routes";
import { notFound, errorHandler } from "./middlewares/error.middleware";

dotenv.config();

export const app = express();

app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(morgan("dev"));

app.get("/", (req, res) =>
  res.json({
    status: "ok",
    service: "SupportDesk API (TS + Postgres + Redis)",
  }),
);

app.use("/api/auth", authRoutes);
app.use("/api/tickets", ticketRoutes);

app.use(notFound);
app.use(errorHandler);
