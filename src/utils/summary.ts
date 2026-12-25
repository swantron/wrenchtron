import type { LastVisit, ServiceInterval, ServiceSummary, SummaryEntry, Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { logsMatching } from "@/utils/maintenance";

// Each vehicle carries a summary of its own logs (latest per service, and the
// last visit), so a list of 7 or 700 vehicles costs one listener. Logging a
// visit updates it; editing or deleting one rebuilds it here from every log.

const millis = (log: MaintenanceLog) => log.date?.toMillis?.() ?? 0;

export function toEntry(log: MaintenanceLog): SummaryEntry {
  return {
    date: log.date,
    mileage: log.mileage,
    logId: log.id!,
    ...(log.shop ? { shop: log.shop } : {}),
    ...(log.details && Object.keys(log.details).length ? { details: log.details } : {}),
  };
}

/** Services tracked by name. The per-type summary can't answer for these. */
export const namedIntervals = (intervals: ServiceInterval[] | undefined) =>
  (intervals ?? []).filter((i) => !i.targetMaintenanceType);

export function summarizeLogs(
  logs: MaintenanceLog[],
  intervals?: ServiceInterval[]
): { serviceSummary: ServiceSummary; intervalSummary: Record<string, SummaryEntry>; lastVisit: LastVisit | null } {
  const newestFirst = logs.slice().sort((a, b) => millis(b) - millis(a));

  const serviceSummary: ServiceSummary = {};
  for (const log of newestFirst) serviceSummary[log.maintenanceType] ??= toEntry(log);

  const intervalSummary: Record<string, SummaryEntry> = {};
  for (const interval of namedIntervals(intervals)) {
    const latest = logsMatching(interval, newestFirst)[0];
    if (latest) intervalSummary[interval.id] = { ...toEntry(latest), type: latest.maintenanceType };
  }

  const newest = newestFirst[0];
  if (!newest) return { serviceSummary, intervalSummary, lastVisit: null };
  const visitId = newest.visitId ?? newest.id!;
  const visitLogs = newestFirst.filter((l) => (l.visitId ?? l.id) === visitId);
  const lastVisit: LastVisit = {
    visitId,
    date: newest.date,
    mileage: newest.mileage,
    types: visitLogs.map((l) => l.maintenanceType),
    shop: newest.shop ?? "",
    loggedBy: newest.loggedBy ?? { uid: "", name: "" },
    siteId: newest.siteId ?? "",
    photos: visitLogs.flatMap((l) => l.photos ?? []),
  };
  const title = visitLogs.find((l) => l.title)?.title;
  const notes = visitLogs.find((l) => l.notes)?.notes;
  if (title) lastVisit.title = title;
  if (notes) lastVisit.notes = notes;
  return { serviceSummary, intervalSummary, lastVisit };
}

/** The summary as logs, which is all the due-date engine needs. */
export function summaryLogs(vehicle: Vehicle): MaintenanceLog[] {
  const asLog = (entry: SummaryEntry, rest: Pick<MaintenanceLog, "maintenanceType" | "notes">): MaintenanceLog => ({
    id: entry.logId,
    date: entry.date,
    mileage: entry.mileage,
    shop: entry.shop,
    details: entry.details ?? {},
    cost: 0,
    receiptPaths: [],
    createdAt: entry.date,
    updatedAt: entry.date,
    ...rest,
  });
  const typed = Object.entries(vehicle.serviceSummary ?? {}).map(([type, entry]) =>
    asLog(entry!, { maintenanceType: type as MaintenanceLog["maintenanceType"] })
  );
  const named = namedIntervals(vehicle.serviceIntervals).flatMap((interval) => {
    const entry = vehicle.intervalSummary?.[interval.id];
    // The engine finds these by name in the notes
    return entry ? [asLog(entry, { maintenanceType: entry.type ?? "other", notes: interval.name })] : [];
  });
  return [...typed, ...named];
}
