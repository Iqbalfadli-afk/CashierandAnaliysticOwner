"use client";

import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { useActionState, useState } from "react";
import { loginAction } from "@/app/actions/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";

const DEMO_ACCOUNTS = [
  { role: "Owner", email: "owner@kasirku.id", desc: "Akses penuh" },
  { role: "Admin", email: "admin@kasirku.id", desc: "Operasional" },
  { role: "Kasir", email: "kasir@kasirku.id", desc: "Hanya POS" },
];

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="w-full max-w-md">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Masuk ke Kasirku</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Masukkan kredensial, atau pilih salah satu akun demo di bawah.
        </p>
      </div>

      <form action={formAction} className="space-y-4">
        {state?.error ? <Alert>{state.error}</Alert> : null}

        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="nama@toko.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Memeriksa…
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" /> Masuk
            </>
          )}
        </Button>
      </form>

      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Akun demo · password <span className="font-mono text-slate-600">demo1234</span>
        </p>
        <div className="mt-3 grid gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email);
                setPassword("demo1234");
              }}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-slate-50"
            >
              <span>
                <span className="font-medium text-slate-700">{acc.role}</span>
                <span className="ml-2 text-xs text-slate-400">{acc.desc}</span>
              </span>
              <span className="font-mono text-xs text-slate-500">{acc.email}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
