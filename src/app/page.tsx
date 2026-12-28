import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Sticker } from "@/components/brand/Sticker";
import { AppHeader, HEADER_LINK, PRIMARY_BUTTON } from "@/components/layout/AppHeader";
import { HomeRedirect } from "@/components/home/HomeRedirect";
import { CONTACT_HREF } from "@/components/garage/PlanFull";
import type { StickerFace } from "@/utils/due";
import { FREE_VEHICLE_LIMIT } from "@/utils/plan";
import { SiteFooter } from "@/components/marketing/GuidePage";

const TITLE = "Maintenance log for every vehicle you look after — Wrenchtron";
const DESCRIPTION =
  "One maintenance log for the truck, the mower, and the side-by-side. See what's due next on each, get reminded, and keep photos of the work.";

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

// The household demo's garage, fixed here so the page needs no data to draw. No dates: they'd go stale.
const SAMPLES: { id: string; name: string; model: string; image: string; face: StickerFace }[] = [
  {
    id: "rzr",
    name: "The RZR",
    model: "2017 Polaris RZR 900",
    image: "/images/demo/rzr.jpg",
    face: { tone: "due_soon", service: "Oil change", big: "30 mi left", small: "due at 4,850 mi" },
  },
  {
    id: "f150",
    name: "The Tremor",
    model: "2023 Ford F-150",
    image: "/images/demo/f150_hero.png",
    face: { tone: "ok", service: "Oil change", big: "15,000 mi", small: "or 6 months" },
  },
  {
    id: "mower",
    name: "The Lawn King",
    model: "2021 John Deere X350",
    image: "/images/demo/mower.jpg",
    face: { tone: "ok", service: "Oil change", big: "Spring", small: "every year" },
  },
];

const POINTS: [string, string][] = [
  ["By miles, by date, or by season", "The truck goes every 5,000 miles. The mower gets its oil each spring. Whichever limit comes first is what the sticker shows."],
  ["The work, with proof", "Log a job from your phone with the odometer, the part, and the receipt. Next time, last time's oil and filter are right there."],
  ["A reminder before it's late", "Put what's due in your phone's calendar, with a week's notice and a link to log it."],
  ["Shared with the household", "Invite whoever else turns a wrench. Everyone logs from their own phone, and you see who did what."],
];

const TEXT_LINK = "font-medium text-stone-900 underline decoration-accent underline-offset-4 dark:text-white";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <HomeRedirect />
      <AppHeader home="/">
        <Link href="/login" className={HEADER_LINK}>
          Sign in
        </Link>
      </AppHeader>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
        <h1 className="max-w-3xl text-balance font-display text-5xl leading-[0.95] text-stone-900 dark:text-white sm:text-7xl">
          Know what&rsquo;s due on everything you own.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-stone-700 dark:text-stone-200 sm:text-xl">
          You know the oil-change sticker on the windshield. Wrenchtron is that sticker for every service, on the truck,
          the mower, and everything else you keep running.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href="/login" className={PRIMARY_BUTTON}>
            Start your garage
          </Link>
          <Link href="/demo" className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
            Look around a sample one
          </Link>
          <p className="text-sm text-stone-600 dark:text-stone-400">Free up to {FREE_VEHICLE_LIMIT} vehicles.</p>
        </div>

        <ul className="mt-12 grid gap-x-5 gap-y-10 sm:grid-cols-3">
          {SAMPLES.map(({ id, name, model, image, face }, i) => (
            <li key={id}>
              <Link href={`/demo?vehicle=${id}`} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-stone-200 dark:bg-stone-800">
                  <Image src={image} alt="" fill priority={i === 0} className="object-cover" />
                </div>
                <div className="flex gap-4 px-3">
                  <Sticker face={face} className="relative -mt-12 shrink-0" />
                  <div className="pt-3">
                    <p className="font-display text-2xl leading-none text-stone-900 underline-offset-4 group-hover:underline dark:text-white">{name}</p>
                    <p className="mt-1.5 text-sm leading-snug text-stone-600 dark:text-stone-400">{model}</p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <dl className="mt-16 grid gap-x-10 gap-y-8 border-t border-stone-300 pt-10 dark:border-stone-800 sm:grid-cols-2 lg:grid-cols-4">
          {POINTS.map(([title, text]) => (
            <div key={title}>
              <dt className="font-display text-2xl leading-tight text-stone-900 dark:text-white">{title}</dt>
              <dd className="mt-2 text-stone-700 dark:text-stone-300">{text}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-16 border-t border-stone-300 pt-10 dark:border-stone-800">
          <h2 className="font-display text-3xl text-stone-900 dark:text-white">Running more than a driveway?</h2>
          <p className="mt-2 max-w-2xl text-stone-700 dark:text-stone-300">
            The same garage holds 80 vans at three sites, with a searchable list, what&apos;s off the road, and photos of
            the work.{" "}
            <Link href="/demo/fleet" className={TEXT_LINK}>
              See it with 80 vans
            </Link>
            , or{" "}
            <a href={CONTACT_HREF} className={TEXT_LINK}>
              get in touch
            </a>{" "}
            if you have more than {FREE_VEHICLE_LIMIT} vehicles.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
