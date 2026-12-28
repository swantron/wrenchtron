"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useGarage } from "@/components/garage/GarageProvider";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/ui/Toast";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { signOut } from "@/lib/firebase/auth";
import { acceptInvite, getMyInvite } from "@/lib/firebase/garage";
import type { GarageInvite } from "@/types/garage";

const ROLE_WORDS = { manager: "a manager", tech: "a member" } as const;

const buttonClass =
  "rounded bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-accent disabled:opacity-50 dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white";

function JoinGarage() {
  const garageId = useSearchParams().get("g") ?? "";
  const { user } = useAuth();
  const { memberships, setActiveGarage } = useGarage();
  const { showToast } = useToast();
  const router = useRouter();
  // Keyed so a lookup for a previous garage or account never shows
  const [lookup, setLookup] = useState<{ key: string; invite: GarageInvite | null } | null>(null);
  const [joining, setJoining] = useState(false);
  // Shown on every job they log, so ask for it rather than showing their email
  const [name, setName] = useState<string | null>(null);
  const displayName = name ?? user?.displayName ?? "";

  const key = `${garageId}:${user?.uid}`;
  // A pointer alone doesn't prove access: someone removed keeps theirs. So a
  // waiting invite wins, and "already in" is only said when there's none.
  const alreadyIn = memberships.some((m) => m.fleetId === garageId);

  useEffect(() => {
    if (!user || !garageId) return;
    let cancelled = false;
    getMyInvite(garageId, user)
      .then((invite) => !cancelled && setLookup({ key: `${garageId}:${user.uid}`, invite }))
      .catch((error) => {
        console.error("Failed to read invite:", error);
        if (!cancelled) setLookup({ key: `${garageId}:${user.uid}`, invite: null });
      });
    return () => {
      cancelled = true;
    };
  }, [user, garageId]);

  const openGarage = () => {
    setActiveGarage(garageId);
    router.replace("/vehicles");
  };

  const join = async (invite: GarageInvite) => {
    if (!user) return;
    setJoining(true);
    try {
      await acceptInvite(user, garageId, invite, displayName);
      showToast(`You've joined ${invite.fleetName || "the garage"}.`, "success");
      openGarage();
    } catch (error) {
      console.error("Failed to accept invite:", error);
      showToast("Couldn't join. Ask whoever invited you to send a new invite.", "error");
      setJoining(false);
    }
  };

  if (!garageId) {
    return (
      <Message title="This link is missing something">
        Ask whoever invited you to send the join link again.
      </Message>
    );
  }

  if (lookup?.key !== key) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner />
      </div>
    );
  }

  const invite = lookup.invite;

  if (!invite && alreadyIn) {
    const garageName = memberships.find((m) => m.fleetId === garageId)?.fleetName;
    return (
      <Message title={`You're already in ${garageName || "this garage"}`}>
        <button onClick={openGarage} className={`mt-6 ${buttonClass}`}>
          Open it
        </button>
      </Message>
    );
  }

  if (!invite) {
    return (
      <Message title="No invite for this account">
        You&apos;re signed in as <span className="font-medium text-stone-900 dark:text-white">{user?.email}</span>, and
        there&apos;s no invite waiting for that address. If the invite went to a different email, sign out and sign in
        with that one. Otherwise ask whoever invited you to check the address.
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button onClick={() => signOut()} className={buttonClass}>
            Sign out
          </button>
          <Link href="/vehicles" className="text-sm text-stone-600 underline underline-offset-4 dark:text-stone-300 decoration-accent">
            Go to your garage
          </Link>
        </div>
      </Message>
    );
  }

  return (
    <Message title={`Join ${invite.fleetName || "the garage"}`}>
      {invite.invitedByName ? `${invite.invitedByName} invited you` : "You've been invited"} as{" "}
      {ROLE_WORDS[invite.role]}. You&apos;ll see its vehicles and can log work on them.
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void join(invite);
        }}
        className="mt-6 max-w-xs space-y-4"
      >
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300">Your name</span>
          <input
            value={displayName}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={60}
            autoComplete="name"
            placeholder="Kayla S."
            className="w-full rounded border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 placeholder-stone-400 focus:border-accent focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
          />
          <span className="mt-1 block text-xs text-stone-500 dark:text-stone-400">Goes on every job you log.</span>
        </label>
        <button type="submit" disabled={joining || !displayName.trim()} className={buttonClass}>
          {joining ? "Joining…" : "Join"}
        </button>
      </form>
    </Message>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-white">{title}</h1>
      <div className="mt-2 text-stone-600 dark:text-stone-300">{children}</div>
    </div>
  );
}

export default function JoinGaragePage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense>
          <JoinGarage />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}
