const memoryStore = new Map<string, Array<{ id: string; text: string }>>();

function getStoreKey(site: string) {
  return `menu_items:${String(site || "default").trim().toLowerCase()}`;
}

async function readItems(context: any, site: string): Promise<Array<{ id: string; text: string }>> {
  const key = getStoreKey(site);
  const env = context?.cloudflare?.env || {};

  try {
    if (env.PROMPTS_KV && typeof env.PROMPTS_KV.get === "function") {
      const raw = await env.PROMPTS_KV.get(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // Fallback to memory store if KV read fails
  }

  return memoryStore.get(key) || [];
}

async function writeItems(
  context: any,
  site: string,
  items: Array<{ id: string; text: string }>
): Promise<void> {
  const key = getStoreKey(site);
  const env = context?.cloudflare?.env || {};

  memoryStore.set(key, items);

  try {
    if (env.PROMPTS_KV && typeof env.PROMPTS_KV.put === "function") {
      await env.PROMPTS_KV.put(key, JSON.stringify(items));
    }
  } catch {
    // Keep memory store updated even if KV write is unavailable
  }
}

export async function loader({ request, context }: any) {
  const url = new URL(request.url);
  const site = url.searchParams.get("site") || url.searchParams.get("domain") || "menuvibe.pro";
  const items = await readItems(context, site);

  return new Response(JSON.stringify({ items, prompts: items }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

export async function action({ request, context }: any) {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  if (method === "POST") {
    try {
      const body = await request.json();
      const site = String(body?.site || body?.domain || url.searchParams.get("site") || "menuvibe.pro").trim();
      const text = String(body?.text || body?.prompt || "").trim();

      if (!text) {
        return new Response(JSON.stringify({ error: "Menu item text is required." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const existing = await readItems(context, site);
      const newItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text,
      };
      const updated = [...existing, newItem];
      await writeItems(context, site, updated);

      return new Response(JSON.stringify({ item: newItem, items: updated }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      });
    } catch (err: any) {
      return new Response(
        JSON.stringify({ error: err?.message || "Could not add menu item." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  if (method === "DELETE") {
    try {
      const site = url.searchParams.get("site") || "menuvibe.pro";
      const id = url.searchParams.get("id") || "";
      const promptText = url.searchParams.get("prompt") || "";

      const existing = await readItems(context, site);
      const filtered = existing.filter(
        (item) => !(item.id === id || (id === "" && item.text === promptText))
      );
      await writeItems(context, site, filtered);

      return new Response(JSON.stringify({ ok: true, items: filtered }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (err: any) {
      return new Response(
        JSON.stringify({ error: err?.message || "Could not remove menu item." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: { "Content-Type": "application/json" },
  });
                        }
