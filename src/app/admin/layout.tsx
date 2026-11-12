import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireStaff } from "@/lib/auth";
import type { Role } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Admin",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, tenant } = await requireStaff();

  return (
    <AdminShell
      user={{
        name: user.name,
        email: user.email,
        role: user.role as Role,
      }}
      tenantName={tenant.name}
      plan={tenant.plan}
    >
      {children}
    </AdminShell>
  );
}
