"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarage } from "@/components/garage/GarageProvider";
import { BackLink } from "@/components/layout/BackLink";
import { EditLogForm } from "@/components/maintenance/EditLogForm";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useVehicleLogs } from "@/hooks/useVehicleLogs";
import { logTitle } from "@/utils/visits";

function EditLog() {
  const params = useSearchParams();
  const { garageId, vehicles } = useGarage();
  const vehicle = vehicles?.find((v) => v.id === params.get("vehicleId"));
  const logs = useVehicleLogs(garageId, vehicle?.id ?? null);
  const log = logs?.find((l) => l.id === params.get("logId"));

  if (vehicle && logs === null) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <BackLink href={vehicle ? `/vehicles/detail?id=${vehicle.id}` : "/vehicles"}>{vehicle?.name ?? "Garage"}</BackLink>
      <h1 className="mb-6 mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-white">
        {log ? `Edit ${logTitle(log).toLowerCase()}` : "That entry isn't here any more"}
      </h1>
      {garageId && vehicle && log && <EditLogForm key={log.id} garageId={garageId} vehicle={vehicle} log={log} />}
    </div>
  );
}

export default function EditMaintenancePage() {
  return (
    <GaragePage>
      <Suspense>
        <EditLog />
      </Suspense>
    </GaragePage>
  );
}
