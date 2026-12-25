import { describe, it, beforeAll, afterAll, beforeEach } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
  type RulesTestContext,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  arrayRemove,
  arrayUnion,
  updateDoc,
  deleteDoc,
  deleteField,
  writeBatch,
  serverTimestamp,
  Timestamp,
  type Firestore,
} from "firebase/firestore";
import { deleteObject, ref, uploadBytes } from "firebase/storage";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-wrenchtron",
    firestore: { rules: readFileSync(resolve(__dirname, "../firestore.rules"), "utf8"), host: "127.0.0.1", port: 8080 },
    storage: { rules: readFileSync(resolve(__dirname, "../storage.rules"), "utf8"), host: "127.0.0.1", port: 9199 },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await seed();
});

// ---- Fixtures ----

const daysAgo = (n: number) => Timestamp.fromDate(new Date(Date.now() - n * 24 * 60 * 60 * 1000));

function member(uid: string, role: string) {
  return { uid, role, email: `${uid}@example.com`, displayName: uid, joinedAt: daysAgo(30) };
}

/** f1: owner / mgr / tech, one van with one log by tech. f2: another company. */
async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "fleets/f1"), { name: "Demo Delivery", ownerUid: "owner", sites: [], vehicleIds: ["v1"], createdAt: daysAgo(30), updatedAt: daysAgo(30) });
    await setDoc(doc(db, "fleets/f1/members/owner"), member("owner", "owner"));
    await setDoc(doc(db, "fleets/f1/members/mgr"), member("mgr", "manager"));
    await setDoc(doc(db, "fleets/f1/members/tech"), member("tech", "tech"));
    await setDoc(doc(db, "fleets/f1/members/tech2"), member("tech2", "tech"));
    await setDoc(doc(db, "fleets/f1/vehicles/v1"), { unit: "Van 101", vin: "1FTBR1C80PKA00001", currentMileage: 40000, status: "in_service", siteId: "bozeman" });
    await setDoc(doc(db, "fleets/f1/vehicles/v1/maintenanceLogs/fresh"), {
      maintenanceType: "oil_change", mileage: 40000, notes: "", loggedBy: { uid: "tech", name: "tech" }, createdAt: daysAgo(0.1),
    });
    await setDoc(doc(db, "fleets/f1/vehicles/v1/maintenanceLogs/old"), {
      maintenanceType: "oil_change", mileage: 32000, notes: "", loggedBy: { uid: "tech", name: "tech" }, createdAt: daysAgo(3),
    });

    await setDoc(doc(db, "fleets/f2"), { name: "Other Co", ownerUid: "rival", sites: [], createdAt: daysAgo(30), updatedAt: daysAgo(30) });
    await setDoc(doc(db, "fleets/f2/members/rival"), member("rival", "owner"));
    await setDoc(doc(db, "fleets/f2/vehicles/v9"), { unit: "Van 9", currentMileage: 1, status: "in_service", siteId: "x" });
  });
}

function as(uid: string, email = `${uid}@example.com`, emailVerified = true): Firestore {
  const ctx: RulesTestContext = env.authenticatedContext(uid, { email, email_verified: emailVerified });
  return ctx.firestore() as unknown as Firestore;
}

const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

// ---- Creating a fleet ----

describe("creating a fleet", () => {
  function createBatch(db: Firestore, uid: string, fleetId: string, extra: Record<string, unknown> = {}) {
    const batch = writeBatch(db);
    batch.set(doc(db, `fleets/${fleetId}`), { name: "New Co", ownerUid: uid, sites: [], createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });
    batch.set(doc(db, `fleets/${fleetId}/members/${uid}`), { ...member(uid, "owner"), joinedAt: serverTimestamp() });
    batch.set(doc(db, `users/${uid}/fleetMemberships/${fleetId}`), { fleetId, fleetName: "New Co", role: "owner", joinedAt: serverTimestamp() });
    return batch;
  }

  it("works as one batch: fleet + owner member + membership pointer", async () => {
    await assertSucceeds(createBatch(as("joe"), "joe", "f3").commit());
  });

  it("rejects a fleet without its owner member doc", async () => {
    const db = as("joe");
    await assertFails(setDoc(doc(db, "fleets/f3"), { name: "New Co", ownerUid: "joe", sites: [] }));
  });

  it("rejects a fleet that sets its own billing plan", async () => {
    await assertFails(createBatch(as("joe"), "joe", "f3", { plan: { status: "active", vanLimit: 999 } }).commit());
  });

  it("rejects a fleet owned by someone else", async () => {
    await assertFails(createBatch(as("joe"), "joe", "f3", { ownerUid: "someone" }).commit());
  });

  it("rejects joining an existing fleet as owner", async () => {
    const db = as("joe");
    await assertFails(setDoc(doc(db, "fleets/f1/members/joe"), member("joe", "owner")));
  });

  it("rejects a membership pointer without a matching member doc", async () => {
    const db = as("joe");
    await assertFails(setDoc(doc(db, "users/joe/fleetMemberships/f1"), { fleetId: "f1", fleetName: "x", role: "owner" }));
  });
});

