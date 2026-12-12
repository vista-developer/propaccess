import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { portalDestination } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { refreshCookie } from "@/lib/auth/tokens";
import { signIn } from "./actions";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in | PropAccess" };

type Props = { searchParams: Promise<{ next?: string | string[]; expired?: string }> };

async function LoginContent({ searchParams }: Props) {
  const query = await searchParams;
  const next = typeof query.next === "string" ? query.next : undefined;
  const session = await getSession();
  if (session) redirect(portalDestination(session.role, next));
  if (query.expired !== "1" && (await cookies()).has(refreshCookie)) {
    redirect(next ? `/refresh?${new URLSearchParams({ next })}` : "/refresh");
  }

  return <SignInForm action={signIn.bind(null, next)} expired={query.expired === "1"} />;
}

export default function LoginPage({ searchParams }: Props) {
  return (
    <main className="grid min-h-dvh flex-1 place-items-center bg-linear-to-br from-primary/10 via-background to-muted px-4 py-10">
      <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Loading…</p>}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
