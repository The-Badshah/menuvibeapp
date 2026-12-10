import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import type { DashboardContext } from "./layout";
import { NoSiteSelected } from "~/components/empty-state";
import { Sparkle, Plus, Trash } from "@phosphor-icons/react";

export interface PromptEntry {
  id: string;
  site: string;
  text: string;
  prompt: string;
  createdAt: string;
}

type MenuItem = {
  id: string;
  text: string;
};

const storeBySite = new Map<string, PromptEntry[]>();

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function normalizeSite(url: URL, body?: Record<string, unknown>): string {
  const qSite = url.searchParams.get("site")?.trim();
  if (qSite) return qSite;

  const bSite =
    typeof body?.site === "string" && body.site.trim()
      ? body.site.trim()
      : typeof body?.domain === "string" && body.domain.trim()
        ? body.domain.trim()
        : "";
  if (bSite) return bSite;

  return "menuvibe.pro";
}

function getSiteList(site: string): PromptEntry[] {
  if (!storeBySite.has(site)) {
    storeBySite.set(site, []);
  }
  return storeBySite.get(site)!;
}

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  if (url.searchParams.get("format") === "json") {
    const site = normalizeSite(url);
    const list = getSiteList(site);
    return jsonResponse({ ok: true, site, prompts: list, items: list });
  }
  return null;
}

export async function action({ request }: ActionFunctionArgs) {
  try {
    const url = new URL(request.url);
    const rawBody = await request.text();
    let body: Record<string, unknown> = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody) as Record<string, unknown>;
      } catch {
        body = {};
      }
    }

    const intent =
      typeof body.intent === "string"
        ? body.intent.trim()
        : url.searchParams.get("intent")?.trim() || "";

    if (request.method === "DELETE" || intent === "delete") {
      const site = normalizeSite(url, body);
      const id =
        url.searchParams.get("id")?.trim() ||
        (typeof body.id === "string" ? body.id.trim() : "");
      const promptText =
        url.searchParams.get("prompt")?.trim() ||
        (typeof body.prompt === "string" ? body.prompt.trim() : "");

      const list = getSiteList(site);
      const nextList = list.filter((item) => {
        if (id && item.id === id) return false;
        if (!id && promptText && item.text === promptText) return false;
        return true;
      });

      storeBySite.set(site, nextList);
      return jsonResponse({
        ok: true,
        site,
        deletedId: id,
        prompts: nextList,
        items: nextList,
      });
    }

    if (intent === "list") {
      const site = normalizeSite(url, body);
      const list = getSiteList(site);
      return jsonResponse({ ok: true, site, prompts: list, items: list });
    }

    if (request.method === "POST") {
      const site = normalizeSite(url, body);
      const rawText =
        typeof body.text === "string" && body.text.trim()
          ? body.text.trim()
          : typeof body.prompt === "string" && body.prompt.trim()
            ? body.prompt.trim()
            : typeof body.name === "string" && body.name.trim()
              ? body.name.trim()
              : "";

      if (!rawText) {
        return jsonResponse(
          { ok: false, error: "Please enter a menu item name." },
          400
        );
      }

      const entry: PromptEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        site,
        text: rawText,
        prompt: rawText,
        createdAt: new Date().toISOString(),
      };

      const list = getSiteList(site);
      list.unshift(entry);

      return jsonResponse(
        {
          ok: true,
          site,
          item: entry,
          prompt: entry,
          prompts: list,
          items: list,
        },
        201
      );
    }

    return jsonResponse({ ok: false, error: "Method not allowed." }, 405);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : String(err || "Unknown server error");
    return jsonResponse({ ok: false, error: `Action error: ${message}` }, 500);
  }
}

export default function PromptsPage() {
  const { activeSite } = useOutletContext<DashboardContext>();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState("");

  if (!activeSite) {
    return <NoSiteSelected />;
  }

  const endpoint = `/prompts?site=${encodeURIComponent(activeSite)}`;

  async function loadItems() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent: "list", site: activeSite }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        throw new Error(
          data.error || rawText || `Could not load menu items (HTTP ${res.status}).`
        );
      }
      const list = Array.isArray(data) ? data : data.prompts || data.items || [];
      setItems(
        list.map((entry: any, idx: number) =>
          typeof entry === "string"
            ? { id: `${idx}-${entry}`, text: entry }
            : {
                id: String(entry.id ?? idx),
                text: String(entry.text ?? entry.prompt ?? ""),
              }
        )
      );
    } catch (err: any) {
      setError(err?.message || "Failed to load menu items.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadItems();
  }, [activeSite]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site: activeSite,
          domain: activeSite,
          prompt: trimmed,
          text: trimmed,
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        throw new Error(
          data.error ||
            rawText ||
            `Could not add menu item (HTTP ${res.status}).`
        );
      }
      setInput("");
      await loadItems();
    } catch (err: any) {
      setError(err?.message || "Error adding menu item.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: MenuItem) {
    setError("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "delete",
          site: activeSite,
          id: item.id,
          prompt: item.text,
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        throw new Error(
          data.error ||
            rawText ||
            `Could not remove menu item (HTTP ${res.status}).`
        );
      }
      await loadItems();
    } catch (err: any) {
      setError(err?.message || "Error removing menu item.");
    }
  }

  async function handleGenerateSuggestions() {
    setSuggesting(true);
    setError("");
    try {
      const defaults = [
        "Chef Special Combo — ₹149",
        "Crispy Veg Burger — ₹79",
        "Masala Hakka Noodles — ₹119",
      ];
      for (const sample of defaults) {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            site: activeSite,
            domain: activeSite,
            prompt: sample,
            text: sample,
          }),
        });
        if (!res.ok) {
          throw new Error(`Could not add sample item (HTTP ${res.status}).`);
        }
      }
      await loadItems();
    } catch (err: any) {
      setError(err?.message || "Could not add sample menu items.");
    } finally {
      setSuggesting(false);
    }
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
          disabled={suggesting}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-60"
        >
          <Sparkle size={16} />
          <span>{suggesting ? "Adding samples..." : "Generate suggestions"}</span>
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
          {loading ? (
            <p className="text-sm text-neutral-400 my-auto text-center">
              Loading menu items...
            </p>
          ) : items.length === 0 ? (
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
