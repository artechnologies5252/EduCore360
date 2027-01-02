
import { Bell, Search } from "lucide-react";

export default function Topbar({
  name,
  email,
}: {
  name: string | null;
  email: string;
}) {
  const displayName = name || email;

  const initials = name
    ? name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("")
    : "EC";

  return (
    <header className="flex h-[76px] items-center justify-between border-b border-line bg-white px-5 md:px-8">
      <div className="hidden items-center gap-3 rounded-xl bg-canvas px-4 py-2.5 md:flex md:w-80">
        <Search size={17} className="text-muted" />
        <span className="text-sm text-muted">
          Search workspace
        </span>
      </div>

      <div className="ml-auto flex items-center gap-4">
        <button
          aria-label="Notifications"
          className="rounded-full p-2 text-slate-500 hover:bg-canvas"
        >
          <Bell size={19} />
        </button>

        <div className="flex items-center gap-3 border-l border-line pl-4">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold">
              {displayName}
            </p>
            <p className="text-xs text-muted">
              Signed in
            </p>
          </div>

          <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand">
            {initials}
          </div>
        </div>
      </div>
    </header>
  );
}
