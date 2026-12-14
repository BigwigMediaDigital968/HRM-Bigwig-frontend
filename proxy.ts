import { NextResponse, type NextRequest } from "next/server";
import { OB_COOKIE, OB_INTERNAL, onboardingBase } from "./app/client-onboarding/_lib/server";

/**
 * Hides the client onboarding panel.
 *
 * The panel's pages live in app/client-onboarding, but that path always
 * returns 404. They are served only under a secret path from ONBOARDING_PATH
 * (e.g. /ob-7f3k9q2m), which is rewritten here. Signed out, every page there
 * except the sign-in page also returns 404, so trying URLs reveals nothing.
 * Without ONBOARDING_PATH the panel is off.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const notFound = () => NextResponse.rewrite(new URL("/__not_found__", req.url));

  if (pathname === OB_INTERNAL || pathname.startsWith(`${OB_INTERNAL}/`)) return notFound();

  const base = onboardingBase();
  if (!base || !(pathname === base || pathname.startsWith(`${base}/`))) return NextResponse.next();

  const rest = pathname.slice(base.length) || "/";
  const signedIn = looksLikeSession(req.cookies.get(OB_COOKIE)?.value);
  const open = rest === "/login" || (rest === "/api/session" && req.method === "POST");

  if (!signedIn && !open) {
    // The bare secret path leads to sign-in; anything deeper stays hidden
    return rest === "/" ? NextResponse.redirect(new URL(`${base}/login`, req.url)) : notFound();
  }

  const headers = new Headers(req.headers);
  headers.set("x-ob-base", base);
  const url = req.nextUrl.clone();
  url.pathname = rest === "/" ? OB_INTERNAL : `${OB_INTERNAL}${rest}`;

  const res = NextResponse.rewrite(url, { request: { headers } });
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  // Never send the secret path to other sites (e.g. WhatsApp links)
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Cache-Control", "no-store");
  return res;
}

/**
 * Cheap pre-check so a junk cookie or another app's token doesn't even get the
 * empty panel layout. It reads the token without verifying the signature (the
 * frontend doesn't hold that secret); the backend still verifies every call.
 */
function looksLikeSession(token?: string): boolean {
  const payload = token?.split(".")[1];
  if (!payload) return false;
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    const aud: unknown = claims.aud;
    const forPanel = aud === "onboarding" || (Array.isArray(aud) && aud.includes("onboarding"));
    return forPanel && typeof claims.exp === "number" && claims.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
