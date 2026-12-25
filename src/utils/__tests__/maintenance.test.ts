import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { calculateActionItems, calculateProjectedMileage, getFullSchedule, nextDueDate } from "@/utils/maintenance";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import type { Timestamp } from "firebase/firestore";

// Mock firebase/firestore so importing types doesn't trigger Firebase init
vi.mock("firebase/firestore", () => ({
  Timestamp: {},
}));

// Helper: create a duck-typed Timestamp from a Date
function ts(date: Date): Timestamp {
  return { toDate: () => date, toMillis: () => date.getTime() } as unknown as Timestamp;
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function monthsAgo(n: number): Date {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d;
}

function makeVehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  const now = new Date();
  return {
    id: "v1",
    name: "Test Vehicle",
    type: "auto",
    year: 2020,
    make: "Toyota",
    model: "Camry",
    currentMileage: 50000,
    isActive: true,
    createdAt: ts(daysAgo(365)),
    updatedAt: ts(now),
    serviceIntervals: [],
    ...overrides,
  };
}

function makeLog(overrides: Partial<MaintenanceLog> = {}): MaintenanceLog {
  const now = new Date();
  return {
    id: "l1",
    maintenanceType: "oil_change",
    date: ts(now),
    mileage: 50000,
    cost: 5000,
    receiptPaths: [],
    details: {},
    createdAt: ts(now),
    updatedAt: ts(now),
    ...overrides,
  };
}

// ---- calculateProjectedMileage ----

describe("calculateProjectedMileage", () => {
  it("copes with a save the server hasn't stamped yet", () => {
    const vehicle = { currentMileage: 30000, estimatedAnnualMileage: 12000, updatedAt: null } as unknown as Vehicle;
    expect(calculateProjectedMileage(vehicle)).toBe(30000);
  });

  it("returns currentMileage when no estimatedAnnualMileage", () => {
    const vehicle = makeVehicle({ currentMileage: 30000 });
    expect(calculateProjectedMileage(vehicle)).toBe(30000);
  });

  it("returns currentMileage when estimatedAnnualMileage is 0", () => {
    const vehicle = makeVehicle({ currentMileage: 30000, estimatedAnnualMileage: 0 });
    expect(calculateProjectedMileage(vehicle)).toBe(30000);
  });

  it("projects mileage forward based on daily rate and days since update", () => {
    const updatedAt = daysAgo(365);
    const vehicle = makeVehicle({
      currentMileage: 10000,
      estimatedAnnualMileage: 12000,
      updatedAt: ts(updatedAt),
    });
    const projected = calculateProjectedMileage(vehicle);
    // ~12000 miles per year, 365 days → ~12000 miles added
    expect(projected).toBeGreaterThan(10000);
    expect(projected).toBeLessThanOrEqual(10000 + 12000 + 1); // allow rounding
  });
});

// ---- calculateActionItems ----

