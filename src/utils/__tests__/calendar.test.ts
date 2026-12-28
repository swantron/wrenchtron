import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase/firestore";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { calendarFile } from "@/utils/calendar";
import { vehicleDue } from "@/utils/due";

const NOW = new Date(2026, 11, 27, 12);
beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => void vi.useRealTimers());

const on = (y: number, m: number, d: number) => Timestamp.fromDate(new Date(y, m - 1, d, 12));
const vehicle = (extra: Partial<Vehicle> = {}): Vehicle => ({
  id: "v", name: "Truck", type: "auto", year: 2020, make: "Ford", model: "F-150", currentMileage: 20000, estimatedAnnualMileage: 3650,
  isActive: true, createdAt: on(2026, 1, 1), updatedAt: Timestamp.fromDate(NOW),
  serviceIntervals: [{ id: "oil", name: "Oil Change", type: "mileage", mileageInterval: 5000, targetMaintenanceType: "oil_change" }],
  ...extra,
});
const oil = (mileage: number): MaintenanceLog => ({
  id: "l", maintenanceType: "oil_change", date: on(2026, 11, 1), mileage, cost: 0, receiptPaths: [], details: {},
  createdAt: on(2026, 11, 1), updatedAt: on(2026, 11, 1),
});
const file = (v: Vehicle, logs: MaintenanceLog[]) => calendarFile([vehicleDue(v, logs)], NOW, "https://wrenchtron.com");
/** As a calendar reads it: continued lines joined */
const unfold = (text: string) => text.replace(/\r\n /g, "").split("\r\n");

describe("calendar reminders", () => {
  it("turns miles into a day at the rate it's driven", () => {
    // 1,000 mi left at 10 a day
    const lines = unfold(file(vehicle(), [oil(16000)]).text);
    expect(lines).toContain("DTSTART;VALUE=DATE:20270406");
    expect(lines).toContain("DTEND;VALUE=DATE:20270407");
    expect(lines).toContain("SUMMARY:Truck: oil change");
    expect(lines).toContain("UID:v-oil@wrenchtron.com");
    expect(lines).toContain("DESCRIPTION:21\\,000 mi\\nLog it: https://wrenchtron.com/maintenance/new?vehicleId=v&type=oil_change");
    expect(lines.filter((l) => l.startsWith("TRIGGER"))).toEqual(["TRIGGER:-P7D", "TRIGGER:PT9H"]);
  });

  it("puts overdue work on tomorrow, not in the past", () => {
    expect(unfold(file(vehicle(), [oil(10000)]).text)).toContain("DTSTART;VALUE=DATE:20261228");
  });

  it("puts a seasonal job on the first day of its season", () => {
    const mower = vehicle({ type: "mower", currentMileage: 0, serviceIntervals: [{ id: "s", name: "Oil Change", type: "seasonal", season: "spring", targetMaintenanceType: "oil_change" }] });
    expect(unfold(file(mower, []).text)).toContain("DTSTART;VALUE=DATE:20270301");
  });

  it("leaves out what has no date, and what's over a year off", () => {
    expect(file(vehicle(), []).count).toBe(0);
    expect(file(vehicle(), [oil(19900)]).count).toBe(0);
  });

  it("escapes names and folds long lines without breaking characters", () => {
    const { text } = file(vehicle({ name: `Dad's truck; blue, old ${"é".repeat(60)}` }), [oil(16000)]);
    expect(unfold(text)).toContain(`SUMMARY:Dad's truck\\; blue\\, old ${"é".repeat(60)}: oil change`);
    expect(text.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});
