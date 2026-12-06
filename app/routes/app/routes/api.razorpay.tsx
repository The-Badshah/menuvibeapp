export async function action({ request, context }: any) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const cfContext = context as { cloudflare?: { env?: Record<string, any> } };
  const env = cfContext?.cloudflare?.env || {};
  const keyId = env.RAZORPAY_KEY_ID;
  const keySecret = env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return Response.json(
      { error: "Razorpay keys are not configured on server." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      intent?: "create-order" | "verify-payment";
      amountInRupees?: number;
      slug?: string;
      customerName?: string;
      customerPhone?: string;
      orderMode?: string;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      orderSummary?: Record<string, any>;
    };

    if (body.intent === "verify-payment") {
      const orderId = String(body.razorpay_order_id || "");
      const paymentId = String(body.razorpay_payment_id || "");
      const signature = String(body.razorpay_signature || "");

      if (!orderId || !paymentId || !signature) {
        return Response.json(
          { verified: false, error: "Payment verification fields missing." },
          { status: 400 }
        );
      }

      const enc = new TextEncoder();
      const cryptoKey = await crypto.subtle.importKey(
        "raw",
        enc.encode(keySecret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sigBuffer = await crypto.subtle.sign(
        "HMAC",
        cryptoKey,
        enc.encode(`${orderId}|${paymentId}`)
      );
      const expectedHex = Array.from(new Uint8Array(sigBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      if (expectedHex !== signature) {
        return Response.json(
          { verified: false, error: "Payment signature verification failed." },
          { status: 400 }
        );
      }

      const kv = env.AEO_KV || env.MENU_KV;
      if (kv && typeof kv.put === "function") {
        await kv.put(
          `paid_order:${paymentId}`,
          JSON.stringify({
            status: "PAID",
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentId,
            verifiedAt: new Date().toISOString(),
            ...(body.orderSummary || {}),
          })
        );
      }

      return Response.json({
        verified: true,
        paymentId,
        orderId,
        status: "PAID",
      });
    }

    const rupees = Number(body.amountInRupees || 0);
    if (!Number.isFinite(rupees) || rupees < 1) {
      return Response.json({ error: "Invalid order amount." }, { status: 400 });
    }

    const amountPaise = Math.round(rupees * 100);
    const authHeader = "Basic " + btoa(`${keyId}:${keySecret}`);

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `mv_${Date.now()}`,
        notes: {
          slug: body.slug || "chhoti-haveli",
          customerName: body.customerName || "",
          customerPhone: body.customerPhone || "",
          orderMode: body.orderMode || "Dine-in",
        },
      }),
    });

    const data = (await rzpRes.json()) as any;
    if (!rzpRes.ok || !data?.id) {
      return Response.json(
        { error: data?.error?.description || "Failed to create Razorpay order." },
        { status: 502 }
      );
    }

    return Response.json({
      keyId,
      razorpayOrderId: data.id,
      amount: data.amount,
      currency: data.currency,
    });
  } catch (err: any) {
    return Response.json(
      { error: err?.message || "Payment processing error." },
      { status: 500 }
    );
  }
}
