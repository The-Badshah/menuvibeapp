import { useEffect, useMemo, useState } from "react";
import type { Route } from "./+types/menu";

type MenuDisplayItem = {
  id: string;
  name: string;
  price: number;
  cat: string;
  veg: boolean;
  isCustom?: boolean;
};

const ITEMS: MenuDisplayItem[] = [
  { id: "1", name: "Crispy Veg Burger", price: 99, cat: "Starter", veg: true },
  { id: "2", name: "Paneer Tikka Roll", price: 139, cat: "Starter", veg: true },
  { id: "3", name: "Peri-Peri Chicken Bowl", price: 189, cat: "Main course", veg: false },
  { id: "4", name: "Cold Coffee Frappe", price: 89, cat: "Drinks", veg: true },
  { id: "5", name: "Mini Chocolate", price: 2, cat: "Dessert", veg: true },
];

function parseSavedPromptItem(rawText: string, index: number): MenuDisplayItem | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const match = cleaned.match(/^(.*?)\s*[-–—:|@]\s*₹?\s*(\d+(?:\.\d+)?)\s*$/);
  const name = match ? match[1].trim() : cleaned;
  const price = match ? Math.max(1, Math.round(Number(match[2]))) : 99;
  const lower = cleaned.toLowerCase();
  const isNonVeg =
    lower.includes("chicken") ||
    lower.includes("mutton") ||
    lower.includes("egg") ||
    lower.includes("fish") ||
    lower.includes("non-veg") ||
    lower.includes("non veg");

  return {
    id: `custom-${index}-${name.toLowerCase().replace(/\s+/g, "-")}`,
    name: name || cleaned,
    price: Number.isFinite(price) && price > 0 ? price : 99,
    cat: "Chef's Pick",
    veg: !isNonVeg,
    isCustom: true,
  };
}

function loadCustomItemsFromStorage(slug: string): MenuDisplayItem[] {
  if (typeof window === "undefined") return [];
  const candidateKeys = Array.from(
    new Set([
      `menuvibe_items_${slug}`,
      `menuvibe_items_menuvibe.pro`,
      "menuvibe_items_menuvibe.in",
    ])
  );

  const parsedList: MenuDisplayItem[] = [];
  const seenNames = new Set<string>();

  for (const key of candidateKeys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) continue;

      arr.forEach((entry: any, idx: number) => {
        const text =
          typeof entry === "string"
            ? entry
            : String(entry?.text ?? entry?.prompt ?? "");
        const item = parseSavedPromptItem(text, idx);
        if (item && !seenNames.has(item.name.toLowerCase())) {
          seenNames.add(item.name.toLowerCase());
          parsedList.push(item);
        }
      });
    } catch {
      // ignore storage parse issues
    }
  }

  return parsedList;
}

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
  };
}

