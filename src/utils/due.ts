import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { calculateActionItems, getFullSchedule, latestLogFor, nextDueDate, nextSeasonRound, type ActionItem } from "@/utils/maintenance";
import { withSchedule } from "@/utils/starterSchedule";
import { summaryLogs } from "@/utils/summary";
import { tracksMileage } from "@/utils/vehicleUtils";

// What's due on a vehicle: worked out once here, so the cards, the table, the
// Due page and the vehicle's own page can never disagree.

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

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day a job is expected to come due. Miles become a date at the rate it's driven. Undefined when there's nothing to count from. */
export function expectedDate(item: ActionItem, vehicle: Vehicle, now: Date): Date | undefined {
  if (hasNoRecord(item)) return undefined;
  const byMiles =
    item.remainingMiles !== undefined ? new Date(now.getTime() + (item.remainingMiles / dailyMiles(vehicle)) * DAY_MS) : undefined;
  const dates = [nextDueDate(item), byMiles].filter((d) => d !== undefined);
  return dates.length ? new Date(Math.min(...dates.map((d) => d.getTime()))) : undefined;
}

/** "spring 2027". A winter is named for the December it starts in. */
function seasonYear({ season, dueDate }: ActionItem): string {
  return `${season} ${dueDate!.getFullYear() - (season === "winter" && dueDate!.getMonth() < 2 ? 1 : 0)}`;
}

/**
 * Seasonal jobs waiting for their season. The engine only raises them once it
 * starts, but in December "oil change, spring" is the mower's next job, not the
 * spark plugs in two years.
 */
function waitingForSeason(vehicle: Vehicle, logs: MaintenanceLog[], raised: ActionItem[], now: Date): ActionItem[] {
  const ids = new Set(raised.map((item) => item.id));
  return getFullSchedule(vehicle, logs).flatMap((entry) => {
    const id = `${vehicle.id}-${entry.intervalId}`;
    const interval = vehicle.serviceIntervals?.find((i) => i.id === entry.intervalId);
    if (!entry.seasonal || !interval?.season || ids.has(id)) return [];
    const last = latestLogFor(interval, vehicle, logs);
    const dueDate = nextSeasonRound(interval.season, now, last?.date.toDate());
    return [
      {
        id,
        vehicleId: vehicle.id ?? "",
        vehicleName: vehicle.name,
        serviceName: interval.name,
        targetMaintenanceType: interval.targetMaintenanceType,
        status: "upcoming" as const,
        reason: `Every ${interval.season}`,
        season: interval.season,
        dueDate,
        remainingDays: Math.ceil((dueDate.getTime() - now.getTime()) / DAY_MS),
        isOptional: interval.isOptional,
        lastLog: last && { date: last.date.toDate(), mileage: last.mileage, shop: last.shop, details: last.details },
      },
    ];
  });
}

/** Nothing logged and nothing else to count from, so no due date to show. */
export const hasNoRecord = (item: ActionItem) => !item.lastLog && !item.season && item.status === "upcoming" && !item.dueDate;

/** Something on it is overdue or due soon. */
export const needsWork = ({ next }: VehicleDue) => next?.status === "overdue" || next?.status === "due_soon";

