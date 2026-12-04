import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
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
  },
};

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#fafafa] dark:bg-gray-950">
      <HomeRedirect />
      <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/80 px-8 py-4 backdrop-blur-xl dark:border-gray-800 dark:bg-gray-900/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 text-2xl font-black tracking-tighter text-gray-900 dark:text-white">
            <Logo className="h-9 w-9" />
            Wrenchtron
          </Link>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-6 text-xs font-black uppercase tracking-widest text-white transition-all hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-500/20 active:scale-95"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
        <Logo className="mb-12 h-28 w-28" />
        <h1 className="text-5xl font-black tracking-tight text-gray-900 dark:text-white sm:text-7xl">
          Know what&apos;s due
          <br />
          <span className="text-blue-600">on everything you own.</span>
        </h1>
        <p className="mt-8 max-w-xl text-xl font-medium leading-relaxed text-gray-500 dark:text-gray-400">
          A maintenance log for the truck in the driveway and the mower in the shed.
          Oil, tires, and the seasonal jobs. The overdue work comes first.
        </p>
        <div className="mt-12 flex flex-col gap-4 sm:flex-row">
          <Link
            href="/login"
            className="rounded-2xl bg-blue-600 px-10 py-5 text-sm font-black uppercase tracking-widest text-white transition-all hover:bg-blue-700 hover:shadow-2xl hover:shadow-blue-500/30 active:scale-95"
          >
            Get Started
          </Link>
        </div>

        <div className="mt-16 grid w-full max-w-4xl gap-4 text-left sm:grid-cols-2">
          <Link
            href="/demo"
            className="rounded-2xl border border-gray-200 bg-white p-6 transition-colors hover:border-blue-300 dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-500/50"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Garage</p>
            <p className="mt-3 text-lg font-bold text-gray-900 dark:text-white">The Tremor</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">2023 Ford F-150</p>
            <p className="mt-4 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Oil change due in 2,550 miles
            </p>
            <p className="mt-6 text-sm font-semibold text-blue-600 dark:text-blue-400">Open the sample garage</p>
          </Link>
          <Link
            href="/demo/fleet"
            className="rounded-2xl border border-gray-200 bg-white p-6 transition-colors hover:border-stone-400 dark:border-gray-800 dark:bg-gray-900 dark:hover:border-stone-500"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Fleet</p>
            <p className="mt-3 text-lg font-bold text-gray-900 dark:text-white">Van 132</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Ford Transit 250 · Bozeman</p>
            <p className="mt-4 text-sm font-medium text-red-600 dark:text-red-400">Down — rear bumper damage</p>
            <p className="mt-6 text-sm font-semibold text-blue-600 dark:text-blue-400">Open the sample fleet</p>
          </Link>
        </div>

        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_500px_at_50%_200px,#3b82f610,transparent)]" />
        </div>
      </main>
      <GuideFooter />
    </div>
  );
}
