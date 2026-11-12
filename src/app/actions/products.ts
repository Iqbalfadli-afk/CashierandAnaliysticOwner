"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { logAudit, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/request";
import { categorySchema, productSchema, stockAdjustSchema } from "@/lib/validators";

function firstError(error: { issues: Array<{ message: string }> }) {
  return error.issues[0]?.message ?? "Data tidak valid.";
}

export async function saveProductAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireAuth();
  if (auth.user.role === "CASHIER") return { error: "Akses ditolak." };

  const id = String(formData.get("id") ?? "");
  const parsed = productSchema.safeParse({
    name: formData.get("name"),
    sku: formData.get("sku"),
    barcode: formData.get("barcode"),
    categoryId: formData.get("categoryId"),
    price: formData.get("price"),
    cost: formData.get("cost"),
    stock: formData.get("stock"),
    minStock: formData.get("minStock"),
    unit: formData.get("unit"),
    active: formData.get("active") === "on",
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const data = parsed.data;

  if (data.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: data.categoryId, tenantId: auth.tenant.id },
      select: { id: true },
    });
    if (!category) return { error: "Kategori tidak ditemukan." };
  }

  const payload = {
    name: data.name,
    sku: data.sku?.trim() || null,
    barcode: data.barcode?.trim() || null,
    categoryId: data.categoryId || null,
    price: data.price,
    cost: data.cost,
    stock: data.stock,
    minStock: data.minStock,
    unit: data.unit,
    active: data.active,
  };

  try {
    if (!id) {
      await prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: { ...payload, tenantId: auth.tenant.id },
        });
        if (product.stock !== 0) {
          await tx.stockMovement.create({
            data: {
              tenantId: auth.tenant.id,
              productId: product.id,
              userId: auth.user.id,
              type: "ADJUST",
              qty: product.stock,
              stockAfter: product.stock,
              note: "Stok awal produk",
            },
          });
        }
      });
      await logAudit({
        tenantId: auth.tenant.id,
        userId: auth.user.id,
        action: "PRODUCT_CREATE",
        detail: `${data.name} (${data.sku || "tanpa SKU"})`,
        ip: await getClientIp(),
      });
    } else {
      const existing = await prisma.product.findFirst({
        where: { id, tenantId: auth.tenant.id },
      });
      if (!existing) return { error: "Produk tidak ditemukan." };
      const delta = data.stock - existing.stock;

      await prisma.$transaction(async (tx) => {
        await tx.product.update({ where: { id: existing.id }, data: payload });
        if (delta !== 0) {
          await tx.stockMovement.create({
            data: {
              tenantId: auth.tenant.id,
              productId: existing.id,
              userId: auth.user.id,
              type: "ADJUST",
              qty: delta,
              stockAfter: data.stock,
              note: "Penyesuaian stok dari form produk",
            },
          });
        }
      });
      await logAudit({
        tenantId: auth.tenant.id,
        userId: auth.user.id,
        action: "PRODUCT_UPDATE",
        detail: `${data.name} (${data.sku || "tanpa SKU"})`,
        ip: await getClientIp(),
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "SKU atau barcode sudah dipakai produk lain." };
    }
    throw error;
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/stock");
  revalidatePath("/admin");
  revalidatePath("/pos");
  redirect("/admin/products?saved=1");
}

export async function toggleProductAction(formData: FormData) {
  const auth = await requireAuth();
  if (auth.user.role === "CASHIER") return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const product = await prisma.product.findFirst({
    where: { id, tenantId: auth.tenant.id },
  });
  if (!product) return;

  await prisma.product.update({
    where: { id: product.id },
    data: { active: !product.active },
  });
  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "PRODUCT_TOGGLE",
    detail: `${product.name} → ${product.active ? "nonaktif" : "aktif"}`,
    ip: await getClientIp(),
  });
  revalidatePath("/admin/products");
  revalidatePath("/pos");
}

export async function adjustStockAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireAuth();
  if (auth.user.role === "CASHIER") return { error: "Akses ditolak." };

  const parsed = stockAdjustSchema.safeParse({
    productId: formData.get("productId"),
    mode: formData.get("mode"),
    qty: formData.get("qty"),
    note: formData.get("note"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { productId, mode, qty, note } = parsed.data;

  const product = await prisma.product.findFirst({
    where: { id: productId, tenantId: auth.tenant.id },
  });
  if (!product) return { error: "Produk tidak ditemukan." };

  const newStock =
    mode === "IN" ? product.stock + qty : mode === "OUT" ? product.stock - qty : qty;
  if (newStock < 0) return { error: `Stok tidak boleh negatif (stok saat ini ${product.stock}).` };
  const delta = newStock - product.stock;

  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id: product.id }, data: { stock: newStock } });
    await tx.stockMovement.create({
      data: {
        tenantId: auth.tenant.id,
        productId: product.id,
        userId: auth.user.id,
        type: mode === "SET" ? "ADJUST" : mode,
        qty: delta,
        stockAfter: newStock,
        note: note || (mode === "SET" ? "Stok opname" : "Penyesuaian manual"),
      },
    });
  });

  await logAudit({
    tenantId: auth.tenant.id,
    userId: auth.user.id,
    action: "STOCK_ADJUST",
    detail: `${product.name}: ${product.stock} → ${newStock} (${mode})`,
    ip: await getClientIp(),
  });
  revalidatePath("/admin/stock");
  revalidatePath("/admin/products");
  revalidatePath("/admin");
  revalidatePath("/pos");
  return { ok: true, message: `Stok ${product.name} diperbarui menjadi ${newStock}.` };
}

export async function createCategoryAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireAuth();
  if (auth.user.role === "CASHIER") return { error: "Akses ditolak." };

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    emoji: formData.get("emoji") || "📦",
  });
  if (!parsed.success) return { error: firstError(parsed.error) };

  try {
    await prisma.category.create({
      data: {
        tenantId: auth.tenant.id,
        name: parsed.data.name,
        emoji: parsed.data.emoji,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Nama kategori sudah ada." };
    }
    throw error;
  }

  revalidatePath("/admin/products");
  revalidatePath("/pos");
  return { ok: true, message: "Kategori ditambahkan." };
}
