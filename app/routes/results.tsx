import { useState } from "react";
import { Link, useOutletContext, useNavigate } from "react-router";
import type { DashboardContext } from "./layout";
import { NoSiteSelected } from "~/components/empty-state";
import { Play, Trash, WarningCircle } from "@phosphor-icons/react";

export function ResultsView() {
  const { activeSite } = useOutletContext<DashboardContext>();
  const navigate = useNavigate();
  const [running, setRunning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  if (!activeSite) {
    return <NoSiteSelected />;
  }

  async function handleRunAction() {
    setRunning(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: activeSite }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not refresh store activity.");
      }
      setStatusMsg("Store sync completed.");
    } catch (err: any) {
      setStatusMsg(err?.message || "Add menu items and store settings first.");
    } finally {
      setRunning(false);
    }
  }

  async function handleDeleteStore() {
    setDeleting(true);
    setStatusMsg("");
    try {
      const res = await fetch(`/api/sites?domain=${encodeURIComponent(activeSite)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not delete store.");
      }
      navigate("/");
      navigate(0);
    } catch (err: any) {
      setStatusMsg(err?.message || "Failed to delete store.");
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">
          Overview &amp; Orders
        </h1>
        <p className="text-sm text-neutral-500 mt-0.5">{activeSite}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleRunAction}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          <Play size={15} weight="fill" />
          <span>{running ? "Syncing..." : "Sync Store"}</span>
        </button>

        <button
          type="button"
          onClick={handleDeleteStore}
          disabled={deleting}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60"
        >
          <Trash size={15} />
          <span>{deleting ? "Deleting..." : "Delete store"}</span>
        </button>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-neutral-800 flex items-start gap-2.5">
        <WarningCircle size={18} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Setup required:</span>{" "}
          Add menu items and configure store settings before taking live orders.{" "}
          <Link
            to={`/prompts?site=${encodeURIComponent(activeSite)}`}
            className="underline font-medium text-neutral-900"
          >
            Configure menu items
          </Link>{" "}
          ·{" "}
          <Link
            to={`/models?site=${encodeURIComponent(activeSite)}`}
            className="underline font-medium text-neutral-900"
          >
            Store settings
          </Link>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-sm text-neutral-700">
          {statusMsg}
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center">
        <p className="text-sm text-neutral-500">
          No orders or menu activity yet. Add items to your menu for {activeSite}.
        </p>
      </div>
    </div>
  );
}

export default ResultsView;
