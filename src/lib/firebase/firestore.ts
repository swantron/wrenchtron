import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getFirebaseDb } from "./config";
import { garageDoc } from "./garage";
import { LOCAL_TIMES, sentOrQueued } from "./queue";
import { deleteFile, uploadLogPhoto } from "./storage";
import { logsMatching } from "@/utils/maintenance";
import { withSchedule } from "@/utils/starterSchedule";
import { namedIntervals, summarizeLogs, toEntry } from "@/utils/summary";
import type { LastVisit, ServiceInterval, Vehicle, VehicleStatus } from "@/types/firestore";
import type { LogPhoto, MaintenanceDetails, MaintenanceLog, MaintenanceType, PhotoKind } from "@/types/maintenance";

// Vehicles and their logs, the same for a household and a fleet. Every write
// that touches logs also updates the summary on the vehicle, in one batch, so
// lists never read logs (see src/utils/summary.ts).

const BATCH_LIMIT = 400; // under Firestore's 500 writes per batch

export function vehiclesCollection(garageId: string) {
  return collection(getFirebaseDb(), "fleets", garageId, "vehicles");
}

function vehicleDoc(garageId: string, vehicleId: string) {
  return doc(vehiclesCollection(garageId), vehicleId);
}

export function logsCollection(garageId: string, vehicleId: string) {
  return collection(vehiclesCollection(garageId), vehicleId, "maintenanceLogs");
}

// ---- Vehicles ----

export type NewVehicle = Omit<Vehicle, "id" | "createdAt" | "updatedAt">;

/** Fleet vans were first saved with a unit instead of a name, and no type. */
function readVehicle(id: string, data: DocumentData): Vehicle {
  return { type: "auto", ...data, name: data.name ?? data.unit ?? "Unnamed", id } as Vehicle;
}

/** Every vehicle in the garage, archived ones included. The one listener the whole app shares. */
export function subscribeToVehicles(
  garageId: string,
  callback: (vehicles: Vehicle[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    vehiclesCollection(garageId),
    (snapshot) => callback(snapshot.docs.map((d) => readVehicle(d.id, d.data(LOCAL_TIMES)))),
    (error) => {
      console.error("Firestore vehicles subscription error:", error);
      onError?.(error);
    }
  );
}

/** An id for a vehicle about to be added, so its photo can upload first. */
export function newVehicleId(garageId: string): string {
  return doc(vehiclesCollection(garageId)).id;
}

/** Adds vehicles, listing each on the garage in the same batch (that's what the plan's limit counts). */
export async function addVehicles(garageId: string, vehicles: { id?: string; data: NewVehicle }[]): Promise<boolean> {
  let sent = true;
  for (let i = 0; i < vehicles.length; i += BATCH_LIMIT) {
    const batch = writeBatch(getFirebaseDb());
    const ids: string[] = [];
    for (const { id, data } of vehicles.slice(i, i + BATCH_LIMIT)) {
      const ref = id ? vehicleDoc(garageId, id) : doc(vehiclesCollection(garageId));
      ids.push(ref.id);
      batch.set(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    batch.update(garageDoc(garageId), { vehicleIds: arrayUnion(...ids), updatedAt: serverTimestamp() });
    sent = (await sentOrQueued(batch.commit(), "vehicles")) && sent;
  }
  return sent;
}

/** `undefined` clears an optional field. */
export async function updateVehicle(garageId: string, vehicleId: string, data: Partial<NewVehicle>): Promise<boolean> {
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === undefined ? deleteField() : v]));
  return sentOrQueued(updateDoc(vehicleDoc(garageId, vehicleId), { ...fields, updatedAt: serverTimestamp() }), "vehicle");
}

/** Saves the service schedule. Services tracked by name need the logs searched for their last one. */
export async function saveSchedule(garageId: string, vehicleId: string, intervals: ServiceInterval[]): Promise<boolean> {
  const { intervalSummary } = namedIntervals(intervals).length
    ? summarizeLogs(await fetchLogs(garageId, vehicleId), intervals)
    : { intervalSummary: {} };
  return updateVehicle(garageId, vehicleId, { serviceIntervals: intervals, intervalSummary });
}

