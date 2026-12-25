import Link from "next/link";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center text-sm text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white"
    >
      ← {children}
    </Link>
  );
}
