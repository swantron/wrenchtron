import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export const metadata: Metadata = { title: "Page not found — Wrenchtron" };

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
      <Logo className="mb-6 h-20 w-20" />
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-white">
        That page isn&apos;t here
      </h1>
      <p className="mt-2 max-w-sm text-stone-600 dark:text-stone-300">
        The link may be old, or mistyped.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm font-medium">
        <Link href="/" className="inline-flex min-h-11 items-center text-stone-900 underline underline-offset-4 dark:text-white decoration-accent">
          Home
        </Link>
        <Link href="/demo" className="inline-flex min-h-11 items-center text-stone-900 underline underline-offset-4 dark:text-white decoration-accent">
          Garage demo
        </Link>
        <Link href="/demo/fleet" className="inline-flex min-h-11 items-center text-stone-900 underline underline-offset-4 dark:text-white decoration-accent">
          Sample delivery company
        </Link>
      </div>
    </div>
  );
}
