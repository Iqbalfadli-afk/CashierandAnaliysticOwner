import { BarChart3, CheckCircle2, MapPin, ReceiptText, ShieldCheck, Sparkles, Store } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getSession, roleHome } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Masuk",
};

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(roleHome(session.role));

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-slate-950 p-12 lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(900px 500px at 10% 0%, rgba(16,185,129,.28), transparent 60%), radial-gradient(700px 500px at 90% 100%, rgba(5,150,105,.25), transparent 60%)",
          }}
        />
        <div className="relative">
          <div className="flex items-center gap-2.5 text-white">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 ring-1 ring-brand-400/30">
              <Store className="h-5 w-5 text-brand-400" />
            </span>
            <span className="text-lg font-semibold tracking-tight">Kasirku</span>
            <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-300">
              SaaS POS
            </span>
          </div>

          <h2 className="mt-16 max-w-lg text-4xl font-semibold leading-tight tracking-tight text-white">
            Kasir cepat, stok rapi, laporan{" "}
            <span className="text-brand-400">langsung terlihat.</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-slate-400">
            Satu aplikasi untuk transaksi harian, manajemen produk, QRIS, dan
            analisis penjualan. Dirancang untuk kafe, retail, dan UMKM yang ingin
            naik kelas.
          </p>

          <ul className="mt-10 grid max-w-md gap-4 text-sm text-slate-300">
            {[
              { icon: ReceiptText, text: "Checkout < 10 detik, struk siap cetak" },
              { icon: BarChart3, text: "Laporan omzet, laba, dan produk terlaris" },
              { icon: ShieldCheck, text: "Data terisolasi per toko (multi-tenant)" },
            ].map((item) => (
              <li key={item.text} className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10">
                  <item.icon className="h-4 w-4 text-brand-400" />
                </span>
                {item.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-6 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" /> Dibuat untuk UMKM Indonesia
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-brand-500" /> QRIS ready
          </span>
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 ring-1 ring-brand-100">
              <Store className="h-5 w-5 text-brand-600" />
            </span>
            <span className="text-lg font-semibold tracking-tight">Kasirku</span>
          </div>

          <LoginForm />

          <p className="mt-10 flex items-center justify-center gap-1.5 text-xs text-slate-400">
            <Sparkles className="h-3.5 w-3.5" />
            Demo multi-tenant · data contoh sudah tersedia
          </p>
        </div>
      </section>
    </main>
  );
}
