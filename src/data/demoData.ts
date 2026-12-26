import type { VehicleType, Powertrain } from "@/types/firestore";

export interface DemoVehicle {
  id: string;
  name: string;
  type: VehicleType;
  powertrain?: Powertrain;
  year: number;
  make: string;
  model: string;
  trim?: string;
  engine?: string;
  transmission?: string;
  drivetrain?: string;
  currentMileage: number;
  estimatedAnnualMileage?: number;
  image: string;
}

export interface DemoLog {
  id: string;
  maintenanceType: string;
  date: string;
  mileage: number;
  cost: number;
  shop?: string;
  notes?: string;
  details: Record<string, string | number | boolean | undefined>;
}

// The sample history below was written as of this date. Shift it forward so the
// demo garage looks the same whenever it's viewed instead of going stale.
const DEMO_AUTHORED = new Date("2026-02-01T00:00:00");

export function demoDate(date: string): Date {
  const shiftDays = Math.floor((Date.now() - DEMO_AUTHORED.getTime()) / (24 * 60 * 60 * 1000));
  const d = new Date(date + "T00:00:00");
  d.setDate(d.getDate() + shiftDays);
  return d;
}

export const demoVehicles: DemoVehicle[] = [
  {
    id: "f150",
    name: "The Tremor",
    type: "auto",
    powertrain: "gas",
    year: 2023,
    make: "Ford",
    model: "F-150",
    trim: "Tremor",
    engine: "3.5L V6 EcoBoost",
    transmission: "10-Speed Auto",
    drivetrain: "4WD w/ Hi-Lock",
    currentMileage: 12450,
    estimatedAnnualMileage: 15000,
    image: "/images/demo/f150_hero.png",
  },
  {
    id: "yukon",
    name: "The Yukon",
    type: "auto",
    powertrain: "gas",
    year: 1996,
    make: "GMC",
    model: "Yukon",
    trim: "SLE 2-Door",
    engine: "5.7L V8 (350)",
    transmission: "4L60-E 4-Speed Auto",
    drivetrain: "4WD",
    currentMileage: 187432,
    estimatedAnnualMileage: 5000,
    image: "/images/demo/yukon.jpg",
  },
  {
    id: "rzr",
    name: "The RZR",
    type: "utv",
    powertrain: "gas",
    year: 2017,
    make: "Polaris",
    model: "RZR 900",
    trim: "4-Seater",
    engine: "875cc ProStar Twin",
    transmission: "Automatic PVT",
    drivetrain: "AWD / 2WD",
    currentMileage: 4820,
    estimatedAnnualMileage: 2200,
    image: "/images/demo/rzr.jpg",
  },
  {
    id: "mower",
    name: "The Lawn King",
    type: "mower",
    powertrain: "gas",
    year: 2021,
    make: "John Deere",
    model: "X350",
    trim: '42" Deck',
    engine: "18.5 HP V-Twin",
    transmission: "Hydrostatic",
    drivetrain: "RWD",
    currentMileage: 0,
    image: "/images/demo/mower.jpg",
  },
  {
    id: "snowblower",
    name: "The Blizzard Buster",
    type: "snowblower",
    powertrain: "gas",
    year: 2019,
    make: "Ariens",
    model: "Deluxe 28",
    trim: "SHO",
    engine: "306cc Ariens AX",
    transmission: "Auto-Turn",
    drivetrain: "Track Drive",
    currentMileage: 0,
    image: "/images/demo/snowblower.jpg",
  },
];

export const demoLogs: Record<string, DemoLog[]> = {
  f150: [
    {
      id: "f1",
      maintenanceType: "oil_change",
      date: "2026-01-15",
      mileage: 10000,
      cost: 8995,
      shop: "Ford Dealership",
      notes: "First service, full synthetic.",
      details: {
        oilType: "full_synthetic",
        oilWeight: "5W-30",
        oilBrand: "Motorcraft",
      },
    },
    {
      id: "f2",
      maintenanceType: "inspection",
      date: "2026-01-15",
      mileage: 10000,
      cost: 0,
      shop: "Ford Dealership",
      notes: "Multi-point inspection, all green.",
      details: {},
    },
  ],
  yukon: [
    {
      id: "y1",
      maintenanceType: "oil_change",
      date: "2025-12-14",
      mileage: 187432,
      cost: 3200,
      shop: "Home / Garage",
      notes: "Used ramps. Filter was stuck, needed strap wrench.",
      details: {
        oilType: "conventional",
        oilWeight: "10W-30",
        oilBrand: "Valvoline",
        oilQuantity: 5,
        filterBrand: "Fram",
        filterPartNumber: "PH3506",
      },
    },
    {
      id: "y5",
      maintenanceType: "brake_pads",
      date: "2025-07-20",
      mileage: 183100,
      cost: 8500,
      shop: "Home / Garage",
      notes: "Front only. Rotors still had plenty of meat.",
      details: {
        position: "Front",
        brand: "Wagner ThermoQuiet",
        padType: "Semi-metallic",
      },
    },
  ],
  rzr: [
    {
      id: "r1",
      maintenanceType: "oil_change",
      date: "2025-08-20",
      mileage: 3850,
      cost: 4500,
      shop: "Home / Garage",
      notes: "Engine oil and filter.",
      details: {
        oilType: "synthetic",
        oilWeight: "5W-50",
        oilBrand: "Polaris PS-4",
        oilQuantity: 2.5,
        filterBrand: "Polaris",
        filterPartNumber: "2521421",
      },
    },
  ],
  mower: [
    {
      id: "m1",
      maintenanceType: "oil_change",
      date: "2025-09-15",
      mileage: 0,
      cost: 2500,
      shop: "Home / Garage",
      notes: "End of season oil change. Blade sharpened.",
      details: {
        oilType: "conventional",
        oilWeight: "10W-30",
        oilBrand: "John Deere",
        oilQuantity: 1.5,
      },
    },
    {
      id: "m2",
      maintenanceType: "air_filter",
      date: "2025-04-10",
      mileage: 0,
      cost: 1200,
      shop: "Home / Garage",
      notes: "New air filter.",
      details: {
        filterBrand: "John Deere",
        filterPartNumber: "GY21057",
      },
    },
    {
      id: "m3",
      maintenanceType: "spark_plugs",
      date: "2025-04-10",
      mileage: 0,
      cost: 900,
      shop: "Home / Garage",
      notes: "Both plugs, gapped to spec.",
      details: { brand: "Champion" },
    },
  ],
  snowblower: [
    {
      id: "s1",
      maintenanceType: "oil_change",
      date: "2025-11-01",
      mileage: 0,
      cost: 1800,
      shop: "Home / Garage",
      notes: "Pre-winter service. Fresh oil.",
      details: {
        oilType: "synthetic",
        oilWeight: "5W-30",
        oilBrand: "Ariens",
        oilQuantity: 0.6,
      },
    },
    {
      id: "s3",
      maintenanceType: "spark_plugs",
      date: "2025-11-01",
      mileage: 0,
      cost: 600,
      shop: "Home / Garage",
      notes: "New plug with the oil change.",
      details: { brand: "Champion" },
    },
    {
      id: "s2",
      maintenanceType: "inspection",
      date: "2025-03-15",
      mileage: 0,
      cost: 0,
      shop: "Home / Garage",
      notes: "Post-season inspection. Greased auger bearings.",
      details: {},
    },
  ],
};
