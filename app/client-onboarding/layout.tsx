import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ObProvider } from "./_lib/ob";

// Nothing about this panel should be indexed or name the company's tools
export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function OnboardingRoot({ children }: { children: React.ReactNode }) {
  // Set by proxy.ts when the request came in through the secret path
  const base = (await headers()).get("x-ob-base");
  if (!base) notFound();
  return <ObProvider base={base}>{children}</ObProvider>;
}
