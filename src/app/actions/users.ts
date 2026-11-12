"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { hashPassword, logAudit, requireOwner } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/request";
import { passwordSchema, userSchema } from "@/lib/validators";

export async function createUserAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireOwner();
  const parsed = userSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  try {
    await prisma.user.create({
      data: {
        tenantId: auth.tenant.id,
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash: await hashPassword(parsed.data.password),
        role: parsed.data.role,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Email sudah dipakai akun lain. Gunakan email berbeda." };
    }
    throw error;
  }

  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "USER_CREATE",
    detail: `${parsed.data.name} (${parsed.data.email}) • ${parsed.data.role}`,
    ip: await getClientIp(),
  });
  revalidatePath("/admin/users");
  return { ok: true, message: "User berhasil ditambahkan." };
}

export async function toggleUserAction(formData: FormData) {
  const auth = await requireOwner();
  const id = String(formData.get("id") ?? "");
  if (!id || id === auth.user.id) return;

  const user = await prisma.user.findFirst({
    where: { id, tenantId: auth.tenant.id },
  });
  if (!user) return;

  if (user.active && user.role === "OWNER") {
    const ownerCount = await prisma.user.count({
      where: { tenantId: auth.tenant.id, role: "OWNER", active: true },
    });
    if (ownerCount <= 1) return;
  }

  await prisma.user.update({ where: { id: user.id }, data: { active: !user.active } });
  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "USER_TOGGLE",
    detail: `${user.email} → ${user.active ? "nonaktif" : "aktif"}`,
    ip: await getClientIp(),
  });
  revalidatePath("/admin/users");
}

export async function changeRoleAction(formData: FormData) {
  const auth = await requireOwner();
  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "");
  if (!id || id === auth.user.id) return;
  if (!["OWNER", "ADMIN", "CASHIER"].includes(role)) return;

  const user = await prisma.user.findFirst({ where: { id, tenantId: auth.tenant.id } });
  if (!user) return;

  if (user.role === "OWNER" && role !== "OWNER") {
    const ownerCount = await prisma.user.count({
      where: { tenantId: auth.tenant.id, role: "OWNER", active: true },
    });
    if (ownerCount <= 1) return;
  }

  await prisma.user.update({ where: { id: user.id }, data: { role } });
  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "USER_ROLE",
    detail: `${user.email}: ${user.role} → ${role}`,
    ip: await getClientIp(),
  });
  revalidatePath("/admin/users");
}

export async function resetPasswordAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireOwner();
  const parsed = passwordSchema.safeParse({
    userId: formData.get("userId"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Password tidak valid." };
  }

  const user = await prisma.user.findFirst({
    where: { id: parsed.data.userId, tenantId: auth.tenant.id },
  });
  if (!user) return { error: "User tidak ditemukan." };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data.password) },
  });
  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "USER_RESET_PASSWORD",
    detail: user.email,
    ip: await getClientIp(),
  });
  revalidatePath("/admin/users");
  return { ok: true, message: `Password ${user.name} berhasil direset.` };
}
