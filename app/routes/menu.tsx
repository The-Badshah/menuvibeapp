import { useEffect, useMemo, useRef, useState } from "react";
import type { Route } from "./+types/menu";

type Item = {
  id: string;
  name: string;
  price: number;
  cat: string;
  badge: string;
  veg: boolean;
  rating: number;
  reviews: number;
  desc: string;
  image?: string;
  custom?: boolean;
};

type CartEntry = {
  key: string;
  item: Item;
  qty: number;
  variant: string;
  addons: string[];
  unitPrice: number;
};

type OrderRecord = {
  id: string;
  date: string;
  mode: Mode;
  pay: Pay;
  note: string;
  total: number;
  itemsSummary: string;
  step: number; // 0..4
  rated?: number;
  feedback?: string;
};

type Tab = "home" | "offers" | "orders" | "favorite" | "account";
type Mode = "Dine-in" | "Takeaway" | "Delivery";
type Pay = "Pay Later" | "Razorpay";

type FlyDot = {
  id: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  img?: string;
};

const DEFAULTS: Item[] = [
  {
    id: "1",
    name: "Steamed Momos",
    price: 79,
    cat: "Haveli Specials",
    badge: "Chef's Signature",
    veg: true,
    rating: 4.8,
    reviews: 124,
    desc: "Juicy hand-folded dumplings served with spicy red chutney.",
    image:
      "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "2",
    name: "Chawmin",
    price: 60,
    cat: "Haveli Specials",
    badge: "House Special",
    veg: true,
    rating: 4.6,
    reviews: 98,
    desc: "Wok-tossed street-style noodles with crisp veggies and smoky sauces.",
    image:
      "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "3",
    name: "Paneer Tikka Roll",
    price: 139,
    cat: "Starters",
    badge: "Bestseller",
    veg: true,
    rating: 4.9,
    reviews: 152,
    desc: "Char-grilled cottage cheese wrapped in flaky roomali with mint mayo.",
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
    rating: 4.7,
    reviews: 87,
    desc: "Spiced grilled chicken over herbed rice with creamy garlic drizzle.",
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
    rating: 4.8,
    reviews: 110,
    desc: "Thick velvety iced coffee topped with rich cocoa froth.",
    image:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=300&q=80",
  },
  {
    id: "6",
    name: "Royal Brownie Bite",
    price: 69,
    cat: "Sweets",
    badge: "Sweet Treat",
    veg: true,
    rating: 4.9,
    reviews: 76,
    desc: "Warm dark chocolate fudge bite with roasted almond crunch.",
    image:
      "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=300&q=80",
  },
];

const VARIANTS = [
  { label: "Regular", extra: 0 },
  { label: "Large (+₹40)", extra: 40 },
];

const ADDONS = [
  { label: "Extra Cheese", extra: 25 },
  { label: "Spicy Dip", extra: 15 },
  { label: "Mint Mayo", extra: 15 },
];

