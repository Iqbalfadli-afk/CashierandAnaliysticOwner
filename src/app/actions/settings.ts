"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { logAudit, requireOwner } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/request";
import { settingsSchema } from "@/lib/validators";

export async function updateSettingsAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireOwner();

  const taxPercent = Number(formData.get("taxRatePercent") ?? 0);
  const servicePercent = Number(formData.get("serviceRatePercent") ?? 0);
  if (!Number.isFinite(taxPercent) || !Number.isFinite(servicePercent)) {
    return { error: "Nilai pajak / service tidak valid." };
  }

  const parsed = settingsSchema.safeParse({
    name: formData.get("name"),
    address: formData.get("address"),
    phone: formData.get("phone"),
    receiptFooter: formData.get("receiptFooter"),
    taxRate: Math.round(taxPercent * 100),
    serviceRate: Math.round(servicePercent * 100),
    timezone: formData.get("timezone") || "Asia/Jakarta",
    midtransServerKey: formData.get("midtransServerKey"),
    midtransClientKey: formData.get("midtransClientKey"),
    midtransIsProduction: formData.get("midtransIsProduction") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const data = parsed.data;

  const serverKey = data.midtransServerKey?.trim();
  const clientKey = data.midtransClientKey?.trim();

  await prisma.tenant.update({
    where: { id: auth.tenant.id },
    data: {
      name: data.name,
      address: data.address || null,
      phone: data.phone || null,
      receiptFooter: data.receiptFooter || null,
      taxRate: data.taxRate,
      serviceRate: data.serviceRate,
      timezone: data.timezone,
      midtransIsProduction: data.midtransIsProduction,
      ...(serverKey ? { midtransServerKey: encryptSecret(serverKey) } : {}),
      ...(clientKey ? { midtransClientKey: encryptSecret(clientKey) } : {}),
    },
  });

  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "SETTINGS_UPDATE",
    detail: `Profil toko & pajak diperbarui${serverKey ? " • kredensial Midtrans diganti" : ""}`,
    ip: await getClientIp(),
  });

  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  revalidatePath("/pos");
  return { ok: true, message: "Pengaturan disimpan." };
}

export async function disconnectMidtransAction() {
  const auth = await requireOwner();
  await prisma.tenant.update({
    where: { id: auth.tenant.id },
    data: { midtransServerKey: null, midtransClientKey: null },
  });
  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "MIDTRANS_DISCONNECT",
    detail: "Kredensial Midtrans dihapus",
    ip: await getClientIp(),
  });
  revalidatePath("/admin/settings");
  revalidatePath("/pos");
}
