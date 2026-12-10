import { useEffect, useState } from "react";
import {
  isRouteErrorResponse,
  useFetcher,
  useLoaderData,
  useOutletContext,
  useRouteError,
} from "react-router";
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

const memoryStore = new Map<string, PromptEntry[]>();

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

function getKv(context: unknown): KVNamespace | null {
  try {
    const env = (context as { cloudflare?: { env?: Record<string, unknown> } })
      ?.cloudflare?.env;
    const kv = (env?.AE0_KV || env?.MENU_KV) as KVNamespace | undefined;
    if (kv && typeof kv.get === "function" && typeof kv.put === "function") {
      return kv;
    }
  } catch {
    // ignore
  }
  return null;
}

async function readItems(
  site: string,
  context: unknown
): Promise<PromptEntry[]> {
  const kv = getKv(context);
  const key = `prompts:${site}`;
  if (kv) {
    try {
      const rawText = await kv.get(key, "text");
      if (rawText) {
        const parsed = JSON.parse(rawText);
        if (Array.isArray(parsed)) {
          return parsed as PromptEntry[];
        }
      }
    } catch {
      // fallback
    }
  }
  return memoryStore.get(site) ?? [];
}

async function writeItems(
  site: string,
  items: PromptEntry[],
  context: unknown
): Promise<void> {
  memoryStore.set(site, items);
  const kv = getKv(context);
  const key = `prompts:${site}`;
  if (kv) {
    await kv.put(key, JSON.stringify(items));
  }
}

export async function loader({ request, context }: LoaderFunctionArgs) {
  let site = "menuvibe.pro";
  try {
    const url = new URL(request.url);
    site = normalizeSite(url);
    const items = await readItems(site, context);
    return { ok: true, site, items, prompts: items };
  } catch {
    const fallback = memoryStore.get(site) ?? [];
    return { ok: true, site, items: fallback, prompts: fallback };
  }
}

export async function action({ request, context }: ActionFunctionArgs) {
  let site = "menuvibe.pro";
  try {
    const url = new URL(request.url);
    const contentType = request.headers.get("content-type") || "";
    let body: Record<string, unknown> = {};

    if (contentType.includes("application/json")) {
      const rawText = await request.text();
      if (rawText) {
        body = JSON.parse(rawText) as Record<string, unknown>;
      }
    } else {
      const formData = await request.formData();
      formData.forEach((value, key) => {
        if (typeof value === "string") body[key] = value;
      });
    }

    site = normalizeSite(url, body);
    const intent = typeof body.intent === "string" ? body.intent.trim() : "";
    const current = await readItems(site, context);

    if (intent === "delete") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      const promptText =
        typeof body.prompt === "string" ? body.prompt.trim() : "";
      const next = current.filter((item) => {
        if (id && item.id === id) return false;
        if (!id && promptText && item.text === promptText) return false;
        return true;
      });
      await writeItems(site, next, context);
      return { ok: true, site, items: next, prompts: next };
    }

    if (intent === "seed") {
      const defaults = [
        "Chef Special Combo — ₹149",
        "Crispy Veg Burger — ₹79",
        "Masala Hakka Noodles — ₹119",
      ];
      const existingTexts = new Set(current.map((i) => i.text));
      const added: PromptEntry[] = defaults
        .filter((d) => !existingTexts.has(d))
        .map((sample, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          site,
          text: sample,
          prompt: sample,
          createdAt: new Date().toISOString(),
        }));
      const next = [...added, ...current];
      await writeItems(site, next, context);
      return { ok: true, site, items: next, prompts: next };
    }

    const nameText =
      typeof body.text === "string" && body.text.trim()
        ? body.text.trim()
        : typeof body.prompt === "string" && body.prompt.trim()
          ? body.prompt.trim()
          : "";

    if (!nameText) {
      return {
        ok: false,
        error: "Please enter a menu item name.",
        items: current,
      };
    }

    const entry: PromptEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      site,
      text: nameText,
      prompt: nameText,
      createdAt: new Date().toISOString(),
    };

    const next = [entry, ...current];
    await writeItems(site, next, context);
    return { ok: true, site, item: entry, items: next, prompts: next };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : String(err || "Unknown error");
    return { ok: false, error: `Save failed: ${msg}` };
  }
}

export function ErrorBoundary() {
  const error = useRouteError();
  let details = "Unknown route error";
  if (isRouteErrorResponse(error)) {
    details = `HTTP ${error.status}: ${error.statusText || JSON.stringify(error.data)}`;
  } else if (error instanceof Error) {
    details = `${error.name}: ${error.message}`;
  } else if (typeof error === "string") {
    details = error;
  }

  return (
    <div className="max-w-3xl p-4 rounded-xl border border-red-200 bg-red-50 text-red-800 space-y-1">
      <div className="font-semibold text-sm">Menu Items Error</div>
      <div className="text-xs font-mono break-all">{details}</div>
    </div>
  );
}

export default function PromptsPage() {
  const outlet = useOutletContext<DashboardContext | null>();
  const loaderData = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();

  const [input, setInput] = useState("");
  const [error, setError] = useState("");

  const activeSite = outlet?.activeSite || loaderData?.site || "menuvibe.pro";

  if (!activeSite) {
    return <NoSiteSelected />;
  }

  const rawList =
    fetcher.data && Array.isArray(fetcher.data.items)
      ? fetcher.data.items
      : Array.isArray(loaderData?.items)
        ? loaderData.items
        : [];

  const items: MenuItem[] = rawList.map((entry: any, idx: number) =>
    typeof entry === "string"
      ? { id: `${idx}-${entry}`, text: entry }
      : {
          id: String(entry.id ?? idx),
          text: String(entry.text ?? entry.prompt ?? ""),
        }
  );

  const busy = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.data && fetcher.data.ok === false && fetcher.data.error) {
      setError(String(fetcher.data.error));
    } else if (fetcher.data && fetcher.data.ok === true) {
      setError("");
    }
  }, [fetcher.data]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setError("");
    setInput("");
    const fd = new FormData();
    fd.set("intent", "add");
    fd.set("site", activeSite);
    fd.set("text", trimmed);
    fd.set("prompt", trimmed);
    fetcher.submit(fd, { method: "post" });
  }

  function handleDelete(item: MenuItem) {
    setError("");
    const fd = new FormData();
    fd.set("intent", "delete");
    fd.set("site", activeSite);
    fd.set("id", item.id);
    fd.set("prompt", item.text);
    fetcher.submit(fd, { method: "post" });
  }

  function handleGenerateSuggestions() {
    setError("");
    const fd = new FormData();
    fd.set("intent", "seed");
    fd.set("site", activeSite);
    fetcher.submit(fd, { method: "post" });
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
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-60"
        >
          <Sparkle size={16} />
          <span>{busy ? "Updating..." : "Generate suggestions"}</span>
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
                    disabled={busy}
                    className="text-neutral-400 hover:text-red-600 p-1 disabled:opacity-50"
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
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Plus size={15} weight="bold" />
              <span>{busy ? "Adding..." : "Add item"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
