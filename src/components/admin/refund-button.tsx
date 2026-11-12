"use client";

import { RotateCcw } from "lucide-react";
import { useActionState, useState } from "react";
import { refundAction } from "@/app/actions/orders";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatIDR } from "@/lib/utils";

export function RefundButton({
  orderId,
  total,
}: {
  orderId: string;
  total: number;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(refundAction, null);

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        <RotateCcw className="h-4 w-4" /> Refund
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Refund transaksi"
        description="Stok produk akan dikembalikan otomatis."
        size="sm"
      >
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="orderId" value={orderId} />
          {state?.error ? <Alert>{state.error}</Alert> : null}

          <div className="rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            Dana sebesar <strong>{formatIDR(total)}</strong> perlu dikembalikan ke
            pelanggan. Pastikan Anda sudah memproses pengembalian dana.
          </div>

          <Field label="Alasan refund" htmlFor="reason">
            <Textarea
              id="reason"
              name="reason"
              rows={3}
              placeholder="Contoh: pesanan salah, produk tidak sesuai…"
            />
          </Field>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <SubmitButton variant="danger" pendingText="Memproses…">
              Proses refund
            </SubmitButton>
          </div>
        </form>
      </Modal>
    </>
  );
}
