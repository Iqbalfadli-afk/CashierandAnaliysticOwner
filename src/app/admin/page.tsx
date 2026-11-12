import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Banknote,
  Clock3,
  Package,
  ReceiptText,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SalesChart } from "@/components/admin/sales-chart";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import {
  addDaysToKey,
  dateKey,
  dayRangeFromKey,
  formatDayLabel,
  formatIDR,
  formatNumber,
  formatTime,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

function Delta({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-slate-400">—</span>;
  const positive = value >= 0;
  return (
    <span
      className={
        positive
          ? "inline-flex items-center gap-0.5 text-xs font-medium text-emerald-600"
          : "inline-flex items-center gap-0.5 text-xs font-medium text-rose-600"
      }
    >
      {positive ? (
        <ArrowUpRight className="h-3.5 w-3.5" />
      ) : (
        <ArrowDownRight className="h-3.5 w-3.5" />
      )}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function StatCard({
  label,
  value,
  sub,
  delta,
  icon: Icon,
  tone = "brand",
}: {
  label: string;
  value: string;
  sub?: string;
  delta?: number | null;
  icon: typeof Wallet;
  tone?: "brand" | "sky" | "amber" | "violet";
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-600 ring-brand-100",
    sky: "bg-sky-50 text-sky-600 ring-sky-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
    violet: "bg-violet-50 text-violet-600 ring-violet-100",
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ring-1 ${tones[tone]}`}>
          <Icon className="h-4.5 w-4.5" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      <div className="mt-1.5 flex items-center gap-2">
        {delta !== undefined ? <Delta value={delta} /> : null}
        {sub ? <span className="text-xs text-slate-400">{sub}</span> : null}
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const { tenant, user } = await requireStaff();
  const tz = tenant.timezone;
  const todayKey = dateKey(new Date(), tz);
  const today = dayRangeFromKey(todayKey, tz)!;
  const yesterday = dayRangeFromKey(addDaysToKey(todayKey, -1), tz)!;
  const weekStart = dayRangeFromKey(addDaysToKey(todayKey, -6), tz)!.start;
  const topSince = dayRangeFromKey(addDaysToKey(todayKey, -29), tz)!.start;

  const [todayAgg, yesterdayAgg, weekOrders, topProducts, lowStockCandidates, recent, pending] =
    await Promise.all([
      prisma.order.aggregate({
        where: {
          tenantId: tenant.id,
          status: "PAID",
          createdAt: { gte: today.start, lt: today.end },
        },
        _sum: { total: true, subtotal: true, discountAmount: true, costTotal: true },
        _count: true,
      }),
      prisma.order.aggregate({
        where: {
          tenantId: tenant.id,
          status: "PAID",
          createdAt: { gte: yesterday.start, lt: yesterday.end },
        },
        _sum: { total: true },
        _count: true,
      }),
      prisma.order.findMany({
        where: {
          tenantId: tenant.id,
          status: "PAID",
          createdAt: { gte: weekStart, lt: today.end },
        },
        select: { createdAt: true, total: true },
      }),
      prisma.orderItem.groupBy({
        by: ["name"],
        where: {
          order: {
            is: {
              tenantId: tenant.id,
              status: "PAID",
              createdAt: { gte: topSince },
            },
          },
        },
        _sum: { qty: true, total: true },
        orderBy: { _sum: { qty: "desc" } },
        take: 5,
      }),
      prisma.product.findMany({
        where: { tenantId: tenant.id, active: true },
        select: { id: true, name: true, stock: true, minStock: true, unit: true },
        orderBy: { stock: "asc" },
        take: 50,
      }),
      prisma.order.findMany({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { cashier: { select: { name: true } } },
      }),
      prisma.order.count({ where: { tenantId: tenant.id, status: "PENDING" } }),
    ]);

  const omzetToday = todayAgg._sum.total ?? 0;
  const omzetYesterday = yesterdayAgg._sum.total ?? 0;
  const trxToday = todayAgg._count;
  const trxYesterday = yesterdayAgg._count;
  const avgToday = trxToday ? Math.round(omzetToday / trxToday) : 0;
  const profitToday =
    (todayAgg._sum.subtotal ?? 0) -
    (todayAgg._sum.discountAmount ?? 0) -
    (todayAgg._sum.costTotal ?? 0);

  const pct = (current: number, previous: number) =>
    previous > 0 ? ((current - previous) / previous) * 100 : null;

  const chartMap = new Map<string, { label: string; omzet: number; transaksi: number }>();
  for (let i = 6; i >= 0; i--) {
    const key = addDaysToKey(todayKey, -i);
    chartMap.set(key, { label: formatDayLabel(key), omzet: 0, transaksi: 0 });
  }
  for (const order of weekOrders) {
    const key = dateKey(order.createdAt, tz);
    const row = chartMap.get(key);
    if (row) {
      row.omzet += order.total;
      row.transaksi += 1;
    }
  }
  const chartData = [...chartMap.values()];

  const lowStock = lowStockCandidates.filter((p) => p.stock <= p.minStock).slice(0, 5);
  const maxTopQty = Math.max(1, ...topProducts.map((p) => p._sum.qty ?? 0));
  const firstName = user.name.split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-brand-600">Dashboard</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Halo, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan {tenant.name} hari ini.
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/admin/reports" variant="secondary">
            Lihat laporan
          </ButtonLink>
          <ButtonLink href="/pos">
            <ShoppingCart className="h-4 w-4" /> Buka Kasir
          </ButtonLink>
        </div>
      </div>

      {pending > 0 ? (
        <Link
          href="/admin/orders?status=PENDING"
          className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 transition hover:bg-amber-100"
        >
          <Clock3 className="h-4 w-4" />
          <span className="flex-1">
            <strong>{pending} transaksi</strong> menunggu pembayaran QRIS.
          </span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Omzet hari ini"
          value={formatIDR(omzetToday)}
          delta={pct(omzetToday, omzetYesterday)}
          sub="vs kemarin"
          icon={Wallet}
        />
        <StatCard
          label="Transaksi"
          value={formatNumber(trxToday)}
          delta={pct(trxToday, trxYesterday)}
          sub="struk hari ini"
          icon={ReceiptText}
          tone="sky"
        />
        <StatCard
          label="Rata-rata / transaksi"
          value={formatIDR(avgToday)}
          sub="basket size"
          icon={TrendingUp}
          tone="violet"
        />
        <StatCard
          label="Laba kotor"
          value={formatIDR(profitToday)}
          sub="sebelum biaya operasional"
          icon={Banknote}
          tone="amber"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Omzet 7 hari terakhir</h2>
              <p className="text-xs text-slate-500">Transaksi lunas, termasuk pajak.</p>
            </div>
            <Badge className="bg-brand-50 text-brand-700 ring-brand-100">
              {formatIDR(chartData.reduce((sum, row) => sum + row.omzet, 0))}
            </Badge>
          </div>
          <div className="mt-4">
            <SalesChart data={chartData} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Produk terlaris</h2>
            <span className="text-xs text-slate-400">30 hari</span>
          </div>
          <div className="mt-4 space-y-4">
            {topProducts.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada penjualan.</p>
            ) : (
              topProducts.map((product, index) => {
                const qty = product._sum.qty ?? 0;
                return (
                  <div key={product.name}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                          {index + 1}
                        </span>
                        <span className="truncate text-slate-700">{product.name}</span>
                      </span>
                      <span className="shrink-0 text-xs font-medium text-slate-500">
                        {formatNumber(qty)} pcs
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${Math.max(6, (qty / maxTopQty) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Transaksi terbaru</h2>
            <Link
              href="/admin/orders"
              className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              Semua transaksi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recent.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                Belum ada transaksi.
              </p>
            ) : (
              recent.map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <ReceiptText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {order.orderNumber}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatTime(order.createdAt, tz)} · {order.cashier.name} ·{" "}
                      {PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">
                      {formatIDR(order.total)}
                    </p>
                    <StatusBadge
                      status={order.status}
                      label={STATUS_LABEL[order.status] ?? order.status}
                    />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              Stok menipis
              {lowStock.length > 0 ? (
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              ) : null}
            </h2>
            <Link
              href="/admin/stock"
              className="text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              Kelola
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {lowStock.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                Semua stok aman. 🎉
              </p>
            ) : (
              lowStock.map((product) => (
                <div key={product.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-100">
                    <Package className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {product.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      minimum {product.minStock} {product.unit}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                    {product.stock} {product.unit}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
