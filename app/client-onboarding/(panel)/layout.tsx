"use client";

import Link from "next/link";
import { useState } from "react";
import { Activity, Building2, FileText, LayoutDashboard, LogOut, Menu, Plus, Settings, X, type LucideIcon } from "lucide-react";
import { useHref, useOb, usePanelPath, useSignOut } from "../_lib/ob";

const NAV: { title: string; path: string; icon: LucideIcon; exact?: boolean }[] = [
  { title: "Overview", path: "/", icon: LayoutDashboard, exact: true },
  { title: "Clients", path: "/clients", icon: Building2 },
  { title: "Invoices", path: "/invoices", icon: FileText },
  { title: "Activity", path: "/activity", icon: Activity },
  // { title: "Team access", path: "/team", icon: Users },
  { title: "Settings", path: "/settings", icon: Settings },
];

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useOb();
  const href = useHref();
  const path = usePanelPath();
  const signOut = useSignOut();
  // Opened on a page; navigating anywhere closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (v: boolean) => setOpenOn(v ? path : null);

  if (loading || !user) return <div className="h-screen bg-gray-50" />;

  const active = (n: (typeof NAV)[number]) => (n.exact ? path === n.path : path === n.path || path.startsWith(`${n.path}/`));

  const nav = (
    <nav className="flex h-full flex-col p-4">
      <div className="flex items-center justify-between px-2 pb-6 pt-2">
        <span className="text-[15px] font-semibold tracking-tight">Client Desk</span>
        <button className="chip-btn h-9 w-9 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X size={17} />
        </button>
      </div>

      <Link
        href={href("/onboard")}
        className="mb-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#121415] text-sm font-semibold text-white transition hover:bg-[#25282b] active:scale-[0.98]"
      >
        <Plus size={17} /> Onboard client
      </Link>

      <ul className="space-y-1">
        {NAV.map((n) => (
          <li key={n.path}>
            <Link
              href={href(n.path)}
              aria-current={active(n) ? "page" : undefined}
              className={`flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                active(n) ? "bg-gray-100 text-gray-900" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <n.icon size={17} /> {n.title}
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-auto rounded-2xl bg-gray-50 p-3">
        <p className="truncate text-sm font-medium text-gray-900">{user.name}</p>
        <p className="truncate text-xs text-gray-500">{user.email}</p>
        <button onClick={signOut} className="mt-3 flex items-center gap-2 text-xs font-medium text-gray-500 hover:text-gray-900">
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r bg-white lg:block">{nav}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[260px] bg-white shadow-xl">{nav}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-white px-4 lg:hidden">
          <button className="chip-btn h-9 w-9" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <span className="text-sm font-semibold">Client Desk</span>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1280px] px-4 pb-12 pt-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
