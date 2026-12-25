"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

function Redirect({ to, rename }: { to: string; rename: Record<string, string> }) {
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    const next = new URLSearchParams();
    for (const [from, name] of Object.entries(rename)) {
      const value = params.get(from);
      if (value) next.set(name, value);
    }
    const query = next.toString();
    router.replace(query ? `${to}?${query}` : to);
  }, [router, params, to, rename]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper">
      <LoadingSpinner />
    </div>
  );
}

const NONE = {};

/** Sends an address from when fleets had their own section to where it lives now. */
export function MovedPage({ to, rename = NONE }: { to: string; rename?: Record<string, string> }) {
  return (
    <Suspense>
      <Redirect to={to} rename={rename} />
    </Suspense>
  );
}