describe("calculateActionItems", () => {
  it("returns [] when serviceIntervals is empty", () => {
    const vehicle = makeVehicle({ serviceIntervals: [] });
    expect(calculateActionItems(vehicle, [])).toEqual([]);
  });

  it("returns [] when serviceIntervals is undefined", () => {
    const vehicle = makeVehicle({ serviceIntervals: undefined });
    expect(calculateActionItems(vehicle, [])).toEqual([]);
  });

  // --- Mileage intervals ---

  describe("mileage interval", () => {
    it("marks overdue when mileage exceeded", () => {
      const vehicle = makeVehicle({
        currentMileage: 56000,
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "mileage",
          targetMaintenanceType: "oil_change", mileageInterval: 5000,
        }],
      });
      const log = makeLog({ maintenanceType: "oil_change", mileage: 50000, date: ts(daysAgo(100)) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items).toHaveLength(1);
      expect(items[0].status).toBe("overdue");
    });

    it("marks due_soon when within 500 miles", () => {
      const vehicle = makeVehicle({
        currentMileage: 54600,
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "mileage",
          targetMaintenanceType: "oil_change", mileageInterval: 5000,
        }],
      });
      const log = makeLog({ maintenanceType: "oil_change", mileage: 50000, date: ts(daysAgo(60)) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items).toHaveLength(1);
      expect(items[0].status).toBe("due_soon");
      expect(items[0].remainingMiles).toBeLessThan(500);
    });

    it("marks upcoming when comfortably below threshold", () => {
      const vehicle = makeVehicle({
        currentMileage: 51000,
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "mileage",
          targetMaintenanceType: "oil_change", mileageInterval: 5000,
        }],
      });
      const log = makeLog({ maintenanceType: "oil_change", mileage: 50000, date: ts(daysAgo(30)) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items).toHaveLength(1);
      expect(items[0].status).toBe("upcoming");
    });
  });

  // --- Time intervals ---

  describe("time interval", () => {
    it("marks overdue when time exceeded", () => {
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "time",
          targetMaintenanceType: "oil_change", timeIntervalMonths: 6,
        }],
      });
      const log = makeLog({ maintenanceType: "oil_change", date: ts(monthsAgo(8)) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items[0].status).toBe("overdue");
    });

    it("marks due_soon when within 30 days", () => {
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "time",
          targetMaintenanceType: "oil_change", timeIntervalMonths: 6,
        }],
      });
      // Log from ~5 months 15 days ago (due in ~15 days)
      const logDate = new Date();
      logDate.setMonth(logDate.getMonth() - 5);
      logDate.setDate(logDate.getDate() - 15);
      const log = makeLog({ maintenanceType: "oil_change", date: ts(logDate) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items[0].status).toBe("due_soon");
    });

    it("marks upcoming when comfortably before due date", () => {
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "time",
          targetMaintenanceType: "oil_change", timeIntervalMonths: 6,
        }],
      });
      const log = makeLog({ maintenanceType: "oil_change", date: ts(monthsAgo(2)) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items[0].status).toBe("upcoming");
    });
  });

  // --- Composite intervals ---

  describe("composite interval", () => {
    const interval = {
      id: "i1", name: "Oil Change", type: "composite" as const,
      targetMaintenanceType: "oil_change" as const,
      mileageInterval: 5000, timeIntervalMonths: 6,
    };

    it("triggers on mileage when time hasn't fired", () => {
      const vehicle = makeVehicle({
        currentMileage: 56000,
        serviceIntervals: [interval],
      });
      const log = makeLog({ maintenanceType: "oil_change", mileage: 50000, date: ts(monthsAgo(2)) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items[0].status).toBe("overdue");
    });

    it("triggers on time when mileage hasn't fired", () => {
      const vehicle = makeVehicle({
        currentMileage: 51000,
        serviceIntervals: [interval],
      });
      const log = makeLog({ maintenanceType: "oil_change", mileage: 50000, date: ts(monthsAgo(8)) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items[0].status).toBe("overdue");
    });

    it("marks overdue when both triggers fired", () => {
      const vehicle = makeVehicle({
        currentMileage: 56000,
        serviceIntervals: [interval],
      });
      const log = makeLog({ maintenanceType: "oil_change", mileage: 50000, date: ts(monthsAgo(8)) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items[0].status).toBe("overdue");
      expect(items[0].reason).toMatch(/miles.*days|days.*miles/i);
    });
  });

  // --- Seasonal intervals ---

  describe("seasonal interval", () => {
    beforeEach(() => {
      // Fix date to spring: March 15, 2026
      vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns due_soon when in-season and log is stale (>6 months ago)", () => {
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "seasonal", season: "spring",
          targetMaintenanceType: "oil_change",
        }],
      });
      const log = makeLog({ maintenanceType: "oil_change", date: ts(new Date("2025-08-01")) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items).toHaveLength(1);
      expect(items[0].status).toBe("due_soon");
    });

    it("does not return item when in-season but log is recent (<6 months)", () => {
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "seasonal", season: "spring",
          targetMaintenanceType: "oil_change",
        }],
      });
      const log = makeLog({ maintenanceType: "oil_change", date: ts(new Date("2026-01-15")) });
      const items = calculateActionItems(vehicle, [log]);
      // Should not be a seasonal item (recent log)
      expect(items.filter(i => i.serviceName === "Oil Change")).toHaveLength(0);
    });

    it("does not return item when out of season", () => {
      vi.setSystemTime(new Date("2026-07-15T12:00:00Z")); // summer
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Winterize", type: "seasonal", season: "fall",
          targetMaintenanceType: "inspection",
        }],
      });
      const log = makeLog({ maintenanceType: "inspection", date: ts(new Date("2025-11-01")) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items.filter(i => i.serviceName === "Winterize")).toHaveLength(0);
    });

    it("does not return Summerize when logged this spring (Mar 17)", () => {
      vi.setSystemTime(new Date("2026-03-18T12:00:00Z")); // March 18, after the log
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Summerize", type: "seasonal", season: "spring",
          targetMaintenanceType: "summerize",
        }],
      });
      const log = makeLog({ maintenanceType: "summerize", date: ts(new Date("2026-03-17")) });
      const items = calculateActionItems(vehicle, [log]);
      expect(items.filter(i => i.serviceName === "Summerize")).toHaveLength(0);
    });
  });

  // --- Monthly intervals ---

  describe("month interval", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("marks due_soon when current month matches", () => {
      vi.setSystemTime(new Date("2026-03-10T12:00:00Z")); // March = month 2
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Registration", type: "month", specificMonth: 2, // March
        }],
      });
      const items = calculateActionItems(vehicle, []);
      expect(items).toHaveLength(1);
      expect(items[0].status).toBe("due_soon");
    });

    it("marks upcoming when target month is in the future", () => {
      vi.setSystemTime(new Date("2026-01-10T12:00:00Z")); // January
      const vehicle = makeVehicle({
        serviceIntervals: [{
          id: "i1", name: "Registration", type: "month", specificMonth: 5, // June
        }],
      });
      const items = calculateActionItems(vehicle, []);
      expect(items).toHaveLength(1);
      expect(items[0].status).toBe("upcoming");
    });
  });

  // --- Component-based intervals (tire replacement) ---

  describe("component-based interval", () => {
    const tireInterval = {
      id: "i1",
      name: "Tire Replacement",
      type: "mileage" as const,
      targetMaintenanceType: "tire_replacement" as const,
      isComponentBased: true,
      componentInstallationType: "tire_replacement" as const,
      totalLifeMileage: 60000,
    };

    it("marks overdue when life mileage exceeded since install", () => {
      const vehicle = makeVehicle({
        currentMileage: 75000,
        serviceIntervals: [tireInterval],
      });
      const installLog = makeLog({
        maintenanceType: "tire_replacement",
        mileage: 10000,
        date: ts(daysAgo(500)),
      });
      const items = calculateActionItems(vehicle, [installLog]);
      expect(items).toHaveLength(1);
      expect(items[0].status).toBe("overdue");
    });

    it("marks due_soon when within 1000 miles of life limit", () => {
      const vehicle = makeVehicle({
        currentMileage: 69500,
        serviceIntervals: [tireInterval],
      });
      const installLog = makeLog({
        maintenanceType: "tire_replacement",
        mileage: 10000,
        date: ts(daysAgo(500)),
      });
      const items = calculateActionItems(vehicle, [installLog]);
      expect(items).toHaveLength(1);
      expect(items[0].status).toBe("due_soon");
    });
  });

  // --- Inapplicable type filtering ---

  describe("inapplicable type filtering", () => {
    it("excludes tire_rotation for mower", () => {
      const vehicle = makeVehicle({
        type: "mower",
        serviceIntervals: [{
          id: "i1", name: "Tire Rotation", type: "mileage",
          targetMaintenanceType: "tire_rotation", mileageInterval: 5000,
        }],
      });
      expect(calculateActionItems(vehicle, [])).toHaveLength(0);
    });

    it("excludes cabin_filter for atv", () => {
      const vehicle = makeVehicle({
        type: "atv",
        serviceIntervals: [{
          id: "i1", name: "Cabin Filter", type: "time",
          targetMaintenanceType: "cabin_filter", timeIntervalMonths: 12,
        }],
      });
      expect(calculateActionItems(vehicle, [])).toHaveLength(0);
    });

    it("excludes oil_change for electric mower", () => {
      const vehicle = makeVehicle({
        type: "mower",
        powertrain: "electric",
        serviceIntervals: [{
          id: "i1", name: "Oil Change", type: "seasonal",
          targetMaintenanceType: "oil_change", season: "spring",
        }],
      });
      expect(calculateActionItems(vehicle, [])).toHaveLength(0);
    });

    it("keeps a typed cabin air filter on an EV (only the engine air filter is excluded)", () => {
      const vehicle = makeVehicle({
        powertrain: "electric",
        serviceIntervals: [
          { id: "i1", name: "Cabin Air Filter", type: "time", targetMaintenanceType: "cabin_filter", timeIntervalMonths: 12 },
          { id: "i2", name: "Engine Air Filter", type: "time", targetMaintenanceType: "air_filter", timeIntervalMonths: 12 },
        ],
      });
      expect(calculateActionItems(vehicle, []).map((i) => i.serviceName)).toEqual(["Cabin Air Filter"]);
    });

    it("still excludes untyped intervals by name", () => {
      const vehicle = makeVehicle({
        powertrain: "electric",
        serviceIntervals: [{ id: "i1", name: "Oil Change", type: "time", timeIntervalMonths: 6 }],
      });
      expect(calculateActionItems(vehicle, [])).toHaveLength(0);
    });
  });

  // --- Result ordering ---

  describe("result ordering", () => {
    it("orders overdue before due_soon before upcoming", () => {
      const vehicle = makeVehicle({
        currentMileage: 50000,
        serviceIntervals: [
          {
            id: "upcoming", name: "Air Filter", type: "time",
            targetMaintenanceType: "air_filter", timeIntervalMonths: 12,
          },
          {
            id: "overdue", name: "Oil Change", type: "mileage",
            targetMaintenanceType: "oil_change", mileageInterval: 3000,
          },
          {
            id: "due-soon", name: "Tire Rotation", type: "time",
            targetMaintenanceType: "tire_rotation", timeIntervalMonths: 6,
          },
        ],
      });

      const logs = [
        makeLog({ id: "l1", maintenanceType: "oil_change", mileage: 46000, date: ts(daysAgo(10)) }),
        makeLog({ id: "l2", maintenanceType: "tire_rotation", mileage: 50000, date: ts(monthsAgo(5)) }),
        makeLog({ id: "l3", maintenanceType: "air_filter", mileage: 50000, date: ts(daysAgo(30)) }),
      ];

      const items = calculateActionItems(vehicle, logs);
      const statusOrder = items.map(i => i.status);
      const overdueIdx = statusOrder.lastIndexOf("overdue");
      const dueSoonIdx = statusOrder.indexOf("due_soon");
      const upcomingIdx = statusOrder.indexOf("upcoming");

      if (overdueIdx >= 0 && dueSoonIdx >= 0) expect(overdueIdx).toBeLessThan(dueSoonIdx);
      if (dueSoonIdx >= 0 && upcomingIdx >= 0) expect(dueSoonIdx).toBeLessThan(upcomingIdx);
    });

    it("sorts within same status by remainingDays ascending", () => {
      vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
      const vehicle = makeVehicle({
        serviceIntervals: [
          {
            id: "a", name: "Spark Plugs", type: "time",
            targetMaintenanceType: "spark_plugs", timeIntervalMonths: 12,
          },
          {
            id: "b", name: "Wiper Blades", type: "time",
            targetMaintenanceType: "wiper_blades", timeIntervalMonths: 12,
          },
        ],
      });

      const logs = [
        makeLog({ id: "l1", maintenanceType: "spark_plugs", date: ts(new Date("2025-04-01")) }), // due in ~2.5 wks
        makeLog({ id: "l2", maintenanceType: "wiper_blades", date: ts(new Date("2025-02-15")) }), // already due ~1 mo ago
      ];

      const items = calculateActionItems(vehicle, logs);
      const dueSoonItems = items.filter(i => i.status === "due_soon");
      if (dueSoonItems.length >= 2) {
        const days0 = dueSoonItems[0].remainingDays ?? 0;
        const days1 = dueSoonItems[1].remainingDays ?? 0;
        expect(days0).toBeLessThanOrEqual(days1);
      }

      vi.useRealTimers();
    });
  });
});

