import { NextResponse, type NextRequest } from "next/server";
import { apiUrl, onboardingBase } from "../../client-onboarding/_lib/server";

// The client panel's secret path, given only to HRM admins who also have
// onboarding access. Kept out of the browser bundle, which anyone can read.
export async function GET(req: NextRequest) {
  const base = onboardingBase();
  const auth = req.headers.get("authorization");
  const none = () => NextResponse.json({ success: true, data: { url: null } }, { headers: { "Cache-Control": "no-store" } });
  if (!base || !auth) return none();

  try {
    const res = await fetch(`${apiUrl()}/api/admin/onboarding-access`, { headers: { Authorization: auth }, cache: "no-store" });
    if (!res.ok) return none();
    const body = await res.json();
    if (!body?.data?.hasAccess) return none();
  } catch {
    return none();
  }
  return NextResponse.json({ success: true, data: { url: base } }, { headers: { "Cache-Control": "no-store" } });
}
