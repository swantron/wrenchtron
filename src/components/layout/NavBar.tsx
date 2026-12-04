"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { useAuth } from "@/hooks/useAuth";
import { signOut } from "@/lib/firebase/auth";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";

function AccountMenu({ name, onSignOut }: { name: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 max-w-[10rem] items-center truncate rounded-xl bg-gray-50 px-3 text-sm font-bold text-gray-900 hover:bg-gray-100 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700"
      >
        {name}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-48 rounded-xl border border-gray-200 bg-white py-1 shadow-lg dark:border-gray-700 dark:bg-gray-900">
          <Link
            href="/about"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            About
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={onSignOut}
            className="block w-full px-4 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

const navLinks = [
  { href: "/vehicles", label: "Garage" },
  { href: "/hub", label: "Maintenance Hub" },
];

export function NavBar({ isDemo, demoActiveTab }: { isDemo?: boolean; demoActiveTab?: string }) {
  const { user: authUser } = useAuth();
  const user = isDemo ? { displayName: "Demo User", email: "demo@wrenchtron.com" } : authUser;
  const pathname = usePathname();

  const demoTab = demoActiveTab ?? "garage";

  return (
    <nav className="sticky top-0 z-50 border-b border-gray-100 bg-white/80 backdrop-blur-xl dark:border-gray-800 dark:bg-gray-900/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-12">
            <Link
              href={isDemo ? "/demo" : user ? "/vehicles" : "/"}
              className="flex items-center gap-2.5 text-2xl font-black tracking-tighter text-gray-900 dark:text-white"
            >
              <Logo className="h-9 w-9" />
              Wrenchtron
            </Link>
            <div className="hidden gap-1 md:flex">
              {navLinks.map((link) => {
                const href = isDemo
                  ? link.href === "/vehicles"
                    ? "/demo?tab=garage"
                    : link.href === "/hub"
                      ? "/demo?tab=hub"
                      : link.href
                  : link.href;

                const isActive = isDemo
                  ? link.href === "/vehicles"
                    ? demoTab === "garage"
                    : link.href === "/hub"
                      ? demoTab === "hub"
                      : pathname === link.href
                  : link.href === "/vehicles"
                    ? pathname.startsWith("/vehicles")
                    : link.href === "/hub"
                      ? pathname.startsWith("/hub")
                      : pathname === link.href;

                return (
                  <Link
                    key={link.href}
                    href={href}
                    className={`rounded-xl px-4 py-2 text-sm font-bold transition-all hover:bg-gray-50 dark:hover:bg-gray-800 ${isActive
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                      }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {isDemo ? (
              <>
                <Link
                  href="/about"
                  className="inline-flex min-h-11 items-center text-sm font-bold text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                >
                  About
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl bg-blue-600 px-3 text-xs font-black uppercase tracking-widest text-white hover:bg-blue-700 sm:px-4"
                >
                  Sign in
                </Link>
              </>
            ) : user ? (
              <>
                <Link
                  href="/vehicles/new"
                  className="hidden items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-black uppercase tracking-widest text-white transition-all hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-500/20 active:scale-95 md:flex"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                  </svg>
                  Add to Garage
                </Link>
                <AccountMenu
                  name={user.displayName || user.email || "Account"}
                  onSignOut={() => void signOut()}
                />
              </>
            ) : null}
          </div>
        </div>
      </div>
    </nav>
  );
}
