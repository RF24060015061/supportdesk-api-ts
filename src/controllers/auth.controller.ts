import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/db";
import { ApiError } from "../utils/apiError";
import { hashPassword, comparePassword } from "../utils/hash";
import { signToken } from "../utils/jwt";

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { name, email, password } = req.body as {
      name: string;
      email: string;
      password: string;
    };

    if (!name || !email || !password)
      throw new ApiError(400, "name, email, password are required");

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new ApiError(409, "Email already registered");

    const passwordHash = await hashPassword(password);

    // First user becomes ADMIN (nice for demo). You can remove if you want.
    const userCount = await prisma.user.count();
    const role = userCount === 0 ? "ADMIN" : "USER";

    const user = await prisma.user.create({
      data: { name, email, passwordHash, role },
      select: { id: true, name: true, email: true, role: true },
    });

    const token = signToken({
      id: user.id,
      role: user.role,
      email: user.email,
    });

    res.status(201).json({ success: true, token, user });
  } catch (e) {
    next(e);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body as { email: string; password: string };

    if (!email || !password)
      throw new ApiError(400, "email and password are required");

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new ApiError(401, "Invalid credentials");

    const ok = await comparePassword(password, user.passwordHash);
    if (!ok) throw new ApiError(401, "Invalid credentials");

    const token = signToken({
      id: user.id,
      role: user.role,
      email: user.email,
    });

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (e) {
    next(e);
  }
}
