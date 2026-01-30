import { Router } from "express";
import { auth } from "../middlewares/auth.middleware";
import {
  createTicket,
  listTickets,
  updateTicket,
} from "../controllers/ticket.controller";

const router = Router();

router.use(auth);

router.post("/", createTicket);
router.get("/", listTickets);
router.patch("/:id", updateTicket);

export default router;
