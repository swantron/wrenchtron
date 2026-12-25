"use client";

import { GaragePage } from "@/components/garage/GarageGate";
import { useGarage } from "@/components/garage/GarageProvider";
import { BackLink } from "@/components/layout/BackLink";
import { VehicleCard } from "@/components/vehicles/VehicleCard";

function Archived() {
  const { archived } = useGarage();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <BackLink href="/vehicles">Garage</BackLink>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-white sm:text-3xl">Archived</h1>
      <p className="mb-8 mt-1 text-sm text-stone-500 dark:text-stone-400">
        Vehicles you no longer have. Their history stays. Open one to restore it.
      </p>
      {archived.length === 0 && <p className="text-stone-600 dark:text-stone-300">Nothing archived.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {archived.map((vehicle) => (
          <VehicleCard key={vehicle.id} vehicle={vehicle} href={`/vehicles/detail?id=${vehicle.id}`} />
        ))}
      </div>
    </div>
  );
}

export default function ArchivedVehiclesPage() {
  return (
    <GaragePage>
      <Archived />
    </GaragePage>
  );
}
