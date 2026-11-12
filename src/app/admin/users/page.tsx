import { KeyRound, ShieldCheck, UserCheck, UserX, Users } from "lucide-react";
import type { Metadata } from "next";
import { toggleUserAction } from "@/app/actions/users";
import {
  AddUserButton,
  ResetPasswordButton,
  RoleSelect,
} from "@/components/admin/user-management";
import { Badge } from "@/components/ui/badge";
import { requireOwner } from "@/lib/auth";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Pengguna" };

const AVATAR_STYLE: Record<Role, string> = {
  OWNER: "bg-brand-100 text-brand-700 ring-brand-200",
  ADMIN: "bg-sky-100 text-sky-700 ring-sky-200",
  CASHIER: "bg-emerald-100 text-emerald-700 ring-emerald-200",
};

export default async function UsersPage() {
  const { tenant, user: currentUser } = await requireOwner();

  const users = await prisma.user.findMany({
    where: { tenantId: tenant.id },
    orderBy: [{ createdAt: "asc" }],
    include: { _count: { select: { orders: true } } },
  });

  const activeCount = users.filter((user) => user.active).length;
  const ownerCount = users.filter(
    (user) => user.role === "OWNER" && user.active,
  ).length;

  const stats = [
    {
      label: "Total pengguna",
      value: users.length,
      hint: "Termasuk akun nonaktif",
      icon: Users,
      style: "bg-slate-100 text-slate-600 ring-slate-200",
    },
    {
      label: "Akun aktif",
      value: activeCount,
      hint: "Bisa login sekarang",
      icon: UserCheck,
      style: "bg-emerald-50 text-emerald-600 ring-emerald-200",
    },
    {
      label: "Owner aktif",
      value: ownerCount,
      hint: "Minimal satu harus tersisa",
      icon: ShieldCheck,
      style: "bg-brand-50 text-brand-600 ring-brand-200",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-brand-600">Akses & keamanan</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Pengguna
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola akun yang bisa masuk ke toko {tenant.name}. Hanya owner yang
            dapat menambah pengguna dan mengubah role.
          </p>
        </div>
        <AddUserButton />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ring-1 ring-inset ${stat.style}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                {stat.value}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{stat.hint}</p>
            </div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Daftar akun</h2>
            <p className="text-xs text-slate-500">
              Perubahan role dan status langsung berlaku pada permintaan berikutnya.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
            <KeyRound className="h-3.5 w-3.5" /> Login via email
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Pengguna</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Transaksi</th>
                <th className="px-4 py-3">Login terakhir</th>
                <th className="px-4 py-3">Bergabung</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => {
                const isSelf = user.id === currentUser.id;
                const role = user.role as Role;

                return (
                  <tr key={user.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1 ring-inset ${AVATAR_STYLE[role] ?? "bg-slate-100 text-slate-600 ring-slate-200"}`}
                        >
                          {user.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-medium text-slate-800">
                            {user.name}
                            {isSelf ? (
                              <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700 ring-1 ring-inset ring-brand-100">
                                Anda
                              </span>
                            ) : null}
                          </p>
                          <p className="truncate text-xs text-slate-400">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {isSelf ? (
                        <Badge className="bg-brand-50 text-brand-700 ring-brand-100">
                          {ROLE_LABEL[role]}
                        </Badge>
                      ) : (
                        <RoleSelect userId={user.id} role={user.role} disabled={false} />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        className={
                          user.active
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-100 text-slate-500 ring-slate-200"
                        }
                      >
                        {user.active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {user._count.orders}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {user.lastLoginAt
                        ? formatDateTime(user.lastLoginAt, tenant.timezone)
                        : "Belum pernah"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(user.createdAt, tenant.timezone)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <ResetPasswordButton
                          userId={user.id}
                          userName={user.name}
                        />
                        {isSelf ? (
                          <span className="px-2 py-1.5 text-xs text-slate-300">—</span>
                        ) : (
                          <form action={toggleUserAction}>
                            <input type="hidden" name="id" value={user.id} />
                            <button
                              type="submit"
                              className={
                                user.active
                                  ? "inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                                  : "inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                              }
                            >
                              {user.active ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" /> Nonaktifkan
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" /> Aktifkan
                                </>
                              )}
                            </button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-500 shadow-sm">
        <p className="flex items-center gap-1.5 font-medium text-slate-700">
          <ShieldCheck className="h-4 w-4 text-brand-600" /> Catatan keamanan
        </p>
        <ul className="mt-2 space-y-1">
          <li>
            • Nonaktifkan akun yang tidak lagi bertugas. Status aktif diperiksa
            ulang ke database pada setiap permintaan sehingga sesi lama langsung
            ditolak.
          </li>
          <li>
            • Sistem mencegah menonaktifkan atau menurunkan role owner terakhir
            agar toko tidak terkunci.
          </li>
          <li>
            • Semua aksi tambah, ubah role, nonaktif, dan reset password dicatat di
            audit log.
          </li>
        </ul>
      </div>
    </div>
  );
}
