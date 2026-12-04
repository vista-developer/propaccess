"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

export function RefreshForm({ action }: { action: () => Promise<void> }) {
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  useEffect(() => {
    if (!submitted.current) {
      submitted.current = true;
      form.current?.requestSubmit();
    }
  }, []);

  return (
    <form ref={form} action={action} className="grid gap-4">
      <p role="status" className="text-sm text-muted-foreground">Refreshing your session…</p>
      <noscript><Button type="submit">Continue</Button></noscript>
    </form>
  );
}