const ORDER_STEPS = [
  "Order Placed",
  "Accepted by Kitchen",
  "Preparing Fresh",
  "Ready / Out for Delivery",
  "Completed",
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
    rating: 4.8,
    reviews: 24,
    desc: "Freshly prepared specialty dish from our kitchen.",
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
  const [tab, setTab] = useState<Tab>("home");
  const [custom, setCustom] = useState<Item[]>([]);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("All");
  const [vegOnly, setVegOnly] = useState(false);

  // Cart & Flying animation
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [flies, setFlies] = useState<FlyDot[]>([]);
  const [cartPulse, setCartPulse] = useState(false);
  const cartBarRef = useRef<HTMLDivElement | null>(null);

  // Customize Modal
  const [custItem, setCustItem] = useState<Item | null>(null);
  const [custVar, setCustVar] = useState("Regular");
  const [custAddons, setCustAddons] = useState<string[]>([]);

  // Checkout Drawer
  const [mode, setMode] = useState<Mode>("Dine-in");
  const [pay, setPay] = useState<Pay>("Razorpay");
  const [note, setNote] = useState("");
  const [coupon, setCoupon] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Favorites, Orders & Account
  const [favs, setFavs] = useState<Record<string, boolean>>({
    "1": true,
    "3": true,
  });
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [profile, setProfile] = useState({
    name: "Guest Foodie",
    phone: "+91 98765 43210",
    savedAddress: "Ashok Nagar, New Delhi",
  });
  const [fbStars, setFbStars] = useState(5);
  const [fbText, setFbText] = useState("");
  const [fbSaved, setFbSaved] = useState("");
  const [reviewsList, setReviewsList] = useState([
    {
      user: "Aarav S.",
      stars: 5,
      comment: "Steamed Momos aur Cold Coffee dono zabardast hain!",
    },
    {
      user: "Priya M.",
      stars: 5,
      comment: "Fast service aur Paneer Tikka Roll bilkul fresh tha.",
    },
  ]);

  useEffect(() => {
    setCustom(loadCustom(slug));
  }, [slug]);

  // Simulate live order status progression
  useEffect(() => {
    const t = setInterval(() => {
      setOrders((prev) =>
        prev.map((o) => (o.step < 4 ? { ...o, step: o.step + 1 } : o))
      );
    }, 9000);
    return () => clearInterval(t);
  }, []);

  const items = useMemo(() => [...custom, ...DEFAULTS], [custom]);
  const cats = useMemo(() => {
    const dyn = Array.from(new Set(items.map((x) => x.cat)));
    return Array.from(
      new Set([
        "All",
        "Haveli Specials",
        "Starters",
        "Mains",
        "Drinks",
        "Sweets",
        ...dyn,
      ])
    );
  }, [items]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((x) => {
      if (vegOnly && !x.veg) return false;
      if (cat !== "All" && x.cat !== cat) return false;
      if (q && !`${x.name} ${x.cat} ${x.desc}`.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [items, vegOnly, cat, search]);

  const favItems = useMemo(
    () => items.filter((x) => favs[x.id]),
    [items, favs]
  );

  const count = useMemo(
    () => cart.reduce((s, c) => s + c.qty, 0),
    [cart]
  );
  const sub = useMemo(
    () => cart.reduce((s, c) => s + c.unitPrice * c.qty, 0),
    [cart]
  );
  const discount =
    coupon.trim().toUpperCase() === "HAVELI20" && sub >= 120
      ? Math.min(40, Math.round(sub * 0.2))
      : 0;
  const delFee = mode === "Delivery" && sub > 0 ? deliveryFee : 0;
  const total = Math.max(0, sub - discount + delFee);

  function triggerJumpToCart(
    e: React.MouseEvent<HTMLElement>,
    img?: string
  ) {
    const rect = e.currentTarget.getBoundingClientRect();
    const targetRect = cartBarRef.current?.getBoundingClientRect();
    const startX = rect.left + rect.width / 2;
    const startY = rect.top + rect.height / 2;
    const endX = targetRect
      ? targetRect.left + targetRect.width / 2
      : window.innerWidth / 2;
    const endY = targetRect ? targetRect.top + 16 : window.innerHeight - 84;
    const id = Date.now() + Math.random();
    setFlies((prev) => [
      ...prev,
      { id, startX, startY, dx: endX - startX, dy: endY - startY, img },
    ]);
    setTimeout(() => {
      setFlies((prev) => prev.filter((f) => f.id !== id));
      setCartPulse(true);
      setTimeout(() => setCartPulse(false), 320);
    }, 520);
  }

  function addEntry(
    item: Item,
    variant = "Regular",
    addons: string[] = [],
    e?: React.MouseEvent<HTMLElement>
  ) {
    if (e) triggerJumpToCart(e, item.image);
    const vExtra = VARIANTS.find((v) => v.label === variant)?.extra || 0;
    const aExtra = addons.reduce(
      (s, a) => s + (ADDONS.find((x) => x.label === a)?.extra || 0),
      0
    );
    const unitPrice = item.price + vExtra + aExtra;
    const key = `${item.id}::${variant}::${addons.slice().sort().join(",")}`;
    setCart((prev) => {
      const idx = prev.findIndex((p) => p.key === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [...prev, { key, item, qty: 1, variant, addons, unitPrice }];
    });
    setErr("");
  }

  function updateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  }

  function openCustomize(item: Item) {
    setCustItem(item);
    setCustVar("Regular");
    setCustAddons([]);
  }

  function finishOrder(payLabel: string) {
    const newOrder: OrderRecord = {
      id: `CH-${Math.floor(1000 + Math.random() * 9000)}`,
      date: "Just now",
      mode,
      pay,
      note: note.trim(),
      total,
      itemsSummary: cart
        .map((c) => `${c.item.name} (${c.variant}) x${c.qty}`)
        .join(", "),
      step: 0,
    };
    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    setNote("");
    setCheckoutOpen(false);
    setTab("orders");
    setFbSaved(`Order ${newOrder.id} confirmed (${payLabel})`);
  }

  async function onConfirm() {
    if (total < 1 || busy) return;
    setErr("");
    if (pay === "Pay Later") return finishOrder("Pay Later");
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
            finishOrder(`PAID · ${resp.razorpay_payment_id}`);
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
    <div className="min-h-screen bg-[#120D0A] text-[#F8EFE2] pb-36 selection:bg-[#F59E0B] selection:text-[#120D0A]">
      <style>{`
        @keyframes foodFloatBounce {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-5px) scale(1.03); }
        }
        @keyframes jumpToCart {
          0% {
            transform: translate(-50%, -50%) scale(1);
            opacity: 1;
          }
          55% {
            transform: translate(calc(-50% + var(--dx) * 0.5), calc(-50% + var(--dy) * 0.35 - 70px)) scale(1.15);
            opacity: 1;
          }
          100% {
            transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.3);
            opacity: 0.15;
          }
        }
        .food-bounce {
          animation: foodFloatBounce 2.2s ease-in-out infinite;
        }
        .fly-cart-item {
          animation: jumpToCart 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Flying Jump-to-Cart Elements */}
      {flies.map((f) => (
        <div
          key={f.id}
          style={
            {
              left: f.startX,
              top: f.startY,
              "--dx": `${f.dx}px`,
              "--dy": `${f.dy}px`,
            } as React.CSSProperties
          }
          className="fly-cart-item pointer-events-none fixed z-50 h-11 w-11 rounded-full border-2 border-[#F59E0B] bg-[#241914] shadow-[0_0_20px_rgba(245,158,11,0.7)] overflow-hidden flex items-center justify-center text-xs font-bold text-[#FBBF24]"
        >
          {f.img ? (
            <img src={f.img} alt="" className="h-full w-full object-cover" />
          ) : (
            "+1"
          )}
        </div>
      ))}

      <div className="max-w-xl mx-auto px-3.5 pt-3 space-y-3.5">
        {/* Top Brand Header */}
        <header className="rounded-3xl bg-gradient-to-br from-[#231712] via-[#1B120E] to-[#140E0B] border border-[#F59E0B]/25 p-4 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/35 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FBBF24]">
                ★ 4.8 Royal Kitchen
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#FFF7ED] mt-1">
                {storeName}
              </h1>
              <p className="text-[11px] text-[#C8B6A6]">{address}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <a
                href={`tel:${phone}`}
                className="rounded-full bg-[#2A1D17] border border-[#F59E0B]/30 px-3 py-1 text-[11px] font-semibold text-[#FCD34D]"
              >
                Call
              </a>
              <button
                type="button"
                onClick={() => setVegOnly((v) => !v)}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  vegOnly
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                    : "bg-[#2A1D17] border-white/10 text-[#D6C7B8]"
                }`}
              >
                {vegOnly ? "Pure Veg: ON" : "Pure Veg"}
              </button>
            </div>
          </div>

          {/* Search Your Favourite Food */}
          {tab === "home" && (
            <div className="mt-3 relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your favourite food..."
                className="w-full rounded-2xl bg-[#120D0A] border border-[#F59E0B]/30 focus:border-[#F59E0B] focus:outline-none pl-9 pr-8 py-2.5 text-xs text-[#FFF7ED] placeholder:text-[#8E7B6B]"
              />
              <span className="absolute left-3 top-2.5 text-xs text-[#F59E0B]">
                🔍
              </span>
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-2 text-xs text-[#A89686]"
                >
                  ✕
                </button>
              )}
            </div>
          )}
        </header>

        {/* HOME TAB */}
        {tab === "home" && (
          <>
            {/* Mode Switcher */}
            <div className="rounded-2xl bg-[#1C1410] border border-white/10 p-1 grid grid-cols-3 gap-1">
              {(["Dine-in", "Takeaway", "Delivery"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-xl py-2 text-xs font-bold transition ${
                    mode === m
                              ? "bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#140E0B] shadow"
                      : "text-[#B8A696]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* Limited Time Offer Banner */}
            <div
              onClick={() => setTab("offers")}
              className="cursor-pointer rounded-2xl bg-gradient-to-r from-[#3B2110] via-[#2B180D] to-[#1E130D] border border-[#F59E0B]/40 p-3.5 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#FBBF24]">
                  Limited Time Offer
                </p>
                <p className="text-sm font-extrabold text-white mt-0.5">
                  Flat 20% OFF · Code: HAVELI20
                </p>
                <p className="text-[11px] text-[#D6C7B8]">
                  Min order ₹120 · Tap to view all offers →
                </p>
              </div>
              <span className="food-bounce text-2xl">🎁</span>
            </div>

            {/* Category Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {cats.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                    cat === c
                      ? "bg-[#F59E0B] border-[#F59E0B] text-[#140E0B]"
                      : "bg-[#1C1410] border-white/10 text-[#C8B6A6]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Food Cards */}
            <section className="space-y-3">
              {shown.map((x) => {
                const imgOk = Boolean(x.image) && !broken[x.id];
                const isFav = Boolean(favs[x.id]);
                return (
                  <div
                    key={x.id}
                    className="rounded-3xl bg-[#1B130F] border border-white/10 p-3 flex items-center gap-3 shadow-md"
                  >
                    <div className="relative h-20 w-20 shrink-0 rounded-2xl bg-[#271C16] border border-[#F59E0B]/25 p-1 flex items-center justify-center overflow-hidden">
                      {imgOk ? (
                        <img
                          src={x.image}
                          alt={x.name}
                          loading="lazy"
                          onError={() =>
                            setBroken((p) => ({ ...p, [x.id]: true }))
                          }
                          className="food-bounce h-full w-full rounded-xl object-cover"
                        />
                      ) : (
                        <span className="food-bounce text-2xl">🍲</span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setFavs((p) => ({ ...p, [x.id]: !p[x.id] }))
                        }
                        aria-label="Favorite"
                        className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/65 flex items-center justify-center text-xs"
                      >
                        {isFav ? "❤️" : "🤍"}
                      </button>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-xs border flex items-center justify-center ${
                            x.veg ? "border-emerald-400" : "border-rose-400"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              x.veg ? "bg-emerald-400" : "bg-rose-400"
                            }`}
                          />
                        </span>
                        <span className="text-[11px] font-bold text-[#FBBF24]">
                          ★ {x.rating} ({x.reviews})
                        </span>
                        <span className="text-[10px] rounded-full bg-white/5 px-2 py-0.5 text-[#C8B6A6]">
                          {x.badge}
                        </span>
                      </div>

                      <h3 className="text-sm font-extrabold text-[#FFF7ED] truncate">
                        {x.name}
                      </h3>
                      <p className="text-[11px] text-[#A89686] line-clamp-1">
                        {x.desc}
                      </p>

                      <div className="pt-1 flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-[#FBBF24]">
                          ₹{x.price}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCustomize(x)}
                            className="rounded-xl bg-[#291E18] border border-[#F59E0B]/35 px-2.5 py-1.5 text-[11px] font-semibold text-[#FCD34D] active:scale-95"
                          >
                            Customize
                          </button>
                          <button
                            type="button"
                            onClick={(e) => addEntry(x, "Regular", [], e)}
                            className="rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] px-3 py-1.5 text-xs font-extrabold text-[#140E0B] shadow active:scale-95"
                          >
                            ADD +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          </>
        )}

        {/* OFFERS TAB */}
        {tab === "offers" && (
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-[#FFF7ED]">
              Active Offers & Deals
            </h2>
            {[
              {
                code: "HAVELI20",
                title: "20% OFF up to ₹40",
                sub: "Valid on orders above ₹120 across all categories.",
              },
              {
                code: "DINEIN10",
                title: "Free Spicy Dip on Dine-in",
                sub: "Customize any starter or momos on table orders.",
              },
            ].map((of) => (
              <div
                key={of.code}
                className="rounded-3xl bg-[#1B130F] border border-[#F59E0B]/35 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <span className="rounded-md bg-[#F59E0B]/20 px-2 py-0.5 text-[11px] font-bold text-[#FBBF24]">
                    {of.code}
                  </span>
                  <h3 className="text-sm font-extrabold text-white mt-1.5">
                    {of.title}
                  </h3>
                  <p className="text-xs text-[#A89686] mt-0.5">{of.sub}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCoupon(of.code);
                    setTab("home");
                  }}
                  className="shrink-0 rounded-xl bg-[#F59E0B] px-3 py-2 text-xs font-extrabold text-[#140E0B]"
                >
                  Apply
                </button>
              </div>
            ))}
          </section>
        )}

        {/* ORDERS TAB */}
        {tab === "orders" && (
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-[#FFF7ED]">
              Live Order Tracking & History
            </h2>
            {fbSaved && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/40 p-3 text-xs text-emerald-200">
                {fbSaved}
              </div>
            )}
            {orders.length === 0 ? (
              <div className="rounded-3xl bg-[#1B130F] border border-white/10 p-6 text-center space-y-2">
                <p className="text-sm font-bold text-[#FFF7ED]">
                  Abhi koi active order nahi hai
                </p>
                <button
                  type="button"
                  onClick={() => setTab("home")}
                  className="rounded-full bg-[#F59E0B] px-4 py-2 text-xs font-extrabold text-[#140E0B]"
                >
                  Explore Menu
                </button>
              </div>
            ) : (
              orders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-3xl bg-[#1B130F] border border-[#F59E0B]/30 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-extrabold text-[#FBBF24]">
                        {o.id} · {o.mode}
                      </p>
                      <p className="text-[11px] text-[#A89686]">
                        {o.itemsSummary}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-white">
                      ₹{o.total}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {ORDER_STEPS.map((st, idx) => {
                      const doneStep = idx <= o.step;
                      return (
                        <div
                          key={st}
                          className="flex items-center gap-2 text-xs"
                        >
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              doneStep ? "bg-[#F59E0B]" : "bg-white/15"
                            }`}
                          />
                          <span
                            className={
                              doneStep
                                ? "font-semibold text-[#FFF7ED]"
                                : "text-[#7D6C5E]"
                            }
                          >
                            {st}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                    <span className="text-[11px] text-[#C8B6A6]">
                      Rate this order:
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() =>
                            setOrders((prev) =>
                              prev.map((x) =>
                                x.id === o.id ? { ...x, rated: star } : x
                              )
                            )
                          }
                          className="text-sm"
                        >
                          {(o.rated || 0) >= star ? "⭐" : "☆"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* FAVORITE TAB */}
        {tab === "favorite" && (
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-[#FFF7ED]">
              Your Favourite Dishes ({favItems.length})
            </h2>
            {favItems.length === 0 ? (
              <p className="text-xs text-[#A89686]">
                Menu par ❤️ dabakar apni pasandida dishes yahan save karein.
              </p>
            ) : (
              favItems.map((x) => (
                <div
                  key={x.id}
                  className="rounded-2xl bg-[#1B130F] border border-white/10 p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-white">{x.name}</p>
                    <p className="text-xs text-[#FBBF24]">
                      ★ {x.rating} · ₹{x.price}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => addEntry(x, "Regular", [], e)}
                    className="rounded-xl bg-[#F59E0B] px-3 py-1.5 text-xs font-extrabold text-[#140E0B]"
                  >
                    ADD +
                  </button>
                </div>
              ))
            )}
          </section>
        )}

        {/* ACCOUNT & FEEDBACK TAB */}
        {tab === "account" && (
          <section className="space-y-3.5">
            <div className="rounded-3xl bg-[#1B130F] border border-[#F59E0B]/30 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-[#F59E0B] text-[#140E0B] font-extrabold flex items-center justify-center text-base">
                  {profile.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-white">
                    {profile.name}
                  </h2>
                  <p className="text-xs text-[#A89686]">{profile.phone}</p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Your Name"
                  className="w-full rounded-xl bg-[#120D0A] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={profile.savedAddress}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, savedAddress: e.target.value }))
                  }
                  placeholder="Saved Delivery Address"
                  className="w-full rounded-xl bg-[#120D0A] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="rounded-3xl bg-[#1B130F] border border-white/10 p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-[#FFF7ED]">
                Share Feedback & Star Rating
              </h3>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setFbStars(s)}
                    className="text-xl"
                  >
                    {fbStars >= s ? "⭐" : "☆"}
                  </button>
                ))}
                <span className="text-xs text-[#FBBF24] ml-1 font-bold">
                  {fbStars}.0 / 5
                </span>
              </div>
              <textarea
                rows={2}
                value={fbText}
                onChange={(e) => setFbText(e.target.value)}
                placeholder="Write your experience about food & service..."
                className="w-full rounded-xl bg-[#120D0A] border border-white/10 p-2.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!fbText.trim()) return;
                  setReviewsList((p) => [
                    {
                      user: profile.name || "Guest",
                      stars: fbStars,
                      comment: fbText.trim(),
                    },
                    ...p,
                  ]);
                  setFbText("");
                }}
                className="w-full rounded-xl bg-[#F59E0B] py-2.5 text-xs font-extrabold text-[#140E0B]"
              >
                Submit Feedback
              </button>

              <div className="space-y-2 pt-2 border-t border-white/10">
                {reviewsList.map((r, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#120D0A] p-2.5 text-xs space-y-0.5"
                  >
                    <div className="flex justify-between font-bold text-[#FBBF24]">
                      <span>{r.user}</span>
                      <span>{"★".repeat(r.stars)}</span>
                    </div>
                    <p className="text-[#C8B6A6]">{r.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Customize Item Modal */}
      {custItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md rounded-3xl bg-[#1C1410] border border-[#F59E0B]/40 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#FBBF24] font-bold">
                  Customize Dish
                </p>
                <h3 className="text-base font-extrabold text-white">
                  {custItem.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCustItem(null)}
                className="rounded-full bg-white/10 px-3 py-1 text-xs"
              >
                Close
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#D6C7B8]">Select Portion</p>
              <div className="grid grid-cols-2 gap-2">
                {VARIANTS.map((v) => (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => setCustVar(v.label)}
                    className={`rounded-xl py-2 px-3 text-xs font-bold border ${
                      custVar === v.label
                        ? "bg-[#F59E0B] text-[#140E0B] border-[#F59E0B]"
                        : "bg-[#120D0A] text-[#C8B6A6] border-white/10"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#D6C7B8]">Extra Add-ons</p>
              <div className="flex flex-wrap gap-2">
                {ADDONS.map((ad) => {
                  const active = custAddons.includes(ad.label);
                  return (
                    <button
                      key={ad.label}
                      type="button"
                      onClick={() =>
                        setCustAddons((prev) =>
                          active
                            ? prev.filter((x) => x !== ad.label)
                            : [...prev, ad.label]
                        )
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold border ${
                        active
                          ? "bg-[#F59E0B]/20 border-[#F59E0B] text-[#FBBF24]"
                          : "bg-[#120D0A] border-white/10 text-[#C8B6A6]"
                      }`}
                    >
                      + {ad.label} (₹{ad.extra})
                    </button>
                  );
                }
