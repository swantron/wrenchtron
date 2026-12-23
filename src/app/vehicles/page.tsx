"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { VehicleList } from "@/components/vehicles/VehicleList";
import { rememberArea } from "@/lib/homeArea";

export default function VehiclesPage() {
  useEffect(() => rememberArea("garage"), []);
  return (
    <ProtectedRoute>
      <AppShell>
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-white">
                Garage
              </h1>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Your vehicles</p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Link
                href="/vehicles/archived"
                className="rounded border border-stone-200 inline-flex min-h-11 items-center px-4 text-sm font-semibold text-stone-600 transition-all hover:bg-stone-50 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800"
              >
                Archived
              </Link>
              <Link
                href="/vehicles/new"
                className="rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 inline-flex min-h-11 items-center px-4 text-sm font-semibold dark:hover:bg-accent dark:hover:text-white"
              >
                Add to Garage
              </Link>
            </div>
          </div>
          <div className="mt-6">
            <VehicleList />
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
