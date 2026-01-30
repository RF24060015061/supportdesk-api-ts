import { Response, NextFunction } from "express";
import { prisma } from "../config/db";
import { redis } from "../config/redis";
import { ApiError } from "../utils/apiError";
import { AuthedRequest } from "../middlewares/auth.middleware";

function cacheKey(userId: string, role: string, query: any) {
  const q = JSON.stringify(query || {});
  return `tickets:${role}:${userId}:${q}`;
}

export async function createTicket(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user!;
    const { title, description, priority } = req.body as {
      title: string;
      description: string;
      priority?: "LOW" | "MEDIUM" | "HIGH";
    };

    if (!title || !description)
      throw new ApiError(400, "title and description are required");

    const ticket = await prisma.ticket.create({
      data: {
        title,
        description,
        priority: priority || "MEDIUM",
        createdById: user.id,
      },
    });

    // Bust cache (simple approach)
    await redis.flushDb();

    res.status(201).json({ success: true, ticket });
  } catch (e) {
    next(e);
  }
}

export async function listTickets(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user!;
    const { status, priority, q } = req.query as any;

    const page = Math.max(parseInt((req.query.page as string) || "1", 10), 1);
    const limit = Math.min(
      Math.max(parseInt((req.query.limit as string) || "10", 10), 1),
      50,
    );

    const where: any = {};
    if (user.role !== "ADMIN") where.createdById = user.id;
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const key = cacheKey(user.id, user.role, {
      status,
      priority,
      q,
      page,
      limit,
    });

    const cached = await redis.get(key);
    if (cached) {
      return res.json({
        success: true,
        source: "cache",
        ...JSON.parse(cached),
      });
    }

    const [items, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.ticket.count({ where }),
    ]);

    const payload = { page, limit, total, items };

    // Cache for 60 seconds
    await redis.setEx(key, 60, JSON.stringify(payload));

    res.json({ success: true, source: "db", ...payload });
  } catch (e) {
    next(e);
  }
}

export async function updateTicket(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user!;
    const { id } = req.params;

    const ticket = await prisma.ticket.findUnique({ where: { id } });
    if (!ticket) throw new ApiError(404, "Ticket not found");

    const isOwner = ticket.createdById === user.id;
    if (!isOwner && user.role !== "ADMIN") throw new ApiError(403, "Forbidden");

    const { title, description, priority, status } = req.body as any;

    // Role rule: only ADMIN can move status beyond OPEN (shows authorization logic)
    if (user.role !== "ADMIN" && status && status !== "OPEN") {
      throw new ApiError(403, "Only admin can change status");
    }

    const updated = await prisma.ticket.update({
      where: { id },
      data: {
        ...(title ? { title } : {}),
        ...(description ? { description } : {}),
        ...(priority ? { priority } : {}),
        ...(status ? { status } : {}),
      },
    });

    await redis.flushDb();

    res.json({ success: true, ticket: updated });
  } catch (e) {
    next(e);
  }
}
