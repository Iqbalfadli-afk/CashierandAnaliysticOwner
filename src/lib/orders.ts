import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { createQrisCharge } from "./payments";
import { dayRangeFromKey, dateKey, orderNumberFor } from "./utils";
import type { OrderInput } from "./validators";

type TenantForOrder = {
  id: string;
  name: string;
  timezone: string;
  taxRate: number;
  serviceRate: number;
  midtransServerKey: string | null;
  midtransClientKey: string | null;
  midtransIsProduction: boolean;
};

export class OrderError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function restoreStock(
  tx: Prisma.TransactionClient,
  order: { id: string; tenantId: string; items: Array<{ productId: string | null; qty: number }> },
  userId: string,
  note: string,
) {
  for (const item of order.items) {
    if (!item.productId) continue;
    const product = await tx.product.update({
      where: { id: item.productId },
      data: { stock: { increment: item.qty } },
      select: { stock: true },
    });
    await tx.stockMovement.create({
      data: {
        tenantId: order.tenantId,
        productId: item.productId,
        userId,
        orderId: order.id,
        type: "RETURN",
        qty: item.qty,
        stockAfter: product.stock,
        note,
      },
    });
  }
}

export async function createOrder(input: {
  tenant: TenantForOrder;
  cashierId: string;
  data: OrderInput;
}) {
  const { tenant, cashierId, data } = input;
  if (data.items.length === 0) throw new OrderError("Keranjang masih kosong.");

  const ids = [...new Set(data.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, tenantId: tenant.id, active: true },
  });
  if (products.length !== ids.length) {
    throw new OrderError("Ada produk yang tidak ditemukan atau sudah nonaktif.");
  }

  let subtotal = 0;
  let costTotal = 0;
  const lines = data.items.map((line) => {
    const product = products.find((p) => p.id === line.productId)!;
    if (product.stock < line.qty) {
      throw new OrderError(`Stok ${product.name} tersisa ${product.stock} ${product.unit}.`);
    }
    const total = product.price * line.qty;
    subtotal += total;
    costTotal += product.cost * line.qty;
    return {
      productId: product.id,
      name: product.name,
      sku: product.sku,
      price: product.price,
      cost: product.cost,
      qty: line.qty,
      total,
    };
  });

  let discountAmount = 0;
  if (data.discountType === "PERCENT") {
    const percent = Math.min(100, Math.max(0, data.discountValue));
    discountAmount = Math.round((subtotal * percent) / 100);
  } else if (data.discountType === "NOMINAL") {
    discountAmount = Math.min(subtotal, Math.max(0, data.discountValue));
  }

  const taxable = subtotal - discountAmount;
  const taxAmount = Math.round((taxable * tenant.taxRate) / 10000);
  const serviceAmount = Math.round((taxable * tenant.serviceRate) / 10000);
  const total = taxable + taxAmount + serviceAmount;

  const isCash = data.paymentMethod === "CASH";
  if (isCash && data.paidAmount < total) {
    throw new OrderError("Uang diterima kurang dari total tagihan.");
  }

  const now = new Date();
  const dayKey = dateKey(now, tenant.timezone);
  const range = dayRangeFromKey(dayKey, tenant.timezone)!;
  const orderCount = await prisma.order.count({
    where: { tenantId: tenant.id, createdAt: { gte: range.start, lt: range.end } },
  });

  let order: Awaited<ReturnType<typeof prisma.order.create>> | null = null;
  let lastError: unknown = null;

  // Retry kecil jika nomor invoice bertabrakan (dua kasir checkout bersamaan).
  for (let attempt = 0; attempt < 3; attempt++) {
    const orderNumber = orderNumberFor(now, orderCount + 1 + attempt, tenant.timezone);
    try {
      order = await prisma.$transaction(
        async (tx) => {
          for (const line of lines) {
            const updated = await tx.product.updateMany({
              where: {
                id: line.productId,
                tenantId: tenant.id,
                active: true,
                stock: { gte: line.qty },
              },
              data: { stock: { decrement: line.qty } },
            });
            if (updated.count === 0) {
              throw new OrderError(`Stok ${line.name} tidak mencukupi.`);
            }
          }

          const created = await tx.order.create({
            data: {
              tenantId: tenant.id,
              orderNumber,
              cashierId,
              customerName: data.customerName || null,
              subtotal,
              discountType: data.discountType,
              discountValue: data.discountValue,
              discountAmount,
              taxAmount,
              serviceAmount,
              total,
              costTotal,
              paidAmount: isCash ? data.paidAmount : total,
              changeAmount: isCash ? data.paidAmount - total : 0,
              paymentMethod: data.paymentMethod,
              status:
                data.paymentMethod === "QRIS" ? "PENDING" : "PAID",
              note: data.note || null,
              paidAt: data.paymentMethod === "QRIS" ? null : now,
              items: { create: lines },
            },
            include: { items: true },
          });

          for (const [index, line] of lines.entries()) {
            const product = await tx.product.findUniqueOrThrow({
              where: { id: line.productId },
              select: { stock: true },
            });
            await tx.stockMovement.create({
              data: {
                tenantId: tenant.id,
                productId: line.productId,
                userId: cashierId,
                orderId: created.id,
                type: "OUT",
                qty: -line.qty,
                stockAfter: product.stock,
                note: `Penjualan ${orderNumber} (item ${index + 1})`,
              },
            });
          }

          return created;
        },
        { timeout: 15_000 },
      );
      break;
    } catch (error) {
      lastError = error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        continue;
      }
      throw error;
    }
  }

  if (!order) {
    throw new OrderError(
      lastError instanceof Error ? lastError.message : "Gagal membuat invoice.",
      500,
    );
  }

  if (data.paymentMethod !== "QRIS") {
    return { order, qris: null as null, demo: false };
  }

  try {
    const charge = await createQrisCharge({
      tenant,
      orderId: order.id,
      total: order.total,
      customerName: data.customerName,
    });

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        provider: charge.provider,
        providerRef: charge.providerRef,
        qrString: charge.qrString,
        qrUrl: charge.qrUrl,
      },
      include: { items: true },
    });

    return {
      order: updated,
      qris: charge,
      demo: charge.provider === "DEMO",
    };
  } catch (error) {
    // Gagal membuat QRIS → batalkan order dan kembalikan stok.
    await prisma.$transaction(async (tx) => {
      const pending = await tx.order.findUnique({
        where: { id: order.id },
        include: { items: true },
      });
      if (pending && pending.status === "PENDING") {
        await restoreStock(tx, pending, cashierId, "Batalkan: gagal membuat QRIS");
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED",
            note: [pending.note, "Gagal membuat QRIS"].filter(Boolean).join(" | "),
          },
        });
      }
    });
    throw new OrderError(
      error instanceof Error ? error.message : "Gagal membuat pembayaran QRIS.",
      502,
    );
  }
}

