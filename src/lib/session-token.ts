import { SignJWT, jwtVerify } from "jose";
import type { Role } from "./constants";

export type SessionPayload = {
  id: string;
  tenantId: string;
  role: Role;
  name: string;
  email: string;
};

function getKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET wajib diisi di produksi.");
    }
    return new TextEncoder().encode("kasirku-dev-insecure-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload, maxAgeSeconds: number) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + maxAgeSeconds)
    .sign(getKey());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    if (
      typeof payload.id !== "string" ||
      typeof payload.tenantId !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }
    return {
      id: payload.id,
      tenantId: payload.tenantId,
      role: payload.role as Role,
      name: payload.name,
      email: payload.email,
    };
  } catch {
    return null;
  }
}
