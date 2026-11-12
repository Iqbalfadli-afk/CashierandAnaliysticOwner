import { KeyRound, Unplug } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { disconnectMidtransAction } from "@/app/actions/settings";
import { SettingsForm } from "@/components/admin/settings-form";
import { Badge } from "@/components/ui/badge";
import { requireOwner } from "@/lib/auth";
import { decryptSecret, maskSecret } from "@/lib/crypto";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const { tenant } = await requireOwner();
  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const protocol = headerList.get("x-forwarded-proto") ?? "http";
  const webhookUrl = `${
    process.env.NEXT_PUBLIC_APP_URL ?? `${protocol}://${host}`
  }/api/webhooks/midtrans`;

  let maskedServerKey: string | null = null;
  let maskedClientKey: string | null = null;
  try {
    maskedServerKey = tenant.midtransServerKey
      ? maskSecret(decryptSecret(tenant.midtransServerKey))
      : null;
    maskedClientKey = tenant.midtransClientKey
      ? maskSecret(decryptSecret(tenant.midtransClientKey))
      : null;
  } catch {
    maskedServerKey = "tidak dapat dibaca";
    maskedClientKey = "tidak dapat dibaca";
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <p className="text-sm font-medium text-brand-600">Konfigurasi</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Pengaturan toko
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Profil, pajak, dan koneksi pembayaran. Hanya owner yang bisa mengubah.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <KeyRound className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs text-slate-500">Tenant ID</p>
            <p className="font-mono text-xs text-slate-700">{tenant.id}</p>
          </div>
        </div>
        <div className="h-8 w-px bg-slate-200" />
        <div>
          <p className="text-xs text-slate-500">Slug</p>
          <p className="font-mono text-xs text-slate-700">{tenant.slug}</p>
        </div>
        <div className="h-8 w-px bg-slate-200" />
        <div>
          <p className="text-xs text-slate-500">Paket</p>
          <Badge className="bg-brand-50 text-brand-700 ring-brand-100">
            {tenant.plan.toUpperCase()}
          </Badge>
        </div>
        <div>
          <p className="text-xs text-slate-500">Aktif sampai</p>
          <p className="text-xs text-slate-700">
            {tenant.planExpiresAt ? formatDate(tenant.planExpiresAt, tenant.timezone) : "—"}
          </p>
        </div>
      </div>

      <SettingsForm
        tenant={{
          name: tenant.name,
          address: tenant.address,
          phone: tenant.phone,
          receiptFooter: tenant.receiptFooter,
          taxRate: tenant.taxRate,
          serviceRate: tenant.serviceRate,
          timezone: tenant.timezone,
          midtransIsProduction: tenant.midtransIsProduction,
        }}
        maskedServerKey={maskedServerKey}
        maskedClientKey={maskedClientKey}
        webhookUrl={webhookUrl}
      />

      {maskedServerKey ? (
        <section className="rounded-xl border border-rose-200 bg-rose-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-rose-800">
                <Unplug className="h-4 w-4" /> Putuskan Midtrans
              </h2>
              <p className="mt-0.5 text-xs text-rose-700/80">
                Setelah diputus, QRIS kembali ke mode demo. Transaksi lama tetap
                tersimpan.
              </p>
            </div>
            <form action={disconnectMidtransAction}>
              <button
                type="submit"
                className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
              >
                Hapus kredensial
              </button>
            </form>
          </div>
        </section>
      ) : null}

      <p className="text-[11px] leading-relaxed text-slate-400">
        Catatan keamanan: kredensial gateway dienkripsi AES-256-GCM memakai
        AUTH_SECRET. Jika AUTH_SECRET diganti, kredensial harus dimasukkan ulang.
        Untuk produksi, gunakan secret manager (Vault / AWS Secrets Manager) dan
        rotasi kunci secara berkala.
      </p>
    </div>
  );
}
