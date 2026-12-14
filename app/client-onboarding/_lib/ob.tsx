"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import type { ObUser } from "./types";

/**
 * Session and API access for the onboarding panel.
 *
 * `base` is the secret path the panel is served under (passed down from the
 * server, never hard-coded). API calls go to `${base}/api/...`, the panel's own
 * server, which adds the httpOnly session cookie's token and relays them.
 */

type Ctx = {
  base: string;
  user: ObUser | null;
  setUser: (u: ObUser | null) => void;
  loading: boolean;
};

const ObContext = createContext<Ctx | null>(null);

class SignedOut extends Error {}

export function ObProvider({ base, children }: { base: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const onLogin = pathname.endsWith("/login");
  const [user, setUser] = useState<ObUser | null>(null);
  const [checked, setChecked] = useState(false);
  const loading = !onLogin && !user && !checked;

  useEffect(() => {
    if (onLogin || user) return;
    let cancelled = false;
    fetch(`${base}/api/auth/me`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new SignedOut();
        const body = await res.json();
        if (!cancelled) setUser(body.data);
      })
      .catch(() => !cancelled && router.replace(`${base}/login`))
      .finally(() => !cancelled && setChecked(true));
    return () => {
      cancelled = true;
    };
  }, [base, onLogin, user, router]);

  return <ObContext.Provider value={{ base, user, setUser, loading }}>{children}</ObContext.Provider>;
}

export const useOb = () => {
  const ctx = useContext(ObContext);
  if (!ctx) throw new Error("useOb outside ObProvider");
  return ctx;
};

// Panel path -> URL under the secret base: href("/clients") -> "/ob-xyz/clients"
export const useHref = () => {
  const { base } = useOb();
  return useCallback((p: string) => `${base}${p === "/" ? "" : p}`, [base]);
};

// Path inside the panel, whichever form usePathname gives ("/clients/abc")
export const usePanelPath = () => {
  const { base } = useOb();
  const pathname = usePathname();
  for (const prefix of [base, "/client-onboarding"]) {
    if (pathname === prefix) return "/";
    if (pathname.startsWith(`${prefix}/`)) return pathname.slice(prefix.length);
  }
  return pathname;
};

export const useObApi = () => {
  const { base, setUser } = useOb();
  const router = useRouter();

  return useCallback(
    async <T = unknown,>(path: string, opts?: { method?: string; body?: unknown; signal?: AbortSignal }) => {
      const res = await fetch(`${base}/api${path}`, {
        method: opts?.method ?? "GET",
        headers: opts?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: opts?.signal,
        cache: "no-store",
      });
      const isJson = res.headers.get("content-type")?.includes("application/json");
      const data = isJson ? await res.json().catch(() => ({})) : {};

      // 401 from the API, or an HTML 404 page because the cookie has gone
      if (res.status === 401 || (res.status === 404 && !isJson)) {
        setUser(null);
        router.replace(`${base}/login`);
        throw new Error(data.message || "Your session has ended. Please sign in again.");
      }
      if (!res.ok) throw new Error(data.message || "Something went wrong");
      return data as { success: boolean; message?: string; data: T };
    },
    [base, router, setUser],
  );
};

type QOpts<T> = Omit<UseQueryOptions<T>, "queryKey" | "queryFn">;

// Cached GET. Keys start with "ob" so signing out clears just the panel's data.
export function useObQuery<T>(path: string | null, options?: QOpts<T>) {
  const api = useObApi();
  const { user } = useOb();
  return useQuery<T>({
    queryKey: ["ob", path ?? "idle"],
    queryFn: async ({ signal }) => (await api<T>(path!, { signal })).data,
    ...options,
    enabled: !!user && !!path && (options?.enabled ?? true),
  });
}

// Refetch everything whose path starts with one of these
export function useObInvalidate() {
  const qc = useQueryClient();
  return useCallback(
    (...prefixes: string[]) =>
      qc.invalidateQueries({
        predicate: ({ queryKey: [ns, p] }) =>
          ns === "ob" && typeof p === "string" && (prefixes.length === 0 || prefixes.some((x) => p.startsWith(x))),
      }),
    [qc],
  );
}

export function useSignOut() {
  const { base, setUser } = useOb();
  const qc = useQueryClient();
  const router = useRouter();
  return useCallback(async () => {
    await fetch(`${base}/api/session`, { method: "DELETE" }).catch(() => {});
    setUser(null);
    qc.removeQueries({ queryKey: ["ob"] });
    router.replace(`${base}/login`);
  }, [base, qc, router, setUser]);
}
