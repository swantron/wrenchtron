"use client";

import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { HubPanels, type HubPanel } from "@/components/dashboard/HubPanels";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useVehicles } from "@/hooks/useVehicles";
import { useActionableItems } from "@/hooks/useActionableItems";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

export default function HubPage() {
  const { vehicles, loading: vehiclesLoading } = useVehicles();
  const { items: actionItems } = useActionableItems(vehicles);
  const [activeTab, setActiveTab] = useState<HubPanel>("overview");

  return (
    <ProtectedRoute>
      {vehiclesLoading ? (
        <div className="flex min-h-screen items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : (
        <AppShell>
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <div className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-white">
                  Hub
                </h1>
                <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                  What&apos;s due
                </p>
              </div>
            </div>

            <HubPanels panel={activeTab} onPanel={setActiveTab} items={actionItems} />

            <Link
              href="/vehicles/new"
              className="mt-10 inline-flex min-h-11 items-center rounded border border-stone-200 px-6 text-sm font-semibold text-stone-700 hover:border-stone-400 hover:text-stone-900 dark:border-stone-800 dark:text-stone-300 dark:hover:text-white"
            >
              Add to Garage
            </Link>
          </div>
        </AppShell>
      )}
    </ProtectedRoute>
  );
}
