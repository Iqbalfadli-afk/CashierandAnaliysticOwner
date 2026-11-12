"use client";

import { CheckCircle2, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { useActionState, useState } from "react";
import {
  changeRoleAction,
  createUserAction,
  resetPasswordAction,
} from "@/app/actions/users";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";

const ROLES = [
  { value: "CASHIER", label: "Kasir — hanya akses layar POS" },
  { value: "ADMIN", label: "Admin — dashboard, produk, laporan" },
  { value: "OWNER", label: "Owner — akses penuh termasuk pengaturan" },
];

export function AddUserButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" /> Tambah pengguna
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Tambah pengguna"
        description="Akun baru langsung bisa login memakai email dan password ini."
        size="md"
      >
        <AddUserForm onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function AddUserForm({ onClose }: { onClose: () => void }) {
  const [state, formAction] = useActionState(createUserAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? <Alert>{state.error}</Alert> : null}
      {state?.ok ? <Alert tone="success">{state.message}</Alert> : null}

      <Field label="Nama lengkap" htmlFor="new-name">
        <Input
          id="new-name"
          name="name"
          placeholder="Contoh: Sinta Kasir"
          autoComplete="name"
          required
        />
      </Field>

      <Field
        label="Email"
        htmlFor="new-email"
        hint="Email dipakai untuk login dan harus unik di seluruh platform."
      >
        <Input
          id="new-email"
          name="email"
          type="email"
          placeholder="nama@toko.id"
          autoComplete="email"
          required
        />
      </Field>

      <Field
        label="Password awal"
        htmlFor="new-password"
        hint="Minimal 6 karakter. Minta pengguna menggantinya setelah login pertama."
      >
        <Input
          id="new-password"
          name="password"
          type="password"
          minLength={6}
          maxLength={100}
          autoComplete="new-password"
          required
        />
      </Field>

      <Field label="Role" htmlFor="new-role" hint="Role menentukan menu dan aksi yang tersedia.">
        <Select id="new-role" name="role" defaultValue="CASHIER">
          {ROLES.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </Select>
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
        {state?.ok ? (
          <Button type="button" onClick={onClose}>
            <CheckCircle2 className="h-4 w-4" /> Selesai
          </Button>
        ) : (
          <>
            <Button type="button" variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <SubmitButton pendingText="Menyimpan…">
              <UserPlus className="h-4 w-4" /> Tambah pengguna
            </SubmitButton>
          </>
        )}
      </div>
    </form>
  );
}

export function ResetPasswordButton({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      >
        <KeyRound className="h-3.5 w-3.5" /> Reset
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Reset password"
        description={`Buat password baru untuk ${userName}.`}
        size="sm"
      >
        <ResetPasswordForm userId={userId} userName={userName} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function ResetPasswordForm({
  userId,
  userName,
  onClose,
}: {
  userId: string;
  userName: string;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState(resetPasswordAction, null);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="userId" value={userId} />
      {state?.error ? <Alert>{state.error}</Alert> : null}
      {state?.ok ? <Alert tone="success">{state.message}</Alert> : null}

      <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800 ring-1 ring-inset ring-amber-200">
        Sampaikan password baru secara aman. Sesi login yang sedang aktif tidak
        otomatis berakhir, tetapi password lama tidak bisa dipakai lagi.
      </div>

      <Field
        label="Password baru"
        htmlFor={`password-${userId}`}
        hint="Minimal 6 karakter."
      >
        <Input
          id={`password-${userId}`}
          name="password"
          type="password"
          minLength={6}
          maxLength={100}
          autoComplete="new-password"
          placeholder={`Password baru untuk ${userName}`}
          required
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
        {state?.ok ? (
          <Button type="button" onClick={onClose}>
            <CheckCircle2 className="h-4 w-4" /> Selesai
          </Button>
        ) : (
          <>
            <Button type="button" variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <SubmitButton pendingText="Menyimpan…">
              <ShieldCheck className="h-4 w-4" /> Simpan password
            </SubmitButton>
          </>
        )}
      </div>
    </form>
  );
}

export function RoleSelect({
  userId,
  role,
  disabled,
}: {
  userId: string;
  role: string;
  disabled: boolean;
}) {
  return (
    <form action={changeRoleAction}>
      <input type="hidden" name="id" value={userId} />
      <Select
        name="role"
        defaultValue={role}
        disabled={disabled}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
        className="h-8 w-28 pl-2 pr-7 text-xs font-medium"
        aria-label="Ubah role pengguna"
      >
        <option value="OWNER">Owner</option>
        <option value="ADMIN">Admin</option>
        <option value="CASHIER">Kasir</option>
      </Select>
    </form>
  );
}
