"use client";

import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { PRIMARY_BUTTON } from "@/components/layout/AppHeader";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useAuth } from "@/hooks/useAuth";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { forgetGarage } from "@/lib/firebase/garage";
import { useGarage } from "./GarageProvider";

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-white">{title}</h1>
      <div className="mt-2 text-stone-600 dark:text-stone-300">{children}</div>
    </div>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { state, garageId, vehicles, retry } = useGarage();
  const online = useOnlineStatus();

  if (state === "moving") {
    return (
      <Message title="Updating your garage">
        Your vehicles and their history are moving to the new version. It happens once and takes a few seconds. Keep this
        page open.
        <div className="mt-8">
          <LoadingSpinner />
        </div>
      </Message>
    );
  }
  if (state === "stalled" || (state === "loading" && !online)) {
    return (
      <Message title="Couldn't open your garage">
        {online
          ? "Something interrupted it. Nothing was lost, and trying again picks up where it stopped."
          : "This device needs a connection to open your garage the first time. Nothing was lost."}
        <div>
          <button onClick={retry} className={`mt-6 ${PRIMARY_BUTTON}`}>
            Try again
          </button>
        </div>
      </Message>
    );
  }
  if (state === "none") {
    return (
      <Message title="You're not in a garage yet">
        If someone invited you, open the link they sent and sign in with the same email.
        <div>
          <Link href="/garage/new" className={`mt-6 ${PRIMARY_BUTTON}`}>
            Set up a garage
          </Link>
        </div>
      </Message>
    );
  }
  if (state === "no_access") {
    return (
      <Message title="No access to this garage">
        You may have been removed from it. Ask the owner to invite you again.
        {user && garageId && (
          <div>
            <button
              onClick={() => forgetGarage(user.uid, garageId).catch((error) => console.error("Failed to forget garage:", error))}
              className={`mt-6 ${PRIMARY_BUTTON}`}
            >
              Remove it from my list
            </button>
          </div>
        )}
      </Message>
    );
  }
  if (state === "loading" || vehicles === null) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner />
      </div>
    );
  }
  return <>{children}</>;
}

/** The frame for every signed-in page. What's inside can rely on a garage and its vehicles being loaded. */
export function GaragePage({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>
        <Gate>{children}</Gate>
      </AppShell>
    </ProtectedRoute>
  );
}
