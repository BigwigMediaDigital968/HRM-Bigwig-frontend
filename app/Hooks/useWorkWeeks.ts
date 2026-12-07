import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useApi } from "./useApi";
import { useApiQuery, useInvalidate } from "./useApiQuery";
import type { WorkWeek, WorkWeekImpact } from "../types/workWeek";

/** All work weeks, shared by the Organization tab, selects and filters. Rarely changes. */
export const useWorkWeeks = () =>
  useApiQuery<WorkWeek[]>("/api/work-weeks", { staleTime: 5 * 60_000 });

/** Everything that shows working days, refreshed after any work-week change. */
export const useInvalidateWorkWeeks = () => {
  const invalidate = useInvalidate();
  return () =>
    invalidate("/api/work-weeks", "/api/admin/employee", "/api/attendance", "/api/leave");
};

/** `value`, but only after it has stopped changing for `ms` (for live previews). */
export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

/**
 * Live "what would this change do" preview (POST /api/work-weeks/impact).
 * Pass null while there is nothing to preview. Debounced so typing a date
 * or toggling days doesn't fire a request per keystroke.
 */
export const useWorkWeekImpact = (body: object | null) => {
  const api = useApi();
  const payload = useDebounced(body ? JSON.stringify(body) : null);
  return useQuery<WorkWeekImpact>({
    queryKey: ["work-week-impact", payload],
    queryFn: async ({ signal }) =>
      (await api("/api/work-weeks/impact", { method: "POST", body: payload!, signal })).data,
    enabled: !!payload,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
};