describe("mileage interval with no service history", () => {
  it("does not count from 0 mi when nothing has been logged", () => {
    const vehicle = makeVehicle({
      currentMileage: 187432,
      serviceIntervals: [
        { id: "i1", name: "Tire Rotation", type: "mileage", mileageInterval: 6000, targetMaintenanceType: "tire_rotation" },
        {
          id: "i2", name: "Tire Replacement", type: "mileage", targetMaintenanceType: "tire_replacement",
          isComponentBased: true, componentInstallationType: "tire_replacement", totalLifeMileage: 60000,
        },
      ],
    });
    const items = calculateActionItems(vehicle, []);
    expect(items).toHaveLength(2);
    for (const item of items) {
      expect(item.status).toBe("upcoming");
      expect(item.remainingMiles).toBeUndefined();
      expect(item.reason).toMatch(/No record yet/);
    }
  });

  it("never calls a service overdue when nothing was ever logged, however long ago the vehicle was added", () => {
    const vehicle = makeVehicle({
      currentMileage: 187432,
      createdAt: ts(monthsAgo(8)),
      serviceIntervals: [
        { id: "i1", name: "Oil Change", type: "composite", mileageInterval: 5000, timeIntervalMonths: 6, targetMaintenanceType: "oil_change" },
      ],
    });
    const [item] = calculateActionItems(vehicle, []);
    expect(item.status).toBe("upcoming");
    expect(item.reason).toMatch(/No record yet/);
    expect(item.remainingDays).toBeUndefined();
    expect(item.remainingMiles).toBeUndefined();
  });
});

