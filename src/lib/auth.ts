import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SESSION_COOKIE, SESSION_MAX_AGE, type Role } from "./constants";
import { prisma } from "./prisma";
import { signSession, verifySession } from "./session-token";

export type SessionUser = {
  id: string;
  tenantId: string;
  role: Role;
  name: string;
  email: string;
};

export function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
});

/** Session + verifikasi user masih aktif di database. */
export const getAuth = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findFirst({
    where: { id: session.id, tenantId: session.tenantId, active: true },
    include: { tenant: true },
  });
  if (!user) return null;
  return { session, user, tenant: user.tenant };
});

export async function requireAuth() {
  const auth = await getAuth();
  if (!auth) redirect("/login");
  return auth;
}

export async function requireStaff() {
  const auth = await requireAuth();
  if (auth.user.role === "CASHIER") redirect("/pos");
  return auth;
}

export async function requireOwner() {
  const auth = await requireAuth();
  if (auth.user.role !== "OWNER") {
    redirect(auth.user.role === "CASHIER" ? "/pos" : "/admin");
  }
  return auth;
}

export function roleHome(role: Role) {
  return role === "CASHIER" ? "/pos" : "/admin";
}

export async function createSession(user: {
  id: string;
  tenantId: string;
  role: string;
  name: string;
  email: string;
}) {
  const token = await signSession(
    {
      id: user.id,
      tenantId: user.tenantId,
      role: user.role as Role,
      name: user.name,
      email: user.email,
    },
    SESSION_MAX_AGE,
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function logAudit(input: {
  tenantId: string;
  userId?: string | null;
  action: string;
  detail?: string;
  ip?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId ?? null,
        action: input.action,
        detail: input.detail?.slice(0, 1000),
        ip: input.ip ?? null,
      },
    });
  } catch {
    // Audit log tidak boleh menggagalkan transaksi utama.
  }
}
