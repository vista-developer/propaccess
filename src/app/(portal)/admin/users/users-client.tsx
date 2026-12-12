"use client";

import { useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ListedUser } from "@/lib/services/users";
import { resendWelcome } from "./actions";

const welcomeStates = {
  SENT: { label: "Sent", color: "bg-status-approved/10 text-status-approved" },
  SENDING: { label: "Sending", color: "bg-status-checked-in/10 text-status-checked-in" },
  FAILED: { label: "Failed", color: "bg-status-rejected/10 text-status-rejected" },
  UNSENT: { label: "Not sent", color: "bg-muted text-muted-foreground" },
};

export function WelcomeEmailStatus({ user, refresh }: { user: ListedUser; refresh: () => Promise<unknown> }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const state = pending ? "SENDING" : user.welcome;
  const { label, color } = welcomeStates[state];
  const canSend = user.status === "ACTIVE" && (state === "UNSENT" || state === "FAILED");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="grid justify-items-start gap-1">
        <span className="text-xs text-muted-foreground lg:hidden">Welcome email</span>
        <Badge role="status" className={`px-2 py-1 text-xs tracking-normal normal-case ${color}`}>{label}</Badge>
      </div>
      {canSend && <Button type="button" size="sm" variant="outline"
        className="px-2 tracking-normal normal-case max-lg:h-11"
        aria-label={`${state === "FAILED" ? "Resend" : "Send"} welcome email to ${user.name}`} onClick={() => {
        setError("");
        start(async () => {
          try {
            const result = await resendWelcome(user.id);
            if (result.error) setError(result.error);
          } catch {
            setError("Could not check delivery. Refresh and try again.");
          } finally {
            await refresh();
          }
        });
      }}>
        <Mail className="size-3.5" aria-hidden /> {state === "FAILED" ? "Resend" : "Send"}
      </Button>}
      {error && canSend && <p role="alert" className="max-w-xs text-sm text-destructive">{error}</p>}
    </div>
  );
}
