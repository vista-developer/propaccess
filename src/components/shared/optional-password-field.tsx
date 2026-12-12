"use client";

import { useState } from "react";
import { Eye, EyeOff, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generatePassword, passwordMinimum } from "@/lib/auth/password";

export function OptionalPasswordField({ id, error, editing = false }: {
  id: string;
  error?: string;
  editing?: boolean;
}) {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);

  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{editing ? "New password (optional)" : "Password (optional)"}</Label>
      <div className="flex min-w-0 items-center border focus-within:border-ring has-aria-invalid:border-destructive">
        <Input id={id} name="password" type={visible ? "text" : "password"} autoComplete="new-password"
          autoCapitalize="none" spellCheck={false} minLength={passwordMinimum} maxLength={72}
          value={password} onChange={event => setPassword(event.target.value)}
          className="h-11 flex-1 border-0 px-3" aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : `${id}-help`} />
        <Button type="button" variant="ghost" size="icon-lg" className="text-muted-foreground"
          aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </Button>
        <Button type="button" variant="ghost" size="lg" className="gap-1.5 border-l-border px-3 tracking-normal text-primary normal-case"
          aria-label="Generate password" onClick={() => { setPassword(generatePassword()); setVisible(true); }}>
          <Sparkles className="size-4" aria-hidden /> Generate
        </Button>
      </div>
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        Use at least {passwordMinimum} characters.
        {editing && " Leave blank to keep the current password. Changing it signs the user out."}
      </p>
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
