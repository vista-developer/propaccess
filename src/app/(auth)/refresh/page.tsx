import { Suspense } from "react";
import { renew } from "../actions";
import { RefreshForm } from "./refresh-form";

type Props = { searchParams: Promise<{ next?: string | string[] }> };

async function RefreshContent({ searchParams }: Props) {
  const { next } = await searchParams;
  return <RefreshForm action={renew.bind(null, typeof next === "string" ? next : undefined)} />;
}

export default function RefreshPage({ searchParams }: Props) {
  return (
    <main className="grid min-h-dvh flex-1 place-items-center px-4">
      <Suspense fallback={<p role="status">Refreshing your session…</p>}>
        <RefreshContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
