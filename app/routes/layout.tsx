import { Outlet, NavLink, useLoaderData, useSearchParams } from "react-router";
import type { Route } from "./+types/layout";
import { Header } from "~/components/header";
import {
  Sidebar,
  SidebarSection,
  SidebarNav,
  SidebarNavItem,
} from "~/components/sidebar";
import { ChartBar, ListBullets, Cube, Plus, ForkKnife } from "@phosphor-icons/react";

export async function loader({ context, request }: Route.LoaderArgs) {
  const env = context.cloudflare.env as Record<string, any>;
  const kv = env.AEO_KV || env.MENU_KV || env.CHOTI_HAVELI_ORDERS;

  let sites: any[] = [];
  if (kv && typeof kv.get === "function") {
    sites = ((await kv.get("sites", "json")) as any[]) || [];
  }

  const url = new URL(request.url);
  const siteParam = url.searchParams.get("site");
  const activeSite =
    siteParam && sites.find((s: any) => s.domain === siteParam)
      ? siteParam
      : sites[0]?.domain ?? "";

  return { sites, activeSite };
}

export type DashboardContext = { activeSite: string; sites: any[] };

export default function DashboardLayout({ loaderData }: Route.ComponentProps) {
  const { sites, activeSite } = loaderData;
  const [searchParams] = useSearchParams();
  const ctx: DashboardContext = { activeSite, sites };

  const siteLink = (path: string) => {
    const params = new URLSearchParams(searchParams);
    if (activeSite) params.set("site", activeSite);
    if (path !== "/") params.delete("testId");
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      <Header domain={activeSite} />
      <div className="flex min-h-[calc(100vh-56px)]">
        <Sidebar>
          <SidebarSection label="MenuVibe Stores">
            {sites.map((s: any) => (
              <NavLink
                key={s.domain}
                to={`/?site=${encodeURIComponent(s.domain)}`}
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm ${
                  s.domain === activeSite
                    ? "bg-neutral-100 text-neutral-900 font-medium"
                    : "text-neutral-600 hover:bg-neutral-50"
                }`}
              >
                <ForkKnife size={14} weight="bold" />
                <span className="truncate">{s.name || s.domain}</span>
              </NavLink>
            ))}
            <NavLink
              to="/setup"
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm text-neutral-700 hover:bg-neutral-50"
            >
              <Plus size={14} weight="bold" />
              <span>Add Store</span>
            </NavLink>
          </SidebarSection>

          <SidebarSection label="Manage">
            <SidebarNav>
              <SidebarNavItem to={siteLink("/")} icon={<ChartBar size={16} />}>
                Overview & Orders
              </SidebarNavItem>
              <SidebarNavItem to={siteLink("/prompts")} icon={<ListBullets size={16} />}>
                Menu Items
              </SidebarNavItem>
              <SidebarNavItem to={siteLink("/models")} icon={<Cube size={16} />}>
                Kitchen & Settings
              </SidebarNavItem>
            </SidebarNav>
          </SidebarSection>
        </Sidebar>

        <main className="flex-1 p-4 md:p-6">
          <Outlet context={ctx} />
        </main>
      </div>
    </div>
  );
}
