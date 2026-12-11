import { useEffect, useMemo, useState } from "react";
import type { Route } from "./+types/menu";

type Item = { id: string; name: string; price: number; cat: string; veg: boolean; image?: string; custom?: boolean };
type Mode = "Dine-in" | "Takeaway" | "Delivery";
type Pay = "Pay Later" | "Razorpay";

const DEFAULTS: Item[] = [
  { id: "1", name: "Crispy Veg Burger", price: 99, cat: "Starters", veg: true, image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=300&q=80" },
  { id: "2", name: "Paneer Tikka Roll", price: 139, cat: "Starters", veg: true, image: "https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=300&q=80" },
  { id: "3", name: "Peri-Peri Chicken Bowl", price: 189, cat: "Mains", veg: false, image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80" },
  { id: "4", name: "Cold Coffee Frappe", price: 89, cat: "Drinks", veg: true, image: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=300&q=80" },
  { id: "5", name: "Mini Chocolate", price: 2, cat: "Sweets", veg: true, image: "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=300&q=80" },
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
  return { id: `c-${idx}-${name.toLowerCase().replace(/\s+/g, "-")}`, name, price: Number.isFinite(price) ? price : 99, cat: "Haveli Specials", veg, image: url || undefined, custom: true };
}

function loadCustom(slug: string): Item[] {
  if (typeof window === "undefined") return [];
  const out: Item[] = [], seen = new Set<string>();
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
  return { slug, storeName: slug === "chhoti-haveli" || slug === "menuvibe.pro" ? "Chhoti Haveli" : slug, phone: "+919204296718", deliveryFee: 29, address: "Heritage Dining · Manak Vihar, Ashok Nagar, New Delhi" };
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
  const cats = useMemo(() => ["All", ...Array.from(new Set(items.map((x) => x.cat)))], [items]);
  const shown = useMemo(() => items.filter((x) => (!vegOnly || x.veg) && (cat === "All" || x.cat === cat)), [items, vegOnly, cat]);
  const delFee = mode === "Delivery" && sub > 0 ? deliveryFee : 0;
  const total = sub + delFee;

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
      const ok = await loadRzp(), Rzp = (window as any).Razorpay;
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
    <div className="min-h-screen bg-[#FAF5EC] text-[#2C1E16] pb-32 p-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <header className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C89D54]/40 p-5 shadow-md">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B5654B]/35 bg-[#B5654B]/10 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8E432C]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B5654B] animate-pulse" />Estd 2024 · Curated Experience
            </span>
            <span className="text-[11px] uppercase tracking-wider text-[#8C7762]">{slug}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-wide text-[#7A3B28]">{storeName}</h1>
          <p className="text-xs italic text-[#6E5A48] mt-1">{address}</p>
          <div className="mt-4 pt-3.5 border-t border-[#C89D54]/25 flex flex-wrap items-center justify-between gap-2.5">
            <a href={`tel:${phone}`} className="rounded-2xl bg-[#F4EAD7] hover:bg-[#ECE0C8] border border-[#C89D54]/45 px-3.5 py-2 text-xs font-semibold text-[#6E3927] transition active:scale-95">Concierge · {phone}</a>
            <button type="button" onClick={() => setVegOnly((v) => !v)} className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${vegOnly ? "bg-emerald-100 border-emerald-600 text-emerald-800" : "bg-[#F4EAD7] border-[#C89D54]/40 text-[#5D4B3B]"}`}>{vegOnly ? "Pure Veg: ON" : "Pure Veg Only"}</button>
          </div>
        </header>

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A6652]">Dining Mode</p>
            {mode === "Delivery" && <span className="text-[11px] font-semibold text-[#8E432C]">Delivery Fee: ₹{deliveryFee}</span>}
          </div>
          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#F3E9D6] border border-[#C89D54]/35">
            {(["Dine-in", "Takeaway", "Delivery"] as Mode[]).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-xl py-2.5 text-xs font-semibold transition active:scale-95 ${mode === m ? "bg-gradient-to-r from-[#B8694E] to-[#9A4E35] text-[#FFFDF9] font-bold shadow" : "text-[#6A5745] hover:text-[#2C1E16]"}`}>{m}</button>
            ))}
          </div>
        </section>

        <section className="flex items-center gap-2 overflow-x-auto pb-1">
          {cats.map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition active:scale-95 ${cat === c ? "bg-[#8E432C] border-[#8E432C] text-[#FFFDF9]" : "bg-[#FFFDF9] border-[#C89D54]/40 text-[#6A5745] hover:border-[#8E432C]"}`}>{c}</button>
          ))}
        </section>

        {done && <div className="rounded-2xl bg-emerald-50 border border-emerald-500/40 p-4 text-xs font-medium text-emerald-900">{done}</div>}

        <section className="space-y-3">
          {shown.map((x) => {
            const imgOk = Boolean(x.image) && !broken[x.id];
            return (
              <div key={x.id} className="rounded-2xl bg-[#FFFDF9] border border-[#C89D54]/45 hover:border-[#9E4F36] hover:-translate-y-0.5 p-3.5 flex items-center justify-between gap-3.5 shadow-sm transition duration-200">
                <div className="h-20 w-20 shrink-0 rounded-xl overflow-hidden bg-[#F4EAD7] border border-[#C89D54]/40 flex items-center justify-center">
                  {imgOk ? <img src={x.image} alt={x.name} loading="lazy" onError={() => setBroken((p) => ({ ...p, [x.id]: true }))} className="h-full w-full object-cover" /> : <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E432C] px-1.5 text-center">No Photo</span>}
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-block h-2.5 w-2.5 rounded-full ${x.veg ? "bg-emerald-600" : "bg-rose-600"}`} />
                    <p className="text-sm sm:text-[15px] font-bold text-[#2C1E16] truncate">{x.name}</p>
                    {x.custom && <span className="rounded-full bg-[#F4E3C3] border border-[#C89D54]/60 px-2.5 py-0.5 text-[10px] font-semibold text-[#7A3B28]">Haveli Special</span>}
                  </div>
                  <p className="text-[11px] text-[#7D6955]">{x.cat} · {x.veg ? "Vegetarian" : "Non-Vegetarian"}</p>
                  <p className="text-sm font-bold text-[#8E432C] pt-0.5">₹{x.price}</p>
                </div>
                <button type="button" onClick={() => { setCount((n) => n + 1); setSub((s) => s + x.price); setDone(""); setErr(""); }} className="shrink-0 rounded-xl bg-gradient-to-r from-[#E6C588] to-[#C89D54] hover:brightness-105 text-[#3A2314] font-bold text-xs px-3.5 py-2.5 border border-[#B0833B]/40 shadow-sm transition active:scale-95">+ Add</button>
              </div>
            );
          })}
        </section>

        {count > 0 && !open && (
          <div className="fixed bottom-4 inset-x-4 max-w-2xl mx-auto z-30 rounded-2xl bg-[#FFFDF9]/95 border-2 border-[#C89D54]/60 px-4 py-3.5 flex items-center justify-between gap-3 shadow-xl">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E432C] font-bold">{mode} · Selected Tray</p>
              <p className="text-xs sm:text-sm font-bold text-[#2C1E16] truncate">{count} item(s) · ₹{total}</p>
            </div>
            <button type="button" onClick={() => { setErr(""); setOpen(true); }} className="shrink-0 rounded-xl bg-gradient-to-r from-[#E6C588] to-[#C89D54] text-[#3A2314] font-bold px-4 py-2 text-xs border border-[#B0833B]/40 transition active:scale-95">Proceed to Checkout →</button>
          </div>
        )}

        {count > 0 && open && (
          <section className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C89D54]/55 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#C89D54]/25 pb-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#8E432C] font-bold">Order Summary</p>
                <h2 className="text-base font-bold text-[#2C1E16] mt-0.5">Checkout · {mode}</h2>
              </div>
              <button type="button" onClick={() => { setErr(""); setOpen(false); }} className="rounded-xl border border-[#C89D54]/40 px-3 py-1.5 text-xs font-semibold text-[#6A5745]">Close</button>
            </div>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === "Dine-in" ? "Table number (e.g. Table 2)" : mode === "Delivery" ? "Delivery address in Ashok Nagar / nearby" : "Pickup note (optional)"} className="w-full rounded-2xl bg-[#FAF5EC] border border-[#C89D54]/45 focus:border-[#8E432C] focus:outline-none px-3.5 py-2.5 text-xs text-[#2C1E16]" />
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6652]">Payment Method</p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["Razorpay", "Pay Later"] as Pay[]).map((pm) => (
                  <button key={pm} type="button" onClick={() => { setPay(pm); setErr(""); }} className={`rounded-2xl py-2.5 text-xs font-semibold border transition ${pay === pm ? "bg-[#F4E3C3] text-[#7A3B28] border-[#8E432C]" : "bg-[#FAF5EC] text-[#6A5745] border-[#C89D54]/35"}`}>{pm}</button>
                ))}
              </div>
            </div>
            {pay === "Razorpay" && <div className="rounded-2xl bg-[#FAF5EC] border border-[#C89D54]/35 p-3 text-[11px] text-[#6A5745]"><p>Payment Razorpay checkout se verify hoga. Bina verified payment ke order confirm nahi hoga.</p></div>}
            {err && <div className="rounded-xl bg-rose-50 border border-rose-300 p-3 text-xs text-rose-800">{err}</div>}
            <div className="border-t pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#6A5745]"><span>Items Total</span><span>₹{sub}</span></div>
              {delFee > 0 && <div className="flex justify-between text-[#6A5745]"><span>Delivery Fee</span><span>₹{delFee}</span></div>}
              <div className="flex justify-between text-sm font-bold text-[#2C1E16] pt-1.5 border-t border-[#C89D54]/20"><span>Total Payable</span><span className="text-[#8E432C] text-base">₹{total}</span></div>
            </div>
            <button type="button" disabled={busy} onClick={onConfirm} className="w-full rounded-2xl bg-gradient-to-r from-[#E6C588] to-[#C89D54] text-[#3A2314] font-bold py-3 text-xs sm:text-sm border border-[#B0833B]/40 disabled:opacity-60 transition active:scale-95">
              {busy ? "Processing..." : pay === "Razorpay" ? `Pay & Order · ₹${total}` : `Place Order · ₹${total}`}
            </button>
          </section>
        )}
      </div>
    </div>
  );
                }
