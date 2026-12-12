"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { OptionalPasswordField } from "@/components/shared/optional-password-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { roleLabels, roles } from "@/lib/auth/roles";
import type { ManagedUser } from "@/lib/services/users";
import { saveUser } from "./actions";

const statuses = { ACTIVE: "Active", INACTIVE: "Inactive" } as const;

export function UserForm({ user, self = false }: { user?: ManagedUser; self?: boolean }) {
  const [state, action, pending] = useActionState(saveUser.bind(null, user?.id), {});
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState(user?.role ?? "STAFF");
  const [status, setStatus] = useState(user?.status ?? "ACTIVE");

  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="user-name">Full name</Label>
        <Input id="user-name" name="name" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(state.fields?.name)} aria-describedby={state.fields?.name ? "name-error" : undefined} />
        {state.fields?.name && <p id="name-error" role="alert" className="text-sm text-destructive">{state.fields.name}</p>}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="user-email">Email address</Label>
        <Input id="user-email" name="email" type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(state.fields?.email)} aria-describedby={state.fields?.email ? "email-error" : undefined} />
        {state.fields?.email && <p id="email-error" role="alert" className="text-sm text-destructive">{state.fields.email}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="user-role">Role</Label>
          {self && <input type="hidden" name="role" value={role} />}
          <Select name={self ? undefined : "role"} items={roleLabels} value={role} onValueChange={(value) => { if (value) setRole(value); }} disabled={self}>
            <SelectTrigger id="user-role" className="min-h-11 w-full" aria-invalid={Boolean(state.fields?.role)} aria-describedby={state.fields?.role ? "role-error" : undefined}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>{roles.map((value) => <SelectItem key={value} value={value}>{roleLabels[value]}</SelectItem>)}</SelectContent>
          </Select>
          {state.fields?.role && <p id="role-error" role="alert" className="text-sm text-destructive">{state.fields.role}</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="user-status">Status</Label>
          {self && <input type="hidden" name="status" value={status} />}
          <Select name={self ? undefined : "status"} items={statuses} value={status} onValueChange={(value) => { if (value) setStatus(value); }} disabled={self}>
            <SelectTrigger id="user-status" className="min-h-11 w-full" aria-invalid={Boolean(state.fields?.status)} aria-describedby={state.fields?.status ? "status-error" : undefined}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>{Object.entries(statuses).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
          </Select>
          {state.fields?.status && <p id="status-error" role="alert" className="text-sm text-destructive">{state.fields.status}</p>}
        </div>
      </div>
      {self && <p className="text-sm text-muted-foreground">Your own account must remain an active Super Admin.</p>}
      <OptionalPasswordField id="user-password" editing={!!user} error={state.fields?.password} />
     
      {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : user ? "Save changes" : "Create user"}</Button>
        <Link href="/admin/users" className={buttonVariants({ variant: "outline", size: "lg" })}>Cancel</Link>
      </div>
    </form>
  );
}
