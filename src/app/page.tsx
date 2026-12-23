import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { AppHeader, PRIMARY_BUTTON } from "@/components/layout/AppHeader";
import { HomeRedirect } from "@/components/home/HomeRedirect";
import { GuideFooter } from "@/components/marketing/GuidePage";

const TITLE = "Maintenance log for your vehicles and a small fleet — Wrenchtron";
const DESCRIPTION =
  "A maintenance log for the truck, the mower, and a small fleet of vans. See what's due, try the demo, and start on your own.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "https://wrenchtron.com/" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "https://wrenchtron.com/",
    siteName: "Wrenchtron",
    type: "website",
    images: [{ url: "/og/wrenchtron.png", width: 1200, height: 630, alt: "Wrenchtron: know what's due on everything you own" }],
  },
};

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <HomeRedirect />
      <AppHeader home="/">
        <Link href="/login" className={PRIMARY_BUTTON}>
          Sign in
        </Link>
      </AppHeader>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <Logo className="-ml-1 mb-6 h-20 w-20 text-stone-900 sm:h-28 sm:w-28 dark:text-white" />
        <h1 className="text-3xl font-semibold tracking-tight text-stone-900 dark:text-white sm:text-5xl">
          Know what&apos;s due on everything you own.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-stone-600 dark:text-stone-300">
          A maintenance log for the truck in the driveway and the mower in the shed.
          Oil, tires, and the seasonal jobs. The overdue work comes first.
        </p>
        <Link href="/login" className={`mt-6 ${PRIMARY_BUTTON}`}>
          Get started
        </Link>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          <Link
            href="/demo"
            className="rounded-lg border border-stone-200 bg-white p-6 transition-colors hover:border-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-500"
          >
            <p className="text-xs font-semibold text-stone-400">Garage</p>
            <p className="mt-3 text-lg font-semibold text-stone-900 dark:text-white">The Tremor</p>
            <p className="text-sm text-stone-500 dark:text-stone-400">2023 Ford F-150</p>
            <p className="mt-4 flex items-center gap-2 text-sm text-stone-700 dark:text-stone-200">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              Oil change due in 2,550 miles
            </p>
            <p className="mt-6 text-sm font-semibold text-stone-900 dark:text-white">Open the sample garage</p>
          </Link>
          <Link
            href="/demo/fleet"
            className="rounded-lg border border-stone-200 bg-white p-6 transition-colors hover:border-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-500"
          >
            <p className="text-xs font-semibold text-stone-400">Fleet</p>
            <p className="mt-3 text-lg font-semibold text-stone-900 dark:text-white">Van 132</p>
            <p className="text-sm text-stone-500 dark:text-stone-400">Ford Transit 250 · Bozeman</p>
            <p className="mt-4 text-sm font-medium text-red-600 dark:text-red-400">Down — rear bumper damage</p>
            <p className="mt-6 text-sm font-semibold text-stone-900 dark:text-white">Open the sample fleet</p>
          </Link>
        </div>
      </main>
      <GuideFooter />
    </div>
  );
}
