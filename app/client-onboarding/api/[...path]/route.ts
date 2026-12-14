import { NextResponse, type NextRequest } from "next/server";
import { OB_COOKIE, apiUrl, clientIp, isSameOrigin } from "../../_lib/server";

// Relays the panel's requests to /api/onboarding on the backend, adding the
// token from the httpOnly cookie. The browser never sees the token.

type Ctx = { params: Promise<{ path: string[] }> };

async function relay(req: NextRequest, { params }: Ctx) {
  const base = req.headers.get("x-ob-base");
  const token = req.cookies.get(OB_COOKIE)?.value;
  if (!base || !token) return NextResponse.json({ message: "Not found" }, { status: 404 });

  const write = req.method !== "GET" && req.method !== "HEAD";
  if (write && !isSameOrigin(req.headers)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const { path } = await params;
  const target = `${apiUrl()}/api/onboarding/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;

  let res: Response;
  try {
    res = await fetch(target, {
      method: req.method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "x-ob-client-ip": clientIp(req.headers),
      },
      body: write ? await req.text() : undefined,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ message: "Can't reach the server. Try again in a moment." }, { status: 502 });
  }

  const out = new NextResponse(await res.text(), {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("content-type") || "application/json",
      "Cache-Control": "no-store",
    },
  });
  // Expired or revoked: drop the cookie so the next page load is signed out
  if (res.status === 401) {
    out.cookies.set(OB_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: base, maxAge: 0 });
  }
  return out;
}

export { relay as GET, relay as POST, relay as PUT, relay as DELETE };
