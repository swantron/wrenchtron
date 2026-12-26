import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { calculateActionItems, type ActionItem } from "@/utils/maintenance";
import { withSchedule } from "@/utils/starterSchedule";
import { summaryLogs } from "@/utils/summary";
import { tracksMileage } from "@/utils/vehicleUtils";

// What's due on a vehicle: worked out once here, so the cards, the table, the
// hub and the vehicle's own page can never disagree.

export interface VehicleDue {
  vehicle: Vehicle;
  /** Most pressing first. */
  items: ActionItem[];
  next: ActionItem | undefined;
  /** Days until the most pressing item (negative = overdue, Infinity = unknown). */
  urgency: number;
}

/** Used until a vehicle says how much it's driven. */
const DEFAULT_ANNUAL_MILES = 12_000;
const STATUS_RANK = { overdue: 0, due_soon: 1, upcoming: 2 } as const;

/** Sort comparator that survives Infinity (Infinity - Infinity is NaN, which scrambles a sort). */
export const compare = (x: number, y: number) => (x === y ? 0 : x < y ? -1 : 1);

export function dailyMiles(vehicle: Vehicle): number {
  return (vehicle.estimatedAnnualMileage || DEFAULT_ANNUAL_MILES) / 365;
}

function daysUntil(item: ActionItem, daily: number): number {
  const byMiles = item.remainingMiles !== undefined ? item.remainingMiles / daily : Infinity;
  return Math.min(byMiles, item.remainingDays ?? Infinity);
}

/** `logs` is optional: the summary kept on the vehicle gives the same answer. */
export function vehicleDue(vehicle: Vehicle, logs?: MaintenanceLog[]): VehicleDue {
  const daily = dailyMiles(vehicle);
  const items = calculateActionItems(withSchedule(vehicle), logs ?? summaryLogs(vehicle)).sort(
    (a, b) =>
      STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
      Number(!a.lastLog) - Number(!b.lastLog) ||
      compare(daysUntil(a, daily), daysUntil(b, daily))
  );
  return { vehicle, items, next: items[0], urgency: items[0] ? daysUntil(items[0], daily) : Infinity };
}

const VEHICLE_STATUS_RANK = { down: 0, at_shop: 1, in_service: 2 } as const;

export const byName = (a: Vehicle, b: Vehicle) =>
  (a.name ?? "").localeCompare(b.name ?? "", undefined, { numeric: true });

/** Can't-run first, then whatever is due soonest, then by name. */
export function byUrgency(a: VehicleDue, b: VehicleDue): number {
  return (
    VEHICLE_STATUS_RANK[a.vehicle.status ?? "in_service"] - VEHICLE_STATUS_RANK[b.vehicle.status ?? "in_service"] ||
    (a.next ? STATUS_RANK[a.next.status] : 3) - (b.next ? STATUS_RANK[b.next.status] : 3) ||
    compare(a.urgency, b.urgency) ||
    byName(a.vehicle, b.vehicle)
  );
}

/** Every vehicle's items in one list, most pressing first (the hub). */
export function allItems(due: VehicleDue[]): ActionItem[] {
  return due
    .flatMap((d) => d.items)
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        compare(a.remainingDays ?? Infinity, b.remainingDays ?? Infinity)
    );
}

/** Compact due label using whichever limit (miles or days) comes first. */
export function dueLabel(item: ActionItem, daily: number): string {
  if (item.remainingMiles === undefined && item.remainingDays === undefined) {
    return item.lastLog || item.status !== "upcoming" ? item.reason : "no record yet";
  }
  const byMiles = item.remainingMiles !== undefined ? item.remainingMiles / daily : Infinity;
  const useMiles = byMiles <= (item.remainingDays ?? Infinity);
  const value = useMiles ? item.remainingMiles! : item.remainingDays!;
  const size = Math.abs(value);
  const amount = useMiles ? `${size.toLocaleString()} mi` : `${size.toLocaleString()} day${size === 1 ? "" : "s"}`;
  return value < 0 ? `${amount} overdue` : `in ${amount}`;
}

/** Where "log this" goes, with one vehicle's services already ticked. */
export function logHref(...items: ActionItem[]): string {
  const query = new URLSearchParams({ vehicleId: items[0].vehicleId });
  for (const item of items) {
    if (item.targetMaintenanceType) query.append("type", item.targetMaintenanceType);
    else query.append("service", item.serviceName);
  }
  return `/maintenance/new?${query}`;
}

/** "42,118 mi", or nothing for things without an odometer. */
export function odometer(vehicle: Vehicle): string {
  return tracksMileage(vehicle.type) && vehicle.currentMileage > 0 ? `${vehicle.currentMileage.toLocaleString()} mi` : "";
}
