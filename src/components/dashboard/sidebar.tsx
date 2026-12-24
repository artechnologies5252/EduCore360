"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { navigation, product } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="flex h-full w-72 flex-col border-r border-line bg-white">
      <div className="border-b border-line px-6 py-6">
        <div className="text-xl font-bold tracking-tight">EduCore<span className="text-brand">360</span></div>
        <p className="mt-1 text-xs text-muted">{product.subtitle}</p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-muted">Workspace</p>
        {navigation.map(item => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active ? "bg-brand-soft font-semibold text-brand-dark" : "text-slate-600 hover:bg-canvas hover:text-ink"}`}>
            <Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>
          </Link>;
        })}
      </nav>
      <div className="border-t border-line p-3">
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 hover:bg-canvas"><LogOut size={18}/> Sign out</button>
      </div>
    </aside>
  );
}