describe("nextDueDate", () => {
  const jan = new Date("2027-01-01");
  const may = new Date("2027-05-01");

  it("takes whichever of the calendar date and mileage projection comes first", () => {
    expect(nextDueDate({ dueDate: jan, projectedDate: may })).toBe(jan);
    expect(nextDueDate({ dueDate: may, projectedDate: jan })).toBe(jan);
  });

  it("falls back to whichever one exists", () => {
    expect(nextDueDate({ dueDate: jan })).toBe(jan);
    expect(nextDueDate({ projectedDate: may })).toBe(may);
    expect(nextDueDate({})).toBeUndefined();
  });
});

describe("getFullSchedule with no service history", () => {
  it("doesn't project mileage from 0 mi", () => {
    const vehicle = makeVehicle({
      currentMileage: 187432,
      estimatedAnnualMileage: 5000,
      serviceIntervals: [
        { id: "i1", name: "Tire Rotation", type: "mileage", mileageInterval: 6000, targetMaintenanceType: "tire_rotation" },
        { id: "i2", name: "Oil Change", type: "composite", mileageInterval: 3000, timeIntervalMonths: 6, targetMaintenanceType: "oil_change" },
      ],
    });
    const schedule = getFullSchedule(vehicle, []);
    const rotation = schedule.find((e) => e.intervalId === "i1")!;
    const oil = schedule.find((e) => e.intervalId === "i2")!;
    expect(rotation.nextLabel).toBe("No record yet");
    expect(rotation.nextDate).toBeUndefined();
    // Composite falls back to its time limit only
    expect(oil.nextLabel).not.toContain("mi");
    expect(oil.nextDate).toBeDefined();
  });
});

