import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase/firestore";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { nextAfter, serviceLabel, stickerFace, vehicleDue, verdict } from "@/utils/due";
import { jobLogs } from "@/utils/visits";

const NOW = new Date(2026, 11, 27, 12);
beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => void vi.useRealTimers());

const on = (y: number, m: number, d: number) => Timestamp.fromDate(new Date(y, m - 1, d, 12));
const truck = (extra: Partial<Vehicle> = {}): Vehicle => ({
  id: "t", name: "Truck", type: "auto", year: 2020, make: "Ford", model: "F-150", currentMileage: 20000, isActive: true,
  createdAt: on(2026, 1, 1), updatedAt: on(2026, 12, 27),
  serviceIntervals: [
    { id: "oil", name: "Oil Change", type: "composite", mileageInterval: 5000, timeIntervalMonths: 6, targetMaintenanceType: "oil_change" },
  ],
  ...extra,
});
const mower = (): Vehicle =>
  truck({
    id: "m", name: "Mower", type: "mower", currentMileage: 0,
    serviceIntervals: [
      { id: "plugs", name: "Spark Plugs", type: "time", timeIntervalMonths: 36, targetMaintenanceType: "spark_plugs" },
      { id: "oil", name: "Oil Change", type: "seasonal", season: "spring", targetMaintenanceType: "oil_change" },
    ],
  });
const log = (extra: Partial<MaintenanceLog>): MaintenanceLog => ({
  id: "l", maintenanceType: "oil_change", date: on(2026, 11, 1), mileage: 18000, cost: 0, receiptPaths: [], details: {},
  createdAt: on(2026, 11, 1), updatedAt: on(2026, 11, 1), ...extra,
});

describe("the sticker", () => {
  it("gives the odometer to stop at, and the date if that comes first", () => {
    expect(stickerFace(vehicleDue(truck(), [log({})]))).toEqual({ tone: "ok", service: "Oil change", big: "23,000 mi", small: "or May 2027" });
  });

  it("counts down, then counts over", () => {
    expect(stickerFace(vehicleDue(truck(), [log({ mileage: 15030 })]))).toMatchObject({ tone: "due_soon", big: "30 mi left", small: "due at 20,030 mi" });
    expect(stickerFace(vehicleDue(truck(), [log({ mileage: 14000 })]))).toMatchObject({ tone: "overdue", big: "1,000 mi over", small: "was due at 19,000 mi" });
    expect(stickerFace(vehicleDue(truck(), [log({ mileage: 19000, date: on(2026, 6, 26) })]))).toMatchObject({ tone: "overdue", big: "1 day over", small: "was due Dec 26" });
  });

  it("is blank until something's logged", () => {
    expect(stickerFace(vehicleDue(truck(), []))).toMatchObject({ tone: "blank", service: "Oil change", big: "No record" });
    expect(stickerFace(vehicleDue(truck({ type: "other", serviceIntervals: [] }), []))).toMatchObject({ tone: "blank", big: "No schedule" });
  });

  it("puts a mower's spring oil ahead of plugs due in two years", () => {
    const plugs = log({ maintenanceType: "spark_plugs", mileage: 0, date: on(2026, 4, 1) });
    const { items } = vehicleDue(mower(), [plugs]);
    expect(items.map((i) => i.serviceName)).toEqual(["Oil Change", "Spark Plugs"]);
    expect(stickerFace(vehicleDue(mower(), [plugs]))).toMatchObject({ tone: "ok", big: "Spring 2027" });
  });

  it("raises a seasonal job once, when its season comes", () => {
    vi.setSystemTime(new Date(2027, 3, 10));
    const { items } = vehicleDue(mower(), [log({ mileage: 0, date: on(2026, 4, 1) })]);
    expect(items.filter((i) => i.serviceName === "Oil Change").map((i) => i.status)).toEqual(["due_soon"]);
    expect(stickerFace(vehicleDue(mower(), [log({ mileage: 0, date: on(2026, 4, 1) })]))).toMatchObject({ big: "Now", small: "last done Apr 2026" });
  });

  it("looks to next year once this season's is done", () => {
    vi.setSystemTime(new Date(2027, 3, 10));
    expect(stickerFace(vehicleDue(mower(), [log({ mileage: 0, date: on(2027, 4, 1) })]))).toMatchObject({ tone: "ok", big: "Spring 2028" });
  });
});

describe("the verdict", () => {
  const fine = vehicleDueAt("Fine", 18000);
  const late = vehicleDueAt("Late", 14000);
  const soon = vehicleDueAt("Soon", 15030);
  function vehicleDueAt(name: string, mileage: number) {
    return () => vehicleDue(truck({ id: name, name }), [log({ mileage })]);
  }

  it("counts what's pressing and says where to start", () => {
    expect(verdict([fine(), soon(), late()])).toEqual({ headline: "1 overdue, 1 due soon", detail: "Start with Late: oil change, 1,000 mi overdue." });
  });
  it("says so when nothing is, and what's next", () => {
    expect(verdict([fine()])).toEqual({ headline: "Nothing due", detail: "Next up is Fine: oil change, in 3,000 mi." });
  });
  it("doesn't call an empty history fine", () => {
    expect(verdict([vehicleDue(truck(), [])]).headline).toBe("No history yet");
  });
});

describe("after logging", () => {
  const job = (mileage: number, date = NOW) => jobLogs({ services: [{ type: "oil_change" }], date, mileage });
  it("says when the next one is", () => {
    expect(nextAfter(truck(), job(20100))).toBe("Next oil change: 25,100 mi or Jun 2027.");
  });
  it("stays quiet when there's nothing true to say", () => {
    expect(nextAfter(truck(), jobLogs({ services: [{ type: "battery" }], date: NOW, mileage: 0 }))).toBe("");
    // An old one, logged late: already due again
    expect(nextAfter(truck(), job(9000, new Date(2024, 0, 1)))).toBe("");
  });
});

it("lower-cases service names without breaking acronyms", () => {
  expect(["Oil Change", "Engine Air Filter", "CVT Belt", "Check DEF Fluid"].map(serviceLabel)).toEqual(["Oil change", "Engine air filter", "CVT belt", "Check DEF fluid"]);
});

it("doesn't say all's well while something can't run", () => {
  const truck = {
    id: "t", name: "Truck", type: "auto", year: 2020, make: "Ford", model: "Ranger", currentMileage: 100, isActive: true, serviceIntervals: [],
    status: "down", statusNote: "Dead battery", createdAt: Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date()),
  } as unknown as Vehicle;
  expect(verdict([vehicleDue(truck, [])])).toEqual({ headline: "1 off the road", detail: "Truck: Dead battery. Nothing else is due." });
});
