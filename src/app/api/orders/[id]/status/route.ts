import { getAuth } from "@/lib/auth";
import { markOrderPaid } from "@/lib/orders";
import { getMidtransTransactionStatus, mapMidtransStatus } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await getAuth();
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  const order = await prisma.order.findFirst({
    where: { id, tenantId: auth.tenant.id },
    select: {
      id: true,
      status: true,
      total: true,
      paidAt: true,
      provider: true,
      providerRef: true,
      paidAmount: true,
      changeAmount: true,
      cashierId: true,
      tenant: {
        select: {
          midtransServerKey: true,
          midtransClientKey: true,
          midtransIsProduction: true,
        },
      },
    },
  });

  if (!order) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // Kasir hanya boleh memantau status transaksi miliknya sendiri.
  if (auth.user.role === "CASHIER" && order.cashierId !== auth.user.id) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // Fallback jika webhook belum terpasang: tanya langsung ke Midtrans.
  if (order.status === "PENDING" && order.provider === "MIDTRANS") {
    const remote = await getMidtransTransactionStatus({
      tenant: order.tenant,
      orderId: order.id,
    });
    if (remote) {
      const mapped = mapMidtransStatus(remote.transactionStatus, remote.fraudStatus);
      if (mapped === "PAID") {
        await markOrderPaid({
          orderId: order.id,
          tenantId: auth.tenant.id,
          provider: "MIDTRANS",
          providerRef: remote.providerRef,
        }).catch(() => null);
      }
    }
    const fresh = await prisma.order.findUnique({
      where: { id: order.id },
      select: { status: true, paidAt: true },
    });
    if (fresh) {
      return Response.json(fresh, {
        headers: { "Cache-Control": "no-store" },
      });
    }
  }

  return Response.json(
    {
      status: order.status,
      paidAt: order.paidAt,
      total: order.total,
      paidAmount: order.paidAmount,
      changeAmount: order.changeAmount,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
