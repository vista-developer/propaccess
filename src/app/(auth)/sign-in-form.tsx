"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordMinimum } from "@/lib/auth/password";
import { requestReset, resetPassword } from "./actions";

type State = { error?: string; email?: string; sent?: boolean; changed?: boolean };
type Action = (state: State, form: FormData) => Promise<State>;

export function SignInForm({ action, expired }: { action?: Action; expired?: boolean }) {
  const [forgot, setForgot] = useState(false);
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [login, submitLogin, signingIn] = useActionState<State, FormData>(action ?? ((state, form) => {
    form.set("token", window.location.hash.slice(1));
    return resetPassword(state, form);
  }), {});
  const [request, submitRequest, sending] = useActionState<State, FormData>(requestReset, {});
  const reset = !action;
  const state = forgot ? request : login;
  const pending = sending || signingIn;
  const title = state.changed ? "Password updated" : state.sent ? "Check your email" :
    reset ? "Choose a new password" : forgot ? "Forgot your password?" : "Welcome back";
  const description = state.changed ? "Sign in with your new password." :
    state.sent ? "If your account is active, you’ll receive a reset link. It expires in 15 minutes." :
    reset ? `Use at least ${passwordMinimum} characters.` : forgot ? "Enter your account email to get a reset link." :
    expired ? "Your session expired. Sign in again." : "Sign in to your property portal.";

  return (
    <div className="w-full max-w-md">
      <div className="mb-6 flex items-center justify-center gap-2.5 text-xl font-semibold tracking-tight">
        <span className="rounded-xl bg-primary p-2 text-primary-foreground"><ShieldCheck aria-hidden /></span>
        PropAccess
      </div>
      <Card className="rounded-xl border">
        <CardHeader className="text-center" aria-live="polite">
          <CardTitle className="text-2xl tracking-tight normal-case"><h1>{title}</h1></CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          {!state.sent && !state.changed && (
            <form key={title} action={forgot ? submitRequest : submitLogin} className="grid gap-5">
              {!reset && (
                <div className="grid gap-2">
                  <Label htmlFor="email">Email address</Label>
                  <div className="relative">
                    <Mail aria-hidden className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
                    <Input className="h-11 pl-10" id="email" name="email" type="email" placeholder="you@example.com"
                      autoComplete="username" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} />
                  </div>
                </div>
              )}
              {!forgot && (
                <div className="grid gap-2">
                  <Label htmlFor="password">{reset ? "New password" : "Password"}</Label>
                  <div className="relative">
                    <Input className="h-11 pr-12" id="password" name="password" type={visible ? "text" : "password"}
                      autoComplete={reset ? "new-password" : "current-password"} required minLength={passwordMinimum} maxLength={72} />
                    <Button type="button" variant="ghost" size="icon" className="absolute top-0 right-0 size-11 text-muted-foreground"
                      aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>
                      {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                    </Button>
                  </div>
                  {!reset && <button type="button" disabled={pending} className="justify-self-end text-sm font-medium text-primary hover:underline"
                    onClick={() => { setVisible(false); setForgot(true); }}>Forgot password?</button>}
                </div>
              )}
              {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
              <Button type="submit" className="h-11" disabled={pending}>
                {pending ? "Please wait…" : forgot ? "Send reset link" : reset ? "Update password" : "Sign in"}
                <ArrowRight aria-hidden />
              </Button>
            </form>
          )}
          {(forgot || reset) && <Link href="/" onClick={() => setForgot(false)} className="flex items-center justify-center gap-2 text-sm font-medium text-primary hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> Back to sign in
          </Link>}
        </CardContent>
      </Card>
    </div>
  );
}
