"use client";

import { Logo } from "@/components/brand/Logo";
import { AppHeader } from "@/components/layout/AppHeader";
import { LoginButton } from "@/components/auth/LoginButton";
import { useAuth } from "@/hooks/useAuth";
import { completeEmailLinkSignIn, isEmailSignInLink, sendSignInLink, storedSignInEmail } from "@/lib/firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/** Only same-site paths — never an open redirect to another host. */
function safeNext(next: string | null): string {
  // No destination: "/" picks the garage or the fleet
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

function readNext(): string {
  return safeNext(new URLSearchParams(window.location.search).get("next"));
}

const subscribeNoop = () => () => {};

const inputClass =
  "w-full rounded border border-stone-200 bg-white px-3 py-2.5 text-base text-stone-900 placeholder-stone-400 focus:border-accent focus:outline-none dark:border-stone-800 dark:bg-stone-950 dark:text-white";
const submitClass =
  "min-h-11 w-full rounded bg-stone-900 px-4 text-sm font-medium text-white hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-stone-900 dark:hover:bg-accent";

function linkErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code === "auth/invalid-action-code" || code === "auth/expired-action-code") {
    return "That link has expired or was already used. Send yourself a new one.";
  }
  if (code === "auth/invalid-email") return "That isn't the address the link was sent to.";
  return "Couldn't sign you in. Please try again.";
}

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Client-only facts about the URL; the static prerender sees neither.
  const isLink = useSyncExternalStore(subscribeNoop, () => isEmailSignInLink(window.location.href), () => false);
  const joining = useSyncExternalStore(subscribeNoop, () => readNext().startsWith("/fleet/join"), () => false);
  const fleetDest = useSyncExternalStore(
    subscribeNoop,
    () => readNext().startsWith("/fleet") || readNext().startsWith("/demo/fleet"),
    () => false
  );

  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTried = useRef(false);

  useEffect(() => {
    if (!loading && user) router.push(readNext());
  }, [user, loading, router]);

  const finish = async (address: string) => {
    setBusy(true);
    setError(null);
    try {
      await completeEmailLinkSignIn(address.trim(), window.location.href);
      // The auth listener above redirects once the user is set
    } catch (err) {
      console.error("Email link sign-in failed:", err);
      setError(linkErrorMessage(err));
      setBusy(false);
    }
  };

  // Opened on the device that asked for the link: finish without asking again
  const autoEmail = useSyncExternalStore(subscribeNoop, () => (isLink ? storedSignInEmail() : null), () => null);
  useEffect(() => {
    if (!autoEmail || autoTried.current) return;
    autoTried.current = true;
    completeEmailLinkSignIn(autoEmail, window.location.href).catch((err) => {
      console.error("Email link sign-in failed:", err);
      setError(linkErrorMessage(err));
    });
  }, [autoEmail]);
  const signingIn = busy || (!!autoEmail && !error) || !!user;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    setBusy(true);
    setError(null);
    try {
      await sendSignInLink(address, readNext());
      setSentTo(address);
    } catch (err) {
      console.error("Sending sign-in link failed:", err);
      const code = (err as { code?: string })?.code;
      setError(code === "auth/invalid-email" ? "That doesn't look like an email address." : "Couldn't send the link. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  let body: React.ReactNode;
  if (isLink) {
    body = (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) void finish(email);
        }}
        className="space-y-3"
      >
        <p className="text-center text-sm text-stone-600 dark:text-stone-300">
          {signingIn ? "Signing you in…" : "Confirm the email address the link was sent to."}
        </p>
        {!signingIn && (
          <>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={fleetDest ? "you@company.com" : "you@example.com"}
              required
              className={inputClass}
            />
            <button type="submit" className={submitClass}>
              Sign in
            </button>
          </>
        )}
        {!signingIn && error && (
          <button
            type="button"
            onClick={() => window.location.assign(`/login?next=${encodeURIComponent(readNext())}`)}
            className="block w-full text-center text-sm font-medium text-stone-900 underline underline-offset-4 dark:text-white decoration-accent"
          >
            Send a new link instead
          </button>
        )}
      </form>
    );
  } else if (sentTo) {
    body = (
      <div className="space-y-3 text-center text-sm text-stone-600 dark:text-stone-300">
        <p>
          We sent a sign-in link to <span className="font-medium text-stone-900 dark:text-white">{sentTo}</span>. Open it on
          this device to finish.
        </p>
        <p className="text-stone-500 dark:text-stone-400">Not there? Check spam, or</p>
        <button
          type="button"
          onClick={() => setSentTo(null)}
          className="font-medium text-stone-900 underline underline-offset-4 dark:text-white decoration-accent"
        >
          use a different email
        </button>
      </div>
    );
  } else {
    body = (
      <div className="space-y-6">
        <div className="flex justify-center">
          <LoginButton />
        </div>
        <div className="flex items-center gap-3 text-xs text-stone-400">
          <span className="h-px flex-1 bg-stone-200 dark:bg-stone-800" />
          or
          <span className="h-px flex-1 bg-stone-200 dark:bg-stone-800" />
        </div>
        <form onSubmit={send} className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300">Email me a sign-in link</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={fleetDest ? "you@company.com" : "you@example.com"}
              required
              className={inputClass}
            />
          </label>
          <button type="submit" disabled={busy || !email.trim()} className={submitClass}>
            {busy ? "Sending…" : "Send link"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <AppHeader home="/" />
      <main className="flex flex-1 flex-col items-center px-4 py-10 sm:justify-center">
      <div className="w-full max-w-sm rounded-lg border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900 sm:p-8">
        <div className="mb-8 text-center">
          <Logo className="mx-auto mb-4 h-16 w-16 text-stone-900 dark:text-white" />
          <h1 className="text-lg font-semibold text-stone-900 dark:text-white">
            {joining ? "Join your fleet" : fleetDest ? "Sign in to your fleet" : "Sign in to your garage"}
          </h1>
          <p className="mt-1 text-balance text-sm text-stone-500 dark:text-stone-400">
            {joining
              ? "Use the email address your invite was sent to"
              : fleetDest
              ? "See every van, and the proof of the work."
              : "See what’s due across the vehicles you own."}
          </p>
          <p className="mt-3 text-balance text-sm text-stone-500 dark:text-stone-400">
            Google or an email link. A garage is visible only to you. A fleet is visible only to its members.
          </p>
        </div>
        {body}
        {error && (
          <p role="alert" className="mt-4 text-center text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
      </main>
    </div>
  );
}
