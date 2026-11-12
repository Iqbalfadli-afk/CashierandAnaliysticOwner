"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { logAudit, requireAuth } from "@/lib/auth";
import {
  cancelPendingOrder,
  createOrder,
  markOrderPaid,
  OrderError,
  refundOrder,
} from "@/lib/orders";
import { qrDataUrl } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/request";
import { orderInputSchema, refundSchema } from "@/lib/validators";
import type { CreateOrderResult } from "@/lib/order-types";

export async function createOrderAction(input: unknown): Promise<CreateOrderResult> {
  const auth = await requireAuth();
  const parsed = orderInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid." };
  }

  try {
    const result = await createOrder({
      tenant: auth.tenant,
      cashierId: auth.user.id,
      data: parsed.data,
    });

    const qr =
      result.qris?.qrString ? await qrDataUrl(result.qris.qrString) : null;

    await logAudit({
      tenantId: auth.tenant.id,
      userId: auth.user.id,
      action: "ORDER_CREATE",
      detail: `${result.order.orderNumber} • ${result.order.paymentMethod} • Rp${result.order.total}`,
      ip: await getClientIp(),
    });

    revalidatePath("/pos");
    revalidatePath("/admin");
    revalidatePath("/admin/orders");

    return {
      ok: true,
      order: {
        id: result.order.id,
        orderNumber: result.order.orderNumber,
        total: result.order.total,
        paidAmount: result.order.paidAmount,
        changeAmount: result.order.changeAmount,
        paymentMethod: result.order.paymentMethod,
        status: result.order.status,
        createdAt: result.order.createdAt.toISOString(),
      },
      qrDataUrl: qr,
      demo: result.demo,
    };
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message };
    console.error("createOrderAction", error);
    return { ok: false, error: "Terjadi kesalahan saat menyimpan transaksi." };
  }
}

export async function markPaidDemoAction(orderId: string) {
  const auth = await requireAuth();
  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId: auth.tenant.id },
  });
  if (!order) return { ok: false as const, error: "Transaksi tidak ditemukan." };
  if (order.provider !== "DEMO") {
    return { ok: false as const, error: "Transaksi ini memakai gateway sungguhan." };
  }
  try {
    await markOrderPaid({
      orderId: order.id,
      tenantId: auth.tenant.id,
      provider: "DEMO",
    });
    await logAudit({
      tenantId: auth.tenant.id,
      userId: auth.user.id,
      action: "ORDER_PAID_DEMO",
      detail: order.orderNumber,
      ip: await getClientIp(),
    });
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Gagal menandai lunas.",
    };
  }
}

export async function markPaidManualAction(formData: FormData) {
  const auth = await requireAuth();
  if (auth.user.role === "CASHIER") return;
  const orderId = String(formData.get("orderId") ?? "");

  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId: auth.tenant.id },
  });
  if (!order || order.status !== "PENDING") return;

  await markOrderPaid({
    orderId: order.id,
    tenantId: auth.tenant.id,
    provider: order.provider ?? "MANUAL",
  });
  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "ORDER_PAID_MANUAL",
    detail: `${order.orderNumber} • dikonfirmasi manual`,
    ip: await getClientIp(),
  });
  revalidatePath(`/admin/orders/${order.id}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
}

export async function cancelOrderAction(orderId: string) {
  const auth = await requireAuth();
  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId: auth.tenant.id },
  });
  if (!order) return { ok: false as const, error: "Transaksi tidak ditemukan." };
  if (auth.user.role === "CASHIER" && order.cashierId !== auth.user.id) {
    return { ok: false as const, error: "Anda hanya bisa membatalkan transaksi sendiri." };
  }
  try {
    await cancelPendingOrder({
      orderId: order.id,
      tenantId: auth.tenant.id,
      userId: auth.user.id,
      reason: "Dibatalkan dari aplikasi kasir",
    });
    await logAudit({
      tenantId: auth.tenant.id,
      userId: auth.user.id,
      action: "ORDER_CANCEL",
      detail: order.orderNumber,
      ip: await getClientIp(),
    });
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Gagal membatalkan transaksi.",
    };
  }
}

export async function refundAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireAuth();
  if (auth.user.role === "CASHIER") return { error: "Akses ditolak." };

  const parsed = refundSchema.safeParse({
    orderId: formData.get("orderId"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };

  const order = await prisma.order.findFirst({
    where: { id: parsed.data.orderId, tenantId: auth.tenant.id },
  });
  if (!order) return { error: "Transaksi tidak ditemukan." };

  try {
    await refundOrder({
      orderId: order.id,
      tenantId: auth.tenant.id,
      userId: auth.user.id,
      reason: parsed.data.reason || "Refund dari admin",
    });
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Gagal memproses refund.",
    };
  }

  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "ORDER_REFUND",
    detail: `${order.orderNumber} • ${parsed.data.reason || "tanpa alasan"}`,
    ip: await getClientIp(),
  });
  revalidatePath(`/admin/orders/${order.id}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin/reports");
  revalidatePath("/admin");
  redirect(`/admin/orders/${order.id}?refunded=1`);
}
