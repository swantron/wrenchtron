import type { VehicleType } from "@/types/firestore";
import { isValidVin, normalizeVin, VIN_PATTERN } from "@/utils/vin";

// Turns a vehicle list pasted from a spreadsheet (or a CSV file) into rows to
// review before import. A VIN is enough on its own. Things without one (mowers,
// ATVs, trailers) need a header row and a name, or a make and model. Without a
// header the columns are read as VIN, name, plate, site, odometer.

export type ImportColumn = "vin" | "name" | "plate" | "site" | "odometer" | "type" | "year" | "make" | "model";

export interface ImportIssue {
  /** Errors keep the row out of the import; warnings don't. */
  level: "error" | "warning";
  message: string;
}

export interface ImportRow {
  /** 1-based line in the pasted text, for pointing at problems. */
  line: number;
  /** Empty for something without one. */
  vin: string;
  /** Empty when the line didn't give one; the import makes one up from what the VIN says. */
  name: string;
  type?: VehicleType;
  year?: number;
  make?: string;
  model?: string;
  plate?: string;
  site?: string;
  odometer?: number;
  issues: ImportIssue[];
}

const DEFAULT_ORDER: ImportColumn[] = ["vin", "name", "plate", "site", "odometer"];

const HEADER_PATTERNS: [ImportColumn, RegExp][] = [
  ["vin", /\bvin\b/i],
  ["odometer", /odo|mile|mileage|\bmi\b|\bkm\b/i],
  ["plate", /plate|\btag\b|license|licence/i],
  ["site", /site|station|yard|location|depot|\blot\b|branch/i],
  ["type", /\btype\b|\bkind\b|category/i],
  ["year", /\byear\b|\byr\b/i],
  ["make", /\bmake\b|brand|manufacturer/i],
  ["model", /\bmodel\b/i],
  ["name", /unit|van|vehicle|\bno\b|number|#|name|asset|fleet/i],
];

/**
 * Splits one line on tabs (spreadsheet paste) or commas (CSV), honoring quotes.
 * Semicolons count when there's no comma: Excel saves CSV that way in some locales.
 */
export function splitCells(line: string): string[] {
  if (line.includes("\t")) return line.split("\t").map((c) => c.trim());
  const unquoted = line.replace(/"[^"]*"/g, "");
  const separator = !unquoted.includes(",") && unquoted.includes(";") ? ";" : ",";
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === separator && !quoted) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += ch;
    }
  }
  cells.push(cell.trim());
  return cells;
}

/** Column order from a header row, or null when the line is data. */
function readHeader(cells: string[]): (ImportColumn | null)[] | null {
  if (cells.some((c) => VIN_PATTERN.test(normalizeVin(c)))) return null;
  const columns = cells.map((c) => HEADER_PATTERNS.find(([, re]) => re.test(c))?.[0] ?? null);
  const named = columns.includes("name") || (columns.includes("make") && columns.includes("model"));
  // One lucky word in a data row isn't a header
  return columns.includes("vin") || (named && columns.filter(Boolean).length >= 2) ? columns : null;
}

export function parseOdometer(raw: string): number | undefined {
  const digits = raw.replace(/[,\s]|mi(les)?$|km$/gi, "");
  if (!/^\d+(\.\d+)?$/.test(digits)) return undefined;
  return Math.round(Number(digits));
}

/** "117" reads as "Unit 117"; anything with letters is kept as typed. */
export function formatName(raw: string): string {
  const trimmed = raw.trim();
  return /^#?\d+$/.test(trimmed) ? `Unit ${trimmed.replace("#", "")}` : trimmed;
}

const TYPE_WORDS: [VehicleType, RegExp][] = [
  ["motorcycle", /motorcycle|motorbike|dirt ?bike|scooter/i],
  ["utv", /\butv\b|side.?by.?side|\bsxs\b/i],
  ["atv", /\batv\b|quad|four.?wheeler|4.?wheeler/i],
  ["mower", /mower/i],
  ["snowblower", /snow ?(blower|thrower)/i],
  ["boat", /boat|jet ?ski|pwc/i],
  ["auto", /auto|car\b|truck|van\b|suv|sedan|pickup/i],
  ["other", /.*/],
];

/** "Side by side" → utv, "box truck" → auto. Words it doesn't know become "other". */
export function parseType(raw: string): VehicleType {
  return TYPE_WORDS.find(([, re]) => re.test(raw))![0];
}

// These only make things that go on the road
const ROAD_MAKES =
  /^(acura|alfa romeo|audi|bmw|buick|cadillac|chevrolet|chevy|chrysler|dodge|fiat|ford|freightliner|genesis|gmc|hyundai|infiniti|isuzu|jaguar|jeep|kia|land rover|lexus|lincoln|lucid|mazda|mercedes([- ]benz)?|mercury|mini|mitsubishi|nissan|oldsmobile|plymouth|pontiac|porsche|ram|rivian|saab|saturn|scion|subaru|tesla|toyota|volkswagen|volvo|vw)$/i;
