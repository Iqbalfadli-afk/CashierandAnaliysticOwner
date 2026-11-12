"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { useEffect } from "react";

export function ReceiptActions({
  backHref,
  backLabel = "Kembali",
  autoPrint,
}: {
  backHref: string;
  backLabel?: string;
  autoPrint: boolean;
}) {
  useEffect(() => {
    if (!autoPrint) return;
    const timer = setTimeout(() => window.print(), 500);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  return (
    <div className="no-print mx-auto mb-4 flex max-w-[80mm] items-center justify-between gap-2">
      <a
        href={backHref}
        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
      >
        <ArrowLeft className="h-4 w-4" /> {backLabel}
      </a>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        <Printer className="h-4 w-4" /> Cetak struk
      </button>
    </div>
  );
}
