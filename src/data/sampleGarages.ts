import { Timestamp } from "firebase/firestore";
import { demoVehicles, demoLogs, demoDate, type DemoVehicle } from "@/data/demoData";
import { generateFleet, type DrawnPhoto, type FleetVan } from "@/data/fleetDemoData";
import type { ServiceInterval, Vehicle } from "@/types/firestore";
import type { GarageSite } from "@/types/garage";
import type { LogPhoto, MaintenanceLog, MaintenanceType } from "@/types/maintenance";
import { summarizeLogs } from "@/utils/summary";

// The two sample garages, in the same shape as real ones, so the demos run on
// the app's own screens.

export interface SampleGarageData {
  name: string;
  sites: GarageSite[];
  vehicles: Vehicle[];
  /** History by vehicle id. */
  logs: Record<string, MaintenanceLog[]>;
}

/** A vehicle carrying the summary its logs add up to, as the app keeps it. */
export function withSummary(vehicle: Vehicle, logs: MaintenanceLog[]): Vehicle {
  const { lastVisit, ...summary } = summarizeLogs(logs, vehicle.serviceIntervals);
  return { ...vehicle, ...summary, lastVisit: lastVisit ?? undefined };
}

// Helper to convert DemoVehicle to formal Vehicle type for the Card component
function toFormalVehicle(dv: DemoVehicle): Vehicle {
  return {
    id: dv.id,
    name: dv.name,
    type: dv.type,
    powertrain: dv.powertrain,
    year: dv.year,
    make: dv.make,
    model: dv.model,
    trim: dv.trim || "",
    engine: dv.engine || "",
    transmission: dv.transmission || "",
    drivetrain: dv.drivetrain || "",
    currentMileage: dv.currentMileage,
    estimatedAnnualMileage: dv.estimatedAnnualMileage,
    photoPath: dv.image,
    isActive: true,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  };
}

function toMaintenanceLogs(vehicleId: string): MaintenanceLog[] {
  return (demoLogs[vehicleId] || []).map((dl) => ({
    id: dl.id,
    maintenanceType: dl.maintenanceType as MaintenanceType,
    date: Timestamp.fromDate(demoDate(dl.date)),
    mileage: dl.mileage,
    cost: dl.cost,
    shop: dl.shop,
    notes: dl.notes,
    details: dl.details,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    receiptPaths: [],
  }));
}

// Per-vehicle oil change intervals (miles)
const vehicleOilIntervals: Record<string, number> = {
  f150: 5000,
  yukon: 3000,
  rzr: 1000,
};

function getDemoVehicles(): Vehicle[] {
  return demoVehicles.map((dv) => {
    const intervals: ServiceInterval[] = [];
    const isElectric = dv.powertrain === "electric";

    if (dv.type === "mower") {
      if (isElectric) {
        intervals.push(
          {
            id: "demo-mower-e-battery",
            name: "Battery Check",
            type: "time",
            timeIntervalMonths: 12,
            targetMaintenanceType: "battery",
            notes: "Check battery health and connections",
          },
          {
            id: "demo-mower-e-blades",
            name: "Blade Sharpening",
            type: "seasonal",
            season: "spring",
            targetMaintenanceType: "blade_sharpening",
            notes: "Sharpen or replace blades",
          },
          {
            id: "demo-mower-e-inspection",
            name: "Inspection",
            type: "seasonal",
            season: "spring",
            targetMaintenanceType: "inspection",
            notes: "Inspect deck, wheels, and electrical connections",
          }
        );
      } else {
        intervals.push(
          {
            id: "demo-mower-oil",
            name: "Oil Change",
            type: "seasonal",
            season: "spring",
            targetMaintenanceType: "oil_change",
            notes: "Annual oil change before mowing season",
          },
          {
            id: "demo-mower-blades",
            name: "Blade Sharpening",
            type: "seasonal",
            season: "spring",
            targetMaintenanceType: "blade_sharpening",
            notes: "Sharpen or replace blades",
          },
          {
            id: "demo-mower-winter",
            name: "Winterize",
            type: "seasonal",
            season: "fall",
            targetMaintenanceType: "winterize",
            notes: "Stabilize fuel, remove battery",
          }
        );
      }
    } else if (dv.type === "snowblower") {
      if (isElectric) {
        intervals.push(
          {
            id: "demo-snow-e-battery",
            name: "Battery Check",
            type: "time",
            timeIntervalMonths: 12,
            targetMaintenanceType: "battery",
            notes: "Check battery health and connections",
          },
          {
            id: "demo-snow-e-auger",
            name: "Auger/Belt Check",
            type: "seasonal",
            season: "fall",
            notes: "Check auger, belts, and shear pins",
          },
          {
            id: "demo-snow-e-inspection",
            name: "Inspection",
            type: "seasonal",
            season: "fall",
            targetMaintenanceType: "inspection",
            notes: "Inspect auger, chute, and electrical connections",
          }
        );
      } else {
        intervals.push(
          {
            id: "demo-snow-oil",
            name: "Oil Change",
            type: "seasonal",
            season: "fall",
            targetMaintenanceType: "oil_change",
            notes: "Annual oil change before winter",
          },
          {
            id: "demo-snow-auger",
            name: "Auger/Belt Check",
            type: "seasonal",
            season: "fall",
            targetMaintenanceType: "inspection",
            notes: "Check auger, belts, and shear pins",
          },
          {
            id: "demo-snow-summer",
            name: "Summerize",
            type: "seasonal",
            season: "spring",
            targetMaintenanceType: "summerize",
            notes: "Stabilize fuel, drain carb",
          }
        );
      }
    } else {
      intervals.push(
        {
          id: "demo-oil",
          name: "Oil Change",
          type: "composite",
          targetMaintenanceType: "oil_change",
          mileageInterval: vehicleOilIntervals[dv.id] ?? 5000,
          timeIntervalMonths: 6,
          notes: "Regular oil change",
        },
        {
          id: "demo-tire",
          name: "Tire Rotation",
          type: "mileage",
          targetMaintenanceType: "tire_rotation",
          mileageInterval: 6000,
          isOptional: true,
          notes: "Rotate tires",
        },
        {
          id: "demo-tire-replace",
          name: "Tire Replacement",
          type: "mileage",
          targetMaintenanceType: "tire_replacement",
          isComponentBased: true,
          componentInstallationType: "tire_replacement",
          totalLifeMileage: 60000,
          notes: "Full set of tires",
        },
        {
          id: "demo-air-filter",
          name: "Engine Air Filter",
          type: "mileage",
          targetMaintenanceType: "air_filter",
          mileageInterval: 30000,
          notes: "Replace engine air filter",
        }
      );
    }

    if ((dv.type === "mower" || dv.type === "snowblower") && !isElectric) {
      intervals.push({
        id: `demo-${dv.id}-plugs`,
        name: "Spark Plugs",
        type: "time",
        targetMaintenanceType: "spark_plugs",
        timeIntervalMonths: 36,
        notes: "Replace spark plugs every 3 years",
      });
    }

    return { ...toFormalVehicle(dv), serviceIntervals: intervals };
  });
}