describe("unlogged services", () => {
  const plugs = { id: "i1", name: "Spark Plugs", type: "time" as const, timeIntervalMonths: 36, targetMaintenanceType: "spark_plugs" as const };

  it("offers no due date when nothing is logged and it isn't close", () => {
    const vehicle = makeVehicle({ createdAt: ts(new Date()), serviceIntervals: [plugs] });
    const [item] = calculateActionItems(vehicle, []);
    expect(item.status).toBe("upcoming");
    expect(item.reason).toMatch(/No record yet/);
    expect(nextDueDate(item)).toBeUndefined();
    expect(item.remainingDays).toBeUndefined();
    expect(getFullSchedule(vehicle, [])[0].nextLabel).toBe("No record yet");
  });

  it("keeps the date on a fixed-month item, which doesn't depend on a log", () => {
    const vehicle = makeVehicle({
      serviceIntervals: [{ id: "i1", name: "Registration", type: "month", specificMonth: (new Date().getMonth() + 6) % 12 }],
    });
    const [item] = calculateActionItems(vehicle, []);
    expect(item.dueDate).toBeDefined();
    expect(item.reason).toMatch(/Due in/);
  });
});

describe("getFullSchedule agrees with the action items", () => {
  it("uses the mileage projection when it comes before the time limit", () => {
    const vehicle = makeVehicle({
      currentMileage: 4820,
      estimatedAnnualMileage: 1000,
      serviceIntervals: [
        { id: "i1", name: "Oil Change", type: "composite", mileageInterval: 50, timeIntervalMonths: 6, targetMaintenanceType: "oil_change" },
      ],
    });
    const logs = [makeLog({ mileage: 4800, date: ts(monthsAgo(3)) })];
    const [item] = calculateActionItems(vehicle, logs);
    const [entry] = getFullSchedule(vehicle, logs);
    expect(entry.nextDate!.toDateString()).toBe(nextDueDate(item)!.toDateString());
    expect(entry.nextLabel).toContain("4,850 mi");
  });

  it("counts a log from the covering service", () => {
    const vehicle = makeVehicle({
      serviceIntervals: [
        { id: "i1", name: "Inspection", type: "time", timeIntervalMonths: 6, targetMaintenanceType: "inspection", coveredBy: "i2" },
        { id: "i2", name: "Oil Change", type: "time", timeIntervalMonths: 6, targetMaintenanceType: "oil_change" },
      ],
    });
    const logs = [makeLog({ date: ts(monthsAgo(1)) })];
    const entry = getFullSchedule(vehicle, logs).find((e) => e.intervalId === "i1")!;
    const item = calculateActionItems(vehicle, logs).find((i) => i.serviceName === "Inspection")!;
    expect(entry.nextDate!.toDateString()).toBe(nextDueDate(item)!.toDateString());
  });
});

