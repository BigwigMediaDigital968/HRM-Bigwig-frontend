"use client";

import { useAuth } from "@/app/context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import { Building2, Menu } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, useMemo } from "react";
import Sidebar from "@/app/components/Sidebar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, loading, token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!mounted || pathname === "/admin/login" || loading) return;
    if (!user || user.role !== "ADMIN") router.replace("/admin/login");
  }, [user, loading, mounted, pathname, router]);

  // The client panel's link, only for admins who have access to it
  const panelQ = useQuery({
    queryKey: ["onboarding-link", token],
    queryFn: async () => {
      const res = await fetch("/api/onboarding-link", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      return ((await res.json()).data?.url as string | null) ?? null;
    },
    enabled: !!token && user?.role === "ADMIN",
    staleTime: 5 * 60_000,
  });
  const externalLinks = panelQ.data ? [{ title: "Clients", href: panelQ.data, icon: Building2 }] : [];

  const pageTitle = useMemo(() => {
    if (pathname.includes("dashboard")) return "Overview";
    if (pathname.includes("employees")) return "Employee Directory";
    if (pathname.includes("leave-management")) return "Leave Management";
    if (pathname.includes("organization")) return "Organization";
    if (pathname.includes("payroll/salary")) return "Salary";
    if (pathname.includes("payroll/holidays")) return "Holidays";
    if (pathname.includes("payroll/payslips")) return "Payslips";
    if (pathname.includes("payroll/payouts")) return "Payouts";
    if (pathname.includes("attendance")) return "Attendance Tracking";
    return "Admin Panel";
  }, [pathname]);

  if (!mounted) return null;
  if (pathname === "/admin/login") return <div className="app-shell">{children}</div>;
  if (loading || !user || user.role !== "ADMIN") return <div className="app-shell h-screen bg-gray-50" />;
  // The printable payslip: just the page, no sidebar or header
  if (pathname.startsWith("/admin/payslip/")) return <div className="app-shell">{children}</div>;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";

  return (
    <div className="app-shell flex h-screen overflow-hidden bg-gray-50">
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} user={user} logout={logout} externalLinks={externalLinks} />

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden lg:pl-[280px]">
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 px-4 sm:px-6 lg:h-[76px] lg:px-8 lg:pr-8">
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

          <div className="flex items-center gap-2">
            <div className="chip-btn h-10 gap-2 px-1.5 pr-3.5 text-sm font-medium">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[#121415] text-xs font-semibold text-white">
                {user.name?.[0]?.toUpperCase()}
              </span>
              <span className="hidden max-w-[120px] truncate sm:block">{user.name}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto scroll-smooth">
          <div className="mx-auto max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
