import { Link } from "react-router";
import { ForkKnife } from "@phosphor-icons/react";

export function Header({ domain }: { domain?: string }) {
  return (
    <header className="h-14 border-b border-neutral-200 bg-white px-4 flex items-center justify-between">
      <Link to="/" className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-neutral-900 text-white flex items-center justify-center">
          <ForkKnife size={18} weight="bold" />
        </div>
        <span className="font-semibold text-neutral-900 text-sm sm:text-base">
          MenuVibe
        </span>
      </Link>

      {domain ? (
        <span className="text-xs sm:text-sm text-neutral-600 bg-neutral-100 px-3 py-1 rounded-full truncate max-w-[180px]">
          {domain}
        </span>
      ) : (
        <Link
          to="/setup"
          className="text-xs sm:text-sm font-medium text-neutral-700 hover:text-neutral-900"
        >
          + Add Store
        </Link>
      )}
    </header>
  );
}
