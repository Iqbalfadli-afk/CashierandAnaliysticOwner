import { createHash } from "node:crypto";
import QRCode from "qrcode";
import { decryptSecret } from "./crypto";

export type QrisResult = {
  provider: "MIDTRANS" | "DEMO";
  qrString: string;
  qrUrl: string | null;
  providerRef: string | null;
};

type MidtransChargeResponse = {
  status_code?: string;
  status_message?: string;
  transaction_id?: string;
  transaction_status?: string;
  qr_string?: string;
  actions?: Array<{ name: string; url: string }>;
};

export function midtransConfigured(tenant: {
  midtransServerKey: string | null;
  midtransClientKey: string | null;
}) {
  return Boolean(tenant.midtransServerKey && tenant.midtransClientKey);
}

export async function createQrisCharge(input: {
  tenant: {
    id: string;
    midtransServerKey: string | null;
    midtransClientKey: string | null;
    midtransIsProduction: boolean;
  };
  orderId: string;
  total: number;
  customerName?: string;
}): Promise<QrisResult> {
  const { tenant } = input;

  // Mode demo: tanpa kredensial gateway, QR lokal + tombol simulasi lunas.
  if (!midtransConfigured(tenant)) {
    return {
      provider: "DEMO",
      qrString: `DEMO-QRIS|${tenant.id}|${input.orderId}|${input.total}`,
      qrUrl: null,
      providerRef: null,
    };
  }

  const baseUrl = tenant.midtransIsProduction
    ? "https://api.midtrans.com/v2/charge"
    : "https://api.sandbox.midtrans.com/v2/charge";

  const auth = Buffer.from(`${decryptSecret(tenant.midtransServerKey)}:`).toString("base64");
  let response: Response;
  try {
    response = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        payment_type: "qris",
        transaction_details: {
          order_id: input.orderId,
          gross_amount: input.total,
        },
        qris: { acquirer: "gopay" },
        customer_details: input.customerName
          ? { first_name: input.customerName.slice(0, 50) }
          : undefined,
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error("Tidak dapat menghubungi Midtrans. Periksa koneksi internet.");
  }

  const data = (await response.json().catch(() => ({}))) as MidtransChargeResponse;
  const qrString =
    data.qr_string ??
    data.actions?.find((a) => a.name === "generate-qr-code")?.url ??
    null;

  if (!response.ok || !qrString) {
    throw new Error(
      data.status_message
        ? `Midtrans: ${data.status_message}`
        : "Gagal membuat QRIS. Periksa kredensial Midtrans.",
    );
  }

  return {
    provider: "MIDTRANS",
    qrString,
    qrUrl: data.actions?.find((a) => a.name === "generate-qr-code")?.url ?? null,
    providerRef: data.transaction_id ?? null,
  };
}

export async function qrDataUrl(text: string) {
  return QRCode.toDataURL(text, {
    margin: 1,
    width: 420,
    color: { dark: "#0f172a", light: "#ffffff" },
    errorCorrectionLevel: "M",
  });
}

type StatusTenant = {
  midtransServerKey: string | null;
  midtransClientKey: string | null;
  midtransIsProduction: boolean;
};

export async function getMidtransTransactionStatus(input: {
  tenant: StatusTenant;
  orderId: string;
}) {
  if (!midtransConfigured(input.tenant)) return null;
  const base = input.tenant.midtransIsProduction
    ? "https://api.midtrans.com/v2"
    : "https://api.sandbox.midtrans.com/v2";
  const auth = Buffer.from(`${decryptSecret(input.tenant.midtransServerKey)}:`).toString(
    "base64",
  );

  try {
    const response = await fetch(`${base}/${encodeURIComponent(input.orderId)}/status`, {
      headers: { Accept: "application/json", Authorization: `Basic ${auth}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      transaction_status?: string;
      fraud_status?: string;
      transaction_id?: string;
      gross_amount?: string;
      status_code?: string;
    };
    if (!data.transaction_status) return null;
    return {
      transactionStatus: data.transaction_status,
      fraudStatus: data.fraud_status,
      providerRef: data.transaction_id,
      grossAmount: data.gross_amount,
      statusCode: data.status_code,
    };
  } catch {
    return null;
  }
}

export function verifyMidtransSignature(input: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  serverKey: string;
  signatureKey: string;
}) {
  const expected = createHash("sha512")
    .update(`${input.orderId}${input.statusCode}${input.grossAmount}${input.serverKey}`)
    .digest("hex");
  return expected === input.signatureKey;
}

export function mapMidtransStatus(transactionStatus: string, fraudStatus?: string) {
  if (transactionStatus === "settlement") return "PAID" as const;
  if (transactionStatus === "capture") {
    return fraudStatus === "challenge" ? "PENDING" : ("PAID" as const);
  }
  if (["cancel", "deny", "expire", "failure"].includes(transactionStatus)) {
    return "CANCELLED" as const;
  }
  if (transactionStatus === "refund" || transactionStatus === "partial_refund") {
    return "REFUNDED" as const;
  }
  return "PENDING" as const;
}
