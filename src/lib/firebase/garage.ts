import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getFirebaseDb } from "./config";
import { LOCAL_TIMES } from "./queue";
import type { Garage, GarageInvite, GarageMember, GarageMembership, GarageRole, GarageSite } from "@/types/garage";

// A garage: its people, invites and sites. Vehicles and logs are in firestore.ts.
// The collection is named fleets/ from when only companies had one.

export function garageDoc(garageId: string) {
  return doc(getFirebaseDb(), "fleets", garageId);
}

function memberDoc(garageId: string, uid: string) {
  return doc(getFirebaseDb(), "fleets", garageId, "members", uid);
}

function inviteDoc(garageId: string, email: string) {
  return doc(getFirebaseDb(), "fleets", garageId, "invites", email.trim().toLowerCase());
}

function membershipsCollection(uid: string) {
  return collection(getFirebaseDb(), "users", uid, "fleetMemberships");
}

export function membershipDoc(uid: string, garageId: string) {
  return doc(membershipsCollection(uid), garageId);
}

// ---- Garage ----

/** Slug-ish id for a site name, unique within the garage. */
export function siteId(name: string, taken: string[] = []): string {
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/**
 * Creates a garage with the signed-in user as owner. The garage, the owner's
 * member doc and their pointer to it go in one batch — security rules require
 * all three together. Pass `own` for the user's own garage, whose id is their
 * uid so every device agrees on which one it is.
 */
export async function createGarage(
  user: User,
  name: string,
  { siteNames = [], ownerName = "", own }: { siteNames?: string[]; ownerName?: string; own?: { moving: boolean } } = {}
): Promise<string> {
  const ref = own ? garageDoc(user.uid) : doc(collection(getFirebaseDb(), "fleets"));
  const sites: GarageSite[] = [];
  for (const siteName of siteNames.map((s) => s.trim()).filter(Boolean)) {
    sites.push({ id: siteId(siteName, sites.map((s) => s.id)), name: siteName });
  }

  const batch = writeBatch(getFirebaseDb());
  batch.set(ref, {
    name: name.trim(),
    ownerUid: user.uid,
    sites,
    vehicleIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(memberDoc(ref.id, user.uid), {
    uid: user.uid,
    role: "owner",
    email: user.email ?? "",
    displayName: ownerName.trim() || user.displayName || user.email || "",
    joinedAt: serverTimestamp(),
  });
  batch.set(membershipDoc(user.uid, ref.id), {
    fleetId: ref.id,
    fleetName: name.trim(),
    role: "owner",
    joinedAt: serverTimestamp(),
    ...(own?.moving ? { moving: true } : {}),
  });
  await batch.commit();
  return ref.id;
}

export async function renameGarage(garageId: string, name: string, uid: string) {
  const batch = writeBatch(getFirebaseDb());
  batch.update(garageDoc(garageId), { name: name.trim(), updatedAt: serverTimestamp() });
  // The name in your own switcher; other members see it once they open the garage
  batch.update(membershipDoc(uid, garageId), { fleetName: name.trim() });
  await batch.commit();
}

/** Lists vehicles added before garages kept a list, so the plan's limit counts them. */
export async function listVehicles(garageId: string, vehicleIds: string[]) {
  await updateDoc(garageDoc(garageId), { vehicleIds: arrayUnion(...vehicleIds), updatedAt: serverTimestamp() });
}

export function subscribeToGarage(
  garageId: string,
  callback: (garage: Garage | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    garageDoc(garageId),
    (snap) => callback(snap.exists() ? ({ id: snap.id, ...snap.data(LOCAL_TIMES) } as Garage) : null),
    (error) => {
      console.error("Firestore garage subscription error:", error);
      onError?.(error);
    }
  );
}

// ---- Membership ----

/** `fromServer` is false for a list read from this device's cache, which may be out of date. */
export function subscribeToMemberships(
  uid: string,
  callback: (memberships: GarageMembership[], fromServer: boolean) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  // A pointer from a batch that hasn't reached the server yet is left out: the
  // garage and member docs it was written with don't exist there yet either, so
  // subscribing would be denied (and a denied listener never retries).
  return onSnapshot(
    membershipsCollection(uid),
    { includeMetadataChanges: true },
    (snapshot) =>
      callback(
        snapshot.docs
          .filter((d) => !d.metadata.hasPendingWrites)
          .map((d) => ({ ...d.data(LOCAL_TIMES), fleetId: d.id }) as GarageMembership),
        !snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites
      ),
    (error) => {
      console.error("Firestore memberships subscription error:", error);
      onError?.(error);
    }
  );
}

/** The signed-in user's member doc in a garage — the source of truth for their role. */
export function subscribeToMember(
  garageId: string,
  uid: string,
  callback: (member: GarageMember | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    memberDoc(garageId, uid),
    (snap) => callback(snap.exists() ? (snap.data(LOCAL_TIMES) as GarageMember) : null),
    (error) => {
      console.error("Firestore member subscription error:", error);
      onError?.(error);
    }
  );
}

export function subscribeToMembers(
  garageId: string,
  callback: (members: GarageMember[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(getFirebaseDb(), "fleets", garageId, "members"),
    (snapshot) => callback(snapshot.docs.map((d) => ({ ...d.data(LOCAL_TIMES), uid: d.id }) as GarageMember)),
    (error) => {
      console.error("Firestore members subscription error:", error);
      onError?.(error);
    }
  );
}

/** Owner only. Security rules keep anyone from becoming or ceasing to be owner. */
export async function setMemberRole(garageId: string, uid: string, role: Exclude<GarageRole, "owner">) {
  await updateDoc(memberDoc(garageId, uid), { role });
}

/** Removes someone else. Their pointer to the garage stays; they can clear it from the no-access page. */
export async function removeMember(garageId: string, uid: string) {
  await deleteDoc(memberDoc(garageId, uid));
}

// ---- Invites ----

/** The link to text someone you've invited. They sign in with the invited email and land on the join page. */
export function joinLink(garageId: string): string {
  return `${window.location.origin}/join?g=${encodeURIComponent(garageId)}`;
}

export async function createInvite(
  garageId: string,
  garageName: string,
  email: string,
  role: GarageInvite["role"],
  invitedBy: User
) {
  const address = email.trim().toLowerCase();
  await setDoc(inviteDoc(garageId, address), {
    email: address,
    role,
    fleetName: garageName,
    invitedBy: invitedBy.uid,
    invitedByName: invitedBy.displayName ?? invitedBy.email ?? "",
    createdAt: serverTimestamp(),
  });
}

export async function deleteInvite(garageId: string, email: string) {
  await deleteDoc(inviteDoc(garageId, email));
}

export function subscribeToInvites(
  garageId: string,
  callback: (invites: GarageInvite[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(getFirebaseDb(), "fleets", garageId, "invites"),
    (snapshot) => callback(snapshot.docs.map((d) => d.data(LOCAL_TIMES) as GarageInvite)),
    (error) => {
      console.error("Firestore invites subscription error:", error);
      onError?.(error);
    }
  );
}

/** The invite addressed to this user's email, or null. Invitees can read it before they're members. */
export async function getMyInvite(garageId: string, user: User): Promise<GarageInvite | null> {
  if (!user.email) return null;
  const snap = await getDoc(inviteDoc(garageId, user.email));
  return snap.exists() ? (snap.data(LOCAL_TIMES) as GarageInvite) : null;
}

/**
 * Joins on the role the invite gave. The member doc, the pointer, and deleting
 * the invite go in one batch — security rules require the invite to be consumed
 * so it can't be reused.
 */
export async function acceptInvite(user: User, garageId: string, invite: GarageInvite, displayName: string) {
  const batch = writeBatch(getFirebaseDb());
  batch.set(memberDoc(garageId, user.uid), {
    uid: user.uid,
    role: invite.role,
    email: invite.email,
    displayName: displayName.trim() || user.displayName || invite.email,
    invitedBy: invite.invitedBy,
    joinedAt: serverTimestamp(),
  });
  batch.set(membershipDoc(user.uid, garageId), {
    fleetId: garageId,
    fleetName: invite.fleetName ?? "",
    role: invite.role,
    joinedAt: serverTimestamp(),
  });
  batch.delete(inviteDoc(garageId, invite.email));
  await batch.commit();
}

/** Leaving a garage yourself: the member doc and your own pointer to it. */
export async function leaveGarage(garageId: string, uid: string) {
  const batch = writeBatch(getFirebaseDb());
  batch.delete(memberDoc(garageId, uid));
  batch.delete(membershipDoc(uid, garageId));
  await batch.commit();
}

/** Drops a pointer to a garage you were removed from, so it stops showing up. */
export async function forgetGarage(uid: string, garageId: string) {
  await deleteDoc(membershipDoc(uid, garageId));
}

// ---- Sites ----

/** Adds sites by name, skipping ones the garage already has (case-insensitive). Returns every site. */
export async function addSites(garageId: string, current: GarageSite[], names: string[]): Promise<GarageSite[]> {
  const sites = [...current];
  for (const name of names.map((n) => n.trim()).filter(Boolean)) {
    if (sites.some((s) => s.name.toLowerCase() === name.toLowerCase())) continue;
    sites.push({ id: siteId(name, sites.map((s) => s.id)), name });
  }
  if (sites.length !== current.length) {
    await updateDoc(garageDoc(garageId), { sites, updatedAt: serverTimestamp() });
  }
  return sites;
}
