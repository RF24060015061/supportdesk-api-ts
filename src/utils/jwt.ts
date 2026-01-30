import jwt from "jsonwebtoken";

const secret = process.env.JWT_SECRET;
if (!secret) throw new Error("JWT_SECRET missing");

export type JwtPayload = { id: string; role: "USER" | "ADMIN"; email: string };

export function signToken(payload: JwtPayload) {
  return jwt.sign(payload, secret, { expiresIn: "2h" });
}

export function verifyToken(token: string) {
  return jwt.verify(token, secret) as JwtPayload;
}
