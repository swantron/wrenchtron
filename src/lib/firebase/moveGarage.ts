import {
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  waitForPendingWrites,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getFirebaseDb } from "./config";
import { logsCollection, vehiclesCollection } from "./firestore";
import { createGarage, garageDoc, membershipDoc } from "./garage";
import { getFileURL } from "./storage";
import { withSchedule } from "@/utils/starterSchedule";
import { summarizeLogs } from "@/utils/summary";
import type { Vehicle } from "@/types/firestore";
import type { LogPhoto, LoggedBy, MaintenanceLog } from "@/types/maintenance";

// Household vehicles used to live under users/{uid}/vehicles. This copies them,
// once per user, into the user's own garage at fleets/{uid}, keeping every id
// (ride history in utvtron points at them). Nothing is deleted: the old copy
// stays where it was, and security rules make it read-only the moment the new
// garage exists. Safe to run again after an interruption; vehicles that already
// made it across are skipped.

const LOGS_PER_BATCH = 400;

function oldVehicles(uid: string) {
  return collection(getFirebaseDb(), "users", uid, "vehicles");
}

export function ownGarageName(user: Pick<User, "displayName">): string {
  const first = user.displayName?.trim().split(/\s+/)[0];
  return first ? `${first}'s garage` : "My garage";
}

/** An old log in the shape every garage uses now. Attachments become photos others can open. */
export function convertLog(id: string, data: DocumentData, loggedBy: LoggedBy, urls: Map<string, string>): DocumentData {
  const paths: string[] = data.receiptPaths ?? [];
  const photos: LogPhoto[] = paths
    .filter((path) => urls.has(path))
    .map((path) => ({ path, url: urls.get(path)!, kind: "other" }));
  return {
    ...data,
    visitId: data.visitId ?? id,
    loggedBy: data.loggedBy ?? loggedBy,
    siteId: data.siteId ?? "",
    photos: [...(data.photos ?? []), ...photos],
    // A file that couldn't be found keeps its path rather than vanishing
    receiptPaths: paths.filter((path) => !urls.has(path)),
  };
}

async function resolveUrls(paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  await Promise.all(
    paths.map(async (path) => {
      try {
        urls.set(path, await getFileURL(path));
      } catch (error) {
        // Only a file that's really gone may be left behind; a bad connection stops the move
        if ((error as { code?: string })?.code !== "storage/object-not-found") throw error;
      }
    })
  );
  return urls;
}

async function moveVehicle(garageId: string, id: string, data: DocumentData, loggedBy: LoggedBy) {
  const target = doc(vehiclesCollection(garageId), id);
  if ((await getDocFromServer(target)).exists()) return;

  const oldLogs = await getDocsFromServer(collection(oldVehicles(garageId), id, "maintenanceLogs"));
  const photoPath: string | undefined = data.photoPath;
  const urls = await resolveUrls([
    ...oldLogs.docs.flatMap((d) => (d.data().receiptPaths as string[] | undefined) ?? []),
    ...(photoPath ? [photoPath] : []),
  ]);
  const logs = oldLogs.docs.map((d) => ({ id: d.id, data: convertLog(d.id, d.data(), loggedBy, urls) }));

  for (let i = 0; i < logs.length; i += LOGS_PER_BATCH) {
    const batch = writeBatch(getFirebaseDb());
    for (const log of logs.slice(i, i + LOGS_PER_BATCH)) batch.set(doc(logsCollection(garageId, id), log.id), log.data);
    await batch.commit();
  }
  const copied = await getDocsFromServer(logsCollection(garageId, id));
  if (copied.size < logs.length) throw new Error(`Copied ${copied.size} of ${logs.length} logs for ${id}`);

  // The vehicle goes last: once it's there, so is all of its history
  const { serviceSummary, intervalSummary, lastVisit } = summarizeLogs(
    logs.map((l) => ({ ...l.data, id: l.id }) as MaintenanceLog),
    withSchedule(data as Vehicle).serviceIntervals
  );
  const batch = writeBatch(getFirebaseDb());
  batch.set(target, {
    ...data,
    ...(photoPath && urls.has(photoPath) ? { photoUrl: urls.get(photoPath) } : {}),
    serviceSummary,
    intervalSummary,
    ...(lastVisit ? { lastVisit } : {}),
  });
  if (!data.isArchived) {
    batch.update(garageDoc(garageId), { vehicleIds: arrayUnion(id), updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

async function move(user: User) {
  const pointer = await getDocFromServer(membershipDoc(user.uid, user.uid));
  if (!pointer.data()?.moving) return; // finished on another device meanwhile
  const loggedBy = { uid: user.uid, name: user.displayName || user.email || "" };
  const vehicles = await getDocsFromServer(oldVehicles(user.uid));
  for (const vehicle of vehicles.docs) await moveVehicle(user.uid, vehicle.id, vehicle.data(), loggedBy);

  const copied = new Set((await getDocsFromServer(vehiclesCollection(user.uid))).docs.map((d) => d.id));
  const missing = vehicles.docs.filter((d) => !copied.has(d.id));
  if (missing.length) throw new Error(`${missing.length} vehicles didn't copy`);
  await updateDoc(membershipDoc(user.uid, user.uid), { moving: deleteField() });
}

/** One move at a time across this browser's tabs. */
async function exclusive<T>(name: string, run: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return run();
  return await navigator.locks.request(name, run);
}

export type OwnGarage = "ready" | "none";

/**
 * Makes sure the user's own garage exists and holds anything from the old
 * location. `create` also makes an empty one for someone brand new. Needs a
 * connection; throws if it can't finish, and picks up where it left off.
 */
export function ensureOwnGarage(user: User, { create }: { create: boolean }): Promise<OwnGarage> {
  return exclusive(`wrenchtron-own-garage-${user.uid}`, async () => {
    const pointer = await getDocFromServer(membershipDoc(user.uid, user.uid));
    if (!pointer.exists()) {
      // Anything this device saved offline has to land before the old copy freezes
      await waitForPendingWrites(getFirebaseDb());
      const old = await getDocsFromServer(query(oldVehicles(user.uid), limit(1)));
      if (old.empty && !create) return "none";
      await createGarage(user, ownGarageName(user), { own: { moving: !old.empty } });
    }
    await move(user);
    return "ready";
  });
}
