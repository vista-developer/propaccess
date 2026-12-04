import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { portalDestination } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { signIn } from "../actions";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in | PropAccess" };

type Props = { searchParams: Promise<{ next?: string | string[]; expired?: string }> };

async function LoginContent({ searchParams }: Props) {
  const query = await searchParams;
  const next = typeof query.next === "string" ? query.next : undefined;
  const session = await getSession();
  if (session) redirect(portalDestination(session.role, next));

  return (
    <>
      {query.expired === "1" && <p className="mb-4 text-sm text-muted-foreground">Your session expired. Sign in again.</p>}
      <SignInForm action={signIn.bind(null, next)} />
    </>
  );
}

export default function LoginPage({ searchParams }: Props) {
  return (
    <main className="grid min-h-dvh flex-1 place-items-center bg-muted px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center gap-2 font-semibold">
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          PropAccess
        </div>
        <Card>
          <CardHeader>
            <CardTitle><h1>Sign in</h1></CardTitle>
            <CardDescription>Use the account provided by your property management team.</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<p className="text-sm text-muted-foreground">Loading sign-in…</p>}>
              <LoginContent searchParams={searchParams} />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
