"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut } from "@/lib/firebase/auth";

const ITEM =
  "block w-full px-4 py-2.5 text-left text-sm text-stone-700 hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-800";

export function AccountMenu({ name }: { name: string }) {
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
        aria-label={`Account: ${name}`}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center text-sm text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-200 font-medium text-stone-800 sm:hidden dark:bg-stone-800 dark:text-white">
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-[10rem] truncate sm:block">{name}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-1 w-48 rounded-lg border border-stone-200 bg-white py-1 shadow-lg dark:border-stone-700 dark:bg-stone-900">
          <Link href="/garage/new" role="menuitem" onClick={() => setOpen(false)} className={ITEM}>
            New garage
          </Link>
          <Link href="/about" role="menuitem" onClick={() => setOpen(false)} className={ITEM}>
            About
          </Link>
          <button type="button" role="menuitem" onClick={() => void signOut()} className={ITEM}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
