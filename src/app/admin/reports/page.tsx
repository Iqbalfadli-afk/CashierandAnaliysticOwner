import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Download,
  PiggyBank,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import { SalesChart } from "@/components/admin/sales-chart";
import { ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { PAYMENT_LABEL } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import {
  dateKey,
  formatDayLabel,
  formatIDR,
  formatNumber,
  reportRange,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Laporan" };

export default async function ReportsPage(props: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await props.searchParams;
  const { tenant } = await requireStaff();
  const tz = tenant.timezone;
  const range = reportRange(from, to, tz);

  const where = {
    tenantId: tenant.id,
    status: "PAID",
    createdAt: { gte: range.start, lt: range.end },
  };

  const [aggregate, byPayment, topProducts, orders, refunds] = await Promise.all([
    prisma.order.aggregate({
      where,
      _sum: {
        total: true,
        subtotal: true,
        discountAmount: true,
        costTotal: true,
        taxAmount: true,
        serviceAmount: true,
      },
      _count: true,
    }),
    prisma.order.groupBy({
      by: ["paymentMethod"],
      where,
      _sum: { total: true },
      _count: true,
    }),
    prisma.orderItem.groupBy({
      by: ["name"],
      where: { order: { is: where } },
      _sum: { qty: true, total: true },
      orderBy: { _sum: { total: "desc" } },
      take: 8,
    }),
    prisma.order.findMany({
      where,
      select: {
        createdAt: true,
        total: true,
        subtotal: true,
        discountAmount: true,
        costTotal: true,
      },
    }),
    prisma.order.aggregate({
      where: {
        tenantId: tenant.id,
        status: "REFUNDED",
        createdAt: { gte: range.start, lt: range.end },
      },
      _sum: { total: true },
      _count: true,
    }),
  ]);

  const omzet = aggregate._sum.total ?? 0;
  const profit =
    (aggregate._sum.subtotal ?? 0) -
    (aggregate._sum.discountAmount ?? 0) -
    (aggregate._sum.costTotal ?? 0);
  const trx = aggregate._count;
  const avg = trx ? Math.round(omzet / trx) : 0;
  const tax = aggregate._sum.taxAmount ?? 0;

  const daily = new Map<string, { label: string; omzet: number; transaksi: number }>();
  for (let i = 0; i < range.days; i++) {
    const key = dateKey(
      new Date(range.start.getTime() + i * 86_400_000 + 12 * 3_600_000),
      tz,
    );
    daily.set(key, { label: formatDayLabel(key), omzet: 0, transaksi: 0 });
  }
  for (const order of orders) {
    const key = dateKey(order.createdAt, tz);
    const row = daily.get(key);
    if (row) {
      row.omzet += order.total;
      row.transaksi += 1;
    }
  }
  const chartData = [...daily.values()].sort((a, b) => a.label.localeCompare(b.label));

  const maxPayment = Math.max(1, ...byPayment.map((row) => row._sum.total ?? 0));
  const exportHref = `/api/reports/export?from=${range.fromKey}&to=${range.toKey}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-brand-600">Analitik</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Laporan penjualan
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {range.fromKey} s/d {range.toKey} · {range.days} hari.
          </p>
        </div>
        <ButtonLink href={exportHref} variant="secondary" prefetch={false}>
          <Download className="h-4 w-4" /> Ekspor CSV
        </ButtonLink>
      </div>

      <form
        action="/admin/reports"
        method="get"
        className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
      >
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">Dari</label>
          <input
            type="date"
            name="from"
            defaultValue={range.fromKey}
            className="h-9 rounded-lg border-0 bg-slate-50 px-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">Sampai</label>
          <input
            type="date"
            name="to"
            defaultValue={range.toKey}
            className="h-9 rounded-lg border-0 bg-slate-50 px-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="h-9 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
        >
          Terapkan
        </button>
        <span className="ml-auto flex items-center gap-1.5 text-xs text-slate-400">
          <ReceiptText className="h-3.5 w-3.5" />
          {formatNumber(trx)} transaksi lunas
        </span>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Omzet", value: formatIDR(omzet), icon: Wallet, tone: "bg-brand-50 text-brand-600 ring-brand-100" },
          { label: "Transaksi", value: formatNumber(trx), icon: ReceiptText, tone: "bg-sky-50 text-sky-600 ring-sky-100" },
          { label: "Rata-rata / transaksi", value: formatIDR(avg), icon: TrendingUp, tone: "bg-violet-50 text-violet-600 ring-violet-100" },
          { label: "Laba kotor", value: formatIDR(profit), icon: PiggyBank, tone: "bg-amber-50 text-amber-600 ring-amber-100" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <p className="text-sm font-medium text-slate-500">{item.label}</p>
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ring-1 ${item.tone}`}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Tren omzet harian</h2>
              <p className="text-xs text-slate-500">
                Pajak terkumpul {formatIDR(tax)} pada periode ini.
              </p>
            </div>
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
              {range.days} hari
            </span>
          </div>
          <div className="mt-4">
            <SalesChart data={chartData} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Metode pembayaran</h2>
          <div className="mt-4 space-y-4">
            {byPayment.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada transaksi.</p>
            ) : (
              byPayment.map((row) => {
                const sum = row._sum.total ?? 0;
                return (
                  <div key={row.paymentMethod}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-700">
                        {PAYMENT_LABEL[row.paymentMethod] ?? row.paymentMethod}
                      </span>
                      <span className="font-medium text-slate-900">{formatIDR(sum)}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${Math.max(4, (sum / maxPayment) * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {row._count} transaksi ·{" "}
                      {omzet ? Math.round((sum / omzet) * 100) : 0}% dari omzet
                    </p>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Refund</span>
              <span className="font-medium text-rose-600">
                {refunds._count} transaksi · {formatIDR(refunds._sum.total ?? 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:col-span-2">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Rincian harian</h2>
          </div>
          <div className="max-h-[420px] overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 bg-slate-50/90 backdrop-blur">
                <tr className="text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5 text-right">Transaksi</th>
                  <th className="px-5 py-2.5 text-right">Omzet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {chartData.map((row) => (
                  <tr key={row.label}>
                    <td className="px-5 py-2.5 text-slate-600">{row.label}</td>
                    <td className="px-3 py-2.5 text-right text-slate-500">
                      {row.transaksi}
                    </td>
                    <td className="px-5 py-2.5 text-right font-medium text-slate-900">
                      {formatIDR(row.omzet)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Produk teratas</h2>
            <p className="text-xs text-slate-500">Berdasarkan omzet periode ini.</p>
          </div>
          <div className="divide-y divide-slate-100">
            {topProducts.length === 0 ? (
              <p className="px-5 py-8 text-sm text-slate-500">Belum ada penjualan.</p>
            ) : (
              topProducts.map((product, index) => (
                <div key={product.name} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-100 text-[11px] font-semibold text-slate-600">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatNumber(product._sum.qty ?? 0)} terjual
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">
                    {formatIDR(product._sum.total ?? 0)}
                  </span>
                </div>
              ))
            )}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Laba kotor</span>
              <span className="flex items-center gap-1 font-semibold text-emerald-600">
                {profit >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {formatIDR(profit)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>Pajak</span>
              <span className="flex items-center gap-1 font-medium text-slate-700">
                <Banknote className="h-3.5 w-3.5" /> {formatIDR(tax)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
