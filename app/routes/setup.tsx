import { useState } from "react";
import { useNavigate } from "react-router";
import { Storefront, ArrowRight } from "@phosphor-icons/react";

export default function SetupPage() {
  const navigate = useNavigate();
  const [domain, setDomain] = useState("menuvibe.pro");
  const [storeName, setStoreName] = useState("MenuVibe Store");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = domain.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!cleaned) {
      setError("Please enter a valid domain or store slug.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: cleaned,
          name: storeName.trim() || cleaned,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not save store.");
      }

      navigate(`/?site=${encodeURIComponent(cleaned)}`);
    } catch (err: any) {
      setError(err?.message || "Something went wrong while saving.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-lg bg-neutral-900 text-white flex items-center justify-center">
            <Storefront size={18} weight="bold" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-neutral-900">
              Set up your MenuVibe store
            </h1>
            <p className="text-xs text-neutral-500">
              Connect your domain or store space to get started.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Store Name
            </label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="MenuVibe Store"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Store Domain
            </label>
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="menuvibe.pro"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
            >
              <span>{loading ? "Saving..." : "Continue"}</span>
              <ArrowRight size={15} weight="bold" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
