import { useEffect, useMemo, useState } from "react";
import type { Route } from "./+types/menu";

type MenuItem = {
  id: string;
  name: string;
  price: number;
  cat: string;
  veg: boolean;
  image?: string;
  isCustom?: boolean;
};

type OrderMode = "Dine-in" | "Takeaway" | "Delivery";
type PayMethod = "Pay Later" | "Razorpay";

const DEFAULT_ITEMS: MenuItem[] = [
  {
    id: "1",
    name: "Crispy Veg Burger",
    price: 99,
    cat: "Starters",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "2",
    name: "Paneer Tikka Roll",
    price: 139,
    cat: "Starters",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "3",
    name: "Peri-Peri Chicken Bowl",
    price: 189,
    cat: "Mains",
    veg: false,
    image:
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "4",
    name: "Cold Coffee Frappe",
    price: 89,
    cat: "Drinks",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "5",
    name: "Mini Chocolate",
    price: 2,
    cat: "Sweets",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=300&q=80",
  },
];

function extractImageUrl(text: string): string | undefined {
  const urlMatch = text.match(/(https?:\/\/[^\s|]+)/i);
  return urlMatch ? urlMatch[1] : undefined;
}

function parseItem(
  rawText: string,
  idx: number,
  explicitImage?: string
): MenuItem | null {
  const rawClean = rawText.trim();
  if (!rawClean) return null;

  const foundImg = (explicitImage || extractImageUrl(rawClean) || "").trim();
  const withoutUrl = rawClean.replace(/(https?:\/\/[^\s|]+)/gi, "").trim();

  const m = withoutUrl.match(
    /^(.*?)\s*[-–—:|@]\s*₹?\s*(\d+(?:\.\d+)?)\s*$/
  );
  const name = (m ? m[1] : withoutUrl).trim();
  const price = m ? Math.max(1, Math.round(Number(m[2]))) : 99;
  const lower = withoutUrl.toLowerCase();
  const nonVeg = ["chicken", "mutton", "egg", "fish", "non-veg", "non veg"].some(
    (k) => lower.includes(k)
  );

  return {
    id: `custom-${idx}-${name.toLowerCase().replace(/\s+/g, "-")}`,
    name: name || withoutUrl || rawClean,
    price: Number.isFinite(price) && price > 0 ? price : 99,
    cat: "Haveli Specials",
    veg: !nonVeg,
    image: foundImg || undefined,
    isCustom: true,
  };
}

function loadCustomItems(slug: string): MenuItem[] {
  if (typeof window === "undefined") return [];
  const keys = Array.from(
    new Set([
      `menuvibe_items_${slug}`,
      "menuvibe_items_menuvibe.pro",
      "menuvibe_items_menuvibe.in",
    ])
  );
  const list: MenuItem[] = [];
  const seen = new Set<string>();
  for (const k of keys) {
    try {
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) continue;
      arr.forEach((entry: any, i: number) => {
        const txt =
          typeof entry === "string"
            ? entry
            : String(entry?.text ?? entry?.prompt ?? entry?.name ?? "");
        const imgVal =
          typeof entry === "object" && entry !== null
            ? String(entry?.image ?? entry?.img ?? entry?.photo ?? "")
            : "";
        const item = parseItem(txt, i, imgVal);
        if (item && !seen.has(item.name.toLowerCase())) {
          seen.add(item.name.toLowerCase());
          list.push(item);
        }
      });
    } catch {
      // ignore storage errors
    }
  }
  return list;
}

function ensureRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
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
    address: "Heritage Dining · Manak Vihar, Ashok Nagar, New Delhi",
  };
}

