"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { MaintenanceForm } from "@/components/maintenance/MaintenanceForm";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useAuth } from "@/hooks/useAuth";
import { useVehicles } from "@/hooks/useVehicles";
import { getVehicle } from "@/lib/firebase/firestore";
import type { VehicleType, Powertrain } from "@/types/firestore";
import type { MaintenanceType } from "@/types/maintenance";

function NewMaintenanceContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { vehicles, loading: vehiclesLoading } = useVehicles();
  const vehicleId = searchParams.get("vehicleId");
  const typeParam = searchParams.get("type") as MaintenanceType | null;
  const [vehicle, setVehicle] = useState<{
    name: string;
    type: VehicleType;
    powertrain?: Powertrain;
  } | null>(null);

  useEffect(() => {
    if (!user || !vehicleId) return;
    getVehicle(user.uid, vehicleId).then((v) => {
      if (v) setVehicle({ name: v.name, type: v.type, powertrain: v.powertrain });
    });
  }, [user, vehicleId]);

  if (!vehicleId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-semibold text-stone-900 dark:text-white">
          Log Maintenance
        </h1>
        <div className="mt-6 rounded-lg border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <p className="text-stone-600 dark:text-stone-400">Select a vehicle to log maintenance.</p>
          {vehiclesLoading ? (
            <p className="mt-4 text-sm text-stone-500">Loading vehicles…</p>
          ) : vehicles.length === 0 ? (
            <div className="mt-6">
              <p className="text-sm text-stone-500 dark:text-stone-400">No vehicles in your garage yet.</p>
              <Link
                href="/vehicles/new"
                className="mt-4 inline-block rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-6 py-3 text-sm font-semibold dark:hover:bg-accent dark:hover:text-white"
              >
                Add Vehicle
              </Link>
            </div>
          ) : (
            <div className="mt-6 space-y-2">
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">Choose a vehicle:</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
                {vehicles.map((v) => (
                  <Link
                    key={v.id}
                    href={`/maintenance/new?vehicleId=${v.id}`}
                    className="rounded border border-stone-200 bg-stone-50 px-4 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-100 dark:border-stone-600 dark:bg-stone-700 dark:text-stone-200 dark:hover:border-stone-500 dark:hover:bg-stone-700"
                  >
                    {v.name}
                  </Link>
                ))}
              </div>
              <Link
                href="/vehicles"
                className="mt-4 inline-block text-sm font-medium text-stone-900 underline underline-offset-4 hover:text-stone-600 dark:text-white dark:hover:text-stone-300 decoration-accent"
              >
                View all in Garage →
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-semibold text-stone-900 dark:text-white">
        Log Maintenance{vehicle ? ` — ${vehicle.name}` : ""}
      </h1>
      <div className="mt-6">
        <MaintenanceForm
          vehicleId={vehicleId}
          vehicleType={vehicle?.type}
          powertrain={vehicle?.powertrain}
          initialType={typeParam ?? undefined}
        />
      </div>
    </div>
  );
}

export default function NewMaintenancePage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={<div className="flex justify-center py-12"><LoadingSpinner /></div>}>
          <NewMaintenanceContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}
