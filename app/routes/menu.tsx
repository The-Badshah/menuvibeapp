import { useEffect, useMemo, useState } from "react";
import type { Route } from "./+types/menu";

type MenuItem = {
  id: string;
  name: string;
  price: number;
  cat: string;
  veg: boolean;
  isCustom?: boolean;
};

type OrderMode = "Dine-in" | "Takeaway" | "Delivery";
type PayMethod = "Pay Later" | "Razorpay";

const DEFAULT_ITEMS: MenuItem[] = [
  { id: "1", name: "Crispy Veg Burger", price: 99, cat: "Starter", veg: true },
  { id: "2", name: "Paneer Tikka Roll", price: 139, cat: "Starter", veg: true },
  { id: "3", name: "Peri-Peri Chicken Bowl", price: 189, cat: "Main course", veg: false },
  { id: "4", name: "Cold Coffee Frappe", price: 89, cat: "Drinks", veg: true },
  { id: "5", name: "Mini Chocolate", price: 2, cat: "Dessert", veg: true },
];

function parseItem(rawText: string, idx: number): MenuItem | null {
  const clean = rawText.trim();
  if (!clean) return null;
  const m = clean.match(/^(.*?)\s*[-–—:|@]\s*₹?\s*(\d+(?:\.\d+)?)\s*$/);
  const name = m ? m[1].trim() : clean;
  const price = m ? Math.max(1, Math.round(Number(m[2]))) : 99;
  const lower = clean.toLowerCase();
  const nonVeg = ["chicken", "mutton", "egg", "fish", "non-veg", "non veg"].some(
    (k) => lower.includes(k)
  );
  return {
    id: `custom-${idx}-${name.toLowerCase().replace(/\s+/g, "-")}`,
    name: name || clean,
    price: Number.isFinite(price) && price > 0 ? price : 99,
    cat: "Chef's Pick",
    veg: !nonVeg,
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
          typeof entry === "string" ? entry : String(entry?.text ?? entry?.prompt ?? "");
        const item = parseItem(txt, i);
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
    slug === "chhoti-haveli" || slug === "menuvibe.pro" ? "Chhoti Haveli" : slug;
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
  const [customItems, setCustomItems] = useState<MenuItem[]>([]);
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

  const allItems = useMemo(() => [...customItems, ...DEFAULT_ITEMS], [customItems]);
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
        setErrMsg(data?.error || `Razorpay order create nahi ho paya (${res.status}).`);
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
    <div className="min-h-screen bg-[#080706] text-[#F7F2E7] pb-32 p-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <header className="rounded-3xl bg-gradient-to-b from-[#1A1510] to-[#100D0A] border border-[#E5C07B]/25 p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C07B]/35 bg-[#E5C07B]/10 px-3 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase text-[#E5C07B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E5C07B] animate-ping" />
              Curated Dining Menu
            </span>
            <span className="text-[11px] uppercase tracking-wider text-[#9E8F7A]">{slug}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F3D38D]">{storeName}</h1>
          <p className="text-xs text-[#B9AA95] mt-1.5">{address}</p>
          <div className="mt-4 pt-3.5 border-t border-[#E5C07B]/15 flex flex-wrap items-center justify-between gap-2.5">
            <a
              href={`tel:${phone}`}
              className="rounded-2xl bg-[#14100C] hover:bg-[#1E1812] border border-[#E5C07B]/25 px-3.5 py-2 text-xs font-medium text-[#F0CE8A] transition active:scale-95"
            >
              Concierge · {phone}
            </a>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                vegOnly
                  ? "bg-emerald-500/15 border-emerald-400/60 text-emerald-300"
                  : "bg-[#14100C] border-[#E5C07B]/20 text-[#CBBBA3]"
              }`}
            >
              {vegOnly ? "Pure Veg: ON" : "Pure Veg Only"}
            </button>
          </div>
        </header>

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A89882]">
              Service Experience
            </p>
            {mode === "Delivery" && (
              <span className="text-[11px] text-[#E5C07B]">Delivery Fee: ₹{deliveryFee}</span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#120F0C] border border-[#E5C07B]/15">
            {(["Dine-in", "Takeaway", "Delivery"] as OrderMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-xl py-2.5 text-xs font-semibold transition active:scale-95 ${
                  mode === m
                    ? "bg-gradient-to-r from-[#F0CE8A] to-[#C8963E] text-[#120D08] font-bold shadow-md"
                    : "text-[#B9AA95] hover:text-white"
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
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition active:scale-95 ${
                catFilter === c
                  ? "bg-[#E5C07B]/20 border-[#E5C07B] text-[#F5DC9F]"
                  : "bg-[#130F0C] border-[#E5C07B]/15 text-[#A89882]"
              }`}
            >
              {c}
            </button>
          ))}
        </section>

        {doneMsg && (
          <div className="rounded-2xl bg-emerald-950/70 border border-emerald-400/40 p-4 text-xs text-emerald-200">
            {doneMsg}
          </div>
        )}

        <section className="space-y-3">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-gradient-to-br from-[#1C1712] to-[#0F0C0A] border border-[#E5C07B]/15 hover:border-[#E5C07B]/40 hover:-translate-y-0.5 p-4 flex items-center justify-between gap-4 shadow-lg transition duration-200"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-full ${
                      item.veg ? "bg-emerald-400" : "bg-rose-400"
                    }`}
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
                <p className="text-[11px] text-[#9E8F7A]">
                  {item.cat} · {item.veg ? "Vegetarian" : "Non-Vegetarian"}
                </p>
                <p className="text-sm font-bold text-[#E5C07B] pt-0.5">₹{item.price}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartCount((n) => n + 1);
                  setSubtotal((s) => s + item.price);
                  setDoneMsg("");
                  setErrMsg("");
                }}
                className="shrink-0 rounded-xl bg-gradient-to-r from-[#F0CE8A] to-[#C8963E] text-[#120D08] font-bold text-xs px-4 py-2.5 shadow-md transition active:scale-95"
              >
                + Add
              </button>
            </div>
          ))}
        </section>

        {cartCount > 0 && !checkoutOpen && (
          <div className="fixed bottom-4 inset-x-4 max-w-2xl mx-auto z-30 rounded-2xl bg-[#16120E]/95 border border-[#E5C07B]/45 px-4 py-3.5 flex items-center justify-between gap-3 shadow-2xl">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#E5C07B] font-semibold">
                Selected Tray · {mode}
              </p>
              <p className="text-xs sm:text-sm font-bold text-[#FBF7EE] truncate">
                {cartCount} item(s) · ₹{totalPayable}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setErrMsg("");
                setCheckoutOpen(true);
              }}
              className="shrink-0 rounded-xl bg-gradient-to-r from-[#F0CE8A] to-[#C8963E] text-[#120D08] font-bold px-4 py-2 text-xs transition active:scale-95"
            >
              Checkout →
            </button>
          </div>
        )}

        {cartCount > 0 && checkoutOpen && (
          <section className="rounded-3xl bg-gradient-to-b from-[#1B1611] to-[#110E0B] border border-[#E5C07B]/40 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5C07B]/15 pb-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#E5C07B] font-semibold">
                  Order Summary
                </p>
                <h2 className="text-base font-bold text-white mt-0.5">Checkout · {mode}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrMsg("");
                  setCheckoutOpen(false);
                }}
                className="rounded-xl border border-[#E5C07B]/20 px-3 py-1.5 text-xs text-[#B9AA95]"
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
              className="w-full rounded-2xl bg-[#0D0A08] border border-[#E5C07B]/25 focus:border-[#E5C07B] focus:outline-none px-3.5 py-2.5 text-xs text-white"
            />

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B9AA95]">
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
                        ? "bg-[#E5C07B]/15 text-[#F5DC9F] border-[#E5C07B]"
                        : "bg-[#0D0A08] text-[#A89882] border-[#E5C07B]/15"
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            {payMethod === "Razorpay" && (
              <div className="rounded-2xl bg-[#0D0A08] border border-[#E5C07B]/25 p-3.5 text-xs text-[#CBBBA3]">
                Payment Razorpay checkout se verify hoga. Bina verified payment ke order confirm nahi hoga.
              </div>
            )}

            {errMsg && (
              <p className="rounded-xl bg-rose-950/60 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-300 font-medium">
                {errMsg}
              </p>
            )}

            <div className="border-t border-[#E5C07B]/15 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#B9AA95]">
                <span>Items Total</span>
                <span>₹{subtotal}</span>
              </div>
              {deliveryCharge > 0 && (
                <div className="flex justify-between text-[#B9AA95]">
                  <span>Delivery Fee</span>
                  <span>₹{deliveryCharge}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-white pt-1.5 border-t border-white/[0.06]">
                <span>Total Payable</span>
                <span className="text-[#E5C07B] text-base">₹{totalPayable}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={onConfirmOrder}
              className="w-full rounded-2xl bg-gradient-to-r from-[#F0CE8A] to-[#C8963E] text-[#120D08] font-bold py-3 text-xs sm:text-sm disabled:opacity-60 transition active:scale-95"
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
