import { NextResponse, type NextRequest } from "next/server";
import { OB_COOKIE, OB_SESSION_SECONDS, apiUrl, clientIp, isSameOrigin } from "../../_lib/server";

// Sign in: the API's token goes into an httpOnly cookie that page scripts
// can't read, sent only to the panel's own path.

const cookieOptions = (base: string) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: base,
});

export async function POST(req: NextRequest) {
  const base = req.headers.get("x-ob-base");
  if (!base) return NextResponse.json({ message: "Not found" }, { status: 404 });
  if (!isSameOrigin(req.headers)) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  let res: Response;
  try {
    res = await fetch(`${apiUrl()}/api/onboarding/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ob-client-ip": clientIp(req.headers) },
      body: await req.text(),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ message: "Can't reach the server. Try again in a moment." }, { status: 502 });
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    return NextResponse.json({ message: body.message || "Sign-in failed" }, { status: res.status });
  }

  const out = NextResponse.json({ success: true, data: { user: body.data.user } });
  out.cookies.set(OB_COOKIE, body.data.token, { ...cookieOptions(base), maxAge: OB_SESSION_SECONDS });
  return out;
}

export async function DELETE(req: NextRequest) {
  const base = req.headers.get("x-ob-base");
  if (!base) return NextResponse.json({ message: "Not found" }, { status: 404 });
  if (!isSameOrigin(req.headers)) return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  const out = NextResponse.json({ success: true });
  out.cookies.set(OB_COOKIE, "", { ...cookieOptions(base), maxAge: 0 });
  return out;
}
