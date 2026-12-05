import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/menu";
import {
  Phone,
  WhatsappLogo,
  ShareNetwork,
  MagnifyingGlass,
  Leaf,
  Plus,
  Minus,
  ShoppingBag,
  X,
  CheckCircle,
  House,
  Tag,
  Receipt,
  Heart,
} from "@phosphor-icons/react";

type Addon = {
  id: string;
  name: string;
  price: number;
};

type MenuProduct = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: "Starter" | "Main course" | "Drinks" | "Dessert";
  isVeg: boolean;
  bestseller?: boolean;
  addons?: Addon[];
};

type CartLine = {
  lineId: string;
  product: MenuProduct;
  qty: number;
  selectedAddonIds: string[];
  note?: string;
};

type OrderRecord = {
  id: string;
  createdAt: string;
  mode: "Dine-in" | "Takeaway" | "Delivery";
  paymentMethod: "Pay Later" | "UPI QR";
  utr?: string;
  total: number;
  statusStep: number;
  itemsCount: number;
};

const SAMPLE_ITEMS: MenuProduct[] = [
  {
    id: "item-1",
    name: "Crispy Veg Burger",
    description:
      "Golden toasted bun, crunchy spiced patty, house mayo & crisp lettuce.",
    price: 99,
    category: "Starter",
    isVeg: true,
    bestseller: true,
    addons: [
      { id: "a1", name: "Extra Cheese Slice", price: 25 },
      { id: "a2", name: "Peri-Peri Sprinkle", price: 15 },
    ],
  },
  {
    id: "item-2",
    name: "Paneer Tikka Roll",
    description:
      "Char-grilled cottage cheese cubes, mint chutney & onions wrapped warm.",
    price: 139,
    category: "Starter",
    isVeg: true,
    addons: [
      { id: "a3", name: "Double Paneer", price: 45 },
      { id: "a1", name: "Extra Cheese Slice", price: 25 },
    ],
  },
  {
    id: "item-3",
    name: "Smoky Peri-Peri Chicken Bowl",
    description:
      "Flame-seared chicken strips served over seasoned rice & house sauce.",
    price: 189,
    category: "Main course",
    isVeg: false,
    bestseller: true,
    addons: [
      { id: "a1", name: "Extra Cheese Slice", price: 25 },
      { id: "a4", name: "Garlic Dip", price: 20 },
    ],
  },
  {
    id: "item-4",
    name: "Wok Hakka Noodles",
    description:
      "High-flame tossed noodles with garden veggies, soy & roasted garlic.",
    price: 129,
    category: "Main course",
    isVeg: true,
    addons: [
      { id: "a2", name: "Peri-Peri Sprinkle", price: 15 },
      { id: "a4", name: "Garlic Dip", price: 20 },
    ],
  },
  {
    id: "item-5",
    name: "Cold Coffee Frappe",
    description: "Chilled blended arabica coffee topped with creamy foam.",
    price: 89,
    category: "Drinks",
    isVeg: true,
    bestseller: true,
    addons: [{ id: "a5", name: "Choco Drizzle", price: 20 }],
  },
  {
    id: "item-6",
    name: "Warm Choco Lava Cake",
    description: "Rich dark cocoa cake with a warm molten chocolate center.",
    price: 109,
    category: "Dessert",
    isVeg: true,
    addons: [{ id: "a5", name: "Choco Drizzle", price: 20 }],
  },
];

const CATEGORIES = ["All", "Starter", "Main course", "Drinks", "Dessert"] as const;
const ORDER_STEPS = [
  "Order Received",
  "Confirmed by Store",
  "Preparing in Kitchen",
  "Ready / Out for Delivery",
  "Completed",
];

