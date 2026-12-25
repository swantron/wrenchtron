"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarage } from "@/components/garage/GarageProvider";
import { ManagersOnly } from "@/components/garage/ManagersOnly";
import { BackLink } from "@/components/layout/BackLink";
import { VehicleForm } from "@/components/vehicles/VehicleForm";

function EditVehicle() {
  const vehicleId = useSearchParams().get("id");
  const { vehicles } = useGarage();
  const vehicle = vehicles?.find((v) => v.id === vehicleId);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <BackLink href={vehicle ? `/vehicles/detail?id=${vehicle.id}` : "/vehicles"}>{vehicle?.name ?? "Garage"}</BackLink>
      <h1 className="mb-6 mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-white">
        {vehicle ? "Edit vehicle" : "That vehicle isn't in this garage"}
      </h1>
      {vehicle && <VehicleForm key={vehicle.id} vehicle={vehicle} />}
    </div>
  );
}

export default function EditVehiclePage() {
  return (
    <GaragePage>
      <ManagersOnly>
        <Suspense>
          <EditVehicle />
        </Suspense>
      </ManagersOnly>
    </GaragePage>
  );
}