// ---- Reading ----

describe("reading", () => {
  it("members can read their fleet, its vans and logs", async () => {
    const db = as("tech");
    await assertSucceeds(getDoc(doc(db, "fleets/f1")));
    await assertSucceeds(getDoc(doc(db, "fleets/f1/vehicles/v1")));
    await assertSucceeds(getDoc(doc(db, "fleets/f1/vehicles/v1/maintenanceLogs/fresh")));
  });

  it("outsiders and signed-out visitors read nothing", async () => {
    await assertFails(getDoc(doc(as("stranger"), "fleets/f1")));
    await assertFails(getDoc(doc(as("stranger"), "fleets/f1/vehicles/v1")));
    await assertFails(getDoc(doc(anon(), "fleets/f1")));
  });

  it("a member of one fleet can't read another", async () => {
    await assertFails(getDoc(doc(as("owner"), "fleets/f2")));
    await assertFails(getDoc(doc(as("owner"), "fleets/f2/vehicles/v9")));
  });
});

// ---- Fleet settings ----

describe("updating the fleet", () => {
  it("managers can rename and edit sites", async () => {
    await assertSucceeds(updateDoc(doc(as("mgr"), "fleets/f1"), { name: "Renamed", sites: [{ id: "billings", name: "Billings" }] }));
  });

  it("nobody can set the billing plan", async () => {
    await assertFails(updateDoc(doc(as("owner"), "fleets/f1"), { plan: { status: "active", vanLimit: 999 } }));
  });

  it("techs can't edit the fleet", async () => {
    await assertFails(updateDoc(doc(as("tech"), "fleets/f1"), { name: "Renamed" }));
  });
});

// ---- Invites ----

describe("invites", () => {
  const invite = (email: string, role: string) => ({ email, role, invitedBy: "x", createdAt: serverTimestamp() });

  it("managers invite techs; only the owner invites managers", async () => {
    await assertSucceeds(setDoc(doc(as("mgr"), "fleets/f1/invites/new@example.com"), invite("new@example.com", "tech")));
    await assertFails(setDoc(doc(as("mgr"), "fleets/f1/invites/boss@example.com"), invite("boss@example.com", "manager")));
    await assertSucceeds(setDoc(doc(as("owner"), "fleets/f1/invites/boss@example.com"), invite("boss@example.com", "manager")));
  });

  it("nobody can be invited as owner", async () => {
    await assertFails(setDoc(doc(as("owner"), "fleets/f1/invites/x@example.com"), invite("x@example.com", "owner")));
  });

  it("techs can't invite", async () => {
    await assertFails(setDoc(doc(as("tech"), "fleets/f1/invites/x@example.com"), invite("x@example.com", "tech")));
  });

  it("invite ids must be the lowercased email", async () => {
    await assertFails(setDoc(doc(as("mgr"), "fleets/f1/invites/New@Example.com"), invite("New@Example.com", "tech")));
  });

  it("the invitee can read their own invite, others can't", async () => {
    await setDoc(doc(as("mgr"), "fleets/f1/invites/new@example.com"), invite("new@example.com", "tech"));
    await assertSucceeds(getDoc(doc(as("newbie", "New@Example.com"), "fleets/f1/invites/new@example.com")));
    await assertFails(getDoc(doc(as("stranger"), "fleets/f1/invites/new@example.com")));
  });
});

// ---- Accepting an invite ----