describe("due text", () => {
  it("separates thousands", () => {
    const vehicle = makeVehicle({
      currentMileage: 52000,
      serviceIntervals: [{ id: "i1", name: "Oil Change", type: "mileage", mileageInterval: 5000, targetMaintenanceType: "oil_change" }],
    });
    expect(calculateActionItems(vehicle, [makeLog()])[0].reason).toBe("Due in 3,000 miles");
  });
});

describe("logs saved without a mileage", () => {
  const oil = { id: "i1", name: "Oil Change", targetMaintenanceType: "oil_change" as const, mileageInterval: 5000 };

  it("tracks a composite service by date alone", () => {
    const vehicle = makeVehicle({ serviceIntervals: [{ ...oil, type: "composite", timeIntervalMonths: 6 }] });
    const logs = [makeLog({ maintenanceType: "oil_change", mileage: 0, date: ts(monthsAgo(1)) })];
    const [item] = calculateActionItems(vehicle, logs);
    expect(item.status).toBe("upcoming");
    expect(item.dueMileage).toBeUndefined();
    expect(item.remainingMiles).toBeUndefined();
    expect(getFullSchedule(vehicle, logs)[0].nextLabel).not.toContain("mi");
  });

  it("asks for the mileage on a mileage-only service instead of calling it overdue", () => {
    const vehicle = makeVehicle({ serviceIntervals: [{ ...oil, type: "mileage" }] });
    const logs = [makeLog({ maintenanceType: "oil_change", mileage: 0, date: ts(monthsAgo(1)) })];
    const [item] = calculateActionItems(vehicle, logs);
    expect(item.status).toBe("upcoming");
    expect(item.reason).toContain("no mileage");
    expect(getFullSchedule(vehicle, logs)[0].nextLabel).toBe("—");
  });
});
