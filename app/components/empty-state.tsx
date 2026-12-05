import { Storefront } from "@phosphor-icons/react";

export function NoSiteSelected() {
  return (
    <div className="flex items-center justify-center h-[80vh]">
      <div className="text-center max-w-sm">
        <div className="mx-auto w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 mb-4">
          <Storefront size={20} weight="bold" />
        </div>
        <h2 className="text-lg font-semibold text-neutral-900 mb-1">
          No store selected
        </h2>
        <p className="text-sm text-neutral-500 mb-5">
          Add a store to start managing your menu and orders on MenuVibe.
        </p>
        <a
          href="/setup"
          className="inline-flex items-center gap-1.5 h-9 px-4 text-[13px] font-medium rounded-lg bg-neutral-900 text-white hover:bg-neutral-800"
        >
          Add your first store
        </a>
      </div>
    </div>
  );
}