export async function markOrderPaid(input: {
  orderId: string;
  tenantId: string;
  provider?: string;
  providerRef?: string;
  paidAt?: Date;
}) {
  const order = await prisma.order.findFirst({
    where: { id: input.orderId, tenantId: input.tenantId },
  });
  if (!order) throw new OrderError("Transaksi tidak ditemukan.", 404);
  if (order.status === "PAID") return order;
  if (order.status !== "PENDING") {
    throw new OrderError("Transaksi tidak dalam status menunggu pembayaran.");
  }

  return prisma.order.update({
    where: { id: order.id },
    data: {
      status: "PAID",
      paidAt: input.paidAt ?? new Date(),
      paidAmount: order.total,
      changeAmount: 0,
      provider: input.provider ?? order.provider,
      providerRef: input.providerRef ?? order.providerRef,
    },
  });
}

export async function cancelPendingOrder(input: {
  orderId: string;
  tenantId: string;
  userId: string;
  reason?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: input.orderId, tenantId: input.tenantId },
      include: { items: true },
    });
    if (!order) throw new OrderError("Transaksi tidak ditemukan.", 404);
    if (order.status !== "PENDING") return order;

    await restoreStock(
      tx,
      order,
      input.userId,
      input.reason ?? "Pembayaran dibatalkan",
    );

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        note: [order.note, input.reason].filter(Boolean).join(" | ") || null,
      },
      include: { items: true },
    });
  });
}

export async function refundOrder(input: {
  orderId: string;
  tenantId: string;
  userId: string;
  reason?: string;
}) {
  const order = await prisma.order.findFirst({
    where: { id: input.orderId, tenantId: input.tenantId },
    include: { items: true },
  });
  if (!order) throw new OrderError("Transaksi tidak ditemukan.", 404);
  if (order.status !== "PAID") {
    throw new OrderError("Hanya transaksi lunas yang bisa direfund.");
  }

  return prisma.$transaction(async (tx) => {
    await restoreStock(tx, order, input.userId, input.reason ?? "Refund transaksi");
    return tx.order.update({
      where: { id: order.id },
      data: {
        status: "REFUNDED",
        refundedAt: new Date(),
        refundReason: input.reason || null,
      },
      include: { items: true },
    });
  });
}