describe("accepting an invite", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "fleets/f1/invites/new@example.com"), { email: "new@example.com", role: "tech", invitedBy: "mgr", createdAt: daysAgo(1) });
    });
  });

  function acceptBatch(db: Firestore, role = "tech", consumeInvite = true) {
    const batch = writeBatch(db);
    batch.set(doc(db, "fleets/f1/members/newbie"), { ...member("newbie", role), email: "new@example.com", joinedAt: serverTimestamp() });
    batch.set(doc(db, "users/newbie/fleetMemberships/f1"), { fleetId: "f1", fleetName: "Demo Delivery", role, joinedAt: serverTimestamp() });
    if (consumeInvite) batch.delete(doc(db, "fleets/f1/invites/new@example.com"));
    return batch;
  }

  it("works with a verified matching email, consuming the invite", async () => {
    await assertSucceeds(acceptBatch(as("newbie", "new@example.com")).commit());
  });

  it("matches the invite case-insensitively", async () => {
    await assertSucceeds(acceptBatch(as("newbie", "New@Example.COM")).commit());
  });

  it("can't take a higher role than invited", async () => {
    await assertFails(acceptBatch(as("newbie", "new@example.com"), "manager").commit());
  });

  it("requires a verified email", async () => {
    await assertFails(acceptBatch(as("newbie", "new@example.com", false)).commit());
  });

  it("requires an invite for that email", async () => {
    await assertFails(acceptBatch(as("newbie", "other@example.com")).commit());
  });

  it("must consume the invite so it can't be reused", async () => {
    await assertFails(acceptBatch(as("newbie", "new@example.com"), "tech", false).commit());
  });

  it("works for someone removed earlier, whose old pointer is still there", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "users/newbie/fleetMemberships/f1"), { fleetId: "f1", fleetName: "Demo Delivery", role: "manager", joinedAt: daysAgo(90) })
    );
    await assertSucceeds(acceptBatch(as("newbie", "new@example.com")).commit());
  });

  it("can't rewrite a pointer to a role you don't have", async () => {
    await assertFails(setDoc(doc(as("tech"), "users/tech/fleetMemberships/f1"), { fleetId: "f1", fleetName: "Demo Delivery", role: "owner", joinedAt: daysAgo(1) }));
  });
});

// ---- Members ----

describe("managing members", () => {
  it("the owner changes roles; managers can't", async () => {
    await assertSucceeds(updateDoc(doc(as("owner"), "fleets/f1/members/tech"), { role: "manager" }));
    await assertFails(updateDoc(doc(as("mgr"), "fleets/f1/members/tech2"), { role: "manager" }));
  });

  it("nobody can promote to owner or demote the owner", async () => {
    await assertFails(updateDoc(doc(as("owner"), "fleets/f1/members/mgr"), { role: "owner" }));
    await assertFails(updateDoc(doc(as("owner"), "fleets/f1/members/owner"), { role: "tech" }));
  });

  it("managers remove techs but not other managers", async () => {
    await assertSucceeds(deleteDoc(doc(as("mgr"), "fleets/f1/members/tech")));
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "fleets/f1/members/mgr2"), member("mgr2", "manager")));
    await assertFails(deleteDoc(doc(as("mgr"), "fleets/f1/members/mgr2")));
  });

  it("anyone but the owner can leave; nobody removes the owner", async () => {
    await assertSucceeds(deleteDoc(doc(as("tech"), "fleets/f1/members/tech")));
    await assertFails(deleteDoc(doc(as("owner"), "fleets/f1/members/owner")));
    await assertFails(deleteDoc(doc(as("mgr"), "fleets/f1/members/owner")));
  });

  it("techs can't remove anyone else", async () => {
    await assertFails(deleteDoc(doc(as("tech"), "fleets/f1/members/tech2")));
  });
});

// ---- Vehicles ----

