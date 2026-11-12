import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReceiptActions } from "@/components/pos/receipt-actions";
import { requireAuth } from "@/lib/auth";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatIDR } from "@/lib/utils";

export const metadata: Metadata = { title: "Struk" };

export default async function ReceiptPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string; from?: string }>;
}) {
  const { id } = await props.params;
  const { print, from } = await props.searchParams;
  const { tenant, user } = await requireAuth();

  const order = await prisma.order.findFirst({
    where: { id, tenantId: tenant.id },
    include: { items: true, cashier: { select: { name: true } } },
  });
  if (!order) notFound();

  // Kasir hanya boleh melihat struk transaksi miliknya sendiri.
  // Owner/admin boleh melihat seluruh struk dalam tenant.
  if (user.role === "CASHIER" && order.cashierId !== user.id) {
    redirect("/pos");
  }

  const isCashier = user.role === "CASHIER";
  const fromPos = from === "pos";
  const backHref =
    fromPos || isCashier ? "/pos" : `/admin/orders/${order.id}`;
  const backLabel =
    fromPos || isCashier ? "Kembali ke Kasir" : "Kembali ke Transaksi";

  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <ReceiptActions
        backHref={backHref}
        backLabel={backLabel}
        autoPrint={print === "1"}
      />

      <div className="receipt-paper mx-auto px-5 py-6 shadow-lg print:shadow-none">
        <div className="text-center">
          <p className="text-[15px] font-bold uppercase tracking-wide">{tenant.name}</p>
          {tenant.address ? <p className="mt-0.5 text-[10px]">{tenant.address}</p> : null}
          {tenant.phone ? <p className="text-[10px]">Telp. {tenant.phone}</p> : null}
        </div>

        <div className="my-2 border-t border-dashed border-black/50" />

        <div className="space-y-0.5 text-[10px]">
          <div className="flex justify-between gap-2">
            <span>No. Invoice</span>
            <span className="font-semibold">{order.orderNumber}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Waktu</span>
            <span>{formatDateTime(order.createdAt, tenant.timezone)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Kasir</span>
            <span>{order.cashier.name}</span>
          </div>
          {order.customerName ? (
            <div className="flex justify-between gap-2">
              <span>Pelanggan</span>
              <span>{order.customerName}</span>
            </div>
          ) : null}
          <div className="flex justify-between gap-2">
            <span>Status</span>
            <span className="font-semibold">
              {STATUS_LABEL[order.status] ?? order.status}
            </span>
          </div>
        </div>

        <div className="my-2 border-t border-dashed border-black/50" />

        <div className="space-y-2">
          {order.items.map((item) => (
            <div key={item.id}>
              <p className="text-[11px] font-medium leading-tight">{item.name}</p>
              <div className="flex justify-between text-[10px]">
                <span>
                  {item.qty} x {formatIDR(item.price)}
                </span>
                <span>{formatIDR(item.total)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="my-2 border-t border-dashed border-black/50" />

        <div className="space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatIDR(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 ? (
            <div className="flex justify-between">
              <span>
                Diskon
                {order.discountType === "PERCENT" ? ` (${order.discountValue}%)` : ""}
              </span>
              <span>-{formatIDR(order.discountAmount)}</span>
            </div>
          ) : null}
          {order.taxAmount > 0 ? (
            <div className="flex justify-between">
              <span>Pajak</span>
              <span>{formatIDR(order.taxAmount)}</span>
            </div>
          ) : null}
          {order.serviceAmount > 0 ? (
            <div className="flex justify-between">
              <span>Service</span>
              <span>{formatIDR(order.serviceAmount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-dashed border-black/50 pt-1 text-[13px] font-bold">
            <span>TOTAL</span>
            <span>{formatIDR(order.total)}</span>
          </div>
          <div className="flex justify-between pt-1">
            <span>{PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}</span>
            <span>{formatIDR(order.paidAmount)}</span>
          </div>
          {order.paymentMethod === "CASH" && order.changeAmount > 0 ? (
            <div className="flex justify-between">
              <span>Kembali</span>
              <span>{formatIDR(order.changeAmount)}</span>
            </div>
          ) : null}
        </div>

        {order.status === "PENDING" ? (
          <p className="mt-3 border border-black/60 px-2 py-1 text-center text-[11px] font-bold tracking-widest">
            BELUM DIBAYAR
          </p>
        ) : null}
        {order.status === "REFUNDED" ? (
          <p className="mt-3 border border-black/60 px-2 py-1 text-center text-[11px] font-bold tracking-widest">
            REFUND
          </p>
        ) : null}

        <div className="my-2 border-t border-dashed border-black/50" />

        <div className="text-center text-[10px]">
          <p>{tenant.receiptFooter || "Terima kasih atas kunjungan Anda."}</p>
          <p className="mt-2 text-[9px] text-black/60">Powered by Kasirku</p>
        </div>
      </div>
    </div>
  );
}
