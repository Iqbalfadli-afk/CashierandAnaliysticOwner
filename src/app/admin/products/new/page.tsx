import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Tambah Produk" };

export default async function NewProductPage() {
  const { tenant } = await requireStaff();
  const categories = await prisma.category.findMany({
    where: { tenantId: tenant.id },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, emoji: true },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke produk
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Tambah produk
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Produk baru langsung bisa dijual di kasir setelah disimpan.
        </p>
      </div>

      <ProductForm categories={categories} />
    </div>
  );
}