export default function StoreMenuPage({ loaderData }: Route.ComponentProps) {
  const { slug, storeName, phone, deliveryFee, address } = loaderData;
  const [customItems, setCustomItems] = useState<MenuItem[]>([]);
  const [brokenImgs, setBrokenImgs] = useState<Record<string, boolean>>({});
  const [catFilter, setCatFilter] = useState("All");
  const [vegOnly, setVegOnly] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [subtotal, setSubtotal] = useState(0);
  const [mode, setMode] = useState<OrderMode>("Dine-in");
  const [payMethod, setPayMethod] = useState<PayMethod>("Razorpay");
  const [locationNote, setLocationNote] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState("");
  const [doneMsg, setDoneMsg] = useState("");

  useEffect(() => {
    setCustomItems(loadCustomItems(slug));
  }, [slug]);

  const allItems = useMemo(
    () => [...customItems, ...DEFAULT_ITEMS],
    [customItems]
  );
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(allItems.map((x) => x.cat)))],
    [allItems]
  );
  const visibleItems = useMemo(
    () =>
      allItems.filter(
        (x) => (!vegOnly || x.veg) && (catFilter === "All" || x.cat === catFilter)
      ),
    [allItems, vegOnly, catFilter]
  );

  const deliveryCharge = mode === "Delivery" && subtotal > 0 ? deliveryFee : 0;
  const totalPayable = subtotal + deliveryCharge;

  function finishOrder(payLabel: string) {
    const note = locationNote.trim() ? ` (${locationNote.trim()})` : "";
    setDoneMsg(
      `Order confirmed at ${storeName}: ${cartCount} item(s), ₹${totalPayable} · ${mode}${note} · ${payLabel}`
    );
    setCartCount(0);
    setSubtotal(0);
    setLocationNote("");
    setCheckoutOpen(false);
  }

  async function onConfirmOrder() {
    if (totalPayable < 1 || busy) return;
    setErrMsg("");
    if (payMethod === "Pay Later") {
      finishOrder("Pay Later");
      return;
    }
    setBusy(true);
    try {
      const ok = await ensureRazorpay();
      const Rzp = (window as any).Razorpay;
      if (!ok || !Rzp) {
        setErrMsg("Razorpay checkout load nahi ho paya.");
        setBusy(false);
        return;
      }
      const res = await fetch("/razorpay-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "create-order",
          amountInRupees: totalPayable,
          slug,
          orderMode: mode,
        }),
      });
      const raw = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(raw);
      } catch {
        setErrMsg(`Order API (${res.status}): ${raw.slice(0, 120)}`);
        setBusy(false);
        return;
      }
      if (!res.ok || !data?.razorpayOrderId || !data?.keyId) {
        setErrMsg(
          data?.error || `Razorpay order create nahi ho paya (${res.status}).`
        );
        setBusy(false);
        return;
      }
      const rzp = new Rzp({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: storeName,
        description: `${mode} Order (${cartCount} items)`,
        order_id: data.razorpayOrderId,
        handler: async (resp: any) => {
          try {
            const vRes = await fetch("/razorpay-verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                intent: "verify-payment",
                ...resp,
                orderSummary: {
                  slug,
                  storeName,
                  orderMode: mode,
                  tableOrAddress: locationNote.trim(),
                  itemsCount: cartCount,
                  amountInRupees: totalPayable,
                },
              }),
            });
            const vData = (await vRes.json()) as any;
            if (!vRes.ok || !vData?.verified) {
              setErrMsg(vData?.error || "Payment verification fail ho gaya.");
              setBusy(false);
              return;
            }
            finishOrder(`PAID via Razorpay (${resp.razorpay_payment_id})`);
          } catch (e: any) {
            setErrMsg(e?.message || "Verify error aaya.");
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setErrMsg("Payment complete nahi hua. Order confirm nahi kiya gaya.");
          },
        },
      });
      rzp.open();
    } catch (e: any) {
      setErrMsg(e?.message || "Razorpay start karne mein error aaya.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF5EC] text-[#2C1E16] pb-32 p-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <header className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C89D54]/40 p-5 shadow-md">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B5654B]/35 bg-[#B5654B]/10 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8E432C]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B5654B] animate-pulse" />
              Estd 2024 · Curated Experience
            </span>
            <span className="text-[11px] uppercase tracking-wider text-[#8C7762]">
              {slug}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-wide text-[#7A3B28]">
            {storeName}
          </h1>
          <p className="text-xs italic text-[#6E5A48] mt-1">{address}</p>

          <div className="mt-4 pt-3.5 border-t border-[#C89D54]/25 flex flex-wrap items-center justify-between gap-2.5">
            <a
              href={`tel:${phone}`}
              className="rounded-2xl bg-[#F4EAD7] hover:bg-[#ECE0C8] border border-[#C89D54]/45 px-3.5 py-2 text-xs font-semibold text-[#6E3927] transition active:scale-95"
            >
              Concierge · {phone}
            </a>

            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                vegOnly
                  ? "bg-emerald-100 border-emerald-600 text-emerald-800"
                  : "bg-[#F4EAD7] border-[#C89D54]/40 text-[#5D4B3B]"
              }`}
            >
              {vegOnly ? "Pure Veg: ON" : "Pure Veg Only"}
            </button>
          </div>
        </header>

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A6652]">
              Dining Mode
            </p>
            {mode === "Delivery" && (
              <span className="text-[11px] font-semibold text-[#8E432C]">
                Delivery Fee: ₹{deliveryFee}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#F3E9D6] border border-[#C89D54]/35">
            {(["Dine-in", "Takeaway", "Delivery"] as OrderMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-xl py-2.5 text-xs font-semibold transition active:scale-95 ${
                  mode === m
                    ? "bg-gradient-to-r from-[#B8694E] to-[#9A4E35] text-[#FFFDF9] font-bold shadow"
                    : "text-[#6A5745] hover:text-[#2C1E16]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </section>

        <section className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition active:scale-95 ${
                catFilter === c
                  ? "bg-[#8E432C] border-[#8E432C] text-[#FFFDF9]"
                  : "bg-[#FFFDF9] border-[#C89D54]/40 text-[#6A5745] hover:border-[#8E432C]"
              }`}
            >
              {c}
            </button>
          ))}
        </section>

        {doneMsg && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-500/40 p-4 text-xs font-medium text-emerald-900">
            {doneMsg}
          </div>
        )}

        <section className="space-y-3">
          {visibleItems.map((item) => {
            const showPhoto = Boolean(item.image) && !brokenImgs[item.id];
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#FFFDF9] border border-[#C89D54]/45 hover:border-[#9E4F36] hover:-translate-y-0.5 p-3.5 flex items-center justify-between gap-3.5 shadow-sm transition duration-200"
              >
                <div className="h-20 w-20 shrink-0 rounded-xl overflow-hidden bg-[#F4EAD7] border border-[#C89D54]/40 flex items-center justify-center">
                  {showPhoto ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      onError={() =>
                        setBrokenImgs((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E432C] px-1.5 text-center">
                      No Photo
                    </span>
                  )}
                </div>

                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-block h-2.5 w-2.5 rounded-full ${
                        item.veg ? "bg-emerald-600" : "bg-rose-600"
                      }`}
                    />
                    <p className="text-sm sm:text-[15px] font-bold text-[#2C1E16] truncate">
                      {item.name}
                    </p>
                    {item.isCustom && (
                      <span className="rounded-full bg-[#F4E3C3] border border-[#C89D54]/60 px-2.5 py-0.5 text-[10px] font-semibold text-[#7A3B28]">
                        Haveli Special
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-[#7D6955]">
                    {item.cat} · {item.veg ? "Vegetarian" : "Non-Vegetarian"}
                  </p>

                  <p className="text-sm font-bold text-[#8E432C] pt-0.5">
                    ₹{item.price}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCartCount((n) => n + 1);
                    setSubtotal((s) => s + item.price);
                    setDoneMsg("");
                    setErrMsg("");
                  }}
                  className="shrink-0 rounded-xl bg-gradient-to-r from-[#E6C588] to-[#C89D54] hover:brightness-105 text-[#3A2314] font-bold text-xs px-3.5 py-2.5 border border-[#B0833B]/40 shadow-sm transition active:scale-95"
                >
                  + Add
                </button>
              </div>
            );
          })}
        </section>

        {cartCount > 0 && !checkoutOpen && (
          <div className="fixed bottom-4 inset-x-4 max-w-2xl mx-auto z-30 rounded-2xl bg-[#FFFDF9]/95 border-2 border-[#C89D54]/60 px-4 py-3.5 flex items-center justify-between gap-3 shadow-xl">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E432C] font-bold">
                {mode} · Selected Tray
              </p>
              <p className="text-xs sm:text-sm font-bold text-[#2C1E16] truncate">
                {cartCount} item(s) · ₹{totalPayable}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setErrMsg("");
                setCheckoutOpen(true);
              }}
              className="shrink-0 rounded-xl bg-gradient-to-r from-[#E6C588] to-[#C89D54] text-[#3A2314] font-bold px-4 py-2 text-xs border border-[#B0833B]/40 transition active:scale-95"
            >
              Proceed to Checkout →
            </button>
          </div>
        )}

        {cartCount > 0 && checkoutOpen && (
          <section className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C89D54]/55 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#C89D54]/25 pb-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#8E432C] font-bold">
                  Order Summary
                </p>
                <h2 className="text-base font-bold text-[#2C1E16] mt-0.5">
                  Checkout · {mode}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrMsg("");
                  setCheckoutOpen(false);
                }}
                className="rounded-xl border border-[#C89D54]/40 px-3 py-1.5 text-xs font-semibold text-[#6A5745]"
              >
                Close
              </button>
            </div>

            <input
              type="text"
              value={locationNote}
              onChange={(e) => setLocationNote(e.target.value)}
              placeholder={
                mode === "Dine-in"
                  ? "Table number (e.g. Table 2)"
                  : mode === "Delivery"
                    ? "Delivery address in Ashok Nagar / nearby"
                    : "Pickup note (optional)"
              }
              className="w-full rounded-2xl bg-[#FAF5EC] border border-[#C89D54]/45 focus:border-[#8E432C] focus:outline-none px-3.5 py-2.5 text-xs text-[#2C1E16]"
            />

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6652]">
                Payment Method
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["Razorpay", "Pay Later"] as PayMethod[]).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => {
                      setPayMethod(pm);
                      setErrMsg("");
                    }}
                    className={`rounded-2xl py-2.5 text-xs font-semibold border transition ${
                      payMethod === pm
                        ? "bg-[#F4E3C3] text-[#7A3B28] border-[#8E432C]"
                        : "bg-[#FAF5EC] text-[#6A5745] border-[#C89D54]/35"
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            {payMethod === "Razorpay" && (
              <div className="rounded-2xl bg-[#FAF5EC] border border-[#
                                Payment Razorpay checkout se verify hoga. Bina verified payment ke order confirm nahi hoga.
              </div>
            )}
            {            {errMsg ? (
              <p className="rounded-xl bg-rose-50 border border-rose-300 px-3.5 py-2.5 text-xs text-rose-800 font-medium">
                {errMsg}
              </p>
            ) : null}
        )}
            <div className="border-t border-[#C89D54]/25 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#6A5745]">
                <span>Items Total</span>
                <span>₹{subtotal}</span>
              </div>
              {deliveryCharge > 0 && (
                <div className="flex justify-between text-[#6A5745]">
                  <span>Delivery Fee</span>
                  <span>₹{deliveryCharge}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#2C1E16] pt-1.5 border-t border-[#C89D54]/20">
                <span>Total Payable</span>
                <span className="text-[#8E432C] text-base">₹{totalPayable}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={onConfirmOrder}
              className="w-full rounded-2xl bg-gradient-to-r from-[#E6C588] to-[#C89D54] text-[#3A2314] font-bold py-3 text-xs sm:text-sm border border-[#B0833B]/40 disabled:opacity-60 transition active:scale-95"
            >
              {busy
                ? "Processing..."
                : payMethod === "Razorpay"
                  ? `Pay & Order · ₹${totalPayable}`
                  : `Place Order · ₹${totalPayable}`}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
