import { useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/menu";

const ITEMS = [
  { id: "1", name: "Crispy Veg Burger", price: 99, cat: "Starter", veg: true },
  { id: "2", name: "Paneer Tikka Roll", price: 139, cat: "Starter", veg: true },
  { id: "3", name: "Peri-Peri Chicken Bowl", price: 189, cat: "Main course", veg: false },
  { id: "4", name: "Cold Coffee Frappe", price: 89, cat: "Drinks", veg: true },
];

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
    address: "Manak Vihar, Ashok Nagar, New Delhi",
  };
}

export default function StoreMenuPage({ loaderData }: Route.ComponentProps) {
  const { slug, storeName, phone, address } = loaderData;
  const [vegOnly, setVegOnly] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [cartTotal, setCartTotal] = useState(0);
  const [placedMsg, setPlacedMsg] = useState("");

  const visibleItems = vegOnly ? ITEMS.filter((i) => i.veg) : ITEMS;

  return (
    <div className="min-h-screen bg-[#0d0b09] text-[#f5efe6] p-4 pb-24">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-start justify-between gap-2 border-b border-[#2a231d] pb-4">
          <div>
            <h1 className="text-xl font-bold text-white">{storeName}</h1>
            <p className="text-xs text-[#b8ab9c] mt-1">
              {address} · {slug}
            </p>
          </div>
          <Link
            to="/"
            className="text-xs text-amber-400 border border-[#322921] rounded-lg px-2.5 py-1"
          >
            Admin
          </Link>
        </div>

        <div className="flex items-center justify-between gap-2">
          <a
            href={`tel:${phone}`}
            className="rounded-xl bg-[#1b1612] border border-[#2f2720] px-3 py-2 text-xs font-medium text-amber-300"
          >
            Call {phone}
          </a>
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
              vegOnly
                ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                : "bg-[#1b1612] border-[#2f2720] text-[#cbbca9]"
            }`}
          >
            {vegOnly ? "Pure Veg: ON" : "Pure Veg"}
          </button>
        </div>

        {placedMsg && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-3 text-xs text-emerald-200">
            {placedMsg}
          </div>
        )}

        <div className="space-y-2.5">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-[#17120e] border border-[#2a231d] p-3.5 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-semibold text-white">{item.name}</p>
                <p className="text-xs text-[#9c8e7e]">
                  {item.cat} · {item.veg ? "Veg" : "Non-Veg"}
                </p>
                <p className="text-sm font-bold text-amber-400 mt-1">
                  ₹{item.price}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartCount((c) => c + 1);
                  setCartTotal((t) => t + item.price);
                }}
                className="rounded-xl bg-amber-500 text-[#0d0b09] font-bold text-xs px-3.5 py-2"
              >
                + Add
              </button>
            </div>
          ))}
        </div>

        {cartCount > 0 && (
          <div className="fixed bottom-4 inset-x-4 max-w-2xl mx-auto rounded-2xl bg-amber-500 text-[#0d0b09] px-4 py-3 flex items-center justify-between font-bold text-xs sm:text-sm shadow-lg">
            <span>
              {cartCount} item(s) · ₹{cartTotal}
            </span>
            <button
              type="button"
              onClick={() => {
                setPlacedMsg(
                  `Order placed for ₹${cartTotal} (${cartCount} items) at ${storeName}!`
                );
                setCartCount(0);
                setCartTotal(0);
              }}
              className="rounded-xl bg-[#0d0b09] text-amber-400 px-3.5 py-1.5 text-xs"
            >
              Place Order
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