describe("vehicles", () => {
  it("managers add and remove vans; techs can't", async () => {
    const db = as("mgr");
    const batch = writeBatch(db);
    batch.set(doc(db, "fleets/f1/vehicles/v2"), { name: "Van 102", currentMileage: 0 });
    batch.update(doc(db, "fleets/f1"), { vehicleIds: arrayUnion("v2") });
    await assertSucceeds(batch.commit());
    await assertFails(setDoc(doc(as("tech"), "fleets/f1/vehicles/v3"), { unit: "Van 103", currentMileage: 0, status: "in_service", siteId: "bozeman" }));
    await assertFails(deleteDoc(doc(as("tech"), "fleets/f1/vehicles/v1")));
  });

  it("techs can record odometer and status", async () => {
    await assertSucceeds(updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1"), { currentMileage: 41000, status: "at_shop", statusNote: "Brakes" }));
  });

  it("techs mark which visit took a van off the road, and clear it", async () => {
    await assertSucceeds(updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1"), { status: "down", statusNote: "Bumper", statusVisitId: "x", statusBefore: { status: "in_service" } }));
    await assertSucceeds(updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1"), { status: "in_service", statusNote: deleteField(), statusVisitId: deleteField(), statusBefore: deleteField() }));
  });

  it("techs keep the service summary and last visit in step with their logs", async () => {
    await assertSucceeds(
      updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1"), {
        "intervalSummary.carb": { date: daysAgo(0), mileage: 41000, logId: "x" },
        "serviceSummary.oil_change": { date: daysAgo(0), mileage: 41000, logId: "x" },
        lastVisit: { visitId: "x", date: daysAgo(0), mileage: 41000, types: ["oil_change"], photos: [] },
      })
    );
  });

  it("techs can't change anything else on a van", async () => {
    await assertFails(updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1"), { vin: "TAMPERED" }));
    await assertFails(updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1"), { siteId: "billings" }));
  });

  it("outsiders can't write vans", async () => {
    await assertFails(updateDoc(doc(as("rival"), "fleets/f1/vehicles/v1"), { currentMileage: 1 }));
  });
});

// ---- Maintenance logs ----

describe("maintenance logs", () => {
  const log = (uid: string) => ({ maintenanceType: "tire_rotation", mileage: 41000, loggedBy: { uid, name: uid }, createdAt: serverTimestamp() });

  it("any member logs work as themself", async () => {
    await assertSucceeds(setDoc(doc(as("tech"), "fleets/f1/vehicles/v1/maintenanceLogs/n1"), log("tech")));
  });

  it("can't log work as someone else", async () => {
    await assertFails(setDoc(doc(as("tech"), "fleets/f1/vehicles/v1/maintenanceLogs/n1"), log("tech2")));
  });

  it("can't backdate createdAt (it anchors the edit window)", async () => {
    await assertFails(setDoc(doc(as("tech"), "fleets/f1/vehicles/v1/maintenanceLogs/n1"), { ...log("tech"), createdAt: daysAgo(0) }));
  });

  it("authors can fix their own entry within a day", async () => {
    await assertSucceeds(updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1/maintenanceLogs/fresh"), { notes: "Fixed typo" }));
  });

  it("after a day the entry is locked for its author", async () => {
    await assertFails(updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1/maintenanceLogs/old"), { notes: "Changed later" }));
  });

  it("can't edit someone else's entry or reassign authorship", async () => {
    await assertFails(updateDoc(doc(as("tech2"), "fleets/f1/vehicles/v1/maintenanceLogs/fresh"), { notes: "x" }));
    await assertFails(updateDoc(doc(as("tech"), "fleets/f1/vehicles/v1/maintenanceLogs/fresh"), { loggedBy: { uid: "tech2", name: "tech2" } }));
  });

  it("managers delete any entry", async () => {
    await assertSucceeds(deleteDoc(doc(as("mgr"), "fleets/f1/vehicles/v1/maintenanceLogs/old")));
  });

  it("authors can delete their own entry within a day, not after, and not someone else's", async () => {
    await assertFails(deleteDoc(doc(as("tech2"), "fleets/f1/vehicles/v1/maintenanceLogs/fresh")));
    await assertFails(deleteDoc(doc(as("tech"), "fleets/f1/vehicles/v1/maintenanceLogs/old")));
    await assertSucceeds(deleteDoc(doc(as("tech"), "fleets/f1/vehicles/v1/maintenanceLogs/fresh")));
  });
});

// ---- The user's own garage, and moving into it ----

describe("a user's own garage", () => {
  const ownBatch = (db: Firestore, uid: string, id = uid, moving = true) => {
    const batch = writeBatch(db);
    batch.set(doc(db, `fleets/${id}`), { name: "Garage", ownerUid: uid, sites: [], vehicleIds: [], createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    batch.set(doc(db, `fleets/${id}/members/${uid}`), { ...member(uid, "owner"), joinedAt: serverTimestamp() });
    batch.set(doc(db, `users/${uid}/fleetMemberships/${id}`), { fleetId: id, fleetName: "Garage", role: "owner", joinedAt: serverTimestamp(), ...(moving ? { moving: true } : {}) });
    return batch;
  };

  it("the old location works until the move, then only reads", async () => {
    const db = as("joe");
    await assertSucceeds(setDoc(doc(db, "users/joe/vehicles/truck"), { name: "Truck" }));
    await assertSucceeds(setDoc(doc(db, "users/joe/vehicles/truck/maintenanceLogs/l1"), { mileage: 1 }));
    await assertFails(getDoc(doc(as("tech"), "users/joe/vehicles/truck")));
    await assertSucceeds(ownBatch(db, "joe").commit());
    await assertSucceeds(getDoc(doc(db, "users/joe/vehicles/truck")));
    await assertFails(updateDoc(doc(db, "users/joe/vehicles/truck"), { name: "x" }));
    await assertFails(deleteDoc(doc(db, "users/joe/vehicles/truck")));
    await assertFails(setDoc(doc(db, "users/joe/vehicles/truck/maintenanceLogs/l2"), { mileage: 1 }));
    // Ride history doesn't move
    await assertSucceeds(setDoc(doc(db, "users/joe/vehicles/truck/rideSessions/r1"), { miles: 3 }));
  });

  it("keeps original log dates only while moving", async () => {
    const db = as("joe");
    await ownBatch(db, "joe").commit();
    const old = { mileage: 1, loggedBy: { uid: "joe", name: "Joe" }, createdAt: daysAgo(400) };
    await assertSucceeds(setDoc(doc(db, "fleets/joe/vehicles/truck/maintenanceLogs/l1"), old));
    await assertSucceeds(updateDoc(doc(db, "users/joe/fleetMemberships/joe"), { moving: deleteField() }));
    await assertFails(setDoc(doc(db, "fleets/joe/vehicles/truck/maintenanceLogs/l2"), old));
  });

  it("a finished move can't be reopened to get past the limit", async () => {
    const db = as("joe");
    await ownBatch(db, "joe").commit();
    await updateDoc(doc(db, "users/joe/fleetMemberships/joe"), { moving: deleteField() });
    await assertFails(updateDoc(doc(db, "users/joe/fleetMemberships/joe"), { moving: true }));
    await assertSucceeds(deleteDoc(doc(db, "users/joe/fleetMemberships/joe")));
    await assertFails(setDoc(doc(db, "users/joe/fleetMemberships/joe"), { fleetId: "joe", fleetName: "x", role: "owner", moving: true }));
  });

  it("only the user's own garage can be moving", async () => {
    await assertFails(ownBatch(as("joe"), "joe", "f3").commit());
  });

  it("nobody can take the id reserved for someone else's garage", async () => {
    const victim = "abcdefghijklmnopqrstuvwxyz12";
    await assertFails(ownBatch(as("joe"), "joe", victim, false).commit());
    await assertSucceeds(ownBatch(as(victim), victim, victim, false).commit());
  });
});

// ---- Plan limit ----

describe("plan limit", () => {
  const add = (db: Firestore, id: string, data: Record<string, unknown> = {}, garage = "f1") => {
    const batch = writeBatch(db);
    batch.set(doc(db, `fleets/${garage}/vehicles/${id}`), { name: id, ...data });
    batch.update(doc(db, `fleets/${garage}`), { vehicleIds: arrayUnion(id) });
    return batch.commit();
  };
  const fill = (n: number, extra: Record<string, unknown> = {}) =>
    env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), "fleets/f1"), { vehicleIds: ["v1", ...Array.from({ length: n - 1 }, (_, i) => `x${i}`)], ...extra })
    );

  it("allows the tenth vehicle and refuses the eleventh", async () => {
    await fill(9);
    await assertSucceeds(add(as("mgr"), "n10"));
    await assertFails(add(as("mgr"), "n11"));
  });

  it("a paid plan raises it; a lapsed one doesn't", async () => {
    await fill(10, { plan: { status: "active", vanLimit: 80 } });
    await assertSucceeds(add(as("mgr"), "n11"));
    await fill(10, { plan: { status: "lapsed", vanLimit: 80 } });
    await assertFails(add(as("mgr"), "n12"));
  });

  it("a vehicle can't be added without being counted", async () => {
    await assertFails(setDoc(doc(as("mgr"), "fleets/f1/vehicles/sneaky"), { name: "x" }));
  });

  it("a vehicle can't be dropped from the count while it's still there", async () => {
    await assertFails(updateDoc(doc(as("mgr"), "fleets/f1"), { vehicleIds: [] }));
    await assertFails(updateDoc(doc(as("mgr"), "fleets/f1"), { vehicleIds: deleteField() }));
  });

  it("archiving frees the place, and coming back takes one", async () => {
    await fill(10);
    const db = as("mgr");
    const archive = writeBatch(db);
    archive.update(doc(db, "fleets/f1/vehicles/v1"), { isArchived: true });
    archive.update(doc(db, "fleets/f1"), { vehicleIds: arrayRemove("v1") });
    await assertSucceeds(archive.commit());
    await assertFails(updateDoc(doc(db, "fleets/f1/vehicles/v1"), { isArchived: false }));
    await assertSucceeds(add(db, "n10"));
    const restore = () => {
      const batch = writeBatch(db);
      batch.update(doc(db, "fleets/f1/vehicles/v1"), { isArchived: false });
      batch.update(doc(db, "fleets/f1"), { vehicleIds: arrayUnion("v1") });
      return batch.commit();
    };
    await assertFails(restore());
    const remove = writeBatch(db);
    remove.delete(doc(db, "fleets/f1/vehicles/n10"));
    remove.update(doc(db, "fleets/f1"), { vehicleIds: arrayRemove("n10") });
    await assertSucceeds(remove.commit());
    await assertSucceeds(restore());
  });

  it("a garage already over the limit keeps working", async () => {
    await fill(15);
    await assertSucceeds(updateDoc(doc(as("mgr"), "fleets/f1"), { name: "Renamed" }));
    await assertSucceeds(updateDoc(doc(as("mgr"), "fleets/f1/vehicles/v1"), { vin: "X" }));
  });

  it("an import adds many at once", async () => {
    await fill(1, { plan: { status: "pilot", vanLimit: 200 } });
    const db = as("mgr");
    const batch = writeBatch(db);
    const ids = Array.from({ length: 150 }, (_, i) => `i${i}`);
    ids.forEach((id) => batch.set(doc(db, `fleets/f1/vehicles/${id}`), { name: id }));
    batch.update(doc(db, "fleets/f1"), { vehicleIds: arrayUnion(...ids) });
    await assertSucceeds(batch.commit());
  });
});

// ---- Storage ----

describe("fleet photo storage", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const storageAs = (uid: string) => env.authenticatedContext(uid).storage();

  it("members upload photos and PDF invoices", async () => {
    await assertSucceeds(uploadBytes(ref(storageAs("tech"), "fleets/f1/vehicles/v1/logs/n1/0.jpg"), jpeg, { contentType: "image/jpeg" }));
    await assertSucceeds(uploadBytes(ref(storageAs("tech"), "fleets/f1/vehicles/v1/logs/n1/inv.pdf"), jpeg, { contentType: "application/pdf" }));
  });

  it("outsiders can't upload", async () => {
    await assertFails(uploadBytes(ref(storageAs("rival"), "fleets/f1/vehicles/v1/logs/n1/0.jpg"), jpeg, { contentType: "image/jpeg" }));
  });

  it("only images and PDFs", async () => {
    await assertFails(uploadBytes(ref(storageAs("tech"), "fleets/f1/vehicles/v1/logs/n1/x.exe"), jpeg, { contentType: "application/octet-stream" }));
  });

  it("only owners and managers delete photos", async () => {
    const path = "fleets/f1/vehicles/v1/logs/n1/0.jpg";
    await uploadBytes(ref(storageAs("tech"), path), jpeg, { contentType: "image/jpeg" });
    await assertFails(deleteObject(ref(storageAs("tech"), path)));
    await assertSucceeds(deleteObject(ref(storageAs("mgr"), path)));
  });
});

describe("old household files", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  it("their owner can delete them; nobody else can", async () => {
    const path = "users/joe/vehicles/truck/receipts/a.jpg";
    const storageAs = (uid: string) => env.authenticatedContext(uid).storage();
    await assertSucceeds(uploadBytes(ref(storageAs("joe"), path), jpeg, { contentType: "image/jpeg" }));
    await assertFails(deleteObject(ref(storageAs("tech"), path)));
    await assertSucceeds(deleteObject(ref(storageAs("joe"), path)));
  });
});
