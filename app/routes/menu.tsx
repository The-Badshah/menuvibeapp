import { useEffect, useMemo, useState } from "react";
import type { Route } from "./+types/menu";

type Item = {
  id: string;
  name: string;
  price: number;
  cat: string;
  badge: string;
  veg: boolean;
  image?: string;
  custom?: boolean;
};
type Mode = "Dine-in" | "Takeaway" | "Delivery";
type Pay = "Pay Later" | "Razorpay";

const DEFAULTS: Item[] = [
  {
    id: "1",
    name: "Steamed Momos",
    price: 79,
    cat: "Haveli Specials",
    badge: "Chef's Signature",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "2",
    name: "Chawmin",
    price: 10,
    cat: "Haveli Specials",
    badge: "House Special",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "3",
    name: "Paneer Tikka Roll",
    price: 139,
    cat: "Starters",
    badge: "Starter",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "4",
    name: "Peri-Peri Chicken Bowl",
    price: 189,
    cat: "Mains",
    badge: "Haveli Bowl",
    veg: false,
    image:
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "5",
    name: "Cold Coffee Frappe",
    price: 89,
    cat: "Drinks",
    badge: "Chilled",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "6",
    name: "Mini Chocolate",
    price: 2,
    cat: "Sweets",
    badge: "Sweet Treat",
    veg: true,
    image:
      "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=300&q=80",
  },
];

function parseCustom(rawText: string, idx: number, img?: string): Item | null {
  const clean = rawText.trim();
  if (!clean) return null;
  const url = (img || clean.match(/(https?:\/\/[^\s|]+)/i)?.[1] || "").trim();
  const noUrl = clean.replace(/(https?:\/\/[^\s|]+)/gi, "").trim();
  const m = noUrl.match(/^(.*?)\s*[-–—:|@]\s*₹?\s*(\d+(?:\.\d+)?)\s*$/);
  const name = (m ? m[1] : noUrl).trim() || clean;
  const price = m ? Math.max(1, Math.round(Number(m[2]))) : 99;
  const veg = ![
    "chicken",
    "mutton",
    "egg",
    "fish",
    "non-veg",
    "non veg",
  ].some((k) => noUrl.toLowerCase().includes(k));
  return {
    id: `c-${idx}-${name.toLowerCase().replace(/\s+/g, "-")}`,
    name,
    price: Number.isFinite(price) ? price : 99,
    cat: "Haveli Specials",
    badge: veg ? "House Special" : "Haveli Bowl",
    veg,
    image: url || undefined,
    custom: true,
  };
}

function loadCustom(slug: string): Item[] {
  if (typeof window === "undefined") return [];
  const out: Item[] = [];
  const seen = new Set<string>();
  for (const k of Array.from(
    new Set([
      `menuvibe_items_${slug}`,
      "menuvibe_items_menuvibe.pro",
      "menuvibe_items_menuvibe.in",
    ])
  )) {
    try {
      const arr = JSON.parse(window.localStorage.getItem(k) || "[]");
      if (!Array.isArray(arr)) continue;
      arr.forEach((e: any, i: number) => {
        const txt =
          typeof e === "string"
            ? e
            : String(e?.text ?? e?.prompt ?? e?.name ?? "");
        const img =
          typeof e === "object" && e
            ? String(e?.image ?? e?.img ?? e?.photo ?? "")
            : "";
        const item = parseCustom(txt, i, img);
        if (item && !seen.has(item.name.toLowerCase())) {
          seen.add(item.name.toLowerCase());
          out.push(item);
        }
      });
    } catch {}
  }
  return out;
}

