import type { Garage } from "@/types/garage";

/** Vehicles a garage can hold without a paid plan. Keep in step with firestore.rules. */
export const FREE_VEHICLE_LIMIT = 10;

export function vehicleLimit(garage: Pick<Garage, "plan">): number {
  const { plan } = garage;
  return plan && plan.status !== "lapsed" ? Math.max(plan.vanLimit, FREE_VEHICLE_LIMIT) : FREE_VEHICLE_LIMIT;
}

/** How many more vehicles fit. Zero when full, or over after a plan lapses (nothing is taken away). */
export function roomLeft(garage: Pick<Garage, "plan" | "vehicleIds">): number {
  return Math.max(0, vehicleLimit(garage) - (garage.vehicleIds?.length ?? 0));
}
