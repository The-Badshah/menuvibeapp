import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import type { DashboardContext } from "./layout";
import { NoSiteSelected } from "~/components/empty-state";
import { Sparkle, Plus, Trash } from "@phosphor-icons/react";

type MenuItem = {
  id: string;
  text: string;
};

const memoryBySite = new Map<string, MenuItem[]>();

function storageKey(site: string) {
  return `menuvibe_items_${site}`;
}

function readLocalItems(site: string): MenuItem[] {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(storageKey(site));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .map((entry: any, idx: number) =>
              typeof entry === "string"
                ? { id: `${idx}-${entry}`, text: entry }
                : {
                    id: String(entry?.id ?? `${idx}-${Date.now()}`),
                    text: String(entry?.text ?? entry?.prompt ?? ""),
                  }
            )
            .filter((item) => item.text.trim().length > 0);
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return memoryBySite.get(site) ?? [];
}

function writeLocalItems(site: string, next: MenuItem[]) {
  memoryBySite.set(site, next);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(storageKey(site), JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
}

export default function PromptsPage() {
  const outlet = useOutletContext<DashboardContext | null>();
  const activeSite = outlet?.activeSite || "menuvibe.pro";

  const [items, setItems] = useState<MenuItem[]>([]);
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!activeSite) {
    return <NoSiteSelected />;
  }

  useEffect(() => {
    setItems(readLocalItems(activeSite));
    setError("");
  }, [activeSite]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) {
      setError("Please enter a menu item name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const entry: MenuItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: trimmed,
      };
      const next = [entry, ...items];
      setItems(next);
      writeLocalItems(activeSite, next);
      setInput("");
    } catch (err: any) {
      setError(err?.message || "Could not add menu item.");
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(item: MenuItem) {
    setError("");
    const next = items.filter((i) => i.id !== item.id);
    setItems(next);
    writeLocalItems(activeSite, next);
  }

  function handleGenerateSuggestions() {
    setError("");
    const defaults = [
      "Chef Special Combo — ₹149",
      "Crispy Veg Burger — ₹79",
      "Masala Hakka Noodles — ₹119",
    ];
    const existing = new Set(items.map((i) => i.text));
    const added: MenuItem[] = defaults
      .filter((d) => !existing.has(d))
      .map((sample, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        text: sample,
      }));
    const next = [...added, ...items];
    setItems(next);
    writeLocalItems(activeSite, next);
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Menu Items</h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Manage menu items for {activeSite}
        </p>
      </div>

      <div>
        <button
          type="button"
          onClick={handleGenerateSuggestions}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-60"
        >
          <Sparkle size={16} />
          <span>Generate suggestions</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-200 text-sm font-semibold text-neutral-900">
          Active menu items
        </div>

        <div className="min-h-[160px] p-4 flex flex-col justify-between gap-4">
          {items.length === 0 ? (
            <p className="text-sm text-neutral-400 my-auto text-center">
              No menu items yet. Use the Generate suggestions button above, or add one below.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-sm text-neutral-800"
                >
                  <span>{item.text}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="text-neutral-400 hover:text-red-600 p-1"
                    title="Delete item"
                  >
                    <Trash size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={handleAdd}
            className="flex items-center gap-2 pt-2 border-t border-neutral-100"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Add a menu item (e.g. Paneer Burger - ₹99)..."
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Plus size={15} weight="bold" />
              <span>{saving ? "Adding..." : "Add item"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