function loadRzp(): Promise<boolean> {
  return new Promise((res) => {
    if (typeof window === "undefined") return res(false);
    if ((window as any).Razorpay) return res(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => res(true);
    s.onerror = () => res(false);
    document.body.appendChild(s);
  });
}

function makeMonogram(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (name.slice(0, 2) || "CH").toUpperCase();
}

export async function loader({ params }: Route.LoaderArgs) {
  const slug = params.slug || "chhoti-haveli";
  return {
    slug,
    storeName:
      slug === "chhoti-haveli" || slug === "menuvibe.pro"
        ? "Chhoti Haveli"
        : slug,
    phone: "+919204296718",
    deliveryFee: 29,
    address: "Heritage Dining · Ashok Nagar, New Delhi",
  };
}

export default function StoreMenuPage({ loaderData }: Route.ComponentProps) {
  const { slug, storeName, phone, deliveryFee, address } = loaderData;
  const [custom, setCustom] = useState<Item[]>([]);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const [cat, setCat] = useState("All");
  const [vegOnly, setVegOnly] = useState(false);
  const [count, setCount] = useState(0);
  const [sub, setSub] = useState(0);
  const [mode, setMode] = useState<Mode>("Dine-in");
  const [pay, setPay] = useState<Pay>("Razorpay");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    setCustom(loadCustom(slug));
  }, [slug]);

  const items = useMemo(() => [...custom, ...DEFAULTS], [custom]);
  const cats = useMemo(() => {
    const dynamicCats = Array.from(new Set(items.map((x) => x.cat)));
    const ordered = [
      "All",
      "Haveli Specials",
      "Starters",
      "Mains",
      "Drinks",
      "Sweets",
    ];
    return Array.from(new Set([...ordered, ...dynamicCats]));
  }, [items]);
  const shown = useMemo(
    () =>
      items.filter(
        (x) => (!vegOnly || x.veg) && (cat === "All" || x.cat === cat)
      ),
    [items, vegOnly, cat]
  );
  const delFee = mode === "Delivery" && sub > 0 ? deliveryFee : 0;
  const total = sub + delFee;
  const monogram = makeMonogram(storeName);

  function finish(label: string) {
    setDone(
      `Order confirmed at ${storeName}: ${count} item(s), ₹${total} · ${mode}${
        note.trim() ? ` (${note.trim()})` : ""
      } · ${label}`
    );
    setCount(0);
    setSub(0);
    setNote("");
    setOpen(false);
  }

  async function onConfirm() {
    if (total < 1 || busy) return;
    setErr("");
    if (pay === "Pay Later") return finish("Pay Later");
    setBusy(true);
    try {
      const ok = await loadRzp();
      const Rzp = (window as any).Razorpay;
      if (!ok || !Rzp) {
        setErr("Razorpay checkout load nahi ho paya.");
        setBusy(false);
        return;
      }
      const res = await fetch("/razorpay-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "create-order",
          amountInRupees: total,
          slug,
          orderMode: mode,
        }),
      });
      const raw = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(raw);
      } catch {
        setErr(`Order API (${res.status}): ${raw.slice(0, 120)}`);
        setBusy(false);
        return;
      }
      if (!res.ok || !data?.razorpayOrderId || !data?.keyId) {
        setErr(
          data?.error || `Razorpay order create nahi ho paya (${res.status}).`
        );
        setBusy(false);
        return;
      }
      new Rzp({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: storeName,
        description: `${mode} Order (${count} items)`,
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
                  tableOrAddress: note.trim(),
                  itemsCount: count,
                  amountInRupees: total,
                },
              }),
            });
            const vData = (await vRes.json()) as any;
            if (!vRes.ok || !vData?.verified) {
              setErr(vData?.error || "Payment verification fail ho gaya.");
              setBusy(false);
              return;
            }
            finish(`PAID via Razorpay (${resp.razorpay_payment_id})`);
          } catch (e: any) {
            setErr(e?.message || "Verify error aaya.");
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setErr("Payment complete nahi hua. Order confirm nahi kiya gaya.");
          },
        },
      }).open();
    } catch (e: any) {
      setErr(e?.message || "Razorpay start karne mein error aaya.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FBF6EC] text-[#2B1D14] pb-32">
      <div className="max-w-xl mx-auto px-3.5 pt-3 space-y-3.5">
        <header className="relative overflow-hidden rounded-[26px] bg-gradient-to-b from-[#F5E8CE] via-[#FBF6EC] to-[#FFFDF9] border-[1.5px] border-[#C69749]/65 px-5 pt-6 pb-5 text-center shadow-[0_10px_28px_rgba(122,59,40,0.08)]">
          <svg
            aria-hidden="true"
            viewBox="0 0 400 130"
            className="pointer-events-none absolute inset-x-0 top-0 w-full h-28 opacity-85"
            fill="none"
          >
            <path
              d="M12 126 V72 C12 34 62 24 106 24 C142 24 168 12 200 6 C232 12 258 24 294 24 C338 24 388 34 388 72 V126"
              stroke="#C47A5A"
              strokeWidth="2.2"
            />
            <path
              d="M22 126 V75 C22 43 68 34 110 34 C145 34 170 23 200 18 C230 23 255 34 290 34 C332 34 378 43 378 75 V126"
              stroke="#C89D54"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <circle cx="85" cy="48" r="4" fill="#D98A6C" opacity="0.65" />
            <circle cx="200" cy="30" r="4.5" fill="#C89D54" opacity="0.7" />
            <circle cx="315" cy="48" r="4" fill="#D98A6C" opacity="0.65" />
          </svg>

          <div className="relative z-10 mx-auto mb-2 flex items-center justify-center gap-2">
            <span className="h-[1px] w-10 bg-gradient-to-r from-transparent to-[#B87A4B]" />
            <div className="h-11 w-11 rounded-full bg-[#FFFDF9] border border-[#B87A4B]/70 shadow-sm flex items-center justify-center font-serif text-sm font-bold tracking-widest text-[#7A3B28]">
              {monogram}
            </div>
            <span className="h-[1px] w-10 bg-gradient-to-l from-transparent to-[#B87A4B]" />
          </div>

          <h1 className="relative z-10 font-serif text-[26px] sm:text-[30px] font-bold tracking-[0.06em] uppercase text-[#7A3B28] leading-tight">
            {storeName}
          </h1>
          <p className="relative z-10 font-serif italic text-xs sm:text-sm text-[#5E4A3A] mt-0.5">
            {address}
          </p>

          <div className="relative z-10 mt-3 flex justify-center">
            <span className="inline-flex items-center rounded-full border border-[#B87A4B]/50 bg-[#FFFDF9]/90 px-4 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#7A3B28] shadow-[inset_0_0_0_1px_rgba(200,157,84,0.2)]">
              ESTD 2024 · CURATED EXPERIENCE
            </span>
          </div>

          <div className="relative z-10 mt-3.5 pt-3 border-t border-[#C89D54]/30 flex items-center justify-between gap-2 text-left">
            <a
              href={`tel:${phone}`}
              className="rounded-full bg-[#FFFDF9] hover:bg-[#F7EFE0] border border-[#C89D54]/55 px-3 py-1.5 text-[11px] font-semibold text-[#6E3927] transition active:scale-95"
            >
              {phone}
            </a>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                vegOnly
                  ? "bg-emerald-50 border-emerald-700 text-emerald-800"
                  : "bg-[#FFFDF9] border-[#C89D54]/55 text-[#5E4A3A]"
              }`}
            >
              {vegOnly ? "Pure Veg: ON" : "Pure Veg"}
            </button>
          </div>
        </header>

        <section className="space-y-1">
          <div className="rounded-full bg-[#F7EFE0] border border-[#C89D54]/50 p-1 grid grid-cols-3 gap-1 shadow-xs">
            {(
              [
                { key: "Dine-in", icon: "🛎️" },
                { key: "Takeaway", icon: "🥡" },
                { key: "Delivery", icon: "🛵" },
              ] as const
            ).map((m) => {
              const active = mode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMode(m.key)}
                  className={`rounded-full py-2 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-95 ${
                    active
                      ? "bg-gradient-to-r from-[#C87A5B] via-[#B46246] to-[#9A4E35] text-[#FFFDF9] font-bold shadow-sm"
                      : "text-[#5C4838] hover:text-[#7A3B28]"
                  }`}
                >
                  <span className="text-[13px] leading-none">{m.icon}</span>
                  <span>{m.key}</span>
                </button>
              );
            })}
          </div>
          {mode === "Delivery" && (
            <p className="text-right pr-2 text-[11px] font-semibold text-[#8E432C]">
              Delivery Fee: ₹{deliveryFee}
            </p>
          )}
        </section>

        <section className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {cats.map((c) => {
            const active = cat === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition active:scale-95 ${
                  active
                    ? "bg-[#FFFDF9] border-[#9E4F36] text-[#7A3B28] font-semibold shadow-[0_0_0_1px_#9E4F36]"
                    : "bg-[#FFFDF9]/90 border-[#C89D54]/50 text-[#5E4A3A] hover:border-[#9E4F36]"
                }`}
              >
                {c}
              </button>
            );
          })}
        </section>

        {done && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-600/40 p-3.5 text-xs font-medium text-emerald-900 shadow-xs">
            {done}
          </div>
        )}

        <section className="space-y-2.5">
          {shown.map((x) => {
            const imgOk = Boolean(x.image) && !broken[x.id];
            return (
              <div
                key={x.id}
                className="relative rounded-2xl bg-[#FFFDF9] border border-[#C89D54]/55 p-2.5 pr-3 flex items-center justify-between gap-3 shadow-[0_3px_12px_rgba(122,59,40,0.05)]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 left-1.5 h-2.5 w-2.5 border-t border-l border-[#C89D54]/60 rounded-tl-sm"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-1.5 right-1.5 h-2.5 w-2.5 border-b border-r border-[#C89D54]/60 rounded-br-sm"
                />

                <div className="h-16 w-16 sm:h-[70px] sm:w-[70px] shrink-0 rounded-xl overflow-hidden bg-[#F5EBD6] border border-[#C89D54]/50 flex items-center justify-center">
                  {imgOk ? (
                    <img
                      src={x.image}
                      alt={x.name}
                      loading="lazy"
                      onError={() =>
                        setBroken((p) => ({ ...p, [x.id]: true }))
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E432C] px-1 text-center">
                      No Photo
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-sm sm:text-[15px] font-bold text-[#2B1D14] leading-snug truncate">
                    {x.name} —{" "}
                    <span className="font-bold text-[#2B1D14]">₹{x.price}</span>
                  </p>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                        x.veg
                          ? "bg-[#F6F2E7] border-[#9BB89F] text-[#3E5C43]"
                          : "bg-[#FDF2F0] border-[#D79A8E] text-[#8E3B2E]"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          x.veg ? "bg-emerald-600" : "bg-rose-600"
                        }`}
                      />
                      <span>{x.custom ? "Haveli Special" : x.badge}</span>
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCount((n) => n + 1);
                    setSub((s) => s + x.price);
                    setDone("");
                    setErr("");
                  }}
                  className="shrink-0 rounded-[12px] bg-gradient-to-b from-[#F1D59B] via-[#DFB76B] to-[#C89C4E] hover:brightness-105 text-[#4A2B14] font-semibold text-xs px-3.5 py-1.5 border border-[#B3863B]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_6px_rgba(142,67,44,0.15)] transition active:scale-95"
                >
                  + Add
                </button>
              </div>
            );
          })}
        </section>

        {count > 0 && !open && (
          <div className="fixed bottom-3 inset-x-3 max-w-xl mx-auto z-30 rounded-[22px] bg-gradient-to-r from-[#E6C586] via-[#F2DA9F] to-[#DFB86C] border-[1.5px] border-[#B4863B]/75 px-4 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_8px_24px_rgba(58,35,20,0.22)]">
            <div className="min-w-0 leading-tight">
              <p className="text-xs sm:text-sm font-bold text-[#3A2314] truncate">
                {count} item(s) · ₹{total}
              </p>
              <p className="text-[11px] font-medium text-[#5A3A22] truncate">
                ({mode})
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setErr("");
                setOpen(true);
              }}
              className="shrink-0 rounded-full bg-gradient-to-r from-[#EED093] via-[#DFB76B] to-[#C79B4C] hover:brightness-105 text-[#3A2314] font-bold text-xs px-4 py-2 border border-[#9E722B]/70 shadow-sm flex items-center gap-1.5 transition active:scale-95"
            >
              <span>+ Proceed to Checkout</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        )}

        {count > 0 && open && (
          <section className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C89D54]/60 p-5 space-y-4 shadow-xl">
              {count > 0 && open && (
          <section className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C89D54]/60 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#C89D54]/30 pb-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#8E432C] font-bold">
                  Order Summary
                </p>
                <h2 className="font-serif text-base font-bold text-[#7A3B28] mt-0.5">
                  Checkout · {mode}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErr("");
                  setOpen(false);
                }}
                className="rounded-full border border-[#C89D54]/50 bg-[#FBF6EC] px-3.5 py-1.5 text-xs font-semibold text-[#6A5745]"
              >
                Close
              </button>
            </div>
        {/* Expanded Checkout Panel */}
        {count > 0 && open && (
          <section className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C89D54]/60 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#C89D54]/30 pb-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#8E432C] font-bold">
                  Order Summary
                </p>
                <h2 className="font-serif text-base font-bold text-[#7A3B28] mt-0.5">
                  Checkout · {mode}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErr("");
                  setOpen(false);
                }}
                className="rounded-full border border-[#C89D54]/50 bg-[#FBF6EC] px-3.5 py-1.5 text-xs font-semibold text-[#6A5745]"
              >
                Close
              </button>
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === "Dine-in"
                  ? "Table number (e.g. Table 2)"
                  : mode === "Delivery"
                    ? "Delivery address in Ashok Nagar / nearby"
                    : "Pickup note (optional)"
              }
              className="w-full rounded-2xl bg-[#FBF6EC] border border-[#C89D54]/50 focus:border-[#8E432C] focus:outline-none px-3.5 py-2.5 text-xs text-[#2B1D14]"
            />

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6652]">
                Payment Method
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["Razorpay", "Pay Later"] as Pay[]).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => {
                      setPay(pm);
                      setErr("");
                    }}
                    className={`rounded-2xl py-2.5 text-xs font-semibold border transition ${
                      pay === pm
                        ? "bg-[#F4E3C3] text-[#7A3B28] border-[#8E432C]"
                        : "bg-[#FBF6EC] text-[#6A5745] border-[#C89D54]/40"
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            {pay === "Razorpay" && (
              <div className="rounded-2xl bg-[#FBF6EC] border border-[#C89D54]/40 p-3 text-[11px] text-[#6A5745]">
                <p>
                  Payment Razorpay checkout se verify hoga. Bina verified
                  payment ke order confirm nahi hoga.
                </p>
              </div>
            )}

            {err && (
              <div className="rounded-xl bg-rose-50 border border-rose-300 p-3 text-xs text-rose-800">
                {err}
              </div>
            )}

            <div className="border-t border-[#C89D54]/25 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#6A5745]">
                <span>Items Total</span>
                <span>₹{sub}</span>
              </div>
              {delFee > 0 && (
                <div className="flex justify-between text-[#6A5745]">
                  <span>Delivery Fee</span>
                  <span>₹{delFee}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#2B1D14] pt-1.5 border-t border-[#C89D54]/25">
                <span>Total Payable</span>
                <span className="text-[#8E432C] text-base">₹{total}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="w-full rounded-full bg-gradient-to-r from-[#EED093] via-[#DFB76B] to-[#C79B4C] text-[#3A2314] font-bold py-3 text-xs sm:text-sm border border-[#9E722B]/70 disabled:opacity-60 shadow-sm transition active:scale-95"
            >
              {busy
                ? "Processing..."
                : pay === "Razorpay"
                  ? `Pay & Order · ₹${total}`
                  : `Place Order · ₹${total}`}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
  
