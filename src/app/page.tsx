import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { AppHeader, PRIMARY_BUTTON } from "@/components/layout/AppHeader";
import { HomeRedirect } from "@/components/home/HomeRedirect";
import { CONTACT_HREF } from "@/components/garage/PlanFull";
import { FREE_VEHICLE_LIMIT } from "@/utils/plan";
import { GuideFooter } from "@/components/marketing/GuidePage";

const TITLE = "Maintenance log for every vehicle you look after — Wrenchtron";
const DESCRIPTION =
  "One maintenance log for the truck, the mower, or a yard full of vans. See what's due, keep photos of the work, and share it with whoever turns the wrenches.";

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

const CARD =
  "rounded-lg border border-stone-200 bg-white p-6 transition-colors hover:border-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-500";

const POINTS: [string, string][] = [
  ["What's due, worked out for you", "By miles, by date, or by season. A van can go every 7,500 miles while the mower gets its oil each spring."],
  ["Photos with the work", "The odometer, the part, the receipt. They stay with the visit they belong to."],
  ["More than one person", "Invite family, or the techs. Everyone logs from their own phone, and you see who did what."],
  ["Grows without moving", "Cards for a handful of vehicles, a searchable list for a lot of them. Add sites if they live in more than one place."],
];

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
        <Logo className="mb-6 h-20 w-20 sm:h-28 sm:w-28" />
        <h1 className="text-3xl font-semibold tracking-tight text-stone-900 dark:text-white sm:text-5xl">
          Know what&apos;s due on everything you own.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-stone-600 dark:text-stone-300">
          A maintenance log for the truck in the driveway, the mower in the shed, or a yard full of vans.
          It works out what&apos;s due and puts the overdue work first.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/login" className={PRIMARY_BUTTON}>
            Get started
          </Link>
          <p className="text-sm text-stone-500 dark:text-stone-400">Free up to {FREE_VEHICLE_LIMIT} vehicles.</p>
        </div>

        <h2 className="mt-14 text-xl font-semibold tracking-tight text-stone-900 dark:text-white">Try it on a sample garage</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Link href="/demo" className={CARD}>
            <p className="text-lg font-semibold text-stone-900 dark:text-white">A household</p>
            <p className="mt-1 text-stone-600 dark:text-stone-300">Two trucks, a side-by-side, and the yard machines.</p>
            <p className="mt-4 text-sm font-semibold text-stone-900 underline underline-offset-4 decoration-accent dark:text-white">Open it</p>
          </Link>
          <Link href="/demo/fleet" className={CARD}>
            <p className="text-lg font-semibold text-stone-900 dark:text-white">A delivery company</p>
            <p className="mt-1 text-stone-600 dark:text-stone-300">80 vans at three sites. Some are down, some are overdue.</p>
            <p className="mt-4 text-sm font-semibold text-stone-900 underline underline-offset-4 decoration-accent dark:text-white">Open it</p>
          </Link>
        </div>

        <h2 className="mt-14 text-xl font-semibold tracking-tight text-stone-900 dark:text-white">The same app at any size</h2>
        <dl className="mt-4 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {POINTS.map(([title, text]) => (
            <div key={title}>
              <dt className="font-semibold text-stone-900 dark:text-white">{title}</dt>
              <dd className="mt-1 text-stone-600 dark:text-stone-300">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-stone-600 dark:text-stone-300">
          More than {FREE_VEHICLE_LIMIT} vehicles?{" "}
          <a href={CONTACT_HREF} className="font-medium text-stone-900 underline underline-offset-4 decoration-accent dark:text-white">
            Get in touch
          </a>
          .
        </p>
      </main>
      <GuideFooter />
    </div>
  );
}