export function householdSample(): SampleGarageData {
  const logs = Object.fromEntries(demoVehicles.map((v) => [v.id, toMaintenanceLogs(v.id)]));
  return {
    name: "The Smith garage",
    sites: [],
    vehicles: getDemoVehicles().map((v) => withSummary(v, logs[v.id!])),
    logs,
  };
}

const siteId = (location: string) => location.toLowerCase();

function vanLogs(van: FleetVan): MaintenanceLog[] {
  const odometerShown = new Set<string>();
  return van.logs.map((log) => {
    // Work done the same day at the same shop was one visit
    const visitId = `${van.id}-${log.date.toDateString()}-${log.shop}`;
    const photos = log.photos.flatMap((photo): (LogPhoto & { drawn: DrawnPhoto })[] => {
      if (photo.kind === "odometer") {
        if (odometerShown.has(visitId)) return [];
        odometerShown.add(visitId);
      }
      return [{ path: photo.id, url: "", kind: photo.kind, caption: photo.caption, drawn: photo }];
    });
    const date = Timestamp.fromDate(log.date);
    return {
      id: log.id,
      visitId,
      maintenanceType: log.maintenanceType,
      ...(log.title ? { title: log.title } : {}),
      date,
      mileage: log.mileage,
      cost: log.cost,
      shop: log.shop,
      ...(log.notes ? { notes: log.notes } : {}),
      details: log.details,
      photos,
      receiptPaths: [],
      loggedBy: { uid: "sample", name: log.tech },
      siteId: siteId(log.location),
      createdAt: date,
      updatedAt: date,
    };
  });
}

export function deliverySample(now: Date): SampleGarageData {
  const vans = generateFleet(now);
  const logs = Object.fromEntries(vans.map((van) => [van.id, vanLogs(van)]));
  return {
    name: "Demo Delivery Co.",
    sites: [...new Set(vans.map((v) => v.location))].map((name) => ({ id: siteId(name), name })),
    vehicles: vans.map((van) =>
      withSummary(
        {
          id: van.id,
          name: van.unit,
          type: "auto",
          powertrain: van.powertrain,
          year: van.year,
          make: van.make,
          model: van.model,
          vin: van.vin,
          licensePlate: van.plate,
          siteId: siteId(van.location),
          status: van.status,
          ...(van.statusNote ? { statusNote: van.statusNote } : {}),
          currentMileage: van.currentMileage,
          estimatedAnnualMileage: van.estimatedAnnualMileage,
          serviceIntervals: van.serviceIntervals,
          isActive: true,
          createdAt: Timestamp.fromDate(van.addedAt),
          updatedAt: Timestamp.fromDate(now),
        },
        logs[van.id]
      )
    ),
    logs,
  };
}