/** Archived vehicles keep their history and don't count toward the plan. */
export async function archiveVehicle(garageId: string, vehicleId: string) {
  const batch = writeBatch(getFirebaseDb());
  batch.update(vehicleDoc(garageId, vehicleId), {
    isArchived: true,
    archivedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(garageDoc(garageId), { vehicleIds: arrayRemove(vehicleId), updatedAt: serverTimestamp() });
  await sentOrQueued(batch.commit(), "archive");
}

export async function unarchiveVehicle(garageId: string, vehicleId: string) {
  const batch = writeBatch(getFirebaseDb());
  batch.update(vehicleDoc(garageId, vehicleId), {
    isArchived: false,
    archivedAt: deleteField(),
    updatedAt: serverTimestamp(),
  });
  batch.update(garageDoc(garageId), { vehicleIds: arrayUnion(vehicleId), updatedAt: serverTimestamp() });
  await sentOrQueued(batch.commit(), "restore");
}

/** Deletes a vehicle and its whole history. Photos stay in Storage; nothing points at them any more. */
export async function deleteVehicle(garageId: string, vehicleId: string) {
  const logs = await getDocs(logsCollection(garageId, vehicleId));
  const refs = logs.docs.map((d) => d.ref);
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(getFirebaseDb());
    refs.slice(i, i + BATCH_LIMIT).forEach((r) => batch.delete(r));
    await batch.commit();
  }
  // The vehicle goes last, so a partial failure leaves it visible to retry
  const batch = writeBatch(getFirebaseDb());
  batch.delete(vehicleDoc(garageId, vehicleId));
  batch.update(garageDoc(garageId), { vehicleIds: arrayRemove(vehicleId), updatedAt: serverTimestamp() });
  await batch.commit();
}

/** Any member can mark a vehicle down, at the shop, or back in service. False while still queued. */
export async function setVehicleStatus(
  garageId: string,
  vehicleId: string,
  status: VehicleStatus,
  statusNote?: string
): Promise<boolean> {
  return sentOrQueued(
    updateDoc(vehicleDoc(garageId, vehicleId), {
      status,
      statusNote: status === "in_service" ? deleteField() : statusNote?.trim() || deleteField(),
      // Set by hand now, so no logged visit owns it
      statusVisitId: deleteField(),
      statusBefore: deleteField(),
      updatedAt: serverTimestamp(),
    }),
    "status change"
  );
}

// ---- Logs ----

export function subscribeToLogs(
  garageId: string,
  vehicleId: string,
  callback: (logs: MaintenanceLog[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(logsCollection(garageId, vehicleId), orderBy("date", "desc")),
    (snapshot) => callback(snapshot.docs.map((d) => ({ ...d.data(LOCAL_TIMES), id: d.id }) as MaintenanceLog)),
    (error) => {
      console.error("Firestore logs subscription error:", error);
      onError?.(error);
    }
  );
}

export async function fetchLogs(garageId: string, vehicleId: string): Promise<MaintenanceLog[]> {
  const snap = await getDocs(query(logsCollection(garageId, vehicleId), orderBy("date", "desc")));
  return snap.docs.map((d) => ({ ...d.data(LOCAL_TIMES), id: d.id }) as MaintenanceLog);
}

/** Every log on every vehicle, read once (for export). One query per vehicle, a few at a time. */
export async function fetchHistory(
  garageId: string,
  vehicles: Vehicle[]
): Promise<{ vehicle: Vehicle; log: MaintenanceLog }[]> {
  const all: { vehicle: Vehicle; log: MaintenanceLog }[] = [];
  for (let i = 0; i < vehicles.length; i += 25) {
    const chunk = await Promise.all(
      vehicles.slice(i, i + 25).map(async (vehicle) =>
        (await fetchLogs(garageId, vehicle.id!)).map((log) => ({ vehicle, log }))
      )
    );
    all.push(...chunk.flat());
  }
  return all;
}

/** Thrown before uploading anything: photos can't wait for signal the way the log itself can. */
export class OfflinePhotosError extends Error {
  constructor() {
    super("No connection to upload photos");
    this.name = "OfflinePhotosError";
  }
}

export interface NewPhoto {
  file: File;
  kind: PhotoKind;
}

async function uploadPhotos(garageId: string, vehicleId: string, visitId: string, photos: NewPhoto[]) {
  if (photos.length && typeof navigator !== "undefined" && !navigator.onLine) throw new OfflinePhotosError();
  const uploaded: LogPhoto[] = [];
  for (const { file, kind } of photos) uploaded.push(await uploadLogPhoto(garageId, vehicleId, visitId, kind, file));
  return uploaded;
}

export interface VisitInput {
  services: { type: MaintenanceType; title?: string; details?: MaintenanceDetails }[];
  date: Date;
  /** 0 when not recorded. */
  mileage: number;
  /** Whole visit, in cents. Recorded on the first service. */
  cost: number;
  shop: string;
  notes?: string;
  photos: NewPhoto[];
  /** Set when the visit changes whether the vehicle can run. */
  status?: { status: VehicleStatus; statusNote?: string };
}

const isNewest = (existing: { date: Timestamp } | undefined, date: Timestamp) =>
  !existing || existing.date.toMillis() <= date.toMillis();

/**
 * Logs one visit: a log per service (sharing a visitId), its photos, and the
 * vehicle's odometer, summary, last visit and status, all in one batch so no
 * list ever shows half a visit. Photos upload first; a failed upload stops the
 * visit before anything is written.
 */
export async function logVisit(
  garageId: string,
  vehicle: Vehicle,
  user: User,
  /** As the garage knows them (member doc), not the sign-in account's name. */
  userName: string,
  input: VisitInput
): Promise<{ visitId: string; queued: boolean }> {
  const refs = input.services.map(() => doc(logsCollection(garageId, vehicle.id!)));
  const visitId = refs[0].id;
  const photos = await uploadPhotos(garageId, vehicle.id!, visitId, input.photos);

  const date = Timestamp.fromDate(input.date);
  const loggedBy = { uid: user.uid, name: userName || user.displayName || user.email || "Unknown" };
  const notes = input.notes?.trim() || undefined;
  const siteId = vehicle.siteId ?? "";
  const batch = writeBatch(getFirebaseDb());

  const logs = input.services.map((service, i): MaintenanceLog => ({
    maintenanceType: service.type,
    ...(service.title ? { title: service.title } : {}),
    date,
    mileage: input.mileage,
    cost: i === 0 ? input.cost : 0,
    ...(input.shop ? { shop: input.shop } : {}),
    ...(notes ? { notes } : {}),
    details: service.details ?? {},
    receiptPaths: [],
    visitId,
    loggedBy,
    siteId,
    // The visit's photos ride on its first service
    photos: i === 0 ? photos : [],
    createdAt: date,
    updatedAt: date,
  }));
  logs.forEach((log, i) => batch.set(refs[i], { ...log, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));

  const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
  // The odometer only moves forward: a job can be logged late
  if (input.mileage > (vehicle.currentMileage ?? 0)) update.currentMileage = input.mileage;
  logs.forEach((log, i) => {
    const entry = toEntry({ ...log, id: refs[i].id });
    if (isNewest(vehicle.serviceSummary?.[log.maintenanceType], date)) {
      update[`serviceSummary.${log.maintenanceType}`] = entry;
    }
    for (const interval of namedIntervals(withSchedule(vehicle).serviceIntervals)) {
      if (logsMatching(interval, [log]).length && isNewest(vehicle.intervalSummary?.[interval.id], date)) {
        update[`intervalSummary.${interval.id}`] = { ...entry, type: log.maintenanceType };
      }
    }
  });
  if (isNewest(vehicle.lastVisit, date)) {
    const title = input.services.find((s) => s.title)?.title;
    const lastVisit: LastVisit = {
      visitId,
      date,
      mileage: input.mileage,
      types: input.services.map((s) => s.type),
      shop: input.shop,
      loggedBy,
      siteId,
      photos,
      ...(title ? { title } : {}),
      ...(notes ? { notes } : {}),
    };
    update.lastVisit = lastVisit;
  }
  if (input.status) {
    const { status, statusNote } = input.status;
    update.status = status;
    update.statusNote = status === "in_service" ? deleteField() : statusNote?.trim() || deleteField();
    // Remember what this visit replaced, so deleting the visit puts it back
    update.statusVisitId = visitId;
    update.statusBefore = {
      status: vehicle.status ?? "in_service",
      ...(vehicle.statusNote && { statusNote: vehicle.statusNote }),
    };
  }
  batch.update(vehicleDoc(garageId, vehicle.id!), update);

  const sent = await sentOrQueued(batch.commit(), "visit");
  return { visitId, queued: !sent };
}

export type LogEdit = Pick<MaintenanceLog, "maintenanceType" | "date" | "mileage" | "cost" | "shop" | "notes" | "details"> & {
  /** Photos and old attachments that stay. */
  photos: LogPhoto[];
  receiptPaths: string[];
  newPhotos: NewPhoto[];
};

/** Saves changes to one log and rebuilds the vehicle's summary from all of them. */
export async function updateLog(
  garageId: string,
  vehicle: Vehicle,
  log: MaintenanceLog,
  { newPhotos, shop, notes, photos: kept, ...edit }: LogEdit
): Promise<boolean> {
  const added = await uploadPhotos(garageId, vehicle.id!, log.visitId ?? log.id!, newPhotos);
  const photos = [...kept, ...added];
  const logs = await fetchLogs(garageId, vehicle.id!);
  // "Damage report" stops being the name once it's an oil change
  const retitled = edit.maintenanceType !== log.maintenanceType;
  const next: MaintenanceLog = { ...log, ...edit, shop, notes, photos, ...(retitled && { title: undefined }) };
  const { serviceSummary, intervalSummary, lastVisit } = summarizeLogs(
    logs.map((l) => (l.id === log.id ? next : l)),
    withSchedule(vehicle).serviceIntervals
  );

  const batch = writeBatch(getFirebaseDb());
  batch.update(doc(logsCollection(garageId, vehicle.id!), log.id!), {
    ...edit,
    photos,
    ...(retitled && { title: deleteField() }),
    shop: shop || deleteField(),
    notes: notes || deleteField(),
    updatedAt: serverTimestamp(),
  });
  batch.update(vehicleDoc(garageId, vehicle.id!), {
    serviceSummary,
    intervalSummary,
    lastVisit: lastVisit ?? deleteField(),
    ...(edit.mileage > (vehicle.currentMileage ?? 0) ? { currentMileage: edit.mileage } : {}),
    updatedAt: serverTimestamp(),
  });
  return sentOrQueued(batch.commit(), "log change");
}

/**
 * Deletes logged work (a visit's logs) and rebuilds the vehicle's summary from
 * what's left, in one batch. If the visit is what last set the vehicle's
 * status, the status it replaced comes back. Managers also remove the photos;
 * an author taking back a same-day mistake leaves them (Storage only lets
 * managers delete the proof). Resolves to the restored status, if any.
 */
export async function deleteLogs(
  garageId: string,
  vehicle: Vehicle,
  allLogs: MaintenanceLog[],
  logIds: string[],
  removePhotos: boolean
): Promise<VehicleStatus | null> {
  const doomed = allLogs.filter((l) => logIds.includes(l.id!));
  const { serviceSummary, intervalSummary, lastVisit } = summarizeLogs(
    allLogs.filter((l) => !logIds.includes(l.id!)),
    withSchedule(vehicle).serviceIntervals
  );

  const batch = writeBatch(getFirebaseDb());
  for (const log of doomed) batch.delete(doc(logsCollection(garageId, vehicle.id!), log.id!));
  const restore =
    vehicle.statusVisitId && doomed.some((l) => l.visitId === vehicle.statusVisitId)
      ? (vehicle.statusBefore ?? { status: "in_service" as const })
      : null;
  batch.update(vehicleDoc(garageId, vehicle.id!), {
    serviceSummary,
    intervalSummary,
    lastVisit: lastVisit ?? deleteField(),
    ...(restore && {
      status: restore.status,
      statusNote: restore.status === "in_service" ? deleteField() : restore.statusNote || deleteField(),
      statusVisitId: deleteField(),
      statusBefore: deleteField(),
    }),
    updatedAt: serverTimestamp(),
  });
  const sent = await sentOrQueued(batch.commit(), "deletion");

  if (removePhotos && sent) {
    // Best effort: the record is already gone, an orphaned file is harmless
    const paths = doomed.flatMap((l) => (l.photos ?? []).map((p) => p.path));
    await Promise.all(paths.map((path) => deleteFile(path).catch(() => {})));
  }
  return restore && restore.status !== vehicle.status ? restore.status : null;
}
