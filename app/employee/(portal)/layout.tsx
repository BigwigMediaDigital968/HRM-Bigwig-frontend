"use client";

import { useAuth } from "@/app/context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import { LayoutDashboard, Calendar, CalendarPlus, CalendarX, Clock, Menu } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Sidebar, { type MenuItem } from "@/app/components/Sidebar";

export default function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  /* Close mobile sidebar on route change */
  useEffect(() => { setIsSidebarOpen(false); }, [pathname]);

  /* ================= AUTH CHECK ================= */
  useEffect(() => {
    if (!mounted || loading) return;
    if (pathname === "/employee/login") return;
    if (!user || user.role !== "EMPLOYEE") router.push("/employee/login");
  }, [user, loading, mounted, pathname, router]);

  const isApproved = user?.verificationStatus === "APPROVED";

  /* Leaves and attendance unlock only once the profile is verified */
  const menu = useMemo<MenuItem[]>(
    () => [
      { title: "Dashboard", href: "/employee/dashboard", icon: LayoutDashboard },
      ...(isApproved
        ? [
            {
              title: "Leaves",
              icon: Calendar,
              submenu: [
                { title: "Apply Leave", href: "/employee/leaves/apply", icon: CalendarPlus },
                { title: "Cancel Leave", href: "/employee/leaves/cancel", icon: CalendarX },
              ],
            },
            { title: "Attendance", href: "/employee/attendance", icon: Clock },
          ]
        : []),
    ],
    [isApproved]
  );

  if (!mounted) return null;
  if (pathname === "/employee/login") return <>{children}</>;
  if (loading || !user || user.role !== "EMPLOYEE") return null;

  const pageTitle = (() => {
    if (pathname.includes("/employee/dashboard")) return "Overview";
    if (pathname.includes("/employee/leaves/apply")) return "Apply Leave";
    if (pathname.includes("/employee/leaves/cancel")) return "Cancel Leave";
    if (pathname.includes("/employee/leaves")) return "Leaves";
    if (pathname.includes("/employee/attendance")) return "Attendance";
    if (pathname.includes("/employee/profile")) return "Profile";
    if (pathname.includes("/employee/details")) return "My Details";
    return "Employee Portal";
  })();

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const photoUrl = user.profile?.photo?.url;

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        user={{ name: user.name, photoUrl }}
        logout={logout}
        menu={menu}
        portalLabel="Employee Portal"
        roleLabel="Employee"
        profileHref="/employee/profile"
      />

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden lg:pl-[280px]">
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 px-4 sm:px-6 lg:h-[76px] lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="chip-btn h-10 w-10 shrink-0 text-gray-700 lg:hidden"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-gray-500">
                {greeting}, <span className="font-medium text-gray-900">{user.name}</span>
              </p>
              <h2 className="truncate text-lg font-semibold leading-tight text-gray-900 lg:text-xl">{pageTitle}</h2>
            </div>
          </div>

          <Link href="/employee/profile" className="chip-btn h-10 gap-2 px-1.5 pr-3.5 text-sm font-medium" aria-label="View profile">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
            ) : (
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[#121415] text-xs font-semibold text-white">
                {user.name?.[0]?.toUpperCase()}
              </span>
            )}
            <span className="hidden max-w-[120px] truncate sm:block">{user.name}</span>
          </Link>
        </header>

        <main className="flex-1 overflow-y-auto scroll-smooth">
          <div className="mx-auto max-w-[1400px] px-4 pb-8 pt-2 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
