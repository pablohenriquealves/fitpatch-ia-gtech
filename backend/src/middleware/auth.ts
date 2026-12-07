import type { NextFunction, Request, Response } from "express";

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

interface JwtPayload {
  sub?: unknown;
  user_id?: unknown;
  exp?: unknown;
}

function decodeJwtPayload(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as JwtPayload) : null;
  } catch {
    return null;
  }
}

function extractUserIdFromHeader(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const payload = decodeJwtPayload(token);
  if (!payload) return null;

  if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) {
    return null;
  }

  const uid =
    typeof payload.user_id === "string"
      ? payload.user_id
      : typeof payload.sub === "string"
        ? payload.sub
        : null;

  return uid && uid.length > 0 ? uid : null;
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const uid = extractUserIdFromHeader(req.headers.authorization);
  if (uid) {
    req.userId = uid;
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const uid = extractUserIdFromHeader(req.headers.authorization);
  if (!uid) {
    res.status(401).json({ error: "Autenticação obrigatória." });
    return;
  }
  req.userId = uid;
  next();
}
