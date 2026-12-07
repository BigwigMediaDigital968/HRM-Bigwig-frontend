import Link from "next/link";
import { ArrowUpRight, ShieldCheck, UserRound, Sparkles } from "lucide-react";

const PORTALS = [
  {
    href: "/admin/login",
    title: "Admin Portal",
    body: "Manage employees, attendance, leaves and organization settings.",
    icon: ShieldCheck,
  },
  {
    href: "/employee/login",
    title: "Employee Portal",
    body: "Mark attendance, apply for leave and keep your details up to date.",
    icon: UserRound,
  },
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-gray-50 px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center">
        <div className="rise grid h-11 w-11 place-items-center rounded-[0.875rem] bg-[#121415] text-white">
          <Sparkles size={19} strokeWidth={1.8} />
        </div>
        <h1 className="rise mt-6 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl" style={{ animationDelay: "60ms" }}>
          Bigwig Media HRM
          <span className="block text-gray-400">Choose your portal</span>
        </h1>

        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          {PORTALS.map((p, i) => (
            <Link
              key={p.href}
              href={p.href}
              className="surface-glass rise group block p-2 transition-transform duration-200 hover:-translate-y-0.5"
              style={{ animationDelay: `${120 + i * 60}ms` }}
            >
              <div className="flex h-full flex-col rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgb(18_20_21/0.04)]">
                <div className="flex items-start justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-gray-50 text-gray-800 shadow-[0_0_0_1px_rgb(18_20_21/0.06)]">
                    <p.icon size={19} strokeWidth={1.8} />
                  </span>
                  <span className="chip-btn h-9 w-9 text-gray-700 transition-transform duration-200 group-hover:rotate-12" aria-hidden>
                    <ArrowUpRight size={15} />
                  </span>
                </div>
                <h2 className="mt-8 text-lg font-semibold">{p.title}</h2>
                <p className="mt-1 text-sm text-gray-500">{p.body}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <footer className="mx-auto mt-10 w-full max-w-3xl text-xs text-gray-400">
        &copy; {new Date().getFullYear()} Bigwig Media. All rights reserved.
      </footer>
    </div>
  );
}
