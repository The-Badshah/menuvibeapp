import { useEffect, useMemo, useState } from "react";
import type { Route } from "./+types/menu";

type Item = { id: string; name: string; price: number; cat: string; badge: string; veg: boolean; image?: string; custom?: boolean };
type Mode = "Dine-in" | "Takeaway" | "Delivery";
type Pay = "Pay Later" | "Razorpay";

const DEFAULTS: Item[] = [
  { id: "1", name: "Steamed Momos", price: 79, cat: "Haveli Specials", badge: "Chef's Signature", veg: true, image: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=300&q=80" },
  { id: "2", name: "Chawmin", price: 10, cat: "Haveli Specials", badge: "House Special", veg: true, image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80" },
  { id: "3", name: "Paneer Tikka Roll", price: 139, cat: "Starters", badge: "Starter", veg: true, image: "https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=300&q=80" },
  { id: "4", name: "Peri-Peri Chicken Bowl", price: 189, cat: "Mains", badge: "Haveli Bowl", veg: false, image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80" },
  { id: "5", name: "Cold Coffee Frappe", price: 89, cat: "Drinks", badge: "Chilled", veg: true, image: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=300&q=80" },
  { id: "6", name: "Mini Chocolate", price: 2, cat: "Sweets", badge: "Sweet Treat", veg: true, image: "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=300&q=80" },
];

function parseCustom(rawText: string, idx: number, img?: string): Item | null {
  const clean = rawText.trim();
  if (!clean) return null;
  const url = (img || clean.match(/(https?:\/\/[^\s|]+)/i)?.[1] || "").trim();
  const noUrl = clean.replace(/(https?:\/\/[^\s|]+)/gi, "").trim();
  const m = noUrl.match(/^(.*?)\s*[-–—:|@]\s*₹?\s*(\d+(?:\.\d+)?)\s*$/);
  const name = (m ? m[1] : noUrl).trim() || clean;
  const price = m ? Math.max(1, Math.round(Number(m[2]))) : 99;
  const veg = !["chicken", "mutton", "egg", "fish", "non-veg", "non veg"].some((k) => noUrl.toLowerCase().includes(k));
  return { id: `c-${idx}-${name.toLowerCase().replace(/\s+/g, "-")}`, name, price: Number.isFinite(price) ? price : 99, cat: "Haveli Specials", badge: veg ? "House Special" : "Haveli Bowl", veg, image: url || undefined, custom: true };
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
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (name.slice(0, 2) || "CH").toUpperCase();
}

export async function loader({ params }: Route.LoaderArgs) {
  const slug = params.slug || "chhoti-haveli";
  return {
    slug,
    storeName: slug === "chhoti-haveli" || slug === "menuvibe.pro" ? "Chhoti Haveli" : slug,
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

  useEffect(() => { setCustom(loadCustom(slug)); }, [slug]);

  const items = useMemo(() => [...custom, ...DEFAULTS], [custom]);
  const cats = useMemo(() => {
    const dynamicCats = Array.from(new Set(items.map((x) => x.cat)));
    return Array.from(new Set(["All", "Haveli Specials", "Starters", "Mains", "Drinks", "Sweets", ...dynamicCats]));
  }, [items]);
  const shown = useMemo(() => items.filter((x) => (!vegOnly || x.veg) && (cat === "All" || x.cat === cat)), [items, vegOnly, cat]);
  const delFee = mode === "Delivery" && sub > 0 ? deliveryFee : 0;
  const total = sub + delFee;
  const monogram = makeMonogram(storeName);

  function finish(label: string) {
    setDone(`Order confirmed at ${storeName}: ${count} item(s), ₹${total} · ${mode}${note.trim() ? ` (${note.trim()})` : ""} · ${label}`);
    setCount(0); setSub(0); setNote(""); setOpen(false);
  }

  async function onConfirm() {
    if (total < 1 || busy) return;
    setErr("");
    if (pay === "Pay Later") return finish("Pay Later");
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
            finish(`PAID via Razorpay (${resp.razorpay_payment_id})`);
          } catch (e: any) { setErr(e?.message || "Verify error aaya."); } finally { setBusy(false); }
        },
        modal: { ondismiss: () => { setBusy(false); setErr("Payment complete nahi hua. Order confirm nahi kiya gaya."); } },
      }).open();
    } catch (e: any) { setErr(e?.message || "Razorpay start karne mein error aaya."); setBusy(false); }
  }

  return (
    <div className="min-h-screen bg-[#FBF6EC] text-[#2B1D14] pb-32">
      <div className="max-w-xl mx-auto px-3.5 pt-3 space-y-3.5">
        <header className="rounded-[26px] bg-gradient-to-b from-[#F5E8CE] via-[#FBF6EC] to-[#FFFDF9] border-[1.5px] border-[#C69749]/65 px-5 pt-6 pb-5 text-center shadow-sm">
          <div className="mx-auto mb-2 flex items-center justify-center gap-2">
            <span className="h-[1px] w-10 bg-[#B87A4B]" />
            <div className="h-11 w-11 rounded-full bg-[#FFFDF9] border border-[#B87A4B]/70 flex items-center justify-center font-serif text-sm font-bold text-[#7A3B28]">{monogram}</div>
            <span className="h-[1px] w-10 bg-[#B87A4B]" />
          </div>
          <h1 className="font-serif text-[26px] sm:text-[30px] font-bold uppercase text-[#7A3B28]">{storeName}</h1>
          <p className="font-serif italic text-xs sm:text-sm text-[#5E4A3A] mt-0.5">{address}</p>
          <div className="mt-3 flex justify-center">
            <span className="inline-flex items-center rounded-full border border-[#B87A4B]/50 bg-[#FFFDF9]/90 px-4 py-1 text-[10px] font-semibold uppercase text-[#7A3B28]">ESTD 2024 · CURATED EXPERIENCE</span>
          </div>
          <div className="mt-3.5 pt-3 border-t border-[#C89D54]/30 flex items-center justify-between gap-2">
            <a href={`tel:${phone}`} className="rounded-full bg-[#FFFDF9] border border-[#C89D54]/55 px-3 py-1.5 text-[11px] font-semibold text-[#6E3927]">{phone}</a>
            <button type="button" onClick={() => setVegOnly((v) => !v)} className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold ${vegOnly ? "bg-emerald-50 border-emerald-700 text-emerald-800" : "bg-[#FFFDF9] border-[#C89D54]/55 text-[#5E4A3A]"}`}>{vegOnly ? "Pure Veg: ON" : "Pure Veg"}</button>
          </div>
        </header>

        <section className="space-y-1">
          <div className="rounded-full bg-[#F7EFE0] border border-[#C89D54]/50 p-1 grid grid-cols-3 gap-1">
            {(["Dine-in", "Takeaway", "Delivery"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-full py-2 px-2 text-xs font-semibold ${mode === m ? "bg-gradient-to-r from-[#C87A5B] via-[#B46246] to-[#9A4E35] text-[#FFFDF9] font-bold" : "text-[#5C4838]"}`}>{m}</button>
            ))}
          </div>
          {mode === "Delivery" && <p className="text-right pr-2 text-[11px] font-semibold text-[#8E432C]">Delivery Fee: ₹{deliveryFee}</p>}
        </section>

        <section className="flex items-center gap-2 overflow-x-auto pb-1">
          {cats.map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border ${cat === c ? "bg-[#FFFDF9] border-[#9E4F36] text-[#7A3B28] font-semibold" : "bg-[#FFFDF9]/90 border-[#C89D54]/50 text-[#5E4A3A]"}`}>{c}</button>
          ))}
        </section>

        {done && <div className="rounded-2xl bg-emerald-50 border border-emerald-600/40 p-3.5 text-xs font-medium text-emerald-900">{done}</div>}

        <section className="space-y-2.5">
          {shown.map((x) => {
            const imgOk = Boolean(x.image) && !broken[x.id];
            return (
              <div key={x.id} className="rounded-2xl bg-[#FFFDF9] border border-[#C89D54]/55 p-2.5 pr-3 flex items-center justify-between gap-3">
                <div className="h-16 w-16 shrink-0 rounded-xl overflow-hidden bg-[#F5EBD6] border border-[#C89D54]/50 flex items-center justify-center">
                  {imgOk ? <img src={x.image} alt={x.name} loading="lazy" onError={() => setBroken((p) => ({ ...p, [x.id]: true }))} className="h-full w-full object-cover" /> : <span className="text-[10px] font-bold uppercase text-[#8E432C] px-1 text-center">No Photo</span>}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-bold text-[#2B1D14] truncate">{x.name} — ₹{x.price}</p>
                  <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${x.veg ? "bg-[#F6F2E7] border-[#9BB89F] text-[#3E5C43]" : "bg-[#FDF2F0] border-[#D79A8E] text-[#8E3B2E]"}`}>{x.custom ? "Haveli Special" : x.badge}</span>
                </div>
                <button type="button" onClick={() => { setCount((n) => n + 1); setSub((s) => s + x.price); setDone(""); setErr(""); }} className="shrink-0 rounded-[12px] bg-gradient-to-b from-[#F1D59B] via-[#DFB76B] to-[#C89C4E] text-[#4A2B14] font-semibold text-xs px-3.5 py-1.5 border border-[#B3863B]/75">+ Add</button>
              </div>
            );
          })}
        </section>

        {count > 0 && !open && (
          <div className="fixed bottom-3 inset-x-3 max-w-xl mx-auto z-30 rounded-[22px] bg-gradient-to-r from-[#E6C586] via-[#F2DA9F] to-[#DFB86C] border-[1.5px] border-[#B4863B]/75 px-4 py-2.5 flex items-center justify-between gap-2.5 shadow-xl">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#3A2314] truncate">{count} item(s) · ₹{total}</p>
              <p className="text-[11px] font-medium text-[#5A3A22] truncate">({mode})</p>
            </div>
            <button type="button" onClick={() => { setErr(""); setOpen(true); }} className="shrink-0 rounded-full bg-gradient-to-r from-[#EED093] via-[#DFB76B] to-[#C79B4C] text-[#3A2314] font-bold text-xs px-4 py-2 border border-[#9E722B]/70">+ Proceed to Checkout →</button>
          </div>
        )}

        {count > 0 && open && (
          <section className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C89D54]/60 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#C89D54]/30 pb-3">
              <h2 className="font-serif text-base font-bold text-[#7A3B28]">Checkout · {mode}</h2>
              <button type="button" onClick={() => { setErr(""); setOpen(false); }} className="rounded-full border border-[#C89D54]/50 bg-[#FBF6EC] px-3.5 py-1.5 text-xs font-semibold text-[#6A5745]">Close</button>
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={mode === "Dine-in" ? "Table number (e.g. Table 2)" : mode === "Delivery" ? "Delivery address" : "Pickup note"}
              className="w-full rounded-2xl bg-[#FBF6EC] border border-[#C89D54]/50 px-3.5 py-2.5 text-xs text-[#2B1D14]"
            />

            <div className="grid grid-cols-2 gap-2.5">
              {(["Razorpay", "Pay Later"] as Pay[]).map((pm) => (
                <button key={pm} type="button" onClick={() => { setPay(pm); setErr(""); }} className={`rounded-2xl py-2.5 text-xs font-semibold border ${pay === pm ? "bg-[#F4E3C3] text-[#7A3B28] border-[#8E432C]" : "bg-[#FBF6EC] text-[#6A5745] border-[#C89D54]/40"}`}>{pm}</button>
              ))}
            </div>

            {err && <div className="rounded-xl bg-rose-50 border border-rose-300 p-3 text-xs text-rose-800">{err}</div>}

            <div className="border-t border-[#C89D54]/25 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#6A5745]"><span>Items Total</span><span>₹{sub}</span></div>
              {delFee > 0 && <div className="flex justify-between text-[#6A5745]"><span>Delivery Fee</span><span>₹{delFee}</span></div>}
              <div className="flex justify-between text-sm font-bold text-[#2B1D14] pt-1.5 border-t border-[#C89D54]/25"><span>Total Payable</span><span className="text-[#8E432C] text-base">₹{total}</span></div>
            </div>

            <button type="button" disabled={busy} onClick={onConfirm} className="w-full rounded-full bg-gradient-to-r from-[#EED093] via-[#DFB76B] to-[#C79B4C] text-[#3A2314] font-bold py-3 text-xs sm:text-sm border border-[#9E722B]/70 disabled:opacity-60">
              {busy ? "Processing..." : pay === "Razorpay" ? `Pay & Order · ₹${total}` : `Place Order · ₹${total}`}
            </button>
          </section>
        )}
      </div>
    </div>
  );
                }
    
