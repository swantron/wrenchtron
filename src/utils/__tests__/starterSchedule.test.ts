import { describe, expect, it } from "vitest";
import { starterIntervals, withSchedule } from "@/utils/starterSchedule";

describe("starterIntervals", () => {
  it("gives a gas auto an oil change", () => {
    const names = starterIntervals({ type: "auto", powertrain: "gas" }).map((interval) => interval.name);
    expect(names).toContain("Oil Change");
  });

  it("skips oil on an electric auto", () => {
    const names = starterIntervals({ type: "auto", powertrain: "electric" }).map((interval) => interval.name);
    expect(names).not.toContain("Oil Change");
    expect(names).toContain("Tire Rotation");
  });

  it("returns nothing for other", () => {
    expect(starterIntervals({ type: "other" })).toEqual([]);
  });
});

describe("withSchedule", () => {
  it("keeps a saved schedule", () => {
    const saved = [{ id: "mine", name: "Custom", type: "time" as const, timeIntervalMonths: 3 }];
    const vehicle = withSchedule({ type: "auto", serviceIntervals: saved });
    expect(vehicle.serviceIntervals).toBe(saved);
  });

  it("fills an empty mower from the starter", () => {
    const vehicle = withSchedule({
      type: "mower",
      powertrain: "gas",
      serviceIntervals: [] as { id: string; name: string; type: "seasonal" }[],
    });
    expect(vehicle.serviceIntervals?.map((interval) => interval.name)).toContain("Oil Change");
  });
});
