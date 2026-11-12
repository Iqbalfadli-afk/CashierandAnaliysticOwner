# Kasirku — POS SaaS multi-tenant

Aplikasi kasir (POS) berbasis web untuk kafe, retail, dan UMKM Indonesia. Satu
instalasi melayani banyak toko (tenant) dengan data yang terisolasi, lengkap
dengan halaman admin, stok, laporan, dan pembayaran QRIS.

Dokumen analisis fitur, perbandingan framework, roadmap, dan model harga ada di
[`../ANALISIS-POS-KOMERSIAL.md`](../ANALISIS-POS-KOMERSIAL.md).

## Fitur

- **Kasir (POS)** — katalog + pencarian/SKU, keranjang, diskon persen/nominal,
  pajak & service charge, pembayaran tunai/QRIS/kartu/transfer, hitung kembalian,
  struk 80 mm siap cetak.
- **QRIS** — Midtrans Core API (`/v2/charge`). Tanpa kredensial gateway, aplikasi
  otomatis memakai **mode demo**: QR lokal + tombol simulasi lunas. Status
  pembayaran dipantau lewat polling 3 detik dan fallback ke status API Midtrans.
- **Stok** — penyesuaian masuk/keluar/set, riwayat pergerakan, peringatan stok
  menipis, pengurangan otomatis saat transaksi dan pengembalian saat refund.
- **Laporan** — omzet, laba kotor, jumlah transaksi, tren harian, metode
  pembayaran, produk terlaris, ekspor CSV.
- **Transaksi** — filter status/metode/tanggal, detail, konfirmasi lunas manual,
  refund dengan pengembalian stok.
- **Admin** — dashboard, produk & kategori, pengguna, audit log, pengaturan toko.
- **Multi-tenant** — semua data memiliki `tenantId`; email login unik global.
- **Keamanan** — JWT HS256 di cookie httpOnly, password bcrypt, role
  OWNER/ADMIN/CASHIER, rate limit login, kredensial gateway dienkripsi
  AES-256-GCM.

## Stack

| Lapisan | Teknologi |
| --- | --- |
| Framework | Next.js 16.4.4 (App Router, Server Actions, Proxy) |
| Bahasa | TypeScript |
| UI | Tailwind CSS v4, Lucide, Recharts |
| Database | Prisma 6 + SQLite (dev) / PostgreSQL (produksi) |
| Auth | `jose` (JWT HS256), `bcryptjs` |
| Pembayaran | Midtrans Core API (QRIS) + mode demo |
| QR | `qrcode` |

## Menjalankan

Prasyarat: Node.js 20+ dan npm.

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run db:push             # buat skema database
npm run db:seed             # isi data demo
npm run dev
```

Buka <http://localhost:3000>.

### Akun demo

| Role | Email | Password | Akses |
| --- | --- | --- | --- |
| Owner | `owner@kasirku.id` | `demo1234` | Semua menu |
| Admin | `admin@kasirku.id` | `demo1234` | Dashboard, POS, produk, stok, transaksi, laporan |
| Kasir | `kasir@kasirku.id` | `demo1234` | Hanya POS |

Data demo: tenant **Kopi Senja**, 16 produk, dan 119 transaksi selama 14 hari
terakhir.

### Perintah

```bash
npm run dev        # development
npm run build      # build produksi
npm run start      # jalankan hasil build
npm run lint       # ESLint
npm run db:push    # sinkronkan schema.prisma ke database
npm run db:seed    # isi ulang data demo
npm run db:reset   # hapus semua data + seed ulang
npm run db:studio  # Prisma Studio
```

> `db:reset` bersifat destruktif. Hentikan `npm run dev` dulu di Windows agar
> Prisma dapat mengganti query engine tanpa error `EPERM`.

## Konfigurasi environment

`.env`:

```env
DATABASE_URL="file:./dev.db"
AUTH_SECRET="string-acak-minimal-32-karakter"

# Opsional, dipakai untuk URL webhook saat development
NEXT_PUBLIC_APP_URL="https://xxxx.ngrok-free.app"
```

- `AUTH_SECRET` menandatangani sesi dan menurunkan kunci enkripsi kredensial
  Midtrans. Ganti di produksi; jika berubah, kredensial gateway harus dimasukkan
  ulang.
- Buat secret acak:
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

## Struktur penting

```
prisma/
  schema.prisma        # skema multi-tenant
  seed.ts              # data demo deterministik

src/
  app/
    pos/               # layar kasir
    admin/             # dashboard, produk, stok, orders, laporan, settings, users
    actions/           # server actions (auth, produk, order, user, settings)
    api/
      orders/[id]/status/   # polling status QRIS
      webhooks/midtrans/    # notifikasi pembayaran
      reports/export/       # ekspor CSV
    receipt/[id]/      # struk cetak
  components/          # UI admin, POS, dan komponen dasar
  lib/
    orders.ts          # transaksi, stok, refund (atomik)
    payments.ts        # Midtrans charge/status/signature + QR
    auth.ts            # sesi, role, audit log
    crypto.ts          # AES-256-GCM untuk kredensial
  proxy.ts             # proteksi route (pengganti middleware Next 16)
