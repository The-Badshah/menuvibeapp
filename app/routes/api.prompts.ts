import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";

export interface PromptEntry {
  id: string;
  site: string;
  text: string;
  prompt: string;
  createdAt: string;
}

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
  const site = normalizeSite(url);
  const list = getSiteList(site);

  return jsonResponse({
    ok: true,
    site,
    prompts: list,
    items: list,
  });
}

export async function action({ request }: ActionFunctionArgs) {
  try {
    const url = new URL(request.url);

    if (request.method === "POST") {
      const rawBody = await request.text();
      let body: Record<string, unknown> = {};
      if (rawBody) {
        body = JSON.parse(rawBody) as Record<string, unknown>;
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

    if (request.method === "DELETE") {
      let body: Record<string, unknown> = {};
      const rawBody = await request.text();
      if (rawBody) {
        try {
          body = JSON.parse(rawBody) as Record<string, unknown>;
        } catch {
          body = {};
        }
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

      return jsonResponse({
        ok: true,
        site,
        deletedId: id,
        prompts: nextList,
        items: nextList,
      });
    }

    return jsonResponse({ ok: false, error: "Method not allowed." }, 405);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : String(err || "Unknown server error");
    return jsonResponse({ ok: false, error: `API error: ${message}` }, 500);
  }
}

export default async function ApiPromptsRoute({
  request,
  params,
  context,
}: LoaderFunctionArgs | ActionFunctionArgs) {
  if (request.method === "GET" || request.method === "HEAD") {
    return loader({ request, params, context } as LoaderFunctionArgs);
  }
  return action({ request, params, context } as ActionFunctionArgs);
}
