"use client";

import { useEffect, useState } from "react";
import { subscribeToLogs } from "@/lib/firebase/firestore";
import type { MaintenanceLog } from "@/types/maintenance";

/** One vehicle's whole history, live. Null while loading. Lists don't need this; the summary on the vehicle covers them. */
export function useVehicleLogs(garageId: string | null, vehicleId: string | null): MaintenanceLog[] | null {
  const key = `${garageId}/${vehicleId}`;
  const [state, setState] = useState<{ key: string; logs: MaintenanceLog[] } | null>(null);
  useEffect(() => {
    if (!garageId || !vehicleId) return;
    return subscribeToLogs(
      garageId,
      vehicleId,
      (logs) => setState({ key: `${garageId}/${vehicleId}`, logs }),
      () => setState({ key: `${garageId}/${vehicleId}`, logs: [] })
    );
  }, [garageId, vehicleId]);
  return state?.key === key ? state.logs : null;
}
