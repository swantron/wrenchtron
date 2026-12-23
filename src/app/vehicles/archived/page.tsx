"use client";

import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { VehicleList } from "@/components/vehicles/VehicleList";

export default function ArchivedVehiclesPage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-white">
                Archived
              </h1>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                Vehicles you no longer own — history preserved
              </p>
            </div>
            <Link
              href="/vehicles"
              className="rounded border border-stone-200 inline-flex min-h-11 items-center px-4 text-sm font-semibold text-stone-700 transition-all hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              Back to Garage
            </Link>
          </div>
          <div className="mt-6">
            <VehicleList archived />
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
