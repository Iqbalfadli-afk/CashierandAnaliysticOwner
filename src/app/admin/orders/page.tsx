import {
  ChevronLeft,
  ChevronRight,
  Download,
  ReceiptText,
  Search,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import {
  PAYMENT_LABEL,
  PAYMENT_METHODS,
  STATUS_LABEL,
} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import {
  addDaysToKey,
  dateKey,
  dayRangeFromKey,
  formatDateTime,
  formatIDR,
  formatNumber,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Transaksi" };

const PAGE_SIZE = 20;

export default async function OrdersPage(props: {
  searchParams: Promise<{
    status?: string;
    method?: string;
    q?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const params = await props.searchParams;
  const { tenant } = await requireStaff();
  const tz = tenant.timezone;

  const todayKey = dateKey(new Date(), tz);
  const defaultFrom = addDaysToKey(todayKey, -29);
  const fromKey = /^\d{4}-\d{2}-\d{2}$/.test(params.from ?? "") ? params.from! : defaultFrom;
  const toKey = /^\d{4}-\d{2}-\d{2}$/.test(params.to ?? "") ? params.to! : todayKey;
  const fromRange = dayRangeFromKey(fromKey, tz);
  const toRange = dayRangeFromKey(toKey, tz);
  const start = fromRange?.start ?? new Date(0);
  const end = toRange?.end ?? new Date();

  const status = params.status && params.status !== "ALL" ? params.status : undefined;
  const method = params.method || undefined;
  const q = (params.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const where: Prisma.OrderWhereInput = {
    tenantId: tenant.id,
    createdAt: { gte: start, lt: end },
    ...(status ? { status } : {}),
    ...(method ? { paymentMethod: method } : {}),
    ...(q
      ? {
          OR: [{ orderNumber: { contains: q } }, { customerName: { contains: q } }],
        }
      : {}),
  };

  const [orders, total, aggregate] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        cashier: { select: { name: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.order.count({ where }),
    prisma.order.aggregate({
      where: { ...where, status: "PAID" },
      _sum: { total: true },
      _count: true,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hrefForPage = (nextPage: number) => {
    const search = new URLSearchParams();
    if (status) search.set("status", status);
    if (method) search.set("method", method);
    if (q) search.set("q", q);
    if (params.from) search.set("from", fromKey);
    if (params.to) search.set("to", toKey);
    if (nextPage > 1) search.set("page", String(nextPage));
    const query = search.toString();
    return `/admin/orders${query ? `?${query}` : ""}`;
  };
  const exportHref = `/api/reports/export?from=${fromKey}&to=${toKey}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-brand-600">Penjualan</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Transaksi
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {formatNumber(total)} transaksi pada rentang ini.
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href={exportHref} variant="secondary" prefetch={false}>
            <Download className="h-4 w-4" /> Ekspor CSV
          </ButtonLink>
          <ButtonLink href="/pos">
            <ReceiptText className="h-4 w-4" /> Transaksi baru
          </ButtonLink>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Transaksi lunas</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatNumber(aggregate._count)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Omzet (lunas)</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatIDR(aggregate._sum.total ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Rata-rata / transaksi</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatIDR(
              aggregate._count ? (aggregate._sum.total ?? 0) / aggregate._count : 0,
            )}
          </p>
        </div>
      </div>

      <form
        action="/admin/orders"
        method="get"
        className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto_auto]"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari no. invoice / pelanggan…"
            className="h-10 w-full rounded-lg border-0 bg-slate-50 pl-9 pr-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
        </div>
        <select
          name="status"
          defaultValue={status ?? "ALL"}
          className="h-10 rounded-lg border-0 bg-slate-50 px-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
        >
          <option value="ALL">Semua status</option>
          {["PAID", "PENDING", "REFUNDED", "CANCELLED"].map((value) => (
            <option key={value} value={value}>
              {STATUS_LABEL[value]}
            </option>
          ))}
        </select>
        <select
          name="method"
          defaultValue={method ?? ""}
          className="h-10 rounded-lg border-0 bg-slate-50 px-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
        >
          <option value="">Semua metode</option>
          {PAYMENT_METHODS.map((value) => (
            <option key={value} value={value}>
              {PAYMENT_LABEL[value]}
            </option>
          ))}
        </select>
        <input
          type="date"
          name="from"
          defaultValue={fromKey}
          className="h-10 rounded-lg border-0 bg-slate-50 px-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
          aria-label="Dari tanggal"
        />
        <input
          type="date"
          name="to"
          defaultValue={toKey}
          className="h-10 rounded-lg border-0 bg-slate-50 px-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
          aria-label="Sampai tanggal"
        />
        <button
          type="submit"
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
        >
          Terapkan
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Kasir</th>
                <th className="px-4 py-3">Pelanggan</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Item</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-14 text-center">
                    <ReceiptText className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      Tidak ada transaksi
                    </p>
                    <p className="text-xs text-slate-500">
                      Coba ubah filter atau rentang tanggal.
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-mono text-xs font-medium text-brand-700 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(order.createdAt, tz)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{order.cashier.name}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {order.customerName || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">
                      {order._count.items}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatIDR(order.total)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={order.status}
                        label={STATUS_LABEL[order.status] ?? order.status}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="text-xs font-medium text-slate-500 hover:text-brand-700"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>
            Halaman {page} dari {totalPages}
          </span>
          <div className="flex gap-1.5">
            <Link
              href={hrefForPage(Math.max(1, page - 1))}
              aria-disabled={page <= 1}
              className={
                page <= 1
                  ? "pointer-events-none inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-slate-300 ring-1 ring-slate-200"
                  : "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya
            </Link>
            <Link
              href={hrefForPage(Math.min(totalPages, page + 1))}
              aria-disabled={page >= totalPages}
              className={
                page >= totalPages
                  ? "pointer-events-none inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-slate-300 ring-1 ring-slate-200"
                  : "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }
            >
              Berikutnya <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
