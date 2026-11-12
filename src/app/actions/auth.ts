"use server";

import { redirect } from "next/navigation";
import { createSession, clearSession, logAudit, roleHome, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/request";
import { loginSchema } from "@/lib/validators";

type LoginState = { error?: string } | null;

// Rate limit in-memory per instance. Untuk produksi multi-instance,
// pindahkan ke Redis/Upstash.
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

export async function loginAction(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data login tidak valid." };
  }

  const ip = await getClientIp();
  const key = `${ip}:${parsed.data.email}`;
  const now = Date.now();
  const current = attempts.get(key);
  if (current && current.resetAt > now && current.count >= MAX_ATTEMPTS) {
    return { error: "Terlalu banyak percobaan login. Coba lagi dalam 15 menit." };
  }
  if (current && current.resetAt <= now) attempts.delete(key);

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    include: { tenant: true },
  });

  const valid =
    user && user.active && (await verifyPassword(parsed.data.password, user.passwordHash));

  if (!user || !valid) {
    const rec = attempts.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };
    rec.count += 1;
    rec.resetAt = rec.resetAt > now ? rec.resetAt : now + WINDOW_MS;
    attempts.set(key, rec);
    return { error: "Email atau password salah." };
  }

  attempts.delete(key);
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });
  await logAudit({
    tenantId: user.tenantId,
    userId: user.id,
    action: "LOGIN",
    detail: `${user.email} login`,
    ip,
  });
  await createSession(user);
  redirect(roleHome(user.role as "OWNER" | "ADMIN" | "CASHIER"));
}

export async function logoutAction() {
  await clearSession();
  redirect("/login");
}
