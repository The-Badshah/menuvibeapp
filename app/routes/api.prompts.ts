import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";

export interface PromptItem {
  id: string;
  site: string;
  title: string;
  content: string;
  createdAt: string;
}

// Temporary in-memory store (replace with Cloudflare KV/D1 in production)
const promptsBySite = new Map<string, PromptItem[]>();

function getSiteKey(url: URL, bodySite?: unknown): string {
  const fromQuery = url.searchParams.get("site")?.trim();
  if (fromQuery) return fromQuery;
  if (typeof bodySite === "string" && bodySite.trim()) return bodySite.trim();
  return "menuvibe.pro";
}

function getItems(site: string): PromptItem[] {
  if (!promptsBySite.has(site)) {
    promptsBySite.set(site, []);
  }
  return promptsBySite.get(site)!;
}

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const site = getSiteKey(url);
  const items = getItems(site);

  return Response.json({
    ok: true,
    site,
    prompts: items,
    items,
  });
}

export async function action({ request }: ActionFunctionArgs) {
  const url = new URL(request.url);

  if (request.method === "POST") {
    let payload: Record<string, unknown> = {};
    try {
      payload = (await request.json()) as Record<string, unknown>;
    } catch {
      return Response.json(
        { ok: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const site = getSiteKey(url, payload.site);
    const title =
      typeof payload.title === "string" && payload.title.trim()
        ? payload.title.trim()
        : typeof payload.name === "string" && payload.name.trim()
          ? payload.name.trim()
          : "Untitled Item";

    const content =
      typeof payload.content === "string"
        ? payload.content.trim()
        : typeof payload.prompt === "string"
          ? payload.prompt.trim()
          : "";

    if (!content) {
      return Response.json(
        { ok: false, error: "Content is required" },
        { status: 400 }
      );
    }

    const newItem: PromptItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      site,
      title,
      content,
      createdAt: new Date().toISOString(),
    };

    const items = getItems(site);
    items.unshift(newItem);

    return Response.json(
      {
        ok: true,
        site,
        item: newItem,
        prompt: newItem,
        prompts: items,
        items,
      },
      { status: 201 }
    );
  }

  if (request.method === "DELETE") {
    let id = url.searchParams.get("id")?.trim() || "";
    let bodySite: unknown;

    if (!id) {
      try {
        const payload = (await request.json()) as Record<string, unknown>;
        bodySite = payload.site;
        if (typeof payload.id === "string") id = payload.id.trim();
      } catch {
        // Ignore empty body if id was missing
      }
    }

    const site = getSiteKey(url, bodySite);
    const items = getItems(site);
    const filtered = items.filter((item) => item.id !== id);
    promptsBySite.set(site, filtered);

    return Response.json({
      ok: true,
      site,
      deletedId: id,
      prompts: filtered,
      items: filtered,
    });
  }

  return Response.json(
    { ok: false, error: "Method not allowed" },
    { status: 405 }
  );
        }
