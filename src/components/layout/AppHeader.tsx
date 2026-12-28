import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "./ThemeToggle";

export interface HeaderTab {
  href: string;
  label: string;
  active: boolean;
  /** How many need attention */
  count?: number;
}

export const PRIMARY_BUTTON =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded bg-stone-900 px-4 text-sm font-medium text-white hover:bg-accent dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white";

export const SECONDARY_BUTTON =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:border-stone-500 dark:border-stone-700 dark:text-stone-300";

const LINK =
  "min-h-11 items-center whitespace-nowrap text-sm text-stone-600 underline-offset-4 hover:text-stone-900 hover:underline dark:text-stone-300 dark:hover:text-white";
/** Text link in the header. Phones only have room for the main action, so these start at `sm`. */
export const SECONDARY_LINK = `hidden sm:inline-flex ${LINK}`;
export const HEADER_LINK = `inline-flex ${LINK}`;

/** The one header: the app, the demos, and the public pages. */
export function AppHeader({
  home,
  context,
  tabs,
  children,
}: {
  /** Where the logo goes */
  home: string;
  /** Beside the logo: which garage this is, or a switcher */
  context?: React.ReactNode;
  tabs?: HeaderTab[];
  /** Actions on the right, before the theme toggle */
  children?: React.ReactNode;
}) {
  return (
    <div className="border-b border-stone-300 bg-paper dark:border-stone-800">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-4 md:gap-x-8 sm:px-6">
        <div className="group flex h-14 min-w-0 items-center gap-3">
          <Link href={home} className="flex shrink-0 items-center gap-2.5 font-display text-2xl leading-none text-stone-900 dark:text-white">
            <Logo className="h-8 w-8" />
            {/* The logo stands alone where the name would push the buttons onto a second line */}
            <span className="max-[374px]:sr-only max-sm:group-has-[select]:sr-only">Wrenchtron</span>
          </Link>
          {context}
        </div>
        {tabs && (
          <nav aria-label="Main" className="order-last flex basis-full gap-6 md:order-none md:basis-auto md:self-stretch">
            {tabs.map((tab) => (
              <Link
                key={tab.label}
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={`-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-[3px] pt-[3px] text-base ${tab.active
                  ? "border-accent font-medium text-stone-900 dark:text-white"
                  : "border-transparent text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white"
                  }`}
              >
                {tab.label}
                {!!tab.count && (
                  <span className="rounded bg-stone-900 px-1.5 text-sm font-semibold leading-5 tabular-nums text-white dark:bg-white dark:text-stone-900">
                    {tab.count}
                  </span>
                )}
              </Link>
            ))}
          </nav>
        )}
        <div className="ml-auto flex h-14 shrink-0 items-center gap-3">
          {children}
          <ThemeToggle />
        </div>
      </header>
    </div>
  );
}
