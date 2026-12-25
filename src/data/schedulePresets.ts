import type { Powertrain, ServiceInterval } from "@/types/firestore";

// Schedules for vehicles that work for a living. The starter schedules in
// src/utils/starterSchedule.ts suit a car at home; these suit stop-and-go
// delivery. A vehicle keeps its own copy, so it can be changed from there.

export interface SchedulePreset {
  id: string;
  name: string;
  intervals: ServiceInterval[];
}

export const GAS_SEVERE: SchedulePreset = {
  id: "gas-severe",
  name: "Gas van — severe duty",
  intervals: [
    {
      id: "fleet-oil",
      name: "Oil Change",
      type: "composite",
      mileageInterval: 7500,
      timeIntervalMonths: 6,
      targetMaintenanceType: "oil_change",
      notes: "Severe-duty schedule (stop-and-go delivery)",
    },
    {
      id: "fleet-tire",
      name: "Tire Rotation",
      type: "mileage",
      mileageInterval: 7500,
      targetMaintenanceType: "tire_rotation",
    },
    {
      id: "fleet-inspection",
      name: "Safety Inspection",
      type: "time",
      timeIntervalMonths: 6,
      targetMaintenanceType: "inspection",
      notes: "Brakes, lights, tires, wipers, doors",
    },
  ],
};

export const ELECTRIC_VAN: SchedulePreset = {
  id: "electric",
  name: "Electric van",
  intervals: [
    {
      id: "fleet-ev-tire",
      name: "Tire Rotation",
      type: "mileage",
      mileageInterval: 7500,
      targetMaintenanceType: "tire_rotation",
    },
    {
      id: "fleet-ev-inspection",
      name: "Safety Inspection",
      type: "time",
      timeIntervalMonths: 6,
      targetMaintenanceType: "inspection",
      notes: "Brakes, lights, tires, wipers, doors",
    },
    {
      id: "fleet-ev-cabin",
      name: "Cabin Air Filter",
      type: "time",
      timeIntervalMonths: 12,
      targetMaintenanceType: "cabin_filter",
    },
  ],
};

export const SCHEDULE_PRESETS = [GAS_SEVERE, ELECTRIC_VAN];

/** Severe duty, in the version that fits the powertrain. */
export function severeDuty(powertrain: Powertrain | undefined): SchedulePreset {
  return powertrain === "electric" ? ELECTRIC_VAN : GAS_SEVERE;
}

/** Miles a delivery vehicle runs in a year, used to project due dates until it has a figure of its own. */
export const SEVERE_ANNUAL_MILES = 30_000;
