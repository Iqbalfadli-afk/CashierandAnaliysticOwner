import { logAudit } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { cancelPendingOrder, markOrderPaid, refundOrder } from "@/lib/orders";
import {
  mapMidtransStatus,
  verifyMidtransSignature,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";

type MidtransNotification = {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  transaction_id?: string;
  payment_type?: string;
};

export async function POST(request: Request) {
  let payload: MidtransNotification;
  try {
    payload = (await request.json()) as MidtransNotification;
  } catch {
    return Response.json({ error: "Body bukan JSON." }, { status: 400 });
  }

  const orderId = payload.order_id;
  const statusCode = payload.status_code;
  const grossAmount = payload.gross_amount;
  const signature = payload.signature_key;
  const transactionStatus = payload.transaction_status;

  if (!orderId || !statusCode || !grossAmount || !signature || !transactionStatus) {
    return Response.json({ error: "Field notifikasi tidak lengkap." }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { tenant: true },
  });
  if (!order) {
    return Response.json({ error: "Order tidak ditemukan." }, { status: 404 });
  }

  const serverKey = decryptSecret(order.tenant.midtransServerKey);
  if (!serverKey) {
    return Response.json({ error: "Tenant belum mengaktifkan Midtrans." }, { status: 404 });
  }

  const validSignature = verifyMidtransSignature({
    orderId,
    statusCode,
    grossAmount,
    serverKey,
    signatureKey: signature,
  });
  if (!validSignature) {
    return Response.json({ error: "Signature tidak valid." }, { status: 401 });
  }

  if (Number(grossAmount) !== order.total) {
    return Response.json({ error: "Nominal tidak cocok." }, { status: 400 });
  }

  const mapped = mapMidtransStatus(transactionStatus, payload.fraud_status);

  try {
    if (mapped === "PAID") {
      await markOrderPaid({
        orderId: order.id,
        tenantId: order.tenantId,
        provider: "MIDTRANS",
        providerRef: payload.transaction_id,
      });
    } else if (mapped === "CANCELLED") {
      await cancelPendingOrder({
        orderId: order.id,
        tenantId: order.tenantId,
        userId: order.cashierId,
        reason: `Midtrans: ${transactionStatus}`,
      });
    } else if (mapped === "REFUNDED" && order.status === "PAID") {
      await refundOrder({
        orderId: order.id,
        tenantId: order.tenantId,
        userId: order.cashierId,
        reason: "Refund dari Midtrans",
      });
    }
  } catch (error) {
    console.error("Midtrans webhook error", error);
    return Response.json({ error: "Gagal memproses notifikasi." }, { status: 500 });
  }

  await logAudit({
    tenantId: order.tenantId,
    userId: null,
    action: "PAYMENT_WEBHOOK",
    detail: `${order.orderNumber} • ${transactionStatus} → ${mapped}`,
  });

  return Response.json({ ok: true });
}