export default function StoreMenuPage({ loaderData }: Route.ComponentProps) {
  const { slug, storeName, phone, deliveryFee, address } = loaderData;
  const [customItems, setCustomItems] = useState<MenuDisplayItem[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>("All");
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

  useEffect(() => {
    setCustomItems(loadCustomItemsFromStorage(slug));
  }, [slug]);

  const allItems = useMemo(() => [...customItems, ...ITEMS], [customItems]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(allItems.map((i) => i.cat)));
    return ["All", ...unique];
  }, [allItems]);

  const visibleItems = useMemo(() => {
    return allItems.filter((item) => {
      if (vegOnly && !item.veg) return false;
      if (selectedCat !== "All" && item.cat !== selectedCat) return false;
      return true;
    });
  }, [allItems, vegOnly, selectedCat]);

  const appliedDelivery =
    orderMode === "Delivery" && subtotal > 0 ? deliveryFee : 0;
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

      const orderRes = await fetch("/razorpay-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "create-order",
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
          orderData?.error ||
            `Razorpay order create nahi ho paya (${orderRes.status}).`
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
            const verifyRes = await fetch("/razorpay-verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                intent: "verify-payment",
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
        err?.message
          ? `Error: ${err.message}`
          : "Razorpay start karne mein error aaya."
      );
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#080706] text-[#F7F2E7] selection:bg-[#E5C07B]/30 selection:text-[#F7F2E7] pb-32 relative overflow-x-hidden">
      <style>{`
        @keyframes mvRiseIn {
          from {
            opacity: 0;
            transform: translateY(14px) scale(0.99);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        @keyframes mvGoldSheen {
          0%, 100% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
        }
        @keyframes mvFloatGlow {
          0%, 100% {
            transform: translate(0, 0) scale(1);
            opacity: 0.45;
          }
          50% {
            transform: translate(8px, -10px) scale(1.06);
            opacity: 0.7;
          }
        }
        .mv-rise {
          animation: mvRiseIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .mv-gold-text {
          background: linear-gradient(120deg, #F7E3B5 0%, #E5C07B 45%, #B8873B 100%);
          background-size: 200% 200%;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: mvGoldSheen 6s ease-in-out infinite;
        }
        .mv-gold-btn {
          background: linear-gradient(135deg, #F0CE8A 0%, #D4A44C 55%, #B6822B 100%);
          background-size: 180% 180%;
          transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, filter 0.2s ease;
        }
        .mv-gold-btn:hover {
          background-position: 100% 50%;
          box-shadow: 0 10px 28px -6px rgba(212, 164, 76, 0.45);
          filter: brightness(1.04);
        }
        .mv-gold-btn:active {
          transform: scale(0.96);
        }
        .mv-card {
          background: linear-gradient(165deg, rgba(28, 23, 18, 0.92) 0%, rgba(15, 12, 10, 0.96) 100%);
          border: 1px solid rgba(229, 192, 123, 0.14);
          transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease, box-shadow 0.25s ease;
        }
        .mv-card:hover {
          transform: translateY(-2px);
          border-color: rgba(229, 192, 123, 0.36);
          box-shadow: 0 14px 32px -12px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(229, 192, 123, 0.08);
        }
        .mv-ambient-orb {
          animation: mvFloatGlow 8s ease-in-out infinite;
        }
      `}</style>

      {/* Ambient Champagne Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-[#D4A44C]/15 blur-3xl mv-ambient-orb"
      />

      <div className="max-w-2xl mx-auto space-y-5 relative z-10">
        {/* Luxury Store Header */}
        <header className="mv-rise rounded-3xl bg-gradient-to-b from-[#1A1510]/95 to-[#100D0A]/95 border border-[#E5C07B]/20 p-5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C07B]/30 bg-[#E5C07B]/10 px-3 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase text-[#E5C07B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E5C07B] animate-pulse" />
              Curated Dining Menu
            </span>
            <span className="text-[11px] font-medium tracking-wider uppercase text-[#9E8F7A]">
              {slug}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mv-gold-text">
            {storeName}
          </h1>
          <p className="text-xs text-[#B9AA95] mt-1.5 leading-relaxed">
            {address}
          </p>

          <div className="mt-4 pt-3.5 border-t border-[#E5C07B]/12 flex flex-wrap items-center justify-between gap-2.5">
            <a
              href={`tel:${phone}`}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#14100C] hover:bg-[#1E1812] border border-[#E5C07B]/25 px-3.5 py-2 text-xs font-medium text-[#F0CE8A] transition"
            >
              <span>Concierge · {phone}</span>
            </a>

            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                vegOnly
                  ? "bg-emerald-500/15 border-emerald-400/60 text-emerald-300 shadow-[0_0_20px_-6px_rgba(52,211,153,0.45)]"
                  : "bg-[#14100C] border-[#E5C07B]/20 text-[#CBBBA3] hover:border-[#E5C07B]/45 hover:text-[#F7F2E7]"
              }`}
            >
              {vegOnly ? "● Pure Veg Active" : "Pure Veg Only"}
            </button>
          </div>
        </header>

        {/* Order Mode Selector */}
        <section className="mv-rise space-y-2" style={{ animationDelay: "60ms" }}>
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A89882]">
              Service Experience
            </p>
            {orderMode === "Delivery" && (
              <span className="text-[11px] text-[#E5C07B]/90">
                Delivery Fee: ₹{deliveryFee}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#120F0C] border border-[#E5C07B]/15">
            {(["Dine-in", "Takeaway", "Delivery"] as OrderMode[]).map((mode) => {
              const active = orderMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setOrderMode(mode)}
                  className={`rounded-xl py-2.5 text-xs font-semibold tracking-wide transition-all duration-200 cursor-pointer ${
                    active
                      ? "mv-gold-btn text-[#120D08] shadow-md font-bold"
                      : "text-[#B9AA95] hover:text-[#F7F2E7] hover:bg-white/[0.03]"
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </section>

        {/* Category Filter Pills */}
        <section
          className="mv-rise flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          style={{ animationDelay: "100ms" }}
        >
          {categories.map((cat) => {
            const isSelected = selectedCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? "bg-[#E5C07B]/20 border-[#E5C07B] text-[#F5DC9F]"
                    : "bg-[#130F0C] border-[#E5C07B]/15 text-[#A89882] hover:text-[#F7F2E7] hover:border-[#E5C07B]/35"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </section>

        {/* Order Confirmation Banner */}
        {placedMsg && (
          <div className="mv-rise rounded-2xl bg-gradient-to-r from-emerald-950/80 via-emerald-900/50 to-emerald-950/80 border border-emerald-400/40 p-4 text-xs text-emerald-200 shadow-lg">
            <div className="font-semibold uppercase tracking-wider text-[10px] text-emerald-300 mb-1">
              Confirmed
            </div>
            <div>{placedMsg}</div>
          </div>
        )}

        {/* Menu Items List */}
        <section className="space-y-3">
          {visibleItems.length === 0 ? (
            <div className="mv-card rounded-2xl p-8 text-center text-xs text-[#A89882]">
              No items match the current filter.
            </div>
          ) : (
            visibleItems.map((item, idx) => (
              <div
                key={item.id}
                style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
                className="mv-rise mv-card rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-block h-2.5 w-2.5 rounded-full ring-2 ring-offset-2 ring-offset-[#14100C] ${
                        item.veg
                          ? "bg-emerald-400 ring-emerald-400/40"
                          : "bg-rose-400 ring-rose-400/40"
                      }`}
                      title={item.veg ? "Veg" : "Non-Veg"}
                    />
                    <p className="text-sm sm:text-[15px] font-semibold text-[#FBF7EE] truncate">
                      {item.name}
                    </p>
                    {item.isCustom && (
                      <span className="rounded-full bg-[#E5C07B]/15 border border-[#E5C07B]/35 px-2 py-0.5 text-[10px] font-medium text-[#E5C07B]">
                        House Special
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-[#9E8F7A] pl-4.5">
                    {item.cat} · {item.veg ? "Vegetarian" : "Non-Vegetarian"}
                  </p>

                  <p className="text-sm font-bold text-[#E5C07B] pl-4.5 pt-0.5">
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
                  className="shrink-0 mv-gold-btn text-[#120D08] font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  + Add
                </button>
              </div>
            ))
          )}
        </section>

        {/* Floating Luxury Checkout Bar */}
        {cartCount > 0 && !checkoutOpen && (
          <div className="mv-rise fixed bottom-4 inset-x-4 max-w-2xl mx-auto z-30 rounded-2xl bg-[#16120E]/95 backdrop-blur-xl border border-[#E5C07B]/45 px-4 py-3.5 flex items-center justify-between gap-3 shadow-[0_18px_45px_rgba(0,0,0,0.85)]">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#E5C07B] font-semibold">
                Selected Tray · {orderMode}
              </p>
              <p className="text-xs sm:text-sm font-bold text-[#FBF7EE] truncate">
                {cartCount} item(s) · 
