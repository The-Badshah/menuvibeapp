import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";

export interface PromptEntry {
  id: string;
  site: string;
  text: string;
  prompt: string;
  createdAt: string;
}

const storeBySite = new Map<string, PromptEntry[]>();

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
  const site = normalizeSite(url);
  const list = getSiteList(site);

  return Response.json({
    ok: true,
    site,
    prompts: list,
    items: list,
  });
}

export async function action({ request }: ActionFunctionArgs) {
  const url = new URL(request.url);

  if (request.method === "POST") {
    let body: Record<string, unknown> = {};
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return Response.json(
        { ok: false, error: "Invalid request payload." },
        { status: 400 }
      );
    }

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
      return Response.json(
        { ok: false, error: "Please enter a menu item name." },
        { status: 400 }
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

    return Response.json(
      {
        ok: true,
        site,
        item: entry,
        prompt: entry,
        prompts: list,
        items: list,
      },
      { status: 201 }
    );
  }

  if (request.method === "DELETE") {
    let body: Record<string, unknown> = {};
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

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

    return Response.json({
      ok: true,
      site,
      deletedId: id,
      prompts: nextList,
      items: nextList,
    });
  }

  return Response.json(
    { ok: false, error: "Method not allowed." },
    { status: 405 }
  );
}