export async function loader({ params, context }: Route.LoaderArgs) {
  const slug = decodeURIComponent(params.slug || "chhoti-haveli");

  let storeName =
    slug.toLowerCase() === "chhoti-haveli" ||
    slug.toLowerCase() === "menuvibe.pro"
      ? "Chhoti Haveli"
      : slug
          .split(/[-.]/)
          .filter(Boolean)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");

  let ownerName = "Vivek Shah";
  let address = "Manak Vihar, Ashok Nagar, New Delhi";
  let phone = "+919204296718";
  let whatsapp = "919204296718";
  let upiId = "9204296718@upi";
  let gstRate = 0.05;
  let deliveryFee = 29;
  let customItems: MenuProduct[] = [];

  try {
    const cfContext = context as {
      cloudflare?: { env?: Record<string, any> };
    };
    const env = cfContext?.cloudflare?.env || {};
    const kv = env.MENU_KV || env.AEO_KV;

    if (kv && typeof kv.get === "function") {
      const sites =
        ((await kv.get("sites", "json").catch(() => null)) as any[]) || [];
      if (Array.isArray(sites)) {
        const matched = sites.find(
          (s: any) =>
            String(s?.domain || "").toLowerCase() === slug.toLowerCase() ||
            String(s?.slug || "").toLowerCase() === slug.toLowerCase()
        );
        if (matched?.name) storeName = String(matched.name);
      }

      const menuData = (await kv
        .get(`menu:${slug}`, "json")
        .catch(() => null)) as any;
      if (menuData && typeof menuData === "object") {
        if (menuData.storeName) storeName = String(menuData.storeName);
        if (menuData.ownerName) ownerName = String(menuData.ownerName);
        if (menuData.address) address = String(menuData.address);
        if (menuData.phone) phone = String(menuData.phone);
        if (menuData.whatsapp) whatsapp = String(menuData.whatsapp);
        if (menuData.upiId) upiId = String(menuData.upiId);
        if (typeof menuData.gstRate === "number") gstRate = menuData.gstRate;
        if (typeof menuData.deliveryFee === "number")
          deliveryFee = menuData.deliveryFee;
        if (Array.isArray(menuData.items) && menuData.items.length > 0) {
          customItems = menuData.items;
        }
      }
    }
  } catch {
    // Fallback to safe defaults
  }

  return {
    slug,
    storeName: storeName || "Chhoti Haveli",
    ownerName,
    address,
    phone,
    whatsapp,
    upiId,
    gstRate,
    deliveryFee,
    items: customItems.length > 0 ? customItems : SAMPLE_ITEMS,
  };
}

