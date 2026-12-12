import { SignInForm } from "../sign-in-form";

export const metadata = { title: "Reset password | PropAccess" };

export default function ResetPage() {
  return (
    <main className="grid min-h-dvh flex-1 place-items-center bg-linear-to-br from-primary/10 via-background to-muted px-4 py-10">
      <SignInForm />
    </main>
  );
}
