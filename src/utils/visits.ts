import { Timestamp } from "firebase/firestore";
import type { LogPhoto, MaintenanceDetails, MaintenanceLog, MaintenanceType } from "@/types/maintenance";
import type { LastVisit } from "@/types/firestore";
import { TYPE_LABELS } from "@/utils/export";

/** One trip to the shop (or an afternoon in the garage): every service logged together. */
export interface Visit {
  id: string;
  date: Date;
  mileage: number;
  shop: string;
  by: string;
  siteId: string;
  logs: MaintenanceLog[];
  photos: LogPhoto[];
  cost: number;
  notes: string[];
}

/** Services within one visit read in this order everywhere ("Oil Change + Tire Rotation"). */
const SERVICE_ORDER: MaintenanceType[] = ["oil_change", "tire_rotation", "tire_replacement", "brake_pads", "inspection", "cabin_filter", "other"];
const rank = (type: MaintenanceType) => {
  const i = SERVICE_ORDER.indexOf(type);
  return i === -1 ? SERVICE_ORDER.length : i;
};

/** Server timestamps are null until the write lands; treat those as now. */
const toMillis = (value: { toMillis?: () => number } | null | undefined) => value?.toMillis?.() ?? Date.now();

const keyOf = (log: MaintenanceLog) => log.visitId || log.id!;

/** Newest visit first. */
export function groupVisits(logs: MaintenanceLog[]): Visit[] {
  const sorted = logs
    .slice()
    .sort(
      (a, b) =>
        toMillis(b.date) - toMillis(a.date) ||
        toMillis(b.createdAt) - toMillis(a.createdAt) ||
        keyOf(a).localeCompare(keyOf(b)) ||
        rank(a.maintenanceType) - rank(b.maintenanceType)
    );
  const visits = new Map<string, Visit>();
  for (const log of sorted) {
    const visit = visits.get(keyOf(log));
    if (visit) {
      visit.logs.push(log);
      visit.cost += log.cost || 0;
      visit.photos.push(...(log.photos ?? []));
      if (log.notes && !visit.notes.includes(log.notes)) visit.notes.push(log.notes);
      continue;
    }
    visits.set(keyOf(log), {
      id: keyOf(log),
      date: new Date(toMillis(log.date)),
      mileage: log.mileage,
      shop: log.shop ?? "",
      by: log.loggedBy?.name ?? "",
      siteId: log.siteId ?? "",
      logs: [log],
      photos: [...(log.photos ?? [])],
      cost: log.cost || 0,
      notes: log.notes ? [log.notes] : [],
    });
  }
  return [...visits.values()];
}

export function logTitle(log: Pick<MaintenanceLog, "title" | "maintenanceType">): string {
  return log.title ?? TYPE_LABELS[log.maintenanceType] ?? log.maintenanceType;
}

export function visitTitle(visit: Pick<Visit, "logs">): string {
  return visit.logs.map(logTitle).join(" + ");
}

export function lastVisitTitle(visit: LastVisit): string {
  // One title covers the visit's "other" entry; the rest go by type
  const names = visit.types.map((type) => (type === "other" && visit.title ? visit.title : (TYPE_LABELS[type] ?? type)));
  return names.join(" + ");
}

/** A job from the log form as bare logs, enough to work out what it changes before the save comes back. */
export function jobLogs(job: {
  services: { type: MaintenanceType; title?: string; details?: MaintenanceDetails }[];
  date: Date;
  mileage: number;
}): MaintenanceLog[] {
  const date = Timestamp.fromDate(job.date);
  return job.services.map(({ type, title, details }, i) => ({
    id: `job-${i}`,
    maintenanceType: type,
    ...(title ? { title } : {}),
    details: details ?? {},
    date,
    mileage: job.mileage,
    cost: 0,
    receiptPaths: [],
    createdAt: date,
    updatedAt: date,
  }));
}