```

## Alur QRIS

1. Kasir memilih QRIS. `createOrder` menyimpan order `PENDING` dan memanggil
   Midtrans bila kredensial tenant tersedia.
2. QR ditampilkan ke pelanggan. Kasir memantau status via
   `GET /api/orders/:id/status` setiap 3 detik.
3. Pembayaran dikonfirmasi oleh:
   - webhook `POST /api/webhooks/midtrans` (utama), atau
   - fallback status API Midtrans bila webhook belum terpasang.
4. Mode demo melewati gateway: QR berisi string lokal dan kasir dapat menekan
   **Simulasikan lunas** untuk menguji alur tanpa akun Midtrans.

### Mengaktifkan Midtrans

1. Login sebagai owner → **Pengaturan → Pembayaran QRIS**.
2. Isi Server Key dan Client Key (sandbox diawali `SB-Mid-...`). Biarkan opsi
   produksi tidak dicentang untuk sandbox.
3. Daftarkan URL webhook di dashboard Midtrans → **Settings → Payment
   Notification URL**:
   `https://domain-anda.com/api/webhooks/midtrans`
4. Untuk development, gunakan tunnel HTTPS (ngrok/Cloudflare Tunnel) dan isi
   `NEXT_PUBLIC_APP_URL` agar URL yang ditampilkan benar.

Webhook memverifikasi `signature_key` (SHA-512 dari
`order_id + status_code + gross_amount + server_key`), mencocokkan nominal
dengan total order, lalu menandai lunas/batal/refund secara idempoten.

## Matriks akses role

| Area | Owner | Admin | Kasir |
| --- | --- | --- | --- |
| POS / kasir | ✅ | ✅ | ✅ |
| Dashboard, produk, stok, transaksi, laporan | ✅ | ✅ | ❌ |
| Pengaturan toko & pengguna | ✅ | ❌ | ❌ |
| Ekspor CSV laporan | ✅ | ✅ | ❌ |
| Struk | Semua struk tenant | Semua struk tenant | Hanya struk miliknya |

Pembatasan diterapkan berlapis: menu sidebar, `requireOwner`/`requireStaff`,
`proxy.ts`, pemeriksaan role di route API, dan validasi kepemilikan order pada
halaman struk.

## Keamanan & batasan

- Semua query data menyertakan `tenantId`; halaman admin memakai `requireStaff`
  dan halaman owner memakai `requireOwner`.
- `proxy.ts` hanya melindungi halaman. **Route API wajib memeriksa `getAuth()`
  sendiri** — sudah diterapkan pada status order dan ekspor CSV.
- Status `active` pengguna diperiksa ulang ke database pada setiap permintaan,
  sehingga menonaktifkan akun langsung membatalkan aksesnya.
- Rate limit login disimpan di memori per instance. Untuk produksi
  multi-instance, pindahkan ke Redis/Upstash.
- SQLite **tidak untuk produksi** (koneksi tulis terbatas, tidak cocok untuk
  deployment serverless).
- Audit log mencatat login, transaksi, refund, perubahan produk/stok, dan aksi
  pengguna.

## Migrasi SQLite → PostgreSQL

1. Ubah `prisma/schema.prisma`:

   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```

2. Set `DATABASE_URL` ke PostgreSQL, misalnya:
   `postgresql://user:pass@host:5432/kasirku?schema=public&sslmode=require`.
3. Buat migrasi dan terapkan:

   ```bash
   npx prisma migrate dev --name init   # development
   npx prisma migrate deploy            # CI/produksi
   ```

4. Seed opsional: `npm run db:seed`.
5. Perhatikan perbedaan pencarian: `contains` di PostgreSQL bersifat
   case-sensitive. Tambahkan `mode: "insensitive"` pada filter yang perlu
   pencarian tanpa beda huruf besar/kecil.

## Deployment produksi (ringkas)

- Gunakan PostgreSQL terkelola (Neon, Supabase, RDS) dan simpan `DATABASE_URL`
  serta `AUTH_SECRET` di secret manager platform.
- Jalankan `prisma migrate deploy` pada tahap build/release, bukan `db push`.
- Set `NEXT_PUBLIC_APP_URL` ke domain HTTPS final, lalu daftarkan webhook
  Midtrans.
- Pasang backup harian, monitoring error, dan log terpusat.
- Ganti rate limiter in-memory dan pertimbangkan WAF/rate limit di edge.

## Lisensi

Kode ini dibuat untuk kebutuhan demo/komersial. Tinjau kembali kebijakan lisensi
dan kepatuhan pembayaran (Midtrans, PJP, perlindungan data pribadi) sebelum
digunakan untuk transaksi nyata.
