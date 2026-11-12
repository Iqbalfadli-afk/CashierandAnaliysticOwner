export type Role = "OWNER" | "ADMIN" | "CASHIER";

export const SESSION_COOKIE = "kasirku_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  CASHIER: "Kasir",
};

export const PAYMENT_LABEL: Record<string, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  CARD: "Kartu",
  TRANSFER: "Transfer",
};

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "Menunggu",
  PAID: "Lunas",
  REFUNDED: "Refund",
  CANCELLED: "Batal",
};

export const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  REFUNDED: "bg-slate-100 text-slate-600 ring-slate-200",
  CANCELLED: "bg-rose-50 text-rose-700 ring-rose-200",
};

export const PAYMENT_METHODS = ["CASH", "QRIS", "CARD", "TRANSFER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
