import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Kasirku — POS & Admin",
    template: "%s · Kasirku",
  },
  description:
    "Aplikasi kasir (POS) dan admin multi-outlet untuk UMKM: transaksi, stok, laporan, dan QRIS.",
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
