import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader, PRIMARY_BUTTON } from "@/components/layout/AppHeader";

/** Static, crawlable pages written for one search each. They link into the delivery demo. */

export const GUIDES = [
  { href: "/van-fleet-maintenance", label: "Delivery van fleets" },
  { href: "/fleet-maintenance-log", label: "Fleet maintenance log" },
  { href: "/van-damage-report", label: "Van damage reports" },
  { href: "/van-maintenance", label: "Van maintenance schedules" },
];

export function guideMetadata(path: string, title: string, description: string): Metadata {
  const url = `https://wrenchtron.com${path}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: "Wrenchtron",
      type: "article",
      images: [{ url: "/og/fleet-demo.png", width: 1200, height: 630, alt: "Wrenchtron fleet board" }],
    },
  };
}

export function GuidePage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <AppHeader home="/">
        <Link href="/demo/fleet" className={PRIMARY_BUTTON}>
          Try the demo
        </Link>
      </AppHeader>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="guide space-y-5 text-lg leading-relaxed text-stone-700 dark:text-stone-300">{children}</article>

        <section className="mt-14 rounded-lg border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900 sm:p-8">
          <h2 className="text-3xl font-display text-stone-900 dark:text-white">See it with 80 vans</h2>
          <p className="mt-2 text-stone-600 dark:text-stone-400">
            The demo is a made-up delivery company with vans that are down, overdue, and due soon. Tap a van to see
            every visit, with the photos. No sign-up, no call.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/demo/fleet"
              className="inline-flex min-h-11 items-center rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-5 font-semibold dark:hover:bg-accent dark:hover:text-white"
            >
              Open the demo
            </Link>
            <Link
              href="/login?next=/garage/new"
              className="inline-flex min-h-11 items-center rounded border border-stone-300 bg-white px-5 font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
            >
              Start your garage
            </Link>
          </div>
        </section>
      </main>

      <GuideFooter />
    </div>
  );
}

const FOOTER_LINK =
  "inline-flex min-h-11 items-center text-stone-600 hover:text-stone-900 hover:underline dark:text-stone-400 dark:hover:text-white";

/** The home page's footer. The van guides are for people who search for them, so they get one link. */
export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 py-8 dark:border-stone-800">
      <nav aria-label="Footer" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 text-sm sm:px-6">
        <Link href="/demo" className={FOOTER_LINK}>
          Sample garage
        </Link>
        <Link href="/about" className={FOOTER_LINK}>
          About
        </Link>
        <Link href="/van-fleet-maintenance" className={FOOTER_LINK}>
          For van fleets
        </Link>
      </nav>
    </footer>
  );
}

export function GuideFooter() {
  return (
    <footer className="border-t border-stone-200 px-4 py-8 dark:border-stone-800 sm:px-0">
      <nav aria-label="Guides" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 text-sm sm:px-6">
        <span className="font-medium text-stone-900 dark:text-white">For van fleets</span>
        {GUIDES.map((g) => (
          <Link key={g.href} href={g.href} className="inline-flex min-h-11 items-center text-stone-600 hover:text-stone-900 hover:underline dark:text-stone-400 dark:hover:text-white">
            {g.label}
          </Link>
        ))}
        <Link href="/about" className="inline-flex min-h-11 items-center text-stone-600 hover:text-stone-900 hover:underline dark:text-stone-400 dark:hover:text-white">
          About
        </Link>
      </nav>
    </footer>
  );
}

export function H1({ children }: { children: React.ReactNode }) {
  return <h1 className="text-4xl font-display text-stone-900 dark:text-white sm:text-5xl">{children}</h1>;
}

export function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-6 text-3xl font-display text-stone-900 dark:text-white">{children}</h2>;
}

export function List({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-2 pl-6">{children}</ul>;
}

export function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-stone-900 underline underline-offset-4 dark:text-white decoration-accent">
      {children}
    </Link>
  );
}
