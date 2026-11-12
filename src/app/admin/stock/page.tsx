import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  History,
  Package,
  Search,
} from "lucide-react";
import type { Metadata } from "next";
import { StockAdjustButton } from "@/components/admin/stock-adjust";
import { Badge } from "@/components/ui/badge";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatIDR, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Stok" };

const TYPE_LABEL: Record<string, string> = {
  IN: "Masuk",
  OUT: "Keluar",
  ADJUST: "Opname",
  RETURN: "Retur",
};

export default async function StockPage(props: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await props.searchParams;
  const { tenant } = await requireStaff();

  const [products, movements] = await Promise.all([
    prisma.product.findMany({
      where: { tenantId: tenant.id },
      include: { category: { select: { name: true, emoji: true } } },
      orderBy: [{ stock: "asc" }, { name: "asc" }],
    }),
    prisma.stockMovement.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        product: { select: { name: true } },
        user: { select: { name: true } },
      },
    }),
  ]);

  const query = (q ?? "").trim().toLowerCase();
  const filtered = query
    ? products.filter((product) =>
        [product.name, product.sku, product.barcode]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query)),
      )
    : products;

  const active = products.filter((product) => product.active);
  const lowStock = active.filter((product) => product.stock > 0 && product.stock <= product.minStock);
  const outOfStock = active.filter((product) => product.stock <= 0);
  const stockValue = active.reduce((sum, product) => sum + product.stock * product.cost, 0);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-brand-600">Inventori</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Stok & pergerakan
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Stok berkurang otomatis saat transaksi dan kembali saat refund.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total SKU aktif", value: formatNumber(active.length), icon: Boxes, tone: "brand" },
          { label: "Stok menipis", value: formatNumber(lowStock.length), icon: AlertTriangle, tone: "amber" },
          { label: "Stok habis", value: formatNumber(outOfStock.length), icon: Package, tone: "rose" },
          { label: "Nilai stok (modal)", value: formatIDR(stockValue), icon: History, tone: "sky" },
        ].map((item) => {
          const Icon = item.icon;
          const tones: Record<string, string> = {
            brand: "bg-brand-50 text-brand-600 ring-brand-100",
            amber: "bg-amber-50 text-amber-600 ring-amber-100",
            rose: "bg-rose-50 text-rose-600 ring-rose-100",
            sky: "bg-sky-50 text-sky-600 ring-sky-100",
          };
          return (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg ring-1 ${tones[item.tone]}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <form
            action="/admin/stock"
            method="get"
            className="flex gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="q"
                defaultValue={q ?? ""}
                placeholder="Cari produk atau SKU…"
                className="h-10 w-full rounded-lg border-0 bg-slate-50 pl-9 pr-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
            >
              Cari
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3 text-right">Minimum</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-500">
                        Produk tidak ditemukan.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((product) => {
                      const status =
                        product.stock <= 0
                          ? { label: "Habis", className: "bg-rose-50 text-rose-700 ring-rose-200" }
                          : product.stock <= product.minStock
                            ? { label: "Menipis", className: "bg-amber-50 text-amber-700 ring-amber-200" }
                            : { label: "Aman", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" };
                      return (
                        <tr key={product.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-lg ring-1 ring-slate-100">
                                {product.category?.emoji ?? "📦"}
                              </span>
                              <div>
                                <p className="font-medium text-slate-800">{product.name}</p>
                                <p className="text-xs text-slate-400">
                                  {product.sku ?? "tanpa SKU"} · {formatIDR(product.price)}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-base font-semibold text-slate-900">
                              {product.stock}
                            </span>
                            <span className="ml-1 text-xs text-slate-400">{product.unit}</span>
                          </td>
                          <td className="px-4 py-3 text-right text-slate-500">
                            {product.minStock}
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={status.className}>{status.label}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <StockAdjustButton
                              product={{
                                id: product.id,
                                name: product.name,
                                stock: product.stock,
                                unit: product.unit,
                                price: product.price,
                              }}
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3.5">
            <History className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-900">Riwayat terbaru</h2>
          </div>
          <div className="scrollbar-thin max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
            {movements.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                Belum ada pergerakan stok.
              </p>
            ) : (
              movements.map((movement) => (
                <div key={movement.id} className="flex items-start gap-2.5 px-4 py-3">
                  <span
                    className={
                      movement.qty >= 0
                        ? "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"
                        : "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600"
                    }
                  >
                    {movement.qty >= 0 ? (
                      <ArrowDownLeft className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {movement.product.name}
                      </p>
                      <span
                        className={
                          movement.qty >= 0
                            ? "text-xs font-semibold text-emerald-600"
                            : "text-xs font-semibold text-rose-600"
                        }
                      >
                        {movement.qty > 0 ? "+" : ""}
                        {movement.qty}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {TYPE_LABEL[movement.type] ?? movement.type} · sisa {movement.stockAfter}
                      {movement.user ? ` · ${movement.user.name}` : ""}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {formatDateTime(movement.createdAt, tenant.timezone)}
                    </p>
                    {movement.note ? (
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {movement.note}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
