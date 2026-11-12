"use client";

import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { saveProductAction, createCategoryAction } from "@/app/actions/products";
import { Alert } from "@/components/ui/alert";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

type Category = { id: string; name: string; emoji: string };

export type ProductFormValue = {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  categoryId: string | null;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  unit: string;
  active: boolean;
};

export function ProductForm({
  categories,
  product,
}: {
  categories: Category[];
  product?: ProductFormValue;
}) {
  const [state, formAction] = useActionState(saveProductAction, null);

  return (
    <form action={formAction} className="space-y-5">
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Informasi produk</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Nama dan harga akan tampil di layar kasir.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Nama produk" htmlFor="name" className="sm:col-span-2">
            <Input
              id="name"
              name="name"
              defaultValue={product?.name}
              placeholder="Contoh: Kopi Susu Senja"
              required
            />
          </Field>

          <Field label="Kategori" htmlFor="categoryId">
            <Select id="categoryId" name="categoryId" defaultValue={product?.categoryId ?? ""}>
              <option value="">Tanpa kategori</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.emoji} {category.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Satuan" htmlFor="unit">
            <Input
              id="unit"
              name="unit"
              defaultValue={product?.unit ?? "pcs"}
              placeholder="pcs / cup / porsi"
            />
          </Field>

          <Field label="SKU" htmlFor="sku" hint="Unik per toko. Dipakai untuk pencarian cepat.">
            <Input id="sku" name="sku" defaultValue={product?.sku ?? ""} placeholder="KOP-001" />
          </Field>

          <Field label="Barcode" htmlFor="barcode" hint="Opsional, untuk scanner barcode.">
            <Input
              id="barcode"
              name="barcode"
              defaultValue={product?.barcode ?? ""}
              placeholder="8990000000011"
            />
          </Field>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Harga & stok</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Harga modal dipakai untuk menghitung laba kotor. Perubahan stok di sini
          tercatat sebagai penyesuaian.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Harga jual (Rp)" htmlFor="price">
            <Input
              id="price"
              name="price"
              type="number"
              min={0}
              step={1}
              defaultValue={product?.price ?? 0}
              required
            />
          </Field>

          <Field label="Harga modal (Rp)" htmlFor="cost">
            <Input
              id="cost"
              name="cost"
              type="number"
              min={0}
              step={1}
              defaultValue={product?.cost ?? 0}
            />
          </Field>

          <Field
            label="Stok saat ini"
            htmlFor="stock"
            hint="Gunakan halaman Stok untuk riwayat penyesuaian."
          >
            <Input
              id="stock"
              name="stock"
              type="number"
              min={0}
              step={1}
              defaultValue={product?.stock ?? 0}
            />
          </Field>

          <Field label="Stok minimum" htmlFor="minStock" hint="Peringatan muncul saat stok ≤ nilai ini.">
            <Input
              id="minStock"
              name="minStock"
              type="number"
              min={0}
              step={1}
              defaultValue={product?.minStock ?? 5}
            />
          </Field>
        </div>

        <label className="mt-5 flex items-center gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200">
          <input
            type="checkbox"
            name="active"
            defaultChecked={product?.active ?? true}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          Produk aktif dan tampil di kasir
        </label>
      </div>

      <div className="flex items-center justify-between gap-3">
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" /> Batal
        </Link>
        <SubmitButton pendingText="Menyimpan…">
          <Save className="h-4 w-4" /> Simpan produk
        </SubmitButton>
      </div>
    </form>
  );
}

export function CategoryForm() {
  const [state, formAction] = useActionState(createCategoryAction, null);
  return (
    <form action={formAction} className="space-y-3">
      {state?.error ? <Alert>{state.error}</Alert> : null}
      {state?.ok ? <Alert tone="success">{state.message}</Alert> : null}
      <div className="flex gap-2">
        <input
          name="emoji"
          defaultValue="📦"
          maxLength={4}
          className="h-10 w-14 rounded-lg bg-white text-center text-lg ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
          aria-label="Emoji kategori"
        />
        <Input name="name" placeholder="Nama kategori baru" required className="flex-1" />
      </div>
      <SubmitButton variant="secondary" size="sm" className="w-full" pendingText="Menambah…">
        Tambah kategori
      </SubmitButton>
    </form>
  );
}

