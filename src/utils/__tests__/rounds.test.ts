import { afterEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase/firestore";
import type { ServiceInterval, Vehicle } from "@/types/firestore";
import type { MaintenanceLog, MaintenanceType } from "@/types/maintenance";
import { expectedDate, stickerFace, vehicleDue } from "@/utils/due";

// Jobs that come round by season or by month, read off the sticker day by day.

afterEach(() => void vi.useRealTimers());

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const make = (interval: Partial<ServiceInterval>, extra: Partial<Vehicle> = {}): Vehicle => ({
  id: "v", name: "Mower", type: "mower", year: 2020, make: "Toro", model: "X", currentMileage: 0, isActive: true,
  createdAt: Timestamp.fromDate(day(2025, 1, 1)), updatedAt: Timestamp.fromDate(day(2025, 1, 1)),
  serviceIntervals: [{ id: "s", name: "Oil Change", targetMaintenanceType: "oil_change", ...interval } as ServiceInterval],
  ...extra,
});
const done = (type: MaintenanceType, date: Date, mileage = 0): MaintenanceLog[] => {
  const ts = Timestamp.fromDate(date);
  return [{ id: "l", maintenanceType: type, date: ts, mileage, cost: 0, receiptPaths: [], details: {}, createdAt: ts, updatedAt: ts }];
};
const at = (now: Date, vehicle: Vehicle, logs: MaintenanceLog[] = []) => {
  vi.useFakeTimers({ now });
  return stickerFace(vehicleDue(vehicle, logs, now)).big;
};
/** Every different thing the sticker says over a stretch, with the day it starts saying it. */
const changes = (from: Date, days: number, vehicle: Vehicle, logs: MaintenanceLog[] = []) => {
  const seen: string[] = [];
  let last = "";
  for (let i = 0; i < days; i++) {
    const now = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
    const says = at(now, vehicle, logs);
    if (says !== last) seen.push(`${now.getMonth() + 1}/${now.getDate()} ${says}`);
    last = says;
  }
  return seen;
};
const spring = make({ type: "seasonal", season: "spring" });
const winter = make({ type: "seasonal", season: "winter" });
const june = make({ type: "month", specificMonth: 5, name: "Registration", targetMaintenanceType: "inspection" });

describe("seasonal jobs", () => {
  it("doesn't change its mind about one done last fall", () => {
    expect(changes(day(2026, 10, 11), 300, spring, done("oil_change", day(2026, 10, 10)))).toEqual([
      "10/11 Spring 2027", "4/10 Now", "6/1 Spring 2028",
    ]);
  });

  it("counts one done late in winter for the spring after it", () => {
    expect(changes(day(2026, 12, 28), 200, spring, done("oil_change", day(2026, 12, 27)))).toEqual(["12/28 Spring 2028"]);
  });

  it("is due in season on a vehicle just added with no history", () => {
    const added = { ...spring, createdAt: Timestamp.fromDate(day(2027, 4, 10)) };
    expect(at(day(2027, 4, 11), added)).toBe("Now");
    expect(at(day(2027, 7, 1), added)).toBe("Spring 2028");
  });

  it("keeps a winter in one piece across New Year", () => {
    expect(changes(day(2027, 1, 6), 400, winter, done("oil_change", day(2027, 1, 5)))).toEqual(["1/6 Winter 2027", "12/1 Now"]);
    expect(changes(day(2026, 12, 6), 400, winter, done("oil_change", day(2026, 12, 5)))).toEqual(["12/6 Winter 2027", "12/1 Now"]);
    // Ready in January: still the winter that began in December
    expect(at(day(2026, 8, 1), winter, done("oil_change", day(2026, 7, 20)))).toBe("Winter 2026");
  });
});

describe("jobs set for one month", () => {
  it("are done once they're done, that month or a little before", () => {
    expect(at(day(2027, 6, 2), june, done("inspection", day(2026, 6, 3)))).toBe("Now");
    expect(at(day(2027, 6, 4), june, done("inspection", day(2027, 6, 3)))).toBe("Jun 2028");
    expect(at(day(2027, 5, 29), june, done("inspection", day(2027, 5, 28)))).toBe("Jun 2028");
  });

  it("stay on the sticker after winterizing", () => {
    const boat = make({ type: "month", specificMonth: 9, name: "Winterize", targetMaintenanceType: "winterize" });
    expect(at(day(2026, 10, 4), boat, done("winterize", day(2026, 10, 3)))).toBe("Oct 2027");
  });
});

it("dates a mileage job even when the vehicle has no yearly miles", () => {
  const now = day(2026, 12, 27);
  vi.useFakeTimers({ now });
  const truck = make({ type: "mileage", mileageInterval: 6000 }, { type: "auto", currentMileage: 61200 });
  const { next } = vehicleDue(truck, done("oil_change", day(2026, 12, 1), 60000), now);
  // 4,800 miles at the default 12,000 a year
  expect(expectedDate(next!, truck, now)?.toDateString()).toBe(new Date(2027, 4, 22).toDateString());
});
