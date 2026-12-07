import { useCallback } from "react";
import { useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import { useApi } from "./useApi";
import { useAuth } from "../context/AuthContext";

/**
 * Cache key for an API path. "/api/x?a=1" becomes ["/api/x", "a=1"], so
 * invalidating "/api/x" refreshes every filtered variant of it.
 */
export const apiKey = (path: string) => {
  const [base, query] = path.split("?");
  return query ? [base, query] : [base];
};

type Options<T> = Omit<UseQueryOptions<T>, "queryKey" | "queryFn">;

/**
 * Cached GET for the HRM API. Returns the response's `data` field.
 * Pass `null` as the path to wait (e.g. until a filter is chosen).
 *
 *   const { data: employees = [], isPending } = useApiQuery<Employee[]>("/api/admin/employees");
 */
export function useApiQuery<T>(path: string | null, options?: Options<T>) {
  const api = useApi();
  const { token } = useAuth();

  return useQuery<T>({
    queryKey: path ? apiKey(path) : ["idle"],
    queryFn: async ({ signal }) => (await api(path!, { signal })).data as T,
    ...options,
    enabled: !!token && !!path && (options?.enabled ?? true),
  });
}

/**
 * Marks cached data stale and refetches what is on screen.
 * A path matches itself and everything under it, with any query string:
 * "/api/leave" refreshes "/api/leave/my", "/api/leave/admin/all?status=PENDING", ...
 *
 *   const invalidate = useInvalidate();
 *   await invalidate("/api/leave", "/api/admin/employees");
 */
export function useInvalidate() {
  const queryClient = useQueryClient();

  return useCallback(
    (...paths: string[]) =>
      Promise.all(
        paths.map((p) => {
          const [base, query] = apiKey(p);
          return queryClient.invalidateQueries({
            predicate: ({ queryKey: [key, q] }) =>
              typeof key === "string" && key.startsWith(base) && (!query || q === query),
          });
        }),
      ),
    [queryClient],
  );
}
