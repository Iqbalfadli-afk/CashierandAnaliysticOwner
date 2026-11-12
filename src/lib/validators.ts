import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3, "Email wajib diisi."),
  password: z.string().min(6, "Password minimal 6 karakter."),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, "Nama produk wajib diisi.").max(120),
  sku: z.string().trim().max(60).optional().or(z.literal("")),
  barcode: z.string().trim().max(60).optional().or(z.literal("")),
  categoryId: z.string().trim().optional().or(z.literal("")),
  price: z.coerce.number().int("Harga harus bilangan bulat.").min(0).max(1_000_000_000),
  cost: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
  stock: z.coerce.number().int().min(0).max(1_000_000).default(0),
  minStock: z.coerce.number().int().min(0).max(1_000_000).default(5),
  unit: z.string().trim().min(1).max(20).default("pcs"),
  active: z.boolean().default(true),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi.").max(60),
  emoji: z.string().trim().max(8).default("📦"),
});

export const stockAdjustSchema = z.object({
  productId: z.string().min(1),
  mode: z.enum(["IN", "OUT", "SET"]),
  qty: z.coerce.number().int().min(1, "Jumlah minimal 1.").max(1_000_000),
  note: z.string().trim().max(200).optional().or(z.literal("")),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(1, "Nama toko wajib diisi.").max(100),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  receiptFooter: z.string().trim().max(250).optional().or(z.literal("")),
  taxRate: z.coerce.number().int().min(0).max(10000),
  serviceRate: z.coerce.number().int().min(0).max(10000),
  timezone: z.string().trim().min(1).max(60),
  midtransServerKey: z.string().trim().max(300).optional().or(z.literal("")),
  midtransClientKey: z.string().trim().max(300).optional().or(z.literal("")),
  midtransIsProduction: z.boolean().default(false),
});

export const userSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(100),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Email wajib diisi.")
    .max(150)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter.").max(100),
  role: z.enum(["OWNER", "ADMIN", "CASHIER"]),
});

export const passwordSchema = z.object({
  userId: z.string().min(1),
  password: z.string().min(6, "Password minimal 6 karakter.").max(100),
});

export const refundSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().max(200).optional().or(z.literal("")),
});

export const orderInputSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().min(1).max(999),
      }),
    )
    .min(1, "Keranjang masih kosong."),
  discountType: z.enum(["NONE", "PERCENT", "NOMINAL"]).default("NONE"),
  discountValue: z.number().int().min(0).max(1_000_000_000).default(0),
  paymentMethod: z.enum(["CASH", "QRIS", "CARD", "TRANSFER"]),
  paidAmount: z.number().int().min(0).max(1_000_000_000).default(0),
  note: z.string().trim().max(250).optional().default(""),
  customerName: z.string().trim().max(100).optional().default(""),
});

export type OrderInput = z.infer<typeof orderInputSchema>;
