import {
  ArrowLeft,
  CalendarClock,
  CreditCard,
  ReceiptText,
  ShieldCheck,
  User,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { markPaidManualAction } from "@/app/actions/orders";
import { RefundButton } from "@/components/admin/refund-button";
import { Alert } from "@/components/ui/alert";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatIDR } from "@/lib/utils";

export const metadata: Metadata = { title: "Detail Transaksi" };

export default async function OrderDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ refunded?: string }>;
}) {
  const { id } = await props.params;
  const { refunded } = await props.searchParams;
  const { tenant } = await requireStaff();

  const order = await prisma.order.findFirst({
    where: { id, tenantId: tenant.id },
    include: {
      items: true,
      cashier: { select: { name: true, email: true } },
    },
  });
  if (!order) notFound();

  const profit = order.subtotal - order.discountAmount - order.costTotal;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke transaksi
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-xl font-semibold tracking-tight text-slate-900">
                {order.orderNumber}
              </h1>
              <StatusBadge
                status={order.status}
                label={STATUS_LABEL[order.status] ?? order.status}
              />
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {formatDateTime(order.createdAt, tenant.timezone)} · {order.cashier.name}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink
              href={`/receipt/${order.id}`}
              variant="secondary"
              prefetch={false}
            >
              <ReceiptText className="h-4 w-4" /> Lihat struk
            </ButtonLink>
            {order.status === "PENDING" ? (
              <form action={markPaidManualAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <Button type="submit" variant="secondary">
                  <ShieldCheck className="h-4 w-4" /> Konfirmasi lunas
                </Button>
              </form>
            ) : null}
            {order.status === "PAID" ? (
              <RefundButton orderId={order.id} total={order.total} />
            ) : null}
          </div>
        </div>
      </div>

      {refunded ? <Alert tone="success">Refund berhasil diproses dan stok sudah dikembalikan.</Alert> : null}
      {order.status === "PENDING" ? (
        <Alert tone="info">
          Transaksi menunggu pembayaran. Jika pelanggan sudah membayar tetapi status
          belum berubah, gunakan <strong>Konfirmasi lunas</strong> setelah dana
          terverifikasi.
        </Alert>
      ) : null}
      {order.status === "CANCELLED" ? (
        <Alert>Transaksi ini dibatalkan dan stok sudah dikembalikan.</Alert>
      ) : null}
      {order.status === "REFUNDED" ? (
        <Alert>
          Transaksi sudah direfund
          {order.refundReason ? `: ${order.refundReason}` : "."}
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Rincian item</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Produk</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5 text-right">Harga</th>
                  <th className="px-5 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-800">{item.name}</p>
                      <p className="text-xs text-slate-400">{item.sku ?? "—"}</p>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">{item.qty}</td>
                    <td className="px-3 py-3 text-right text-slate-600">
                      {formatIDR(item.price)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium text-slate-900">
                      {formatIDR(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-4">
            <div className="ml-auto max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>{formatIDR(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 ? (
                <div className="flex justify-between text-slate-500">
                  <span>
                    Diskon
                    {order.discountType === "PERCENT" ? ` (${order.discountValue}%)` : ""}
                  </span>
                  <span className="text-rose-600">−{formatIDR(order.discountAmount)}</span>
                </div>
              ) : null}
              {order.taxAmount > 0 ? (
                <div className="flex justify-between text-slate-500">
                  <span>Pajak</span>
                  <span>{formatIDR(order.taxAmount)}</span>
                </div>
              ) : null}
              {order.serviceAmount > 0 ? (
                <div className="flex justify-between text-slate-500">
                  <span>Service</span>
                  <span>{formatIDR(order.serviceAmount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 text-base font-semibold text-slate-900">
                <span>Total</span>
                <span>{formatIDR(order.total)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Dibayar</span>
                <span>{formatIDR(order.paidAmount)}</span>
              </div>
              {order.changeAmount > 0 ? (
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Kembalian</span>
                  <span>{formatIDR(order.changeAmount)}</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Informasi transaksi</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Waktu transaksi</dt>
                  <dd className="text-slate-800">
                    {formatDateTime(order.createdAt, tenant.timezone)}
                  </dd>
                  {order.paidAt ? (
                    <dd className="text-[11px] text-slate-400">
                      Dibayar {formatDateTime(order.paidAt, tenant.timezone)}
                    </dd>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Metode pembayaran</dt>
                  <dd className="flex items-center gap-1.5 text-slate-800">
                    {PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}
                    {order.provider ? (
                      <Badge className="bg-slate-100 text-slate-600 ring-slate-200">
                        {order.provider}
                      </Badge>
                    ) : null}
                  </dd>
                  {order.providerRef ? (
                    <dd className="font-mono text-[10px] text-slate-400">
                      {order.providerRef}
                    </dd>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Kasir</dt>
                  <dd className="text-slate-800">{order.cashier.name}</dd>
                  <dd className="text-[11px] text-slate-400">{order.cashier.email}</dd>
                </div>
              </div>
            </dl>

            {order.customerName || order.note ? (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
                {order.customerName ? (
                  <p>
                    <span className="text-xs text-slate-500">Pelanggan: </span>
                    <span className="text-slate-800">{order.customerName}</span>
                  </p>
                ) : null}
                {order.note ? (
                  <p>
                    <span className="text-xs text-slate-500">Catatan: </span>
                    <span className="text-slate-800">{order.note}</span>
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Profitabilitas</h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Harga pokok</span>
                <span>{formatIDR(order.costTotal)}</span>
              </div>
              <div className="flex justify-between font-semibold text-slate-900">
                <span>Laba kotor</span>
                <span className={profit >= 0 ? "text-emerald-600" : "text-rose-600"}>
                  {formatIDR(profit)}
                </span>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Laba kotor = subtotal − diskon − harga pokok. Belum termasuk biaya
              operasional.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
