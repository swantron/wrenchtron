import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase/firestore";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { byUrgency, logHref, vehicleDue } from "@/utils/due";
import { roomLeft, vehicleLimit } from "@/utils/plan";
import { serviceOptions } from "@/utils/services";
import { summarizeLogs } from "@/utils/summary";
import { groupVisits, visitTitle } from "@/utils/visits";

const daysAgo = (days: number) => Timestamp.fromMillis(Date.now() - days * 86400_000);
const carb = { id: "i1", name: "Carb Kit", type: "time" as const, timeIntervalMonths: 12 };

function vehicle(extra: Partial<Vehicle> = {}): Vehicle {
  return {
    id: "v", name: "Van 1", type: "auto", year: 2020, make: "Ford", model: "Transit", currentMileage: 20000, isActive: true,
    createdAt: daysAgo(0), updatedAt: daysAgo(0),
    serviceIntervals: [
      { id: "oil", name: "Oil Change", type: "mileage", mileageInterval: 5000, targetMaintenanceType: "oil_change" },
      carb,
    ],
    ...extra,
  };
}
function log(extra: Partial<MaintenanceLog>): MaintenanceLog {
  return {
    id: "l", maintenanceType: "oil_change", date: daysAgo(30), mileage: 14000, cost: 0, receiptPaths: [], details: {},
    createdAt: daysAgo(30), updatedAt: daysAgo(30), ...extra,
  };
}

describe("what's due", () => {
  it("comes out the same from the summary as from the whole history", () => {
    const logs = [log({}), log({ id: "c", maintenanceType: "other", title: "Carb Kit", date: daysAgo(400) })];
    const v = vehicle();
    const { serviceSummary, intervalSummary } = summarizeLogs(logs, v.serviceIntervals);
    const strip = (d: ReturnType<typeof vehicleDue>) => d.items.map((i) => [i.serviceName, i.status, i.remainingMiles, i.remainingDays]);
    expect(strip(vehicleDue({ ...v, serviceSummary, intervalSummary }))).toEqual(strip(vehicleDue(v, logs)));
    expect(vehicleDue(v, logs).items.map((i) => i.status)).toEqual(["overdue", "overdue"]);
  });

  it("puts what can't run first, then what's overdue", () => {
    const fine = vehicleDue(vehicle({ id: "a" }), [log({ mileage: 19900 })]);
    const overdue = vehicleDue(vehicle({ id: "b" }), [log({})]);
    const down = vehicleDue(vehicle({ id: "c", status: "down" }), [log({ mileage: 19900 })]);
    expect([fine, overdue, down].sort(byUrgency).map((d) => d.vehicle.id)).toEqual(["c", "b", "a"]);
  });

  it("links to the log form with the service picked, by name when it has no type", () => {
    const items = vehicleDue(vehicle(), []).items;
    expect(items.map((i) => logHref(i)).sort()).toEqual([
      "/maintenance/new?vehicleId=v&service=Carb+Kit",
      "/maintenance/new?vehicleId=v&type=oil_change",
    ]);
  });
});

describe("the log form's services", () => {
  it("offers what's on the schedule, named services included, and hides what can't apply", () => {
    const { main, more } = serviceOptions(vehicle());
    expect(main.find((o) => o.key === "named:Carb Kit")).toMatchObject({ type: "other", title: "Carb Kit" });
    expect([...main, ...more].some((o) => o.type === "blade_sharpening")).toBe(false);
    expect(new Set([...main, ...more].map((o) => o.key)).size).toBe(main.length + more.length);
  });
});

describe("visits", () => {
  it("groups services logged together, and leaves older single logs alone", () => {
    const visits = groupVisits([
      log({ id: "a", visitId: "v1", cost: 100 }),
      log({ id: "b", visitId: "v1", maintenanceType: "tire_rotation" }),
      log({ id: "c", date: daysAgo(90) }),
    ]);
    expect(visits.map((v) => [visitTitle(v), v.cost])).toEqual([["Oil Change + Tire Rotation", 100], ["Oil Change", 0]]);
  });
});

describe("plan", () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => String(i));
  it("counts room against the free limit or the plan", () => {
    expect(roomLeft({ vehicleIds: ids(4) })).toBe(6);
    expect(roomLeft({ vehicleIds: ids(12) })).toBe(0);
    expect(vehicleLimit({ plan: { status: "active", vanLimit: 80 } as never })).toBe(80);
    expect(vehicleLimit({ plan: { status: "lapsed", vanLimit: 80 } as never })).toBe(10);
  });
});
