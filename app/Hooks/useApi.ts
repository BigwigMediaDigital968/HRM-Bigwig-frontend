import { useCallback } from "react";
import { useAuth } from "../context/AuthContext";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

/**
 * Authenticated fetch for the HRM API.
 * Adds the bearer token, parses JSON, throws on errors and logs out on 401.
 */
export const useApi = () => {
  const { token, logout } = useAuth();

  const api = useCallback(async (path: string, opts?: RequestInit) => {
    // Let the browser set the multipart boundary for file uploads
    const isForm = opts?.body instanceof FormData;

    const res = await fetch(`${API_URL}${path}`, {
      ...opts,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(isForm ? {} : { "Content-Type": "application/json" }),
        ...opts?.headers,
      },
    });

    const data = await res.json().catch(() => ({}));

    // Expired session or deactivated account: send the user back to login
    if (res.status === 401 && token) {
      logout();
      throw new Error(data.message || "Session expired, please log in again");
    }

    if (!res.ok) {
      throw new Error(data.message || "Something went wrong");
    }

    return data;
  }, [token, logout]);

  return api;
};
