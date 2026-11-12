export type PosCategory = {
  id: string;
  name: string;
  emoji: string;
};

export type PosProduct = {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  price: number;
  stock: number;
  minStock: number;
  unit: string;
  categoryId: string | null;
  categoryName: string | null;
  emoji: string;
};

export type CreateOrderResult =
  | {
      ok: true;
      order: {
        id: string;
        orderNumber: string;
        total: number;
        paidAmount: number;
        changeAmount: number;
        paymentMethod: string;
        status: string;
        createdAt: string;
      };
      qrDataUrl: string | null;
      demo: boolean;
    }
  | { ok: false; error: string };