export default function StoreMenuPage({ loaderData }: Route.ComponentProps) {
  const {
    slug,
    storeName,
    address,
    phone,
    whatsapp,
    upiId,
    gstRate,
    deliveryFee,
    items,
  } = loaderData;

  const [tab, setTab] = useState<"home" | "offers" | "orders" | "favorites">(
    "home"
  );
  const [search, setSearch] = useState("");
  const [pureVeg, setPureVeg] = useState(false);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [favorites, setFavorites] = useState<string[]>(["item-1", "item-5"]);

  const [activeProduct, setActiveProduct] = useState<MenuProduct | null>(null);
  const [modalQty, setModalQty] = useState(1);
  const [modalAddons, setModalAddons] = useState<string[]>([]);
  const [modalNote, setModalNote] = useState("");

  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderMode, setOrderMode] = useState<
    "Dine-in" | "Takeaway" | "Delivery"
  >("Dine-in");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [tableOrAddress, setTableOrAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"Pay Later" | "UPI QR">(
    "Pay Later"
  );
  const [utrCode, setUtrCode] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);

  function openItemModal(product: MenuProduct) {
    setActiveProduct(product);
    setModalQty(1);
    setModalAddons([]);
    setModalNote("");
  }

  function toggleAddon(addonId: string) {
    setModalAddons((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId]
    );
  }

  function addModalToCart() {
    if (!activeProduct) return;
    const key = `${activeProduct.id}:${[...modalAddons].sort().join(",")}:${modalNote.trim()}`;
    setCart((prev) => {
      const existing = prev.find((line) => line.lineId === key);
      if (existing) {
        return prev.map((line) =>
          line.lineId === key ? { ...line, qty: line.qty + modalQty } : line
        );
      }
      return [
        ...prev,
        {
          lineId: key,
          product: activeProduct,
          qty: modalQty,
          selectedAddonIds: modalAddons,
          note: modalNote.trim() || undefined,
        },
      ];
    });
    setActiveProduct(null);
  }

  function updateCartQty(lineId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((line) =>
          line.lineId === lineId ? { ...line, qty: line.qty + delta } : line
        )
        .filter((line) => line.qty > 0)
    );
  }

  function lineUnitPrice(line: CartLine) {
    const addonsSum = (line.product.addons || [])
      .filter((a) => line.selectedAddonIds.includes(a.id))
      .reduce((acc, a) => acc + a.price, 0);
    return line.product.price + addonsSum;
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, line) => sum + lineUnitPrice(line) * line.qty, 0),
    [cart]
  );
  const gstAmount = Math.round(subtotal * gstRate);
  const appliedDelivery =
    orderMode === "Delivery" && subtotal > 0 ? deliveryFee : 0;
  const grandTotal = subtotal + gstAmount + appliedDelivery;
  const totalCartItems = cart.reduce((sum, l) => sum + l.qty, 0);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (pureVeg && !item.isVeg) return false;
      if (category !== "All" && item.category !== category) return false;
      if (tab === "offers" && !item.bestseller) return false;
      if (tab === "favorites" && !favorites.includes(item.id)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, pureVeg, category, tab, favorites, search]);

  function toggleFavorite(id: string) {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleShare() {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: storeName, url: shareUrl });
      } else if (navigator.clipboard && shareUrl) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // User cancelled share
    }
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    setPlacingOrder(true);
    setOrderError("");

    const newOrder: OrderRecord = {
      id: `MV-${Math.floor(100000 + Math.random() * 900000)}`,
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      mode: orderMode,
      paymentMethod,
      utr:
        paymentMethod === "UPI QR"
          ? utrCode.trim() || "UPI-PENDING"
          : undefined,
      total: grandTotal,
      statusStep: 1,
      itemsCount: totalCartItems,
    };

    try {
      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          order: newOrder,
          customer: {
            name: customerName.trim(),
            phone: customerPhone.trim(),
            location: tableOrAddress.trim(),
          },
          items: cart.map((c) => ({
            id: c.product.id,
            name: c.product.name,
            qty: c.qty,
            unitPrice: lineUnitPrice(c),
            addons: c.selectedAddonIds,
            note: c.note,
          })),
        }),
      }).catch(() => null);

      setOrders((prev) => [newOrder, ...prev]);
      setActiveOrder(newOrder);
      setCart([]);
      setCartOpen(false);
      setUtrCode("");
      setTab("orders");
    } catch (err: any) {
      setOrderError(err?.message || "Could not place order.");
    } finally {
      setPlacingOrder(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0d0b09] text-[#f5efe6] pb-24">
      <div className="border-b border-[#2a231d] bg-[#14100d] px-4 py-5">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  {storeName}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Open Now
                </span>
              </div>
              <p className="text-xs text-[#b8ab9c] mt-1">
                {address} · {slug}
              </p>
            </div>
            <Link
              to="/"
              className="text-[11px] text-[#b8ab9c] hover:text-amber-400 border border-[#2f2720] rounded-lg px-2.5 py-1"
            >
              Dashboard
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <a
              href={`tel:${phone}`}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1f1914] hover:bg-[#29211b] border border-[#322921] py-2 text-xs font-medium text-[#f5efe6]"
            >
              <Phone size={15} weight="fill" className="text-amber-400" />
              <span>Call</span>
            </a>
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(
                `Hi ${storeName}, I want to place an order.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1f1914] hover:bg-[#29211b] border border-[#322921] py-2 text-xs font-medium text-[#f5efe6]"
            >
              <WhatsappLogo
                size={15}
                weight="fill"
                className="text-emerald-400"
              />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1f1914] hover:bg-[#29211b] border border-[#322921] py-2 text-xs font-medium text-[#f5efe6]"
            >
              <ShareNetwork
                size={15}
                weight="bold"
                className="text-amber-400"
              />
              <span>Share</span>
            </button>
          </div>

          <div className="rounded-xl bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-transparent border border-amber-500/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="text-xs">
              <span className="font-semibold text-amber-300">
                Limited Time Offer:
              </span>{" "}
              <span className="text-[#eadfd2]">
                Chef bestsellers highlighted with fast prep.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab(tab === "offers" ? "home" : "offers")}
              className="text-[11px] font-semibold text-amber-300 underline shrink-0"
            >
              {tab === "offers" ? "Show All" : "View Picks"}
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9c8e7e]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes, drinks, desserts..."
                className="w-full rounded-xl bg-[#1b1612] border border-[#2f2720] pl-9 pr-3 py-2 text-xs text-white placeholder-[#8d7f70] focus:outline-none focus:border-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setPureVeg((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                pureVeg
                  ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                  : "bg-[#1b1612] border-[#2f2720] text-[#cbbca9]"
              }`}
            >
              <Leaf size={15} weight="fill" className="text-emerald-400" />
              <span>Pure Veg</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    if (tab !== "home") setTab("home");
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition ${
                    active
                      ? "bg-amber-500 text-[#0d0b09] border-amber-500 font-semibold"
                      : "bg-[#191410] text-[#cbbca9] border-[#2c241d] hover:border-amber-500/50"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-4">
        {tab === "orders" ? (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white">Your Orders</h2>
            {activeOrder && (
              <div className="rounded-2xl bg-[#17120e] border border-amber-500/35 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle
                      size={18}
                      weight="fill"
                      className="text-emerald-400"
                    />
                    <span className="text-sm font-semibold text-white">
                      Order #{activeOrder.id}
                    </span>
                  </div>
                  <span className="text-xs text-amber-300 font-medium">
                    ₹{activeOrder.total} · {activeOrder.mode}
                  </span>
                </div>
                <p className="text-xs text-[#b8ab9c]">
                  Payment: {activeOrder.paymentMethod}
                  {activeOrder.utr ? ` (UTR: ${activeOrder.utr})` : ""} · Placed
                  at {activeOrder.createdAt}
                </p>
                <div className="space-y-1.5 pt-1">
                  {ORDER_STEPS.map((stepLabel, idx) => {
                    const stepNum = idx + 1;
                    const done = stepNum <= activeOrder.statusStep;
                    return (
                      <div
                        key={stepLabel}
                        className="flex items-center gap-2 text-xs"
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            done ? "bg-amber-400" : "bg-[#342b23]"
                          }`}
                        />
                        <span
                          className={
                            done
                              ? "text-white font-medium"
                              : "text-[#7d7062]"
                          }
                        >
                          {stepLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
  
