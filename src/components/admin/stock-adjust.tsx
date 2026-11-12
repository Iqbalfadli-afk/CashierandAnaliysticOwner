"use client";

import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useActionState } from "react";
import { adjustStockAction } from "@/app/actions/products";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn, formatIDR } from "@/lib/utils";

type Product = {
  id: string;
  name: string;
  stock: number;
  unit: string;
  price: number;
};

export function StockAdjustButton({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFormKey((key) => key + 1);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" /> Sesuaikan
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Sesuaikan stok"
        description={`${product.name} · stok saat ini ${product.stock} ${product.unit}`}
        size="sm"
      >
        <StockAdjustForm
          key={formKey}
          product={product}
          onClose={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}

function StockAdjustForm({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState(adjustStockAction, null);
  const [mode, setMode] = useState<"IN" | "OUT" | "SET">("IN");
  const [qty, setQty] = useState("1");

  const quantity = Math.max(0, Number(qty) || 0);
  const preview =
    mode === "IN" ? product.stock + quantity : mode === "OUT" ? product.stock - quantity : quantity;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="productId" value={product.id} />
      {state?.error ? <Alert>{state.error}</Alert> : null}
      {state?.ok ? <Alert tone="success">{state.message}</Alert> : null}

      <Field label="Jenis penyesuaian" htmlFor="mode">
        <Select
          id="mode"
          name="mode"
          value={mode}
          onChange={(event) => setMode(event.target.value as typeof mode)}
        >
          <option value="IN">Barang masuk (+)</option>
          <option value="OUT">Barang keluar / rusak (−)</option>
          <option value="SET">Set stok opname (=)</option>
        </Select>
      </Field>

      <Field
        label={mode === "SET" ? `Stok hasil opname (${product.unit})` : `Jumlah (${product.unit})`}
        htmlFor="qty"
      >
        <Input
          id="qty"
          name="qty"
          type="number"
          min={1}
          step={1}
          value={qty}
          onChange={(event) => setQty(event.target.value)}
          required
        />
      </Field>

      <Field label="Catatan" htmlFor="note" hint="Contoh: kiriman supplier, barang rusak, stok opname.">
        <Input id="note" name="note" placeholder="Opsional" />
      </Field>

      <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200">
        <span className="text-slate-500">Stok setelah disimpan</span>
        <span className="flex items-center gap-1.5 font-semibold">
          {product.stock}
          <span className="text-slate-400">→</span>
          <span className={cn(preview < 0 ? "text-rose-600" : "text-slate-900")}>
            {preview} {product.unit}
          </span>
        </span>
      </div>
      <p className="text-xs text-slate-400">
        Nilai stok saat ini ≈ {formatIDR(product.stock * product.price)} (harga jual).
      </p>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
        <Button type="button" variant="secondary" onClick={onClose}>
          Batal
        </Button>
        <SubmitButton pendingText="Menyimpan…">Simpan perubahan</SubmitButton>
      </div>
    </form>
  );
}
