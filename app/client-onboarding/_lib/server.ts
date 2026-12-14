// Server-side settings for the onboarding panel (proxy and route handlers).
// Not imported by browser code.

export const OB_INTERNAL = "/client-onboarding";
export const OB_COOKIE = "ob_session";
export const OB_SESSION_SECONDS = 8 * 60 * 60; // matches the API token lifetime

// The secret path, e.g. "/ob-7f3k9q2m". Null (panel off) if unset or too short to be secret.
export const onboardingBase = (): string | null => {
  const raw = process.env.ONBOARDING_PATH?.trim();
  if (!raw) return null;
  const path = `/${raw.replace(/^\/+|\/+$/g, "")}`;
  return /^\/[A-Za-z0-9_-]{8,64}$/.test(path) ? path : null;
};

export const apiUrl = () => process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "";

export const clientIp = (headers: Headers) =>
  headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || "";

// Writes must come from the panel's own pages (CSRF protection on top of the
// SameSite=Strict cookie).
export const isSameOrigin = (headers: Headers) => {
  const site = headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") || headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};
