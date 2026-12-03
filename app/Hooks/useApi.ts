import { useCallback } from "react";
import { useAuth } from "../context/AuthContext";

export const useApi = () => {
  const { token, logout } = useAuth();

  const api = useCallback(async (path: string, opts?: RequestInit) => {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}${path}`,
      {
        ...opts,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          ...opts?.headers,
        },
      }
    );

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
