import { useState } from "react";
import type { Route } from "./+types/menu";

const ITEMS = [
  { id: "1", name: "Crispy Veg Burger", price: 99, cat: "Starter", veg: true },
  { id: "2", name: "Paneer Tikka Roll", price: 139, cat: "Starter", veg: true },
  { id: "3", name: "Peri-Peri Chicken Bowl", price: 189, cat: "Main course", veg: false },
  { id: "4", name: "Cold Coffee Frappe", price: 89, cat: "Drinks", veg: true },
  { id: "5", name: "Mini Chocolate", price: 2, cat: "Dessert", veg: true },
];

type OrderMode = "Dine-in" | "Takeaway" | "Delivery";
type PaymentMethod = "Pay Later" | "Razorpay";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);

    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    ) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function loader({ params }: Route.LoaderArgs) {
  const slug = params.slug || "chhoti-haveli";
  const storeName =
    slug === "chhoti-haveli" || slug === "menuvibe.pro"
      ? "Chhoti Haveli"
      : slug;
  return {
    slug,
    storeName,
    phone: "+919204296718",
    deliveryFee: 29,
    address: "Manak Vihar, Ashok Nagar, New Delhi",
  };export async function action({ request, context }: Route.ActionArgs) {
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
    
}

export default function StoreMenuPage({ loaderData }: Route.ComponentProps) {
  const { slug, storeName, phone, deliveryFee, address } = loaderData;
  const [vegOnly, setVegOnly] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [subtotal, setSubtotal] = useState(0);

  const [orderMode, setOrderMode] = useState<OrderMode>("Dine-in");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Razorpay");
  const [tableOrAddress, setTableOrAddress] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [placedMsg, setPlacedMsg] = useState("");

  const visibleItems = vegOnly ? ITEMS.filter((i) => i.veg) : ITEMS;
  const appliedDelivery = orderMode === "Delivery" && subtotal > 0 ? deliveryFee : 0;
  const grandTotal = subtotal + appliedDelivery;

  function completeOrder(paymentLabel: string) {
    const locText = tableOrAddress.trim() ? ` (${tableOrAddress.trim()})` : "";
    setPlacedMsg(
      `Order confirmed at ${storeName}: ${cartCount} item(s), ₹${grandTotal} · ${orderMode}${locText} · ${paymentLabel}`
    );
    setCartCount(0);
    setSubtotal(0);
    setTableOrAddress("");
    setCheckoutOpen(false);
  }

  async function handleConfirmOrder() {
    if (grandTotal < 1 || processing) return;
    setErrorMsg("");

    if (paymentMethod === "Pay Later") {
      completeOrder("Pay Later");
      return;
    }

    setProcessing(true);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        setErrorMsg("Razorpay checkout load nahi ho paya.");
        setProcessing(false);
        return;
      }

      const orderRes = await fetch (window.location.pathname,{
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({intent: "create-order",
                              
          amountInRupees: grandTotal,
          slug,
          orderMode,
        }),
      });

      const rawText = await orderRes.text();
      let orderData: any = {};
      try {
        orderData = JSON.parse(rawText);
      } catch {
        setErrorMsg(`Order API (${orderRes.status}): ${rawText.slice(0, 120)}`);
        setProcessing(false);
        return;
      }

      if (!orderRes.ok || !orderData?.razorpayOrderId || !orderData?.keyId) {
        setErrorMsg(
          orderData?.error || `Razorpay order create nahi ho paya (${orderRes.status}).`
        );
        setProcessing(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: storeName,
        description: `${orderMode} Order (${cartCount} items)`,
        order_id: orderData.razorpayOrderId,
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch(window.location.pathname, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({intent: "verify-payment",
                                    
                ...response,
                orderSummary: {
                  slug,
                  storeName,
                  orderMode,
                  tableOrAddress: tableOrAddress.trim(),
                  itemsCount: cartCount,
                  amountInRupees: grandTotal,
                },
              }),
            });

            const verifyData = (await verifyRes.json()) as any;
            if (!verifyRes.ok || !verifyData?.verified) {
              setErrorMsg(
                verifyData?.error || "Payment verification fail ho gaya."
              );
              setProcessing(false);
              return;
            }

            completeOrder(`PAID via Razorpay (${response.razorpay_payment_id})`);
          } catch (err: any) {
            setErrorMsg(err?.message || "Verify error aaya.");
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setProcessing(false);
            setErrorMsg("Payment complete nahi hua. Order confirm nahi kiya gaya.");
          },
        },
      });

      rzp.open();
    } catch (err: any) {
      setErrorMsg(
        err?.message ? `Error: ${err.message}` : "Razorpay start karne mein error aaya."
      );
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0d0b09] text-[#f5efe6] p-4 pb-28">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="border-b border-[#2a231d] pb-4">
          <h1 className="text-xl font-bold text-white">{storeName}</h1>
          <p className="text-xs text-[#b8ab9c] mt-1">
            {address} · {slug}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <a
            href={`tel:${phone}`}
            className="rounded-xl bg-[#1b1612] border border-[#2f2720] px-3 py-2 text-xs font-medium text-amber-300"
          >
            Call {phone}
          </a>
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
              vegOnly
                ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                : "bg-[#1b1612] border-[#2f2720] text-[#cbbca9]"
            }`}
          >
            {vegOnly ? "Pure Veg: ON" : "Pure Veg"}
          </button>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#cbbca9]">Order Mode</p>
          <div className="grid grid-cols-3 gap-2">
            {(["Dine-in", "Takeaway", "Delivery"] as OrderMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setOrderMode(mode)}
                className={`rounded-xl py-2 text-xs font-semibold border ${
                  orderMode === mode
                    ? "bg-amber-500 text-[#0d0b09] border-amber-500"
                    : "bg-[#17120e] text-[#cbbca9] border-[#2a231d]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {placedMsg && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-3 text-xs text-emerald-200">
            {placedMsg}
          </div>
        )}

        <div className="space-y-2.5">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-[#17120e] border border-[#2a231d] p-3.5 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-semibold text-white">{item.name}</p>
                <p className="text-xs text-[#9c8e7e]">
                  {item.cat} · {item.veg ? "Veg" : "Non-Veg"}
                </p>
                <p className="text-sm font-bold text-amber-400 mt-1">
                  ₹{item.price}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartCount((c) => c + 1);
                  setSubtotal((t) => t + item.price);
                  setPlacedMsg("");
                  setErrorMsg("");
                }}
                className="rounded-xl bg-amber-500 text-[#0d0b09] font-bold text-xs px-3.5 py-2"
              >
                + Add
              </button>
            </div>
          ))}
        </div>

        {cartCount > 0 && !checkoutOpen && (
          <div className="fixed bottom-4 inset-x-4 max-w-2xl mx-auto rounded-2xl bg-amber-500 text-[#0d0b09] px-4 py-3 flex items-center justify-between font-bold text-xs sm:text-sm shadow-lg">
            <span>
              {cartCount} item(s) · ₹{grandTotal} ({orderMode})
            </span>
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setCheckoutOpen(true);
              }}
              className="rounded-xl bg-[#0d0b09] text-amber-400 px-3.5 py-1.5 text-xs"
            >
              Checkout
            </button>
          </div>
        )}

        {cartCount > 0 && checkoutOpen && (
          <div className="rounded-2xl bg-[#17120e] border border-amber-500/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">
                Checkout · {orderMode}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg("");
                  setCheckoutOpen(false);
                }}
                className="text-xs text-[#9c8e7e]"
              >
                Close
              </button>
            </div>

            <input
              type="text"
              value={tableOrAddress}
              onChange={(e) => setTableOrAddress(e.target.value)}
              placeholder={
                orderMode === "Dine-in"
                  ? "Table number (e.g. Table 2)"
                  : orderMode === "Delivery"
                  ? "Delivery address in Ashok Nagar / nearby"
                  : "Pickup note (optional)"
              }
              className="w-full rounded-xl bg-[#110d0a] border border-[#2f2720] px-3 py-2 text-xs text-white"
            />

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#cbbca9]">Payment Method</p>
              <div className="grid grid-cols-2 gap-2">
                {(["Razorpay", "Pay Later"] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(method);
                      setErrorMsg("");
                    }}
                    className={`rounded-xl py-2 text-xs font-semibold border ${
                      paymentMethod === method
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500"
                        : "bg-[#110d0a] text-[#cbbca9] border-[#2f2720]"
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === "Razorpay" && (
              <div className="rounded-xl bg-[#110d0a] border border-amber-500/30 p-3 text-xs text-[#cbbca9]">
                Payment Razorpay checkout se verify hoga. Bina verified payment ke order confirm nahi hoga.
              </div>
            )}

            {errorMsg && (
              <p className="text-xs text-red-400 font-medium">{errorMsg}</p>
            )}

            <div className="border-t border-[#2a231d] pt-2.5 space-y-1 text-xs">
              <div className="flex justify-between text-[#b8ab9c]">
                <span>Items Total</span>
                <span>₹{subtotal}</span>
              </div>
              {appliedDelivery > 0 && (
                <div className="flex justify-between text-[#b8ab9c]">
                  <span>Delivery Fee</span>
                  <span>₹{appliedDelivery}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-white pt-1">
                <span>Total Payable</span>
                <span className="text-amber-400">₹{grandTotal}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={processing}
              onClick={handleConfirmOrder}
              className="w-full rounded-xl bg-amber-500 text-[#0d0b09] font-bold py-2.5 text-xs sm:text-sm disabled:opacity-60"
            >
              {processing
                ? "Processing..."
                : paymentMethod === "Razorpay"
                ? `Pay & Order · ₹${grandTotal}`
                : `Place Order · ₹${grandTotal}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
                }
