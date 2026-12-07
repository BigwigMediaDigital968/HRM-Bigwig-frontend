"use client";

import { useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Sparkles, ArrowLeft } from "lucide-react";

type Props = {
  role: "ADMIN" | "EMPLOYEE";
  heading: string;
  idLabel: string;
  idPlaceholder: string;
};

export default function LoginCard({ role, heading, idLabel, idPlaceholder }: Props) {
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    await login(id, password, role);
    setIsLoading(false);
  };

  const field =
    "h-12 w-full rounded-xl bg-gray-50 px-4 text-[15px] shadow-[0_0_0_1px_rgb(18_20_21/0.08)] outline-none transition placeholder:text-gray-400 focus:bg-white focus:shadow-[0_0_0_1.5px_#121415]";

  return (
    <div className="grid min-h-screen place-items-center bg-gray-50 p-4">
      <div className="surface-glass w-full max-w-[440px] p-2.5">
        <div className="rise rounded-[1.1rem] bg-white p-7 shadow-[0_1px_2px_rgb(18_20_21/0.04)] sm:p-9">
          <div className="grid h-11 w-11 place-items-center rounded-[0.875rem] bg-[#121415] text-white">
            <Sparkles size={19} strokeWidth={1.8} />
          </div>
          <h1 className="mt-6 text-[28px] font-semibold leading-tight tracking-tight">
            Bigwig HRM
            <span className="block text-gray-400">{heading}</span>
          </h1>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="login-id" className="mb-1.5 block text-xs font-medium text-gray-500">
                {idLabel}
              </label>
              <input
                id="login-id"
                type="text"
                autoComplete="username"
                value={id}
                onChange={(e) => setId(e.target.value)}
                className={field}
                placeholder={idPlaceholder}
                required
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-gray-500">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className={`${field} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-900"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="h-12 w-full rounded-xl bg-[#121415] text-[15px] font-medium text-white transition active:scale-[0.985] hover:bg-[#25282b] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <button
            onClick={() => router.push("/")}
            className="mt-6 flex items-center gap-1.5 text-sm text-gray-500 transition hover:text-gray-900"
          >
            <ArrowLeft size={14} /> Back to home
          </button>
        </div>
      </div>
    </div>
  );
}
