import type { Metadata } from "next";
import { PosScreen } from "@/components/pos/pos-screen";
import { requireAuth } from "@/lib/auth";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import type { PosCategory, PosProduct } from "@/lib/order-types";

export const metadata: Metadata = { title: "Kasir" };

export default async function PosPage() {
  const { tenant, user } = await requireAuth();

  const [categories, products] = await Promise.all([
    prisma.category.findMany({
      where: { tenantId: tenant.id, active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, emoji: true },
    }),
    prisma.product.findMany({
      where: { tenantId: tenant.id, active: true },
      orderBy: { name: "asc" },
      include: { category: { select: { name: true, emoji: true } } },
    }),
  ]);

  const posProducts: PosProduct[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    barcode: product.barcode,
    price: product.price,
    stock: product.stock,
    minStock: product.minStock,
    unit: product.unit,
    categoryId: product.categoryId,
    categoryName: product.category?.name ?? null,
    emoji: product.category?.emoji ?? "📦",
  }));

  const posCategories: PosCategory[] = categories;

  const todayLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone: tenant.timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <PosScreen
      tenant={{
        name: tenant.name,
        taxRate: tenant.taxRate,
        serviceRate: tenant.serviceRate,
        receiptFooter: tenant.receiptFooter,
      }}
      user={{ name: user.name, roleLabel: ROLE_LABEL[user.role as Role] }}
      role={user.role}
      products={posProducts}
      categories={posCategories}
      todayLabel={todayLabel}
    />
  );
}
