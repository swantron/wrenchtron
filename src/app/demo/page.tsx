"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import type { Vehicle, ServiceInterval } from "@/types/firestore";
import { TimelineView } from "@/components/dashboard/TimelineView";
import { MaintenanceHubOverview } from "@/components/dashboard/MaintenanceHubOverview";
import { calculateActionItems, ActionItem } from "@/utils/maintenance";
import { Timestamp } from "firebase/firestore";
import type { MaintenanceLog, MaintenanceType } from "@/types/maintenance";
import { AppShell } from "@/components/layout/AppShell";
import { DashboardGrid } from "@/components/dashboard/DashboardGrid";
import { VehicleDetailView } from "@/components/vehicles/VehicleDetailView";
import { demoVehicles, demoLogs, demoDate, type DemoVehicle } from "@/data/demoData";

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
  rzr: 50,
};

/** Demo vehicles with their service schedules — shared by the cards, hub, and detail view. */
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

function getDemoActionItems(vehicles: Vehicle[]): ActionItem[] {
  let allItems: ActionItem[] = [];

  vehicles.forEach((vehicle) => {
    const logs = toMaintenanceLogs(vehicle.id!);
    const vehicleItems = calculateActionItems(vehicle, logs);
    allItems = [...allItems, ...vehicleItems];
  });

  const statusRank = { overdue: 0, due_soon: 1, upcoming: 2 };
  allItems.sort((a, b) => {
    if (statusRank[a.status] !== statusRank[b.status]) {
      return statusRank[a.status] - statusRank[b.status];
    }
    const aDays = a.remainingDays ?? 9999;
    const bDays = b.remainingDays ?? 9999;
    return aDays - bDays;
  });

  return allItems;
}

// --- Page ---

function DemoContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get("tab");
  const activeTab = tabParam === "hub" || tabParam === "timeline" ? "hub" : "garage";
  const hubPanel = tabParam === "timeline" ? "timeline" : "overview";
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleTabChange = (tab: "garage" | "hub" | "timeline") => {
    router.push(`/demo?tab=${tab}`, { scroll: false });
  };

  const vehicles = getDemoVehicles();
  const actionItems = getDemoActionItems(vehicles);

  const selectedVehicle = selectedId ? vehicles.find(v => v.id === selectedId) : null;
  const selectedLogs = selectedId ? toMaintenanceLogs(selectedId) : [];

  return (
    <AppShell isDemo={true} demoActiveTab={activeTab === "hub" ? "hub" : "garage"}>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {selectedVehicle ? (
          <VehicleDetailView
            vehicleId={selectedVehicle.id!}
            vehicle={selectedVehicle}
            logs={selectedLogs}
            onBack={() => setSelectedId(null)}
            readOnly
          />
        ) : (
          <>
            <div className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="text-4xl font-black tracking-tight text-gray-900 dark:text-white">
                  {activeTab === "garage" ? "Garage" : "Maintenance Hub"}
                </h1>
                <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">
                  Demo Fleet
                </p>
              </div>
              <Link
                href="/demo/fleet"
                className="inline-flex min-h-11 items-center text-sm font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                Running vans? See what was done to every one of them →
              </Link>
            </div>

            {/* Tabs */}
            <div className="mb-8 flex space-x-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800/50 sm:w-fit">
              <button
                onClick={() => handleTabChange("garage")}
                className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-bold transition-all ${activeTab === "garage"
                  ? "bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white"
                  : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                  }`}
              >
                Garage
              </button>
              <button
                onClick={() => handleTabChange("hub")}
                className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-bold transition-all ${activeTab === "hub"
                  ? "bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white"
                  : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                  }`}
              >
                Hub
              </button>
            </div>

            {activeTab === "garage" && (
              <div className="mt-6">
                <DashboardGrid
                  actionItems={actionItems}
                  vehicles={vehicles}
                  layout="garage"
                  isDemo={true}
                  onVehicleClick={(v) => setSelectedId(v.id || null)}
                />
              </div>
            )}

            {activeTab === "hub" && (
              <>
                <div className="mb-8 flex space-x-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800/50 sm:w-fit">
                  <button
                    onClick={() => handleTabChange("hub")}
                    className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-bold transition-all ${hubPanel === "overview"
                      ? "bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white"
                      : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                      }`}
                  >
                    Overview
                  </button>
                  <button
                    onClick={() => handleTabChange("timeline")}
                    className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-bold transition-all ${hubPanel === "timeline"
                      ? "bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white"
                      : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                      }`}
                  >
                    Timeline
                  </button>
                </div>
                {hubPanel === "overview" ? (
                  <MaintenanceHubOverview actionItems={actionItems} readOnly />
                ) : (
                  <TimelineView items={actionItems} readOnly />
                )}
              </>
            )}

            <div className="mt-16 overflow-hidden rounded-[2rem] bg-gray-900 p-1 shadow-2xl">
              <div className="rounded-[1.8rem] bg-gray-800/50 p-12 text-center border border-white/5">
                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400">
                  <svg
                    className="h-8 w-8"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                </div>
                <h3 className="text-2xl font-black text-white">
                  Track your own vehicles
                </h3>
                <p className="mx-auto mt-4 max-w-sm text-lg font-medium text-gray-400">
                  Sign in to log service with photos and receipts, and see
                  what&apos;s due across everything you own.
                </p>
                <Link
                  href="/login"
                  className="mt-8 inline-block rounded-2xl bg-white px-10 py-4 text-sm font-black uppercase tracking-widest text-gray-900 transition-all hover:bg-gray-100 active:scale-95"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
}

export default function DemoPage() {
  return (
    <Suspense fallback={
      <main className="mx-auto max-w-xl px-6 py-16">
        <h1 className="text-4xl font-black tracking-tight text-gray-900 dark:text-white">
          A maintenance log for the garage
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-gray-600 dark:text-gray-300">
          Oil, tires, and the seasonal jobs, for the truck and the mower. The overdue work comes first.
          The sample garage loads here. Start your own with no call.
        </p>
      </main>
    }>
      <DemoContent />
    </Suspense>
  );
}
