export async function loader() {
  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: { "Content-Type": "application/json" },
  });
}

export async function action({ request, context }: any) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const cfContext = context as { cloudflare?: { env?: Record<string, string | undefined> } };
  const env = cfContext?.cloudflare?.env || {};
  const keyId = (env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (env.RAZORPAY_KEY_SECRET || "").trim();

  if (!keyId || !keySecret) {
    return new Response(
      JSON.stringify({ error: "Razorpay keys are not configured on server." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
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
      return new Response(JSON.stringify({ error: "Invalid order amount." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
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
      return new Response(
        JSON.stringify({
          error: data?.error?.description || "Failed to create Razorpay order.",
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        keyId,
        razorpayOrderId: data.id,
        amount: data.amount,
        currency: data.currency,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Order creation error." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
