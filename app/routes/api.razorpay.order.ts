import type { Route } from "./+types/api.razorpay.order";

export async function action({ request, context }: Route.ActionArgs) {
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
      amountInRupees?: number;
      slug?: string;
      customerName?: string;
      customerPhone?: string;
      orderMode?: string;
    };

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
      { error: err?.message || "Order creation error." },
      { status: 500 }
    );
  }
}
