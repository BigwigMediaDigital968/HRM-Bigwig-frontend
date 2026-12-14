"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useOb } from "../_lib/ob";

// Deliberately plain: it names no company and no internal tool.
export default function ObLoginPage() {
  const { base, setUser } = useOb();
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${base}/api/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || "Sign-in failed");
      setUser(null); // the provider loads the full profile
      router.replace(base);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
      setBusy(false);
    }
  };

  const field =
    "h-12 w-full rounded-xl bg-gray-50 px-4 text-[15px] shadow-[0_0_0_1px_rgb(18_20_21/0.08)] outline-none transition placeholder:text-gray-400 focus:bg-white focus:shadow-[0_0_0_1.5px_#121415]";

  return (
    <div className="grid min-h-screen place-items-center bg-gray-50 p-4">
      <div className="surface-glass w-full max-w-[400px] p-2.5">
        <div className="rise rounded-[1.1rem] bg-white p-7 shadow-[0_1px_2px_rgb(18_20_21/0.04)] sm:p-9">
          <div className="grid h-11 w-11 place-items-center rounded-[0.875rem] bg-[#121415] text-white">
            <Lock size={18} strokeWidth={1.8} />
          </div>
          <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-tight">Sign in</h1>

          <form onSubmit={submit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="ob-id" className="mb-1.5 block text-xs font-medium text-gray-500">
                ID or email
              </label>
              <input id="ob-id" autoComplete="username" value={loginId} onChange={(e) => setLoginId(e.target.value)} className={field} required />
            </div>
            <div>
              <label htmlFor="ob-pass" className="mb-1.5 block text-xs font-medium text-gray-500">
                Password
              </label>
              <div className="relative">
                <input
                  id="ob-pass"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${field} pr-12`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-900"
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="h-12 w-full rounded-xl bg-[#121415] text-[15px] font-medium text-white transition hover:bg-[#25282b] active:scale-[0.985] disabled:opacity-50"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