/** `logs` is optional: the summary kept on the vehicle gives the same answer. */
export function vehicleDue(vehicle: Vehicle, logs?: MaintenanceLog[], now = new Date()): VehicleDue {
  const daily = dailyMiles(vehicle);
  const scheduled = withSchedule(vehicle);
  const history = logs ?? summaryLogs(vehicle);
  const raised = calculateActionItems(scheduled, history);
  const items = [...raised, ...waitingForSeason(scheduled, history, raised, now)].sort(
    (a, b) =>
      STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
      Number(hasNoRecord(a)) - Number(hasNoRecord(b)) ||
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

/** "Oil Change" as it reads mid-sentence. Leaves acronyms and part names ("CVT", "WD-40") alone. */
export function serviceLabel(name: string): string {
  return name
    .split(" ")
    .map((word, i) => (i > 0 && /^[A-Z][a-z]+$/.test(word) ? word.toLowerCase() : word))
    .join(" ");
}

/** The same, lower-cased to follow a colon: "The RZR: oil change". */
const midSentence = (name: string) => serviceLabel(name).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const plural = (n: number, unit: string) => `${n.toLocaleString()} ${unit}${n === 1 ? "" : "s"}`;
const monthYear = (date: Date) => date.toLocaleDateString("en-US", { month: "short", year: "numeric" });

/** What the service sticker says: one job, the number that matters, and the small print under it. */
export interface StickerFace {
  tone: "overdue" | "due_soon" | "ok" | "blank";
  service: string;
  big: string;
  small?: string;
}

/** Like the one on the windshield: where the odometer should be, or how far past it you are. */
export function itemFace(item: ActionItem, vehicle: Vehicle): StickerFace {
  const service = serviceLabel(item.serviceName) + (item.isOptional ? " (optional)" : "");
  const { remainingMiles: miles, remainingDays: days } = item;
  const target = miles === undefined ? "" : `${((item.projectedMileage ?? vehicle.currentMileage) + miles).toLocaleString()} mi`;

  if (item.season) return { tone: "ok", service, big: capital(seasonYear(item)) };
  if (miles === undefined && days === undefined) {
    // In season and not done yet: there's no number, only "now"
    if (item.status !== "upcoming") return { tone: item.status, service, big: "Now", small: item.lastLog && `last done ${monthYear(item.lastLog.date)}` };
    return { tone: "blank", service, big: item.lastLog ? "No mileage" : "No record" };
  }
  if (item.status === "upcoming") {
    const by = item.dueDate && monthYear(item.dueDate);
    return { tone: "ok", service, big: target || by!, small: target && by ? `or ${by}` : undefined };
  }
  const daily = dailyMiles(vehicle);
  const useMiles = miles !== undefined && miles / daily <= (days ?? Infinity);
  const left = useMiles ? miles : days!;
  const size = Math.abs(left);
  const amount = useMiles ? `${size.toLocaleString()} mi` : plural(size, "day");
  const at = useMiles ? target : item.dueDate?.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return {
    tone: item.status,
    service,
    big: left === 0 ? "Now" : left < 0 ? `${amount} over` : `${amount} left`,
    small: at && `${left < 0 ? "was due" : "due"} ${useMiles ? "at " : ""}${at}`,
  };
}

/** The sticker for a vehicle: its most pressing job. */
export function stickerFace({ vehicle, next }: Pick<VehicleDue, "vehicle" | "next">): StickerFace {
  return next ? itemFace(next, vehicle) : { tone: "blank", service: "", big: "No schedule" };
}

/** What logging these jobs moved the next ones to, for saying so once they're saved. */
export function nextAfter(vehicle: Vehicle, logged: MaintenanceLog[]): string {
  const after = { ...vehicle, currentMileage: Math.max(vehicle.currentMileage, ...logged.map((l) => l.mileage)) };
  const { items } = vehicleDue(after, [...logged, ...summaryLogs(vehicle)]);
  const types = new Set(logged.map((l) => l.maintenanceType));
  const item = items.find((i) => i.targetMaintenanceType && types.has(i.targetMaintenanceType) && i.lastLog);
  if (!item || item.status !== "upcoming") return "";
  const { big, small, tone } = itemFace(item, after);
  return tone === "ok" ? `Next ${midSentence(item.serviceName)}: ${[big, small].filter(Boolean).join(" ")}.` : "";
}

/** Everything in the garage in one line, and where to start. */
export function verdict(due: VehicleDue[]): { headline: string; detail: string } {
  const pressing = (status: ActionItem["status"]) => due.filter((d) => d.next?.status === status);
  const overdue = pressing("overdue");
  const soon = pressing("due_soon");
  const byNext = (a: VehicleDue, b: VehicleDue) => compare(a.urgency, b.urgency) || byName(a.vehicle, b.vehicle);
  const line = (d: VehicleDue) =>
    `${d.vehicle.name}: ${midSentence(d.next!.serviceName)}, ${dueLabel(d.next!, dailyMiles(d.vehicle))}.`;

  const first = overdue.sort(byNext)[0] ?? soon.sort(byNext)[0];
  if (first) {
    const headline = [overdue.length && `${overdue.length.toLocaleString()} overdue`, soon.length && `${soon.length.toLocaleString()} due soon`]
      .filter(Boolean)
      .join(", ");
    return { headline, detail: `Start with ${line(first)}` };
  }
  const known = due.filter((d) => d.next && !hasNoRecord(d.next)).sort(byNext)[0];
  // Nothing due, but not all fine either
  const parked = due.filter((d) => d.vehicle.status === "down" || d.vehicle.status === "at_shop");
  if (parked.length) {
    const [{ vehicle }] = [...parked].sort(byUrgency);
    const why = vehicle.statusNote || (vehicle.status === "down" ? "down" : "at the shop");
    return { headline: `${parked.length.toLocaleString()} off the road`, detail: `${vehicle.name}: ${why}. Nothing else is due.` };
  }
  if (known) return { headline: "Nothing due", detail: `Next up is ${line(known)}` };
  return { headline: "No history yet", detail: "Log the last service on each vehicle and its next one shows up here." };
}

/** Compact due label using whichever limit (miles or days) comes first. */
export function dueLabel(item: ActionItem, daily: number): string {
  if (item.season) return seasonYear(item);
  if (item.remainingMiles === undefined && item.remainingDays === undefined) {
    if (item.status !== "upcoming") return "due now";
    return item.lastLog ? item.reason : "no record yet";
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
