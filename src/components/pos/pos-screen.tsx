"use client";

import {
  ArrowLeftRight,
  Banknote,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Package,
  Plus,
  QrCode,
  ReceiptText,
  ScanBarcode,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  cancelOrderAction,
  createOrderAction,
  markPaidDemoAction,
} from "@/app/actions/orders";
import { logoutAction } from "@/app/actions/auth";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import type { PaymentMethod } from "@/lib/constants";
import type { CreateOrderResult, PosCategory, PosProduct } from "@/lib/order-types";
import { cn, formatIDR } from "@/lib/utils";

type Cart = Record<string, number>;

const PAYMENTS: Array<{
  value: PaymentMethod;
  label: string;
  icon: typeof Banknote;
}> = [
  { value: "CASH", label: "Tunai", icon: Banknote },
  { value: "QRIS", label: "QRIS", icon: QrCode },
  { value: "CARD", label: "Kartu", icon: CreditCard },
  { value: "TRANSFER", label: "Transfer", icon: ArrowLeftRight },
];

export function PosScreen({
  tenant,
  user,
  role,
  products,
  categories,
  todayLabel,
}: {
  tenant: {
    name: string;
    taxRate: number;
    serviceRate: number;
    receiptFooter: string | null;
  };
  user: { name: string; roleLabel: string };
  role: string;
  products: PosProduct[];
  categories: PosCategory[];
  todayLabel: string;
}) {
  const [cart, setCart] = useState<Cart>({});
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [discountType, setDiscountType] = useState<"NONE" | "PERCENT" | "NOMINAL">("NONE");
  const [discountValue, setDiscountValue] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [cashInput, setCashInput] = useState("");
  const [note, setNote] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const [result, setResult] = useState<CreateOrderResult | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [paid, setPaid] = useState(false);
  const [qrError, setQrError] = useState("");

  const lines = useMemo(
    () =>
      products
        .filter((product) => (cart[product.id] ?? 0) > 0)
        .map((product) => ({ product, qty: cart[product.id] })),
    [products, cart],
  );

  const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0);
  const discountAmount =
    discountType === "PERCENT"
      ? Math.round((subtotal * Math.min(100, Math.max(0, Number(discountValue) || 0))) / 100)
      : discountType === "NOMINAL"
        ? Math.min(subtotal, Math.max(0, Number(discountValue) || 0))
        : 0;
  const taxable = subtotal - discountAmount;
  const taxAmount = Math.round((taxable * tenant.taxRate) / 10000);
  const serviceAmount = Math.round((taxable * tenant.serviceRate) / 10000);
  const total = taxable + taxAmount + serviceAmount;
  const cashPaid = Number(cashInput) || 0;
  const paidAmount = paymentMethod === "CASH" ? cashPaid : total;
  const change = paymentMethod === "CASH" ? Math.max(0, paidAmount - total) : 0;
  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryId && product.categoryId !== categoryId) return false;
      if (!query) return true;
      return [product.name, product.sku, product.barcode]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query));
    });
  }, [products, search, categoryId]);

  function addToCart(product: PosProduct) {
    if (product.stock <= 0) return;
    setError("");
    setCart((current) => {
      const next = Math.min(product.stock, (current[product.id] ?? 0) + 1);
      return { ...current, [product.id]: next };
    });
  }

  function changeQty(product: PosProduct, delta: number) {
    setCart((current) => {
      const next = Math.min(product.stock, (current[product.id] ?? 0) + delta);
      const copy = { ...current };
      if (next <= 0) delete copy[product.id];
      else copy[product.id] = next;
      return copy;
    });
  }

  function removeLine(productId: string) {
    setCart((current) => {
      const copy = { ...current };
      delete copy[productId];
      return copy;
    });
  }

  function handleSearchEnter() {
    const query = search.trim().toLowerCase();
    if (!query) return;
    const exact = products.find(
      (p) =>
        p.sku?.toLowerCase() === query ||
        p.barcode?.toLowerCase() === query ||
        p.name.toLowerCase() === query,
    );
    if (exact) {
      addToCart(exact);
      setSearch("");
      return;
    }
    if (filtered.length === 1) {
      addToCart(filtered[0]);
      setSearch("");
    }
  }

  function resetSale() {
    setCart({});
    setSearch("");
    setDiscountType("NONE");
    setDiscountValue("");
    setCashInput("");
    setNote("");
    setCustomerName("");
    setPaymentMethod("CASH");
    setError("");
    setResult(null);
    setSuccessOpen(false);
    setQrOpen(false);
    setPaid(false);
    setQrError("");
  }

  function checkout() {
    setError("");
    if (lines.length === 0) {
      setError("Keranjang masih kosong.");
      return;
    }
    if (paymentMethod === "CASH" && cashPaid < total) {
      setError("Uang diterima kurang dari total tagihan.");
      return;
    }

    startTransition(async () => {
      const response = await createOrderAction({
        items: lines.map((line) => ({ productId: line.product.id, qty: line.qty })),
        discountType,
        discountValue: Number(discountValue) || 0,
        paymentMethod,
        paidAmount: paymentMethod === "CASH" ? cashPaid : total,
        note,
        customerName,
      });

      if (!response.ok) {
        setError(response.error);
        return;
      }

      setResult(response);
      setPaid(response.order.status === "PAID");
      if (response.order.paymentMethod === "QRIS") {
        setQrOpen(true);
        setSuccessOpen(false);
        if (response.order.status === "PAID") {
          setCart({});
          setSuccessOpen(true);
        }
      } else {
        setCart({});
        setSuccessOpen(true);
      }
    });
  }

  async function cancelPending() {
    if (!result?.ok) return;
    const response = await cancelOrderAction(result.order.id);
    if (!response.ok) {
      setQrError(response.error);
      return;
    }
    setQrOpen(false);
    setResult(null);
    setPaid(false);
    setQrError("");
  }

  function simulatePaid() {
    if (!result?.ok) return;
    startTransition(async () => {
      const response = await markPaidDemoAction(result.order.id);
      if (!response.ok) {
        setQrError(response.error);
        return;
      }
      setPaid(true);
      setCart({});
    });
  }

  // Polling status pembayaran QRIS sungguhan.
  useEffect(() => {
    if (!qrOpen || paid || !result?.ok || result.demo) return;
    let stopped = false;
    const orderId = result.order.id;

    const check = async () => {
      try {
        const response = await fetch(`/api/orders/${orderId}/status`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { status?: string };
        if (stopped) return;
        if (data.status === "PAID") {
          setPaid(true);
          setCart({});
        } else if (data.status === "CANCELLED" || data.status === "REFUNDED") {
          setQrError("Pembayaran dibatalkan atau kedaluwarsa.");
        }
      } catch {
        // biarkan polling berikutnya mencoba lagi
      }
    };

    void check();
    const timer = setInterval(check, 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [qrOpen, paid, result]);

  const quickCash = useMemo(() => {
    const values = new Set<number>();
    if (total > 0) {
      values.add(total);
      for (const step of [50000, 100000, 150000, 200000]) {
        if (step >= total) values.add(step);
      }
      values.add(Math.ceil(total / 10000) * 10000);
    }
    return [...values].sort((a, b) => a - b).slice(0, 5);
  }, [total]);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 ring-1 ring-brand-100">
              <Store className="h-4.5 w-4.5 text-brand-600" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{tenant.name}</p>
              <p className="truncate text-[11px] text-slate-500">Kasir · {todayLabel}</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600 ring-1 ring-slate-200 sm:flex">
              <User className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-medium">{user.name}</span>
              <span className="text-slate-400">· {user.roleLabel}</span>
            </div>
            {role !== "CASHIER" ? (
              <Link
                href="/admin"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-medium text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50"
              >
                <ReceiptText className="h-4 w-4" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            ) : null}
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-rose-600"
                title="Keluar"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1600px] gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleSearchEnter();
                  }
                }}
                placeholder="Cari produk, scan barcode, atau ketik SKU…"
                className="h-11 pl-9 pr-20"
              />
              <span className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                <ScanBarcode className="h-3 w-3" /> Enter
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Badge className="bg-white text-slate-600 ring-slate-200">
                {products.length} produk aktif
              </Badge>
            </div>
          </div>

          <div className="scrollbar-thin mt-3 flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryId(null)}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                categoryId === null
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
              )}
            >
              Semua
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setCategoryId(category.id)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                  categoryId === category.id
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
                )}
              >
                <span className="mr-1">{category.emoji}</span>
                {category.name}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <Package className="h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">Produk tidak ditemukan</p>
              <p className="mt-1 text-xs text-slate-500">
                Coba kata kunci lain atau pilih kategori berbeda.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {filtered.map((product) => {
                const inCart = cart[product.id] ?? 0;
                const disabled = product.stock <= 0;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addToCart(product)}
                    disabled={disabled}
                    className={cn(
                      "group relative flex flex-col rounded-xl border bg-white p-3 text-left shadow-sm transition",
                      disabled
                        ? "cursor-not-allowed border-slate-200 opacity-60"
                        : "border-slate-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md",
                      inCart > 0 && "ring-2 ring-brand-500/30",
                    )}
                  >
                    <div className="flex items-start justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-50 text-2xl ring-1 ring-slate-100">
                        {product.emoji}
                      </span>
                      {inCart > 0 ? (
                        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">
                          {inCart}
                        </span>
                      ) : (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset",
                            product.stock <= product.minStock
                              ? "bg-amber-50 text-amber-700 ring-amber-200"
                              : "bg-slate-50 text-slate-500 ring-slate-200",
                          )}
                        >
                          {disabled ? "Habis" : `Stok ${product.stock}`}
                        </span>
                      )}
                    </div>
                    <p className="mt-3 line-clamp-2 text-sm font-medium leading-snug text-slate-800">
                      {product.name}
                    </p>
                    <p className="mt-auto pt-2 text-sm font-semibold text-slate-900">
                      {formatIDR(product.price)}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {product.sku ?? "—"} · per {product.unit}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]">
          <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShoppingCart className="h-4 w-4 text-brand-600" />
                Keranjang
                {itemCount > 0 ? (
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">
                    {itemCount} item
                  </span>
                ) : null}
              </h2>
              {lines.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setCart({})}
                  className="text-xs font-medium text-slate-400 hover:text-rose-600"
                >
                  Kosongkan
                </button>
              ) : null}
            </div>

            <div className="scrollbar-thin min-h-24 flex-1 overflow-y-auto px-4 py-3">
              {lines.length === 0 ? (
                <div className="flex h-full min-h-40 flex-col items-center justify-center text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-50">
                    <ShoppingCart className="h-5 w-5 text-slate-300" />
                  </span>
                  <p className="mt-3 text-sm font-medium text-slate-600">Keranjang kosong</p>
                  <p className="mt-1 max-w-[220px] text-xs text-slate-400">
                    Klik produk atau scan barcode untuk mulai transaksi.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {lines.map(({ product, qty }) => (
                    <div key={product.id} className="flex gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-lg ring-1 ring-slate-100">
                        {product.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {product.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeLine(product.id)}
                            className="shrink-0 rounded p-0.5 text-slate-300 transition hover:text-rose-600"
                            aria-label={`Hapus ${product.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-1 flex items-center justify-between">
                          <div className="flex items-center gap-1 rounded-lg bg-slate-50 p-0.5 ring-1 ring-slate-200">
                            <button
                              type="button"
                              onClick={() => changeQty(product, -1)}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-white hover:shadow-sm"
                              aria-label="Kurangi"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-semibold text-slate-800">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeQty(product, 1)}
                              disabled={qty >= product.stock}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-white hover:shadow-sm disabled:opacity-40"
                              aria-label="Tambah"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-slate-400">
                              {formatIDR(product.price)} × {qty}
                            </p>
                            <p className="text-sm font-semibold text-slate-900">
                              {formatIDR(product.price * qty)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 px-4 py-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Diskon
                  </label>
                  <select
                    value={discountType}
                    onChange={(event) => {
                      setDiscountType(event.target.value as typeof discountType);
                      if (event.target.value === "NONE") setDiscountValue("");
                    }}
                    className="h-8 w-full rounded-md border-0 bg-slate-50 px-2 text-xs text-slate-700 ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500"
                  >
                    <option value="NONE">Tanpa diskon</option>
                    <option value="PERCENT">Persen (%)</option>
                    <option value="NOMINAL">Nominal (Rp)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Nilai
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    disabled={discountType === "NONE"}
                    value={discountValue}
                    onChange={(event) => setDiscountValue(event.target.value)}
                    placeholder="0"
                    className="h-8 w-full rounded-md border-0 bg-slate-50 px-2 text-xs text-slate-700 ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="mt-3 space-y-1 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span className="font-medium text-slate-700">{formatIDR(subtotal)}</span>
                </div>
                {discountAmount > 0 ? (
                  <div className="flex justify-between text-slate-500">
                    <span>Diskon</span>
                    <span className="font-medium text-rose-600">−{formatIDR(discountAmount)}</span>
                  </div>
                ) : null}
                {tenant.taxRate > 0 ? (
                  <div className="flex justify-between text-slate-500">
                    <span>Pajak ({(tenant.taxRate / 100).toLocaleString("id-ID")}%)</span>
                    <span className="font-medium text-slate-700">{formatIDR(taxAmount)}</span>
                  </div>
                ) : null}
                {tenant.serviceRate > 0 ? (
                  <div className="flex justify-between text-slate-500">
                    <span>Service ({(tenant.serviceRate / 100).toLocaleString("id-ID")}%)</span>
                    <span className="font-medium text-slate-700">{formatIDR(serviceAmount)}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2">
                  <span className="text-sm font-medium text-slate-700">Total</span>
                  <span className="text-lg font-bold tracking-tight text-slate-900">
                    {formatIDR(total)}
                  </span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {PAYMENTS.map((payment) => {
                  const Icon = payment.icon;
                  const active = paymentMethod === payment.value;
                  return (
                    <button
                      key={payment.value}
                      type="button"
                      onClick={() => setPaymentMethod(payment.value)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition",
                        active
                          ? "bg-brand-50 text-brand-700 ring-2 ring-brand-500"
                          : "bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {payment.label}
                    </button>
                  );
                })}
              </div>

              {paymentMethod === "CASH" ? (
                <div className="mt-2">
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                      Rp
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={cashInput}
                      onChange={(event) => setCashInput(event.target.value)}
                      placeholder="Uang diterima"
                      className="h-9 w-full rounded-lg border-0 bg-slate-50 pl-7 pr-2 text-sm font-semibold text-slate-800 ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {quickCash.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setCashInput(String(value))}
                        className="rounded-md bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                      >
                        {value === total ? "Uang pas" : formatIDR(value)}
                      </button>
                    ))}
                  </div>
                  {cashPaid > 0 ? (
                    <div className="mt-1.5 flex justify-between text-xs">
                      <span className="text-slate-500">Kembalian</span>
                      <span
                        className={cn(
                          "font-semibold",
                          cashPaid >= total ? "text-emerald-600" : "text-rose-600",
                        )}
                      >
                        {formatIDR(change)}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <input
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  placeholder="Nama pelanggan (opsional)"
                  className="h-8 w-full rounded-md border-0 bg-slate-50 px-2 text-[11px] text-slate-700 ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500"
                />
                <input
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Catatan (opsional)"
                  className="h-8 w-full rounded-md border-0 bg-slate-50 px-2 text-[11px] text-slate-700 ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {error ? (
                <div className="mt-2">
                  <Alert>{error}</Alert>
                </div>
              ) : null}

              <Button
                size="lg"
                className="mt-2 w-full"
                disabled={pending || lines.length === 0}
                onClick={checkout}
              >
                {pending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Memproses…
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" /> Bayar {formatIDR(total)}
                  </>
                )}
              </Button>
            </div>
          </div>
        </aside>
      </main>

      <Modal
        open={successOpen}
        onClose={resetSale}
        title={paid ? "Pembayaran berhasil" : "Transaksi tersimpan"}
        description="Struk siap dicetak atau dikirim ke pelanggan."
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={resetSale}>
              Transaksi baru
            </Button>
            {result?.ok ? (
              <a
                href={`/receipt/${result.order.id}?from=pos`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
              >
                <ReceiptText className="h-4 w-4" /> Cetak struk
              </a>
            ) : null}
          </div>
        }
      >
        {result?.ok ? (
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/60">
              <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            </span>
            <p className="mt-4 text-sm text-slate-500">Total dibayar</p>
            <p className="text-2xl font-bold tracking-tight text-slate-900">
              {formatIDR(result.order.total)}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-500">{result.order.orderNumber}</p>
            {result.order.paymentMethod === "CASH" ? (
              <div className="mx-auto mt-4 flex max-w-xs justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-500">Kembalian</span>
                <span className="font-semibold text-slate-900">
                  {formatIDR(result.order.changeAmount)}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={qrOpen}
        onClose={
          paid
            ? () => {
                setQrOpen(false);
                setSuccessOpen(true);
              }
            : cancelPending
        }
        title={paid ? "QRIS dibayar" : "Pembayaran QRIS"}
        description={
          paid
            ? "Pembayaran berhasil dikonfirmasi."
            : "Minta pelanggan memindai QR di bawah ini."
        }
        footer={
          paid ? (
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setQrOpen(false);
                  setSuccessOpen(true);
                }}
              >
                Lihat ringkasan
              </Button>
              {result?.ok ? (
                <a
                  href={`/receipt/${result.order.id}?from=pos`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
                >
                  <ReceiptText className="h-4 w-4" /> Cetak struk
                </a>
              ) : null}
            </div>
          ) : (
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={cancelPending}>
                Batalkan
              </Button>
              {result?.ok && result.demo ? (
                <Button className="flex-1" onClick={simulatePaid} disabled={pending}>
                  Simulasikan lunas
                </Button>
              ) : null}
            </div>
          )
        }
      >
        {result?.ok ? (
          <div className="text-center">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <span className="font-mono text-xs text-slate-500">{result.order.orderNumber}</span>
              <span className="font-semibold text-slate-900">{formatIDR(result.order.total)}</span>
            </div>

            {paid ? (
              <div className="py-8">
                <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  Pembayaran diterima
                </p>
              </div>
            ) : result.qrDataUrl ? (
              <div className="mt-4">
                <div className="mx-auto w-fit rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={result.qrDataUrl}
                    alt="QRIS pembayaran"
                    className="h-56 w-56"
                  />
                </div>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Menunggu pembayaran…
                </p>
                {result.demo ? (
                  <div className="mx-auto mt-3 max-w-sm">
                    <Alert tone="info">
                      <strong>Mode demo.</strong> Kredensial Midtrans belum diisi, jadi QR
                      ini hanya simulasi. Gunakan tombol “Simulasikan lunas” untuk
                      menyelesaikan transaksi.
                    </Alert>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="py-8 text-sm text-slate-500">QR tidak tersedia.</p>
            )}

            {qrError ? (
              <div className="mt-3">
                <Alert>{qrError}</Alert>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
