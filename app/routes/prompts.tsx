import { useEffect, useState } from "react";
import type { Route } from "./+types/prompts";

type SavedPromptEntry =
  | string
  | {
      text: string;
      image?: string;
    };

const SUGGESTIONS = [
  "Paneer Tikka Masala - ₹179",
  "Steamed Veg Momos - ₹79",
  "Butter Naan - ₹35",
  "Cold Coffee Frappe - ₹89",
  "Gulab Jamun (2 pcs) - ₹49",
];

function getEntryText(entry: SavedPromptEntry): string {
  return typeof entry === "string" ? entry : String(entry?.text ?? "");
}

function getEntryImage(entry: SavedPromptEntry): string {
  return typeof entry === "object" && entry !== null
    ? String(entry?.image ?? "")
    : "";
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 480;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("File read error"));
    reader.readAsDataURL(file);
  });
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const storeSlug = url.searchParams.get("store") || "chhoti-haveli";
  return { storeSlug };
}

export default function PromptsPage({ loaderData }: Route.ComponentProps) {
  const { storeSlug } = loaderData;
  const [items, setItems] = useState<SavedPromptEntry[]>([]);
  const [itemText, setItemText] = useState("");
  const [itemImage, setItemImage] = useState("");
  const [imgStatus, setImgStatus] = useState("");

  const storageKeys = [
    `menuvibe_items_${storeSlug}`,
    "menuvibe_items_menuvibe.pro",
    "menuvibe_items_menuvibe.in",
  ];

  useEffect(() => {
    if (typeof window === "undefined") return;
    for (const key of storageKeys) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setItems(parsed);
            return;
          }
        }
      } catch {
        // ignore parse errors
      }
    }
  }, [storeSlug]);

  function persistItems(next: SavedPromptEntry[]) {
    setItems(next);
    if (typeof window === "undefined") return;
    for (const key of storageKeys) {
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        setImgStatus("Storage full ho gaya hai — chhoti photo use karein.");
      }
    }
  }

  async function handlePickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgStatus("Photo optimize ho rahi hai...");
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setItemImage(dataUrl);
      setImgStatus("Photo ready hai!");
    } catch {
      setImgStatus("Photo load nahi ho payi.");
    }
    e.target.value = "";
  }

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = itemText.trim();
    if (!trimmed) return;
    const cleanImg = itemImage.trim();
    const newEntry: SavedPromptEntry = cleanImg
      ? { text: trimmed, image: cleanImg }
      : trimmed;
    persistItems([...items, newEntry]);
    setItemText("");
    setItemImage("");
    setImgStatus("");
  }

  function handleRemoveItem(index: number) {
    persistItems(items.filter((_, i) => i !== index));
  }

  function handleGenerateSuggestions() {
    const existingNames = new Set(
      items.map((x) => getEntryText(x).toLowerCase())
    );
    const toAdd = SUGGESTIONS.filter(
      (s) => !existingNames.has(s.toLowerCase())
    );
    if (toAdd.length === 0) return;
    persistItems([...items, ...toAdd]);
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900">
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-lg bg-slate-900 text-white font-bold flex items-center justify-center text-xs">
            MV
          </span>
          <span className="font-bold text-base tracking-tight">MenuVibe</span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/menu/${storeSlug}`}
            className="rounded-full bg-amber-50 border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-900"
          >
            View Menu →
          </a>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            menuvibe.pro
          </span>
        </div>
      </header>

      <main className="max-w-xl mx-auto p-4 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Menu Items</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage menu items & photos for menuvibe.pro
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateSuggestions}
          className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm transition active:scale-95"
        >
          <span>✨ Generate suggestions</span>
        </button>

        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Active menu items
            </h2>
            <span className="text-xs text-slate-400">
              {items.length} item(s)
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <p className="p-4 text-xs text-slate-400">
                Abhi koi custom item nahi hai. Neeche se item aur photo add karein.
              </p>
            ) : (
              items.map((entry, idx) => {
                const label = getEntryText(entry);
                const photo = getEntryImage(entry);
                return (
                  <div
                    key={`${label}-${idx}`}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-11 shrink-0 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                        {photo ? (
                          <img
                            src={photo}
                            alt={label}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">
                            No img
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-800 truncate">
                        {label}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      aria-label="Delete item"
                      className="shrink-0 rounded-lg p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    >
                      🗑️
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleAddItem}
            className="p-3.5 bg-slate-50 border-t border-slate-200 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={itemText}
                onChange={(e) => setItemText(e.target.value)}
                placeholder="Add a menu item (e.g. Paneer Burger - 99)"
                className="flex-1 min-w-0 rounded-xl bg-white border border-slate-300 focus:border-blue-600 focus:outline-none px-3.5 py-2.5 text-sm text-slate-900"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm px-4 py-2.5 transition active:scale-95"
              >
                + Add item
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition">
                <span>📷 Add Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePickPhoto}
                  className="hidden"
                />
              </label>

              <input
                type="text"
                value={itemImage.startsWith("data:") ? "" : itemImage}
                onChange={(e) => {
                  setItemImage(e.target.value);
                  setImgStatus("");
                }}
                placeholder="Ya image URL paste karein (optional)"
                className="flex-1 min-w-[160px] rounded-xl bg-white border border-slate-300 focus:border-blue-600 focus:outline-none px-3 py-2 text-xs text-slate-800"
              />

              {itemImage && (
                <div className="flex items-center gap-1.5">
                  <img
                    src={itemImage}
                    alt="Preview"
                    className="h-9 w-9 rounded-lg object-cover border border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setItemImage("");
                      setImgStatus("");
                    }}
                    className="text-xs text-rose-600 font-semibold px-1.5"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>

            {imgStatus && (
              <p className="text-[11px] font-medium text-emerald-700">
                {imgStatus}
              </p>
            )}
          </form>
        </div>
      </main>
    </div>
  );
        }
         
