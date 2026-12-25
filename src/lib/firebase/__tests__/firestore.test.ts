import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "firebase/auth";
import { logVisit } from "@/lib/firebase/firestore";
import type { Vehicle } from "@/types/firestore";

const batch = vi.hoisted(() => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn(() => Promise.resolve()) }));

vi.mock("@/lib/firebase/config", () => ({ getFirebaseDb: () => ({}), getFirebaseStorage: () => ({}) }));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<typeof import("firebase/firestore")>()),
  collection: vi.fn(),
  doc: vi.fn(() => ({ id: "log1" })),
  serverTimestamp: vi.fn(),
  writeBatch: () => batch,
}));

const vehicle = { id: "v1", name: "Truck", type: "auto", currentMileage: 50000 } as Vehicle;
const user = { uid: "u1", displayName: "Kayla S." } as User;

async function save(mileage: number, extra: Partial<Parameters<typeof logVisit>[4]> = {}) {
  await logVisit("g1", vehicle, user, "", {
    services: [{ type: "oil_change" }],
    date: new Date(2026, 9, 1, 12),
    mileage,
    cost: 4000,
    shop: "",
    photos: [],
    ...extra,
  });
  return batch.update.mock.calls.at(-1)![1] as Record<string, unknown>;
}

describe("logVisit", () => {
  beforeEach(() => vi.clearAllMocks());

  it("moves the odometer forward", async () => {
    expect((await save(51000)).currentMileage).toBe(51000);
  });

  it("leaves the odometer alone for an older job or no mileage", async () => {
    expect(await save(48000)).not.toHaveProperty("currentMileage");
    expect(await save(0)).not.toHaveProperty("currentMileage");
  });

  it("saves the job and the vehicle's summary together, counting the cost once", async () => {
    const update = await save(51000, { services: [{ type: "oil_change" }, { type: "tire_rotation" }] });
    expect(batch.set.mock.calls.map(([, log]) => log.cost)).toEqual([4000, 0]);
    expect(update).toHaveProperty(["serviceSummary.oil_change"]);
    expect(update).toHaveProperty(["serviceSummary.tire_rotation"]);
    expect(batch.commit).toHaveBeenCalledTimes(1);
  });
});
