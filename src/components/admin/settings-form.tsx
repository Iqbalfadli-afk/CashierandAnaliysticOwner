"use client";

import { Check, Copy, Eye, EyeOff, Save, ShieldCheck, Store } from "lucide-react";
import { useActionState, useState } from "react";
import { updateSettingsAction } from "@/app/actions/settings";
import { Alert } from "@/components/ui/alert";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

const TIMEZONES = [
  "Asia/Jakarta",
  "Asia/Makassar",
  "Asia/Jayapura",
  "Asia/Singapore",
  "Asia/Kuala_Lumpur",
  "UTC",
];

export function SettingsForm({
  tenant,
  maskedServerKey,
  maskedClientKey,
  webhookUrl,
}: {
  tenant: {
    name: string;
    address: string | null;
    phone: string | null;
    receiptFooter: string | null;
    taxRate: number;
    serviceRate: number;
    timezone: string;
    midtransIsProduction: boolean;
  };
  maskedServerKey: string | null;
  maskedClientKey: string | null;
  webhookUrl: string;
}) {
  const [state, formAction] = useActionState(updateSettingsAction, null);
  const [showServer, setShowServer] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyWebhook() {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <form action={formAction} className="space-y-5">
      {state?.error ? <Alert>{state.error}</Alert> : null}
      {state?.ok ? <Alert tone="success">{state.message}</Alert> : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-brand-100">
            <Store className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Profil toko</h2>
            <p className="text-xs text-slate-500">Tampil pada struk dan halaman kasir.</p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Nama toko" htmlFor="name" className="sm:col-span-2">
            <Input id="name" name="name" defaultValue={tenant.name} required />
          </Field>
          <Field label="Alamat" htmlFor="address" className="sm:col-span-2">
            <Input id="address" name="address" defaultValue={tenant.address ?? ""} />
          </Field>
          <Field label="Nomor telepon" htmlFor="phone">
            <Input id="phone" name="phone" defaultValue={tenant.phone ?? ""} />
          </Field>
          <Field label="Zona waktu" htmlFor="timezone" hint="Dipakai untuk tanggal laporan dan struk.">
            <Select id="timezone" name="timezone" defaultValue={tenant.timezone}>
              {TIMEZONES.map((timezone) => (
                <option key={timezone} value={timezone}>
                  {timezone}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Footer struk"
            htmlFor="receiptFooter"
            className="sm:col-span-2"
            hint="Maksimal 1–2 baris. Contoh: terima kasih dan ajakan follow Instagram."
          >
            <Textarea
              id="receiptFooter"
              name="receiptFooter"
              rows={2}
              defaultValue={tenant.receiptFooter ?? ""}
              maxLength={250}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Pajak & service</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Untuk restoran di Indonesia, PB1 biasanya 10%. PPN dipakai untuk barang
          tertentu. Keduanya bisa diisi 0.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Pajak (%)" htmlFor="taxRatePercent" hint="Contoh: 10 untuk PB1 10%.">
            <Input
              id="taxRatePercent"
              name="taxRatePercent"
              type="number"
              min={0}
              max={100}
              step={0.01}
              defaultValue={tenant.taxRate / 100}
            />
          </Field>
          <Field label="Service charge (%)" htmlFor="serviceRatePercent" hint="Biaya layanan, jika ada.">
            <Input
              id="serviceRatePercent"
              name="serviceRatePercent"
              type="number"
              min={0}
              max={100}
              step={0.01}
              defaultValue={tenant.serviceRate / 100}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600 ring-1 ring-sky-100">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pembayaran QRIS</h2>
              <p className="text-xs text-slate-500">
                Kredensial disimpan terenkripsi dan tidak pernah dikirim ke browser.
              </p>
            </div>
          </div>
          <span
            className={
              maskedServerKey
                ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200"
                : "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200"
            }
          >
            {maskedServerKey ? "Midtrans terhubung" : "Mode demo (tanpa gateway)"}
          </span>
        </div>

        <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600 ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate">
              URL webhook: <code className="font-mono text-[11px]">{webhookUrl}</code>
            </span>
            <button
              type="button"
              onClick={copyWebhook}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "Tersalin" : "Salin"}
            </button>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Daftarkan URL ini di dashboard Midtrans → Settings → Payment Notification
            URL. Untuk development, gunakan tunnel HTTPS.
          </p>
        </div>

        <div className="mt-4 grid gap-4">
          <Field
            label="Server Key"
            htmlFor="midtransServerKey"
            hint={
              maskedServerKey
                ? `Tersimpan: ${maskedServerKey}. Kosongkan jika tidak diganti.`
                : "Ambil dari dashboard Midtrans. Dimulai dengan SB-Mid-server- untuk sandbox."
            }
          >
            <div className="relative">
              <Input
                id="midtransServerKey"
                name="midtransServerKey"
                type={showServer ? "text" : "password"}
                placeholder={maskedServerKey ?? "SB-Mid-server-…"}
                autoComplete="off"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowServer((value) => !value)}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                aria-label="Tampilkan server key"
              >
                {showServer ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <Field
            label="Client Key"
            htmlFor="midtransClientKey"
            hint={
              maskedClientKey
                ? `Tersimpan: ${maskedClientKey}. Kosongkan jika tidak diganti.`
                : "Client key dipakai untuk identifikasi merchant."
            }
          >
            <Input
              id="midtransClientKey"
              name="midtransClientKey"
              type="password"
              placeholder={maskedClientKey ?? "SB-Mid-client-…"}
              autoComplete="off"
            />
          </Field>

          <label className="flex items-center gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200">
            <input
              type="checkbox"
              name="midtransIsProduction"
              defaultChecked={tenant.midtransIsProduction}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Gunakan mode produksi (jangan dicentang untuk sandbox)
          </label>
        </div>
      </section>

      <div className="flex justify-end">
        <SubmitButton pendingText="Menyimpan…">
          <Save className="h-4 w-4" /> Simpan pengaturan
        </SubmitButton>
      </div>
    </form>
  );
}