// These make several things, so they only settle it when nothing else does
const USUAL_TYPE: [VehicleType, RegExp][] = [
  ["utv", /\b(rzr|ranger|general|maverick|defender|pioneer|talon|teryx|mule|rhino|wolverine|gator)\b/i],
  ["atv", /\b(sportsman|outlander|renegade|fourtrax|rancher|foreman|grizzly|kodiak|raptor)\b/i],
  ["motorcycle", /harley|ducati|triumph|\bktm\b|royal enfield|husaberg/i],
  ["snowblower", /ariens/i],
  ["mower", /\btoro\b|john deere|cub cadet|snapper|\bscag\b|exmark|gravely|craftsman|husqvarna/i],
  ["auto", /^honda\b/i],
];

/**
 * What a line with no type column most likely is, from its make, name and model.
 * It decides the starter schedule, so "other" (which has none) is the last resort.
 */
export function guessType({ name = "", make = "", model = "" }: { name?: string; make?: string; model?: string }): VehicleType | undefined {
  const words = `${name} ${model}`;
  if (/trailer/i.test(words)) return "other";
  if (ROAD_MAKES.test(make.trim())) return "auto";
  const said = parseType(words);
  if (said !== "other") return said;
  return USUAL_TYPE.find(([, re]) => re.test(`${make} ${words}`.trim()))?.[0];
}

/**
 * Parses pasted text into rows. `existingVins` are vehicles already in the
 * garage; those rows are flagged so an import never duplicates one.
 */
export function parseVehicleList(text: string, existingVins: Iterable<string> = []): ImportRow[] {
  const existing = new Set([...existingVins].map(normalizeVin));
  const lines = text.split(/\r?\n/);
  let columns: (ImportColumn | null)[] | null = null;
  const rows: ImportRow[] = [];
  const seen = new Map<string, number>();

  lines.forEach((text, index) => {
    if (!text.trim()) return;
    const cells = splitCells(text);
    if (columns === null && rows.length === 0) {
      const header = readHeader(cells);
      if (header) {
        columns = header;
        return;
      }
    }

    const values: Partial<Record<ImportColumn, string>> = {};
    if (columns) {
      columns.forEach((col, i) => {
        if (col && cells[i] && !values[col]) values[col] = cells[i];
      });
    } else {
      // No header: the VIN can sit in any column, the rest go in the default order
      const vinIndex = cells.findIndex((c) => VIN_PATTERN.test(normalizeVin(c)));
      const rest = vinIndex >= 0 ? cells.filter((_, i) => i !== vinIndex) : cells.slice(1);
      values.vin = vinIndex >= 0 ? cells[vinIndex] : cells[0];
      DEFAULT_ORDER.slice(1).forEach((col, i) => {
        if (rest[i]) values[col] = rest[i];
      });
    }

    const vin = normalizeVin(values.vin ?? "");
    const issues: ImportIssue[] = [];
    const described = !!values.name || !!(values.make && values.model);
    if (columns && !vin && described) {
      // A mower: named, but nothing to look up
    } else if (!VIN_PATTERN.test(vin)) {
      issues.push({
        level: "error",
        message: vin ? `"${values.vin}" isn't a VIN (17 letters and digits, no I, O or Q)` : columns ? "Needs a VIN, a name, or a make and model" : "No VIN on this line",
      });
    } else {
      if (!isValidVin(vin)) issues.push({ level: "warning", message: "Check digit doesn't match — look for a typo" });
      if (existing.has(vin)) issues.push({ level: "error", message: "Already in the garage" });
      const firstLine = seen.get(vin);
      if (firstLine !== undefined) issues.push({ level: "error", message: `Same VIN as line ${firstLine}` });
      else seen.set(vin, index + 1);
    }

    const odometer = values.odometer ? parseOdometer(values.odometer) : undefined;
    if (values.odometer && odometer === undefined) {
      issues.push({ level: "warning", message: `Odometer "${values.odometer}" isn't a number — left blank` });
    }

    const year = /^(19|20)\d\d$/.test(values.year ?? "") ? Number(values.year) : undefined;

    rows.push({
      line: index + 1,
      vin,
      name: values.name ? formatName(values.name) : "",
      ...(values.type ? { type: parseType(values.type) } : {}),
      ...(year ? { year } : {}),
      ...(values.make ? { make: values.make } : {}),
      ...(values.model ? { model: values.model } : {}),
      plate: values.plate || undefined,
      site: values.site || undefined,
      odometer,
      issues,
    });
  });

  return rows;
}

export function importable(row: ImportRow): boolean {
  return !row.issues.some((i) => i.level === "error");
}
