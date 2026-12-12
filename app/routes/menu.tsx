import { useEffect, useMemo, useRef, useState } from "react";
import type { Route } from "./+types/menu";

type Item = { id: string; name: string; price: number; cat: string; badge: string; veg: boolean; rating: number; reviews: number; desc: string; image?: string; custom?: boolean };
type CartEntry = { key: string; item: Item; qty: number; variant: string; addons: string[]; unitPrice: number };
type OrderRecord = { id: string; mode: Mode; pay: Pay; total: number; itemsSummary: string; step: number; rated?: number };
type Tab = "home" | "offers" | "orders" | "favorite" | "account";
type Mode = "Dine-in" | "Takeaway" | "Delivery";
type Pay = "Pay Later" | "Razorpay";
type FlyDot = { id: number; startX: number; startY: number; dx: number; dy: number; img?: string };

const DEFAULTS: Item[] = [
  { id: "1", name: "Steamed Momos", price: 79, cat: "Haveli Specials", badge: "Chef's Signature", veg: true, rating: 4.8, reviews: 124, desc: "Juicy dumplings with spicy chutney.", image: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=300&q=80" },
  { id: "2", name: "Chawmin", price: 60, cat: "Haveli Specials", badge: "House Special", veg: true, rating: 4.6, reviews: 98, desc: "Wok-tossed noodles with crisp veggies.", image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80" },
  { id: "3", name: "Paneer Tikka Roll", price: 139, cat: "Starters", badge: "Bestseller", veg: true, rating: 4.9, reviews: 152, desc: "Char-grilled paneer roll with mint mayo.", image: "https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=300&q=80" },
  { id: "4", name: "Peri-Peri Chicken Bowl", price: 189, cat: "Mains", badge: "Haveli Bowl", veg: false, rating: 4.7, reviews: 87, desc: "Spiced grilled chicken over herbed rice.", image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80" },
  { id: "5", name: "Cold Coffee Frappe", price: 89, cat: "Drinks", badge: "Chilled", veg: true, rating: 4.8, reviews: 110, desc: "Thick iced coffee with cocoa froth.", image: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=300&q=80" },
  { id: "6", name: "Royal Brownie Bite", price: 69, cat: "Sweets", badge: "Sweet Treat", veg: true, rating: 4.9, reviews: 76, desc: "Warm dark chocolate fudge bite.", image: "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=300&q=80" },
];

const VARIANTS = [{ label: "Regular", extra: 0 }, { label: "Large (+₹40)", extra: 40 }];
const ADDONS = [{ label: "Extra Cheese", extra: 25 }, { label: "Spicy Dip", extra: 15 }, { label: "Mint Mayo", extra: 15 }];
const STEPS = ["Order Placed", "Accepted by Kitchen", "Preparing Fresh", "Ready / Out for Delivery", "Completed"];

function parseCustom(rawText: string, idx: number, img?: string): Item | null {
  const clean = rawText.trim();
  if (!clean) return null;
  const url = (img || clean.match(/(https?:\/\/[^\s|]+)/i)?.[1] || "").trim();
  const noUrl = clean.replace(/(https?:\/\/[^\s|]+)/gi, "").trim();
  const m = noUrl.match(/^(.*?)\s*[-–—:|@]\s*₹?\s*(\d+(?:\.\d+)?)\s*$/);
  const name = (m ? m[1] : noUrl).trim() || clean;
  const price = m ? Math.max(1, Math.round(Number(m[2]))) : 99;
  const veg = !["chicken", "mutton", "egg", "fish", "non-veg", "non veg"].some((k) => noUrl.toLowerCase().includes(k));
  return { id: `c-${idx}-${name.toLowerCase().replace(/\s+/g, "-")}`, name, price: Number.isFinite(price) ? price : 99, cat: "Haveli Specials", badge: veg ? "House Special" : "Haveli Bowl", veg, rating: 4.8, reviews: 24, desc: "Freshly prepared specialty dish.", image: url || undefined, custom: true };
}

function loadCustom(slug: string): Item[] {
  if (typeof window === "undefined") return [];
  const out: Item[] = [];
  const seen = new Set<string>();
  for (const k of Array.from(new Set([`menuvibe_items_${slug}`, "menuvibe_items_menuvibe.pro", "menuvibe_items_menuvibe.in"]))) {
    try {
      const arr = JSON.parse(window.localStorage.getItem(k) || "[]");
      if (!Array.isArray(arr)) continue;
      arr.forEach((e: any, i: number) => {
        const txt = typeof e === "string" ? e : String(e?.text ?? e?.prompt ?? e?.name ?? "");
        const img = typeof e === "object" && e ? String(e?.image ?? e?.img ?? e?.photo ?? "") : "";
        const item = parseCustom(txt, i, img);
        if (item && !seen.has(item.name.toLowerCase())) { seen.add(item.name.toLowerCase()); out.push(item); }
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

export async function loader({ params }: Route.LoaderArgs) {
  const slug = params.slug || "chhoti-haveli";
  return { slug, storeName: slug === "chhoti-haveli" || slug === "menuvibe.pro" ? "Chhoti Haveli" : slug, phone: "+919204296718", deliveryFee: 29, address: "Heritage Dining · Ashok Nagar, New Delhi" };
}

export default function StoreMenuPage({ loaderData }: Route.ComponentProps) {
  const { slug, storeName, phone, deliveryFee, address } = loaderData;
  const [tab, setTab] = useState<Tab>("home");
  const [custom, setCustom] = useState<Item[]>([]);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("All");
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [flies, setFlies] = useState<FlyDot[]>([]);
  const [cartPulse, setCartPulse] = useState(false);
  const cartBarRef = useRef<HTMLDivElement | null>(null);
  const [custItem, setCustItem] = useState<Item | null>(null);
  const [custVar, setCustVar] = useState("Regular");
  const [custAddons, setCustAddons] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>("Dine-in");
  const [pay, setPay] = useState<Pay>("Razorpay");
  const [note, setNote] = useState("");
  const [coupon, setCoupon] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [favs, setFavs] = useState<Record<string, boolean>>({ "1": true, "3": true });
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [profile, setProfile] = useState({ name: "Guest Foodie", phone: "+91 98765 43210", savedAddress: "Ashok Nagar, New Delhi" });
  const [fbStars, setFbStars] = useState(5);
  const [fbText, setFbText] = useState("");
  const [fbSaved, setFbSaved] = useState("");
  const [reviews, setReviews] = useState([
    { user: "Aarav S.", stars: 5, comment: "Steamed Momos aur Cold Coffee zabardast hain!" },
    { user: "Priya M.", stars: 5, comment: "Fast service aur Paneer Tikka Roll fresh tha." },
  ]);

  useEffect(() => { setCustom(loadCustom(slug)); }, [slug]);
  useEffect(() => {
    const t = setInterval(() => setOrders((p) => p.map((o) => (o.step < 4 ? { ...o, step: o.step + 1 } : o))), 9000);
    return () => clearInterval(t);
  }, []);

  const items = useMemo(() => [...custom, ...DEFAULTS], [custom]);
  const cats = useMemo(() => Array.from(new Set(["All", "Haveli Specials", "Starters", "Mains", "Drinks", "Sweets", ...items.map((x) => x.cat)])), [items]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((x) => (!vegOnly || x.veg) && (cat === "All" || x.cat === cat) && (!q || `${x.name} ${x.cat} ${x.desc}`.toLowerCase().includes(q)));
  }, [items, vegOnly, cat, search]);
  const favItems = useMemo(() => items.filter((x) => favs[x.id]), [items, favs]);
  const count = useMemo(() => cart.reduce((s, c) => s + c.qty, 0), [cart]);
  const sub = useMemo(() => cart.reduce((s, c) => s + c.unitPrice * c.qty, 0), [cart]);
  const discount = coupon.trim().toUpperCase() === "HAVELI20" && sub >= 120 ? Math.min(40, Math.round(sub * 0.2)) : 0;
  const delFee = mode === "Delivery" && sub > 0 ? deliveryFee : 0;
  const total = Math.max(0, sub - discount + delFee);

  function triggerJump(e: React.MouseEvent<HTMLElement>, img?: string) {
    const r = e.currentTarget.getBoundingClientRect();
    const tr = cartBarRef.current?.getBoundingClientRect();
    const startX = r.left + r.width / 2;
    const startY = r.top + r.height / 2;
    const dx = (tr ? tr.left + tr.width / 2 : window.innerWidth / 2) - startX;
    const dy = (tr ? tr.top + 16 : window.innerHeight - 84) - startY;
    const id = Date.now() + Math.random();
    setFlies((p) => [...p, { id, startX, startY, dx, dy, img }]);
    setTimeout(() => { setFlies((p) => p.filter((f) => f.id !== id)); setCartPulse(true); setTimeout(() => setCartPulse(false), 320); }, 520);
  }

  function addEntry(item: Item, variant = "Regular", addons: string[] = [], e?: React.MouseEvent<HTMLElement>) {
    if (e) triggerJump(e, item.image);
    const vExtra = VARIANTS.find((v) => v.label === variant)?.extra || 0;
    const aExtra = addons.reduce((s, a) => s + (ADDONS.find((x) => x.label === a)?.extra || 0), 0);
    const unitPrice = item.price + vExtra + aExtra;
    const key = `${item.id}::${variant}::${addons.slice().sort().join(",")}`;
    setCart((p) => {
      const i = p.findIndex((x) => x.key === key);
      if (i >= 0) { const c = [...p]; c[i] = { ...c[i], qty: c[i].qty + 1 }; return c; }
      return [...p, { key, item, qty: 1, variant, addons, unitPrice }];
    });
    setErr("");
  }

  function updateQty(key: string, d: number) {
    setCart((p) => p.map((c) => (c.key === key ? { ...c, qty: c.qty + d } : c)).filter((c) => c.qty > 0));
  }

  function finishOrder(label: string) {
    const id = `CH-${Math.floor(1000 + Math.random() * 9000)}`;
    setOrders((p) => [{ id, mode, pay, total, itemsSummary: cart.map((c) => `${c.item.name} (${c.variant}) x${c.qty}`).join(", "), step: 0 }, ...p]);
    setCart([]); setNote(""); setCheckoutOpen(false); setTab("orders"); setFbSaved(`Order ${id} confirmed (${label})`);
  }

  async function onConfirm() {
    if (total < 1 || busy) return;
    setErr("");
    if (pay === "Pay Later") return finishOrder("Pay Later");
    setBusy(true);
    try {
      const ok = await loadRzp();
      const Rzp = (window as any).Razorpay;
      if (!ok || !Rzp) { setErr("Razorpay checkout load nahi ho paya."); setBusy(false); return; }
      const res = await fetch("/razorpay-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intent: "create-order", amountInRupees: total, slug, orderMode: mode }) });
      const raw = await res.text();
      let data: any = {};
      try { data = JSON.parse(raw); } catch { setErr(`Order API (${res.status}): ${raw.slice(0, 120)}`); setBusy(false); return; }
      if (!res.ok || !data?.razorpayOrderId || !data?.keyId) { setErr(data?.error || `Razorpay order create nahi ho paya (${res.status}).`); setBusy(false); return; }
      new Rzp({
        key: data.keyId, amount: data.amount, currency: data.currency || "INR", name: storeName, description: `${mode} Order (${count} items)`, order_id: data.razorpayOrderId,
        handler: async (resp: any) => {
          try {
            const vRes = await fetch("/razorpay-verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intent: "verify-payment", ...resp, orderSummary: { slug, storeName, orderMode: mode, tableOrAddress: note.trim(), itemsCount: count, amountInRupees: total } }) });
            const vData = (await vRes.json()) as any;
            if (!vRes.ok || !vData?.verified) { setErr(vData?.error || "Payment verification fail ho gaya."); setBusy(false); return; }
            finishOrder(`PAID · ${resp.razorpay_payment_id}`);
          } catch (e: any) { setErr(e?.message || "Verify error aaya."); } finally { setBusy(false); }
        },
        modal: { ondismiss: () => { setBusy(false); setErr("Payment complete nahi hua."); } },
      }).open();
    } catch (e: any) { setErr(e?.message || "Razorpay error aaya."); setBusy(false); }
  }

  return (
    <div className="min-h-screen bg-[#120D0A] text-[#F8EFE2] pb-36">
      <style>{`
        @keyframes foodFloatBounce { 0%,100%{transform:translateY(0) scale(1)} 50%{transform:translateY(-5px) scale(1.03)} }
        @keyframes jumpToCart { 0%{transform:translate(-50%,-50%) scale(1);opacity:1} 55%{transform:translate(calc(-50% + var(--dx)*.5),calc(-50% + var(--dy)*.35 - 70px)) scale(1.15);opacity:1} 100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(.3);opacity:.15} }
        .food-bounce{animation:foodFloatBounce 2.2s ease-in-out infinite}
        .fly-cart-item{animation:jumpToCart .55s cubic-bezier(.22,1,.36,1) forwards}
      `}</style>

      {flies.map((f) => (
        <div key={f.id} style={{ left: f.startX, top: f.startY, "--dx": `${f.dx}px`, "--dy": `${f.dy}px` } as React.CSSProperties} className="fly-cart-item pointer-events-none fixed z-50 h-11 w-11 rounded-full border-2 border-[#F59E0B] bg-[#241914] overflow-hidden flex items-center justify-center text-xs font-bold text-[#FBBF24]">
          {f.img ? <img src={f.img} alt="" className="h-full w-full object-cover" /> : "+1"}
        </div>
      ))}

      <div className="max-w-xl mx-auto px-3.5 pt-3 space-y-3.5">
        <header className="rounded-3xl bg-gradient-to-br from-[#231712] via-[#1B120E] to-[#140E0B] border border-[#F59E0B]/25 p-4 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/35 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#FBBF24]">★ 4.8 Royal Kitchen</span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#FFF7ED] mt-1">{storeName}</h1>
              <p className="text-[11px] text-[#C8B6A6]">{address}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <a href={`tel:${phone}`} className="rounded-full bg-[#2A1D17] border border-[#F59E0B]/30 px-3 py-1 text-[11px] font-semibold text-[#FCD34D]">Call</a>
              <button type="button" onClick={() => setVegOnly((v) => !v)} className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${vegOnly ? "bg-emerald-500/20 border-emerald-400 text-emerald-300" : "bg-[#2A1D17] border-white/10 text-[#D6C7B8]"}`}>{vegOnly ? "Pure Veg: ON" : "Pure Veg"}</button>
            </div>
          </div>
          {tab === "home" && (
            <div className="mt-3 relative">
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your favourite food..." className="w-full rounded-2xl bg-[#120D0A] border border-[#F59E0B]/30 focus:border-[#F59E0B] focus:outline-none pl-9 pr-8 py-2.5 text-xs text-[#FFF7ED]" />
              <span className="absolute left-3 top-2.5 text-xs text-[#F59E0B]">🔍</span>
              {search && <button type="button" onClick={() => setSearch("")} className="absolute right-3 top-2 text-xs text-[#A89686]">✕</button>}
            </div>
          )}
        </header>

        {tab === "home" && (
          <>
            <div className="rounded-2xl bg-[#1C1410] border border-white/10 p-1 grid grid-cols-3 gap-1">
              {(["Dine-in", "Takeaway", "Delivery"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-xl py-2 text-xs font-bold ${mode === m ? "bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#140E0B]" : "text-[#B8A696]"}`}>{m}</button>
              ))}
            </div>

            <div onClick={() => setTab("offers")} className="cursor-pointer rounded-2xl bg-gradient-to-r from-[#3B2110] via-[#2B180D] to-[#1E130D] border border-[#F59E0B]/40 p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#FBBF24]">Limited Time Offer</p>
                <p className="text-sm font-extrabold text-white mt-0.5">Flat 20% OFF · Code: HAVELI20</p>
                <p className="text-[11px] text-[#D6C7B8]">Min order ₹120 · Tap for offers →</p>
              </div>
              <span className="food-bounce text-2xl">🎁</span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {cats.map((c) => (
                <button key={c} type="button" onClick={() => setCat(c)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border ${cat === c ? "bg-[#F59E0B] border-[#F59E0B] text-[#140E0B]" : "bg-[#1C1410] border-white/10 text-[#C8B6A6]"}`}>{c}</button>
              ))}
            </div>

            <section className="space-y-3">
              {shown.map((x) => {
                const imgOk = Boolean(x.image) && !broken[x.id];
                return (
                  <div key={x.id} className="rounded-3xl bg-[#1B130F] border border-white/10 p-3 flex items-center gap-3 shadow-md">
                    <div className="relative h-20 w-20 shrink-0 rounded-2xl bg-[#271C16] border border-[#F59E0B]/25 p-1 flex items-center justify-center overflow-hidden">
                      {imgOk ? <img src={x.image} alt={x.name} loading="lazy" onError={() => setBroken((p) => ({ ...p, [x.id]: true }))} className="food-bounce h-full w-full rounded-xl object-cover" /> : <span className="food-bounce text-2xl">🍲</span>}
                      <button type="button" onClick={() => setFavs((p) => ({ ...p, [x.id]: !p[x.id] }))} className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/65 flex items-center justify-center text-xs">{favs[x.id] ? "❤️" : "🤍"}</button>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`h-2.5 w-2.5 rounded-xs border flex items-center justify-center ${x.veg ? "border-emerald-400" : "border-rose-400"}`}><span className={`h-1.5 w-1.5 rounded-full ${x.veg ? "bg-emerald-400" : "bg-rose-400"}`} /></span>
                        <span className="text-[11px] font-bold text-[#FBBF24]">★ {x.rating} ({x.reviews})</span>
                        <span className="text-[10px] rounded-full bg-white/5 px-2 py-0.5 text-[#C8B6A6]">{x.badge}</span>
                      </div>
                      <h3 className="text-sm font-extrabold text-[#FFF7ED] truncate">{x.name}</h3>
                      <p className="text-[11px] text-[#A89686] truncate">{x.desc}</p>
                      <div className="pt-1 flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-[#FBBF24]">₹{x.price}</span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => { setCustItem(x); setCustVar("Regular"); setCustAddons([]); }} className="rounded-xl bg-[#291E18] border border-[#F59E0B]/35 px-2.5 py-1.5 text-[11px] font-semibold text-[#FCD34D]">Customize</button>
                          <button type="button" onClick={(e) => addEntry(x, "Regular", [], e)} className="rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] px-3 py-1.5 text-xs font-extrabold text-[#140E0B]">ADD +</button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          </>
        )}

        {tab === "offers" && (
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-white">Active Offers</h2>
            {[{ code: "HAVELI20", title: "20% OFF up to ₹40", sub: "On orders above ₹
