import { ArrowUpRight, Package, Pencil, Plus, Search, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CategoryForm } from "@/components/admin/product-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/utils";
import { toggleProductAction } from "@/app/actions/products";
import type { Prisma } from "@prisma/client";

export const metadata: Metadata = { title: "Produk" };

export default async function ProductsPage(props: {
  searchParams: Promise<{ q?: string; category?: string; saved?: string }>;
}) {
  const { q, category, saved } = await props.searchParams;
  const { tenant } = await requireStaff();

  const where: Prisma.ProductWhereInput = {
    tenantId: tenant.id,
    ...(category ? { categoryId: category } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { sku: { contains: q } },
            { barcode: { contains: q } },
          ],
        }
      : {}),
  };

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { category: true },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
    prisma.category.findMany({
      where: { tenantId: tenant.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    }),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-brand-600">Katalog</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Produk & harga
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {products.length} produk ditampilkan. Kelola harga, SKU, dan batas stok.
          </p>
        </div>
        <ButtonLink href="/admin/products/new">
          <Plus className="h-4 w-4" /> Tambah produk
        </ButtonLink>
      </div>

      {saved ? <Alert tone="success">Produk berhasil disimpan.</Alert> : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <form
            action="/admin/products"
            method="get"
            className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="q"
                defaultValue={q ?? ""}
                placeholder="Cari nama, SKU, atau barcode…"
                className="h-10 w-full rounded-lg border-0 bg-slate-50 pl-9 pr-3 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
            <select
              name="category"
              defaultValue={category ?? ""}
              className="h-10 rounded-lg border-0 bg-slate-50 px-3 text-sm text-slate-700 ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            >
              <option value="">Semua kategori</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.emoji} {item.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-4 w-4" /> Filter
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3 text-right">Harga jual</th>
                    <th className="px-4 py-3 text-right">Margin</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        <Package className="mx-auto h-8 w-8 text-slate-300" />
                        <p className="mt-2 text-sm font-medium text-slate-700">
                          Tidak ada produk
                        </p>
                        <p className="text-xs text-slate-500">
                          Ubah filter atau tambahkan produk baru.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    products.map((product) => {
                      const margin =
                        product.price > 0
                          ? Math.round(
                              ((product.price - product.cost) / product.price) * 100,
                            )
                          : 0;
                      return (
                        <tr key={product.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-lg ring-1 ring-slate-100">
                                {product.category?.emoji ?? "📦"}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-800">
                                  {product.name}
                                </p>
                                <p className="text-xs text-slate-400">
                                  {product.sku ?? "tanpa SKU"} · per {product.unit}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {product.category?.name ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-slate-800">
                            {formatIDR(product.price)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span
                              className={
                                margin >= 50
                                  ? "text-emerald-600"
                                  : margin >= 25
                                    ? "text-amber-600"
                                    : "text-rose-600"
                              }
                            >
                              {margin}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span
                              className={
                                product.stock <= 0
                                  ? "font-semibold text-rose-600"
                                  : product.stock <= product.minStock
                                    ? "font-semibold text-amber-600"
                                    : "text-slate-700"
                              }
                            >
                              {product.stock}
                            </span>
                            <span className="ml-1 text-xs text-slate-400">{product.unit}</span>
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              className={
                                product.active
                                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                  : "bg-slate-100 text-slate-500 ring-slate-200"
                              }
                            >
                              {product.active ? "Aktif" : "Nonaktif"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <Link
                                href={`/admin/products/${product.id}`}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                              >
                                <Pencil className="h-3.5 w-3.5" /> Edit
                              </Link>
                              <form action={toggleProductAction}>
                                <input type="hidden" name="id" value={product.id} />
                                <button
                                  type="submit"
                                  className="rounded-md px-2 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                  {product.active ? "Nonaktifkan" : "Aktifkan"}
                                </button>
                              </form>
                            </div>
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

        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Kategori</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Kategori membantu kasir menemukan produk lebih cepat.
            </p>
            <div className="mt-4 space-y-1.5">
              {categories.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 text-sm"
                >
                  <span className="flex items-center gap-2 text-slate-700">
                    <span>{item.emoji}</span>
                    {item.name}
                  </span>
                  <span className="text-xs text-slate-400">{item._count.products}</span>
                </div>
              ))}
              {categories.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada kategori.</p>
              ) : null}
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4">
              <CategoryForm />
            </div>
          </div>

          <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-brand-800">
              Tips margin <ArrowUpRight className="h-4 w-4" />
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-brand-700/80">
              Isi harga modal dengan benar agar laporan laba kotor akurat. Harga
              modal disalin ke transaksi, jadi perubahan harga tidak mengubah laba
              historis.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
