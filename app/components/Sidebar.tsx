"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Banknote,
  LayoutDashboard,
  Users,
  Calendar,
  ClipboardCheck,
  Building2,
  LogOut,
  X,
  Sparkles,
  ChevronDown,
  type LucideIcon,
  Wallet,
  IndianRupee,
  CalendarDays,
  FileText,
  ArrowUpRight,
} from "lucide-react";

export type Leaf = { title: string; href: string; icon: LucideIcon; exact?: boolean };
export type Group = { title: string; icon: LucideIcon; submenu: Leaf[] };
export type MenuItem = Leaf | Group;

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  user: { name: string; photoUrl?: string };
  logout: () => void;
  menu?: MenuItem[];
  /** Shown under the brand name, e.g. "Administrator" / "Employee Portal". */
  portalLabel?: string;
  /** Shown under the user's name in the account card. */
  roleLabel?: string;
  /** If set, the account card links here (e.g. the employee profile). */
  profileHref?: string;
  /** Links to separate apps, opened in a new tab (e.g. the client panel). */
  externalLinks?: { title: string; href: string; icon: LucideIcon }[];
}

export const ADMIN_MENU: MenuItem[] = [
  { title: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard, exact: true },
  {
    title: "Staffing",
    icon: Users,
    submenu: [
      { title: "Directory", href: "/admin/employee-management/employees", icon: Users },
      { title: "Organization", href: "/admin/organization", icon: Building2 },
      { title: "Leaves", href: "/admin/employee-management/leave-management", icon: Calendar },
    ],
  },
  { title: "Attendance", href: "/admin/attendance-management", icon: ClipboardCheck },
  {
    title: "Payroll",
    icon: Wallet,
    submenu: [
      { title: "Salary", href: "/admin/payroll/salary", icon: IndianRupee },
      { title: "Payouts", href: "/admin/payroll/payouts", icon: Banknote },
      { title: "Payslips", href: "/admin/payroll/payslips", icon: FileText },
      { title: "Holidays", href: "/admin/payroll/holidays", icon: CalendarDays },
    ],
  },
];

const isGroup = (i: MenuItem): i is Group => "submenu" in i;

export default function Sidebar({
  isOpen,
  setIsOpen,
  user,
  logout,
  menu = ADMIN_MENU,
  portalLabel = "Administrator",
  roleLabel = "Admin",
  profileHref,
  externalLinks = [],
}: SidebarProps) {
  const pathname = usePathname();
  const isActive = (l: Leaf) => (l.exact ? pathname === l.href : pathname.startsWith(l.href));

  const [open, setOpen] = useState<Record<string, boolean>>({ Staffing: true, Payroll: true, Leaves: true });
  const toggle = (t: string) => setOpen((p) => ({ ...p, [t]: !p[t] }));

  const leafCls = (active: boolean, sub = false) =>
    `flex items-center gap-3 rounded-xl px-3 font-medium transition-colors duration-150 ${
      sub ? "h-9 text-[13px]" : "h-10 text-sm"
    } ${active ? "bg-[#121415] text-white shadow-[0_4px_12px_-4px_rgb(18_20_21/0.35)]" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#121415]/40 backdrop-blur-sm lg:hidden"
          onClick={() => setIsOpen(false)}
          aria-hidden
        />
      )}

      <aside
        aria-label="Primary"
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col bg-white p-4 transition-transform duration-300 ease-out
          lg:inset-y-4 lg:left-4 lg:w-[248px] lg:translate-x-0 lg:rounded-[1.25rem] lg:shadow-[0_0_0_1px_rgb(18_20_21/0.05),0_8px_24px_-8px_rgb(18_20_21/0.08)]
          ${isOpen ? "translate-x-0 shadow-xl" : "-translate-x-full"}`}
      >
        {/* Brand */}
        <div className="mb-6 flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#121415] text-white">
              <Sparkles size={18} strokeWidth={1.8} />
            </div>
            <div>
              <p className="text-[15px] font-semibold leading-tight">Bigwig HRM</p>
              <p className="text-xs text-gray-500">{portalLabel}</p>
            </div>
          </div>
          <button
            className="chip-btn h-9 w-9 text-gray-500 lg:hidden"
            onClick={() => setIsOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-wider text-gray-400">Menu</p>

        <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto *:shrink-0">
          {menu.map((item) => {
            if (!isGroup(item)) {
              const active = isActive(item);
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={leafCls(active)}
                >
                  <item.icon size={18} strokeWidth={1.8} className="shrink-0" />
                  {item.title}
                </Link>
              );
            }

            const expanded = !!open[item.title];
            const childActive = item.submenu.some(isActive);
            const id = `submenu-${item.title.toLowerCase()}`;
            return (
              <div key={item.title}>
                <button
                  onClick={() => toggle(item.title)}
                  aria-expanded={expanded}
                  aria-controls={id}
                  className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors hover:bg-gray-50 ${
                    childActive ? "text-gray-900" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <item.icon size={18} strokeWidth={1.8} className="shrink-0" />
                  <span className="flex-1 text-left">{item.title}</span>
                  <ChevronDown
                    size={15}
                    className={`text-gray-400 transition-transform duration-200 ${expanded ? "" : "-rotate-90"}`}
                  />
                </button>

                {/* grid-rows trick animates height without measuring */}
                <div
                  id={id}
                  className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
                    expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="ml-[21px] mt-1 flex flex-col gap-0.5 border-l border-gray-200 pb-1 pl-2.5">
                      {item.submenu.map((sub) => {
                        const active = isActive(sub);
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            onClick={() => setIsOpen(false)}
                            aria-current={active ? "page" : undefined}
                            tabIndex={expanded ? undefined : -1}
                            className={leafCls(active, true)}
                          >
                            <sub.icon size={16} strokeWidth={1.8} className="shrink-0" />
                            {sub.title}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {externalLinks.length > 0 && (
            <>
              <p className="mb-1 mt-4 px-3 text-[11px] font-medium uppercase tracking-wider text-gray-400">Other apps</p>
              {externalLinks.map((l) => (
                <a
                  key={l.title}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsOpen(false)}
                  className={leafCls(false)}
                >
                  <l.icon size={18} strokeWidth={1.8} className="shrink-0" />
                  <span className="flex-1">{l.title}</span>
                  <ArrowUpRight size={15} className="text-gray-400" />
                </a>
              ))}
            </>
          )}
        </nav>

        {/* Account */}
        <div className="mt-4 rounded-2xl bg-gray-50 p-2 shadow-[0_0_0_1px_rgb(18_20_21/0.05)]">
          {(() => {
            const inner = (
              <>
                {user.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.photoUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                ) : (
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#121415] text-sm font-semibold text-white">
                    {user.name?.[0]?.toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{user.name}</p>
                  <p className="text-xs text-gray-500">{profileHref ? "View profile" : roleLabel}</p>
                </div>
              </>
            );
            return profileHref ? (
              <Link
                href={profileHref}
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 rounded-xl px-1.5 py-1.5 transition-colors hover:bg-white"
              >
                {inner}
              </Link>
            ) : (
              <div className="flex items-center gap-3 px-1.5 py-1.5">{inner}</div>
            );
          })()}
          <button
            onClick={logout}
            className="mt-1 flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
          >
            <LogOut size={16} strokeWidth={1.8} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
