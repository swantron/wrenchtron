"use client";

import { useEffect, useMemo, useState } from "react";
import { useGarage } from "@/components/garage/GarageProvider";
import { vehicleDue, type VehicleDue } from "@/utils/due";

/** The current day, rolling over when someone comes back to an app left open overnight. */
function useToday(): Date {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const refresh = () =>
      setToday((current) => (current.toDateString() === new Date().toDateString() ? current : new Date()));
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);
  return today;
}

/** What's due on every vehicle in the garage, from the one vehicle listener. Reads no logs. */
export function useGarageDue(): { due: VehicleDue[]; now: Date } {
  const { vehicles } = useGarage();
  const now = useToday();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` is what makes due dates move
  const due = useMemo(() => (vehicles ?? []).map((v) => vehicleDue(v)), [vehicles, now]);
  return { due, now };
}
