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
        ? "CHHOTI HAVELI"
        : slug,
    phone: "+919204296718",
    deliveryFee: 29,
    address: "Heritage Dining · Ashok Nagar, New Delhi",
  };
}

function CardCorner({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      className={`pointer-events-none h-5 w-5 text-[#B58143] ${className}`}
      fill="none"
    >
      <path
        d="M2 24 V9 C2 4.8 4.8 2 9 2 H24"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M5 18 C5 10 10 5 18 5"
        stroke="#C79658"
        strokeWidth="0.9"
        strokeDasharray="2 2"
      />
      <path
        d="M8 8 C11 7 13 9 12 12 C9 13 7 11 8 8 Z"
        fill="#D59A74"
        opacity="0.75"
      />
      <circle cx="15" cy="5" r="1.4" fill="#9BB08A" />
      <circle cx="5" cy="15" r="1.4" fill="#9BB08A" />
    </svg>
  );
}

function ModeIcon({ mode }: { mode: Mode }) {
  if (mode === "Dine-in") {
    return (
      <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M3.5 14.5h13M5 14.5a5 5 0 0 1 10 0M10 6.5V5M8.5 5h3" strokeLinecap="round" />
      </svg>
    );
  }
  if (mode === "Takeaway") {
    return (
      <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M6.5 7.5h7l-.8 7.5H7.3L6.5 7.5Zm1.5 0V6a2 2 0 0 1 4 0v1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="5.5" cy="14" r="2.2" />
      <circle cx="14.5" cy="14" r="2.2" />
      <path d="M7.7 14h4.6M11 8h2.5l1.8 3.8M8 8h3l-1.5 3.5H7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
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
    <div className="min-h-screen bg-[#FBF6EC] text-[#2C1A12] pb-28">
      <div className="max-w-xl mx-auto px-3.5 pt-2.5 space-y-3">
        {/* Top Haveli Arch Header */}
        <header className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#F8EED8] via-[#FCF8EE] to-[#FFFDF8] border border-[#C79752]/65 px-4 pt-5 pb-4 text-center shadow-[0_8px_24px_rgba(122,59,40,0.07)]">
          <svg
            aria-hidden="true"
            viewBox="0 0 420 190"
            className="pointer-events-none absolute inset-x-0 top-0 w-full h-44"
            fill="none"
          >
            {/* Outer scalloped haveli arch */}
            <path
              d="M16 184 V98 C16 68 38 54 64 54 C74 34 94 26 116 32 C134 14 166 14 186 30 C196 18 224 18 234 30 C254 14 286 14 304 32 C326 26 346 34 356 54 C382 54 404 68 404 98 V184"
              stroke="#C57B57"
              strokeWidth="2.4"
            />
            {/* Inner gold scalloped arch */}
            <path
              d="M28 184 V102 C28 76 47 64 70 64 C80 46 98 40 118 45 C135 29 164 29 182 43 C192 32 228 32 238 43 C256 29 285 29 302 45 C322 40 340 46 350 64 C373 64 392 76 392 102 V184"
              stroke="#C89B54"
              strokeWidth="1.35"
            />
            {/* Delicate side pillars & floral accents */}
            <path d="M22 142 V184M398 142 V184" stroke="#B7794B" strokeWidth="2" />
            <circle cx="64" cy="76" r="3.5" fill="#DF9675" opacity="0.7" />
            <circle cx="118" cy="56" r="3.5" fill="#9BB08A" opacity="0.75" />
            <circle cx="302" cy="56" r="3.5" fill="#9BB08A" opacity="0.75" />
            <circle cx="356" cy="76" r="3.5" fill="#DF9675" opacity="0.7" />
            <path
              d="M150 66 C172 52 248 52 270 66"
              stroke="#C89B54"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          </svg>

          {/* Ornate Crest + Monogram */}
          <div className="relative z-10 mx-auto mb-1.5 flex items-center justify-center gap-1.5">
            <svg viewBox="0 0 44 20" className="h-4 w-9 text-[#B87D4B]" fill="none">
              <path d="M4 14 C12 6 24 6 40 12" stroke="currentColor" strokeWidth="1.3" />
              <circle cx="28" cy="9" r="2.2" fill="#E39D7B" />
            </svg>
            <div className="relative flex h-11 w-12 items-center justify-center rounded-xl border border-[#B87D4B]/75 bg-[#FFFDF8]/95 shadow-xs">
              <span className="font-serif text-base font-bold tracking-wider text-[#7A3B28]">
                {monogram}
              </span>
            </div>
            <svg viewBox="0 0 44 20" className="h-4 w-9 text-[#B87D4B] -scale-x-100" fill="none">
              <path d="M4 14 C12 6 24 6 40 12" stroke="currentColor" strokeWidth="1.3" />
              <circle cx="28" cy="9" r="2.2" fill="#E39D7B" />
            </svg>
          </div>

          <h1 className="relative z-10 font-serif text-[25px] sm:text-[29px] font-bold tracking-[0.05em] uppercase text-[#7A3B28] leading-none">
            {storeName}
          </h1>
          <p className="relative z-10 font-serif italic text-xs sm:text-sm text-[#5B4737] mt-1">
            {address}
          </p>

          <div className="relative z-10 mt-2.5 flex justify-center">
            <span className="inline-flex items-center rounded-md border border-[#B87D4B]/60 bg-[#FAF2E1] px-3.5 py-0.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#6D3A27]">
              ESTD 2024 · CURATED EXPERIENCE
            </span>
          </div>

          {/* Subtle utility row for phone & pure veg */}
          <div className="relative z-10 mt-3 pt-2.5 border-t border-[#C89B54]/25 flex items-center justify-between gap-2 text-[11px]">
            <a
              href={`tel:${phone}`}
              className="rounded-full bg-[#FFFDF8] hover:bg-[#F6ECDA] border border-[#C89B54]/50 px-3 py-1 font-semibold text-[#6E3927] transition"
            >
              {phone}
            </a>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`rounded-full border px-3 py-1 font-semibold transition ${
                vegOnly
                  ? "bg-emerald-50 border-emerald-700 text-emerald-800"
                  : "bg-[#FFFDF8] border-[#C89B54]/50 text-[#5B4737]"
              }`}
            >
              {vegOnly ? "Pure Veg: ON" : "Pure Veg"}
            </button>
          </div>
        </header>

        {/* Order Mode Bar */}
        <section className="space-y-1">
          <div className="rounded-full bg-[#F7EFE0] border border-[#C89B54]/55 p-1 grid grid-cols-3 items-center shadow-2xs">
            {(["Dine-in", "Takeaway", "Delivery"] as const).map((m, idx) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`relative rounded-full py-2 px-2.5 text-xs flex items-center justify-center gap-1.5 transition active:scale-95 ${
                    active
                      ? "bg-gradient-to-r from-[#C87959] via-[#B46245] to-[#9B4F35] text-[#FFFDF8] font-bold shadow-sm"
                      : `text-[#594435] font-medium hover:text-[#7A3B28] ${
                          idx > 0 ? "border-l border-[#C89B54]/30 rounded-l-none" : ""
                        }`
                  }`}
                >
                  <ModeIcon mode={m} />
                  <span>{m}</span>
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

        {/* Category Filter Pills */}
        <section className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {cats.map((c) => {
            const active = cat === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs border transition active:scale-95 ${
                  active
                    ? "bg-[#FFFDF8] border-[#9C4E35] text-[#7A3B28] font-semibold shadow-[0_0_0_1px_#9C4E35]"
                    : "bg-[#FFFDF8]/90 border-[#C89B54]/55 text-[#594435] font-medium hover:border-[#9C4E35]"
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

        {/* Menu Cards */}
        <section className="space-y-2.5">
          {shown.map((x) => {
            const imgOk = Boolean(x.image) && !broken[x.id];
            return (
              <div
                key={x.id}
                className="relative rounded-2xl bg-[#FFFDF8] border border-[#C89B54]/55 p-2.5 pr-3 flex items-center justify-between gap-3 shadow-[0_3px_12px_rgba(122,59,40,0.05)]"
              >
                <CardCorner className="top-1 left-1" />
                <CardCorner className="top-1 right-1 rotate-90" />
                <CardCorner className="bottom-1 left-1 -rotate-90" />
                <CardCorner className="bottom-1 right-1 rotate-180" />

                <div className="relative z-10 h-16 w-16 sm:h-[68px] sm:w-[68px] shrink-0 rounded-xl overflow-hidden bg-[#F5EBD6] border border-[#C89B54]/50 flex items-center justify-center">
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

                <div className="relative z-10 min-w-0 flex-1 space-y-1.5">
                  <p className="text-sm sm:text-[15px] font-bold text-[#2C1A12] leading-snug truncate">
                    {x.name} — <span>₹{x.price}</span>
                  </p>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-[10px] font-medium ${
                        x.veg
                          ? "bg-[#F6F3EA] border-[#8FA893] text-[#3B5940]"
                          : "bg-[#FDF2F0] border-[#D8988B] text-[#8E3B2E]"
                       }}
                  >
                    <span
                      className={`h-2 w-2 rounded-xs ${
                        x.veg ? "bg-emerald-600" : "bg-rose-600"
                      }}
                    />
                    <span>{x.custom ? "Haveli Special" : x.badge}</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCount((n) => n + 1);
                    setSub((s) => s + x.price);
                    setDone("");
                    setErr("");
                  }}
                  className="relative z-10 shrink-0 rounded-xl bg-gradient-to-b from-[#F2D79E] via-[#E1BA6E] to-[#C89C4E] hover:brightness-105 text-[#4A2B14] font-semibold text-xs px-3.5 py-1.5 border border-[#B08339]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_6px_rgba(142,67,44,0.16)] transition active:scale-95"
                >
                  + Add
                </button>
              </div>
            );
          )}
        </section>

        {/* Bottom Floating Checkout Bar */}
        {count > 0 && !open && (
          <div className="fixed bottom-2.5 inset-x-3 max-w-xl mx-auto z-30 overflow-hidden rounded-[22px] bg-gradient-to-r from-[#E6C586] via-[#F3DC9F] to-[#DFB86C] border-[1.5px] border-[#B4863B]/75 px-4 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_8px_24px_rgba(58,35,20,0.22)]">
            <div className="relative z-10 min-w-0 leading-tight">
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
              className="relative z-10 shrink-0 rounded-full bg-gradient-to-r from-[#EED093] via-[#DFB76B] to-[#C79B4C] hover:brightness-105 text-[#3A2314] font-bold text-xs px-4 py-2 border border-[#9E722B]/75 shadow-sm flex items-center gap-1.5 transition active:scale-95"
            >
              <span>+ Proceed to Checkout</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
        {/* Checkout Drawer */}
        {count > 0 && open && (
          <section className="rounded-3xl bg-[#FFFDF8] border-2 border-[#C89D54]/65 p-5 space-y-4 shadow-xl">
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
              className="w-full rounded-2xl bg-[#FBF6EC] border border-[#C89D54]/50 focus:border-[#8E432C] focus:outline-none px-3.5 py-2.5 text-xs text-[#2C1A12]"
            />
            <div className="space-y-2">
              <p></p> className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6652]">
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
                    )}
                  >
                    {pm}
                  </button>
                )}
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
              <div className="flex justify-between text-sm font-bold text-[#2C1A12] pt-1.5 border-t border-[#C89D54]/25">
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
                     
