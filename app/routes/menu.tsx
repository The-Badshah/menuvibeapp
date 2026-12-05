import { useState } from "react";
import type { Route } from "./+types/menu";

const ITEMS = [
  { id: "1", name: "Crispy Veg Burger", price: 99, cat: "Starter", veg: true },
  { id: "2", name: "Paneer Tikka Roll", price: 139, cat: "Starter", veg: true },
  { id: "3", name: "Peri-Peri Chicken Bowl", price: 189, cat: "Main course", veg: false },
  { id: "4", name: "Cold Coffee Frappe", price: 89, cat: "Drinks", veg: true },
];

type OrderMode = "Dine-in" | "Takeaway" | "Delivery";
type PaymentMethod = "Pay Later" | "UPI QR";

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
    upiId: "9204296718@upi",
    deliveryFee: 29,
    address: "Manak Vihar, Ashok Nagar, New Delhi",
  };
}

export default function StoreMenuPage({ loaderData }: Route.ComponentProps) {
  const { slug, storeName, phone, upiId, deliveryFee, address } = loaderData;
  const [vegOnly, setVegOnly] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [subtotal, setSubtotal] = useState(0);

  const [orderMode, setOrderMode] = useState<OrderMode>("Dine-in");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Pay Later");
  const [tableOrAddress, setTableOrAddress] = useState("");
  const [utr, setUtr] = useState("");
  const [utrError, setUtrError] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placedMsg, setPlacedMsg] = useState("");

  const visibleItems = vegOnly ? ITEMS.filter((i) => i.veg) : ITEMS;
  const appliedDelivery = orderMode === "Delivery" && subtotal > 0 ? deliveryFee : 0;
  const grandTotal = subtotal + appliedDelivery;

  function handleConfirmOrder() {
    if (paymentMethod === "UPI QR" && !utr.trim()) {
      setUtrError("UPI QR ke liye UTR / Ref ID daalna zaroori hai.");
      return;
    }

    setUtrError("");
    const locText = tableOrAddress.trim() ? ` (${tableOrAddress.trim()})` : "";
    const payText =
      paymentMethod === "UPI QR"
        ? `UPI QR · UTR: ${utr.trim()}`
        : "Pay Later";

    setPlacedMsg(
      `Order placed at ${storeName}: ${cartCount} item(s), ₹${grandTotal} · ${orderMode}${locText} · ${payText}`
    );
    setCartCount(0);
    setSubtotal(0);
    setTableOrAddress("");
    setUtr("");
    setCheckoutOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#0d0b09] text-[#f5efe6] p-4 pb-28">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="border-b border-[#2a231d] pb-4">
          <h1 className="text-xl font-bold text-white">{storeName}</h1>
          <p className="text-xs text-[#b8ab9c] mt-1">
            {address} · {slug}
          </p>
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

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#cbbca9]">Order Mode</p>
          <div className="grid grid-cols-3 gap-2">
            {(["Dine-in", "Takeaway", "Delivery"] as OrderMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setOrderMode(mode)}
                className={`rounded-xl py-2 text-xs font-semibold border ${
                  orderMode === mode
                    ? "bg-amber-500 text-[#0d0b09] border-amber-500"
                    : "bg-[#17120e] text-[#cbbca9] border-[#2a231d]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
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
                  setSubtotal((t) => t + item.price);
                  setPlacedMsg("");
                  setUtrError("");
                }}
                className="rounded-xl bg-amber-500 text-[#0d0b09] font-bold text-xs px-3.5 py-2"
              >
                + Add
              </button>
            </div>
          ))}
        </div>

        {cartCount > 0 && !checkoutOpen && (
          <div className="fixed bottom-4 inset-x-4 max-w-2xl mx-auto rounded-2xl bg-amber-500 text-[#0d0b09] px-4 py-3 flex items-center justify-between font-bold text-xs sm:text-sm shadow-lg">
            <span>
              {cartCount} item(s) · ₹{grandTotal} ({orderMode})
            </span>
            <button
              type="button"
              onClick={() => {
                setUtrError("");
                setCheckoutOpen(true);
              }}
              className="rounded-xl bg-[#0d0b09] text-amber-400 px-3.5 py-1.5 text-xs"
            >
              Checkout
            </button>
          </div>
        )}

        {cartCount > 0 && checkoutOpen && (
          <div className="rounded-2xl bg-[#17120e] border border-amber-500/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">
                Checkout · {orderMode}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setUtrError("");
                  setCheckoutOpen(false);
                }}
                className="text-xs text-[#9c8e7e]"
              >
                Close
              </button>
            </div>

            <input
              type="text"
              value={tableOrAddress}
              onChange={(e) => setTableOrAddress(e.target.value)}
              placeholder={
                orderMode === "Dine-in"
                  ? "Table number (e.g. Table 2)"
                  : orderMode === "Delivery"
                  ? "Delivery address in Ashok Nagar / nearby"
                  : "Pickup note (optional)"
              }
              className="w-full rounded-xl bg-[#110d0a] border border-[#2f2720] px-3 py-2 text-xs text-white"
            />

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#cbbca9]">Payment Method</p>
              <div className="grid grid-cols-2 gap-2">
                {(["Pay Later", "UPI QR"] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(method);
                      setUtrError("");
                    }}
                    className={`rounded-xl py-2 text-xs font-semibold border ${
                      paymentMethod === method
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500"
                        : "bg-[#110d0a] text-[#cbbca9] border-[#2f2720]"
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === "UPI QR" && (
              <div className="rounded-xl bg-[#110d0a] border border-amber-500/30 p-3 space-y-2 text-xs">
                <p className="text-amber-300 font-semibold">UPI ID: {upiId}</p>
                <p className="text-[#b8ab9c]">
                  ₹{grandTotal} pay karke UTR / Ref ID daalein:
                </p>
                <input
                  type="text"
                  value={utr}
                  onChange={(e) => {
                    setUtr(e.target.value);
                    if (utrError) setUtrError("");
                  }}
                  placeholder="UTR / Ref ID (required for UPI QR)"
                  required
                  className="w-full rounded-lg bg-[#18130f] border border-[#322921] px-2.5 py-1.5 text-xs text-white"
                />
                {utrError && (
                  <p className="text-xs text-red-400 font-medium">{utrError}</p>
                )}
              </div>
            )}

            <div className="border-t border-[#2a231d] pt-2.5 space-y-1 text-xs">
              <div className="flex justify-between text-[#b8ab9c]">
                <span>Items Total</span>
                <span>₹{subtotal}</span>
              </div>
              {appliedDelivery > 0 && (
                <div className="flex justify-between text-[#b8ab9c]">
                  <span>Delivery Fee</span>
                  <span>₹{appliedDelivery}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-white pt-1">
                <span>Total Payable</span>
                <span className="text-amber-400">₹{grandTotal}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmOrder}
              className="w-full rounded-xl bg-amber-500 text-[#0d0b09] font-bold py-2.5 text-xs sm:text-sm"
            >
              Place Order · ₹{grandTotal}
            </button>
          </div>
        )}
      </div>
    </div>
  );
              }
                  
