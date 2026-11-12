import { getAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { csvEscape, reportRange } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await getAuth();
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (auth.user.role === "CASHIER") {
    return Response.json(
      { error: "Akses laporan hanya untuk owner/admin." },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? undefined;
  const to = url.searchParams.get("to") ?? undefined;
  const range = reportRange(from, to, auth.tenant.timezone);

  const orders = await prisma.order.findMany({
    where: {
      tenantId: auth.tenant.id,
      createdAt: { gte: range.start, lt: range.end },
    },
    include: { cashier: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
    take: 20_000,
  });

  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: auth.tenant.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  const header = [
    "Invoice",
    "Waktu",
    "Kasir",
    "Pelanggan",
    "Metode",
    "Status",
    "Subtotal",
    "Diskon",
    "Pajak",
    "Service",
    "Total",
    "HPP",
    "Laba Kotor",
  ];

  const rows = orders.map((order) => {
    const profit = order.subtotal - order.discountAmount - order.costTotal;
    return [
      order.orderNumber,
      fmt.format(order.createdAt),
      order.cashier.name,
      order.customerName ?? "",
      order.paymentMethod,
      order.status,
      order.subtotal,
      order.discountAmount,
      order.taxAmount,
      order.serviceAmount,
      order.total,
      order.costTotal,
      profit,
    ];
  });

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => csvEscape(cell)).join(";"))
    .join("\r\n");

  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transaksi-${range.fromKey}-${range.toKey}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
