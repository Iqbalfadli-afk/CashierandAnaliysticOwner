import { PrismaClient, type Product } from "@prisma/client";
import bcrypt from "bcryptjs";
import { zonedToUtc, orderNumberFor, tzDateParts } from "../src/lib/utils";

const prisma = new PrismaClient();

const TZ = "Asia/Jakarta";

// PRNG deterministik supaya data demo konsisten.
let seed = 20261102;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}
function randInt(min: number, max: number) {
  return Math.floor(rand() * (max - min + 1)) + min;
}

async function main() {
  const slug = "kopi-senja";
  await prisma.tenant.deleteMany({ where: { slug } });

  const password = await bcrypt.hash("demo1234", 10);

  const tenant = await prisma.tenant.create({
    data: {
      name: "Kopi Senja",
      slug,
      address: "Jl. Cendana No. 12, Bandung",
      phone: "0812-3456-7890",
      receiptFooter: "Terima kasih! Sampai jumpa lagi ☕",
      taxRate: 1000, // PB1 10%
      serviceRate: 0,
      timezone: TZ,
      plan: "pro",
      planExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365),
      users: {
        create: [
          {
            name: "Rani Pemilik",
            email: "owner@kasirku.id",
            passwordHash: password,
            role: "OWNER",
          },
          {
            name: "Budi Admin",
            email: "admin@kasirku.id",
            passwordHash: password,
            role: "ADMIN",
          },
          {
            name: "Sinta Kasir",
            email: "kasir@kasirku.id",
            passwordHash: password,
            role: "CASHIER",
          },
        ],
      },
    },
  });

  const users = await prisma.user.findMany({ where: { tenantId: tenant.id } });
  const owner = users.find((u) => u.role === "OWNER")!;
  const admin = users.find((u) => u.role === "ADMIN")!;
  const cashier = users.find((u) => u.role === "CASHIER")!;

  const categoryData = [
    { name: "Kopi", emoji: "☕", sortOrder: 1 },
    { name: "Non-Kopi", emoji: "🍵", sortOrder: 2 },
    { name: "Makanan", emoji: "🥐", sortOrder: 3 },
    { name: "Snack", emoji: "🍪", sortOrder: 4 },
  ];

  const categories: Record<string, string> = {};
  for (const c of categoryData) {
    const created = await prisma.category.create({
      data: { ...c, tenantId: tenant.id },
    });
    categories[c.name] = created.id;
  }

  const productData = [
    ["Kopi", "Espresso", "KOP-001", "8990000000011", 18000, 6000, 64, 10, "shot"],
    ["Kopi", "Americano", "KOP-002", "8990000000028", 22000, 7000, 58, 10, "cup"],
    ["Kopi", "Kopi Susu Senja", "KOP-003", "8990000000035", 28000, 9500, 82, 15, "cup"],
    ["Kopi", "Cappuccino", "KOP-004", "8990000000042", 30000, 10000, 47, 10, "cup"],
    ["Kopi", "Caffe Latte", "KOP-005", "8990000000059", 30000, 10000, 51, 10, "cup"],
    ["Kopi", "Vanilla Latte", "KOP-006", "8990000000066", 34000, 12000, 36, 10, "cup"],
    ["Non-Kopi", "Matcha Latte", "NKP-001", "8990000000073", 32000, 13000, 38, 10, "cup"],
    ["Non-Kopi", "Chocolate", "NKP-002", "8990000000080", 30000, 11000, 40, 10, "cup"],
    ["Non-Kopi", "Teh Lemon", "NKP-003", "8990000000097", 20000, 6000, 46, 10, "glass"],
    ["Non-Kopi", "Air Mineral", "NKP-004", "8990000000103", 8000, 3500, 96, 20, "botol"],
    ["Makanan", "Croissant Butter", "MKN-001", "8990000000110", 25000, 12000, 4, 10, "pcs"],
    ["Makanan", "Roti Bakar", "MKN-002", "8990000000127", 22000, 9000, 27, 8, "pcs"],
    ["Makanan", "Nasi Goreng Kampung", "MKN-003", "8990000000134", 35000, 15000, 19, 8, "porsi"],
    ["Snack", "French Fries", "SNK-001", "8990000000141", 25000, 9000, 29, 8, "porsi"],
    ["Snack", "Cookies Chocolate", "SNK-002", "8990000000158", 18000, 7000, 44, 10, "pcs"],
    ["Snack", "Brownies", "SNK-003", "8990000000165", 22000, 9000, 6, 10, "pcs"],
  ] as const;

  const products: Product[] = [];
  for (const [category, name, sku, barcode, price, cost, stock, minStock, unit] of productData) {
    const product = await prisma.product.create({
      data: {
        tenantId: tenant.id,
        categoryId: categories[category],
        name,
        sku,
        barcode,
        price,
        cost,
        stock,
        minStock,
        unit,
      },
    });
    products.push(product);
    await prisma.stockMovement.create({
      data: {
        tenantId: tenant.id,
        productId: product.id,
        userId: owner.id,
        type: "ADJUST",
        qty: stock,
        stockAfter: stock,
        note: "Stok awal (data demo)",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 15),
      },
    });
  }

  const today = new Date();
  const todayParts = tzDateParts(today, TZ);
  const todayUtcMidnight = zonedToUtc(todayParts.year, todayParts.month, todayParts.day, TZ);

  let totalOrders = 0;
  const methods = ["CASH", "QRIS", "QRIS", "CASH", "CARD", "QRIS"] as const;

  for (let dayOffset = 13; dayOffset >= 0; dayOffset--) {
    const dayDate = new Date(todayUtcMidnight.getTime() - dayOffset * 86_400_000);
    const parts = tzDateParts(dayDate, TZ);
    const isWeekend = [0, 6].includes(new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay());
    const ordersToday = isWeekend ? randInt(8, 12) : randInt(5, 9);

    for (let seq = 1; seq <= ordersToday; seq++) {
      const itemCount = randInt(1, 4);
      const chosen = new Map<string, number>();
      for (let i = 0; i < itemCount; i++) {
        const p = pick(products);
        chosen.set(p.id, (chosen.get(p.id) ?? 0) + randInt(1, 2));
      }

      const items = [...chosen.entries()].map(([productId, qty]) => {
        const p = products.find((x) => x.id === productId)!;
        return {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          price: p.price,
          cost: p.cost,
          qty,
          total: p.price * qty,
        };
      });

      const subtotal = items.reduce((sum, i) => sum + i.total, 0);
      const costTotal = items.reduce((sum, i) => sum + i.cost * i.qty, 0);
      const useDiscount = rand() < 0.12;
      const discountAmount = useDiscount ? Math.round((subtotal * 10) / 100) : 0;
      const taxable = subtotal - discountAmount;
      const taxAmount = Math.round((taxable * tenant.taxRate) / 10000);
      const total = taxable + taxAmount;
      const method = pick([...methods]);
      const hour = randInt(8, 20);
      const minute = randInt(0, 59);
      const createdAt = zonedToUtc(parts.year, parts.month, parts.day, TZ, hour, minute);
      const paidAmount =
        method === "CASH"
          ? Math.ceil(total / 5000) * 5000
          : total;

      await prisma.order.create({
        data: {
          tenantId: tenant.id,
          orderNumber: orderNumberFor(dayDate, seq, TZ),
          cashierId: pick([cashier.id, cashier.id, admin.id]),
          subtotal,
          discountType: useDiscount ? "PERCENT" : "NONE",
          discountValue: useDiscount ? 10 : 0,
          discountAmount,
          taxAmount,
          total,
          costTotal,
          paidAmount,
          changeAmount: paidAmount - total,
          paymentMethod: method,
          status: "PAID",
          paidAt: createdAt,
          createdAt,
          updatedAt: createdAt,
          items: { create: items },
          note: seq === 1 && dayOffset === 0 ? "Pesanan contoh hari ini" : null,
        },
      });
      totalOrders++;
    }
  }

  console.log("✅ Seed selesai");
  console.log(`   Tenant : ${tenant.name} (${tenant.slug})`);
  console.log(`   Produk : ${products.length}`);
  console.log(`   Order  : ${totalOrders}`);
  console.log("   Login  : owner@kasirku.id / admin@kasirku.id / kasir@kasirku.id");
  console.log("   Password: demo1234");
  console.log(`   Invoice hari ini: ${orderNumberFor(new Date(), 1, TZ)}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
