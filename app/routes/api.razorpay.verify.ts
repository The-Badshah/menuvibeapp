import type { Route } from "./+types/api.razorpay.verify";

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const cfContext = context as { cloudflare?: { env?: Record<string, any> } };
  const env = cfContext?.cloudflare?.env || {};
  const keySecret = env.RAZORPAY_KEY_SECRET;
  const kv = env.AEO_KV || env.MENU_KV;

  if (!keySecret) {
    return Response.json(
      { error: "RAZORPAY_KEY_SECRET missing on server." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      orderSummary?: Record<string, any>;
    };

    const orderId = String(body.razorpay_order_id || "");
    const paymentId = String(body.razorpay_payment_id || "");
    const signature = String(body.razorpay_signature || "");

    if (!orderId || !paymentId || !signature) {
      return Response.json(
        { verified: false, error: "Payment verification fields missing." },
        { status: 400 }
      );
    }

    const expectedHex = await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`);
    if (expectedHex !== signature) {
      return Response.json(
        { verified: false, error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const verifiedRecord = {
      status: "PAID",
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      verifiedAt: new Date().toISOString(),
      ...(body.orderSummary || {}),
    };

    if (kv && typeof kv.put === "function") {
      await kv.put(`paid_order:${paymentId}`, JSON.stringify(verifiedRecord));
    }

    return Response.json({
      verified: true,
      paymentId,
      orderId,
      status: "PAID",
    });
  } catch (err: any) {
    return Response.json(
      { verified: false, error: err?.message || "Verification failed." },
      { status: 500 }
    );
  }
}
