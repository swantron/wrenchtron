"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarage } from "@/components/garage/GarageProvider";
import { ManagersOnly } from "@/components/garage/ManagersOnly";
import { PlanFull } from "@/components/garage/PlanFull";
import { BackLink } from "@/components/layout/BackLink";
import { useToast } from "@/components/ui/Toast";
import { addVehicles, type NewVehicle } from "@/lib/firebase/firestore";
import { addSites } from "@/lib/firebase/garage";
import { decodeVins, type BatchDecodeResult } from "@/lib/nhtsa/decodeVin";
import { SEVERE_ANNUAL_MILES, severeDuty } from "@/data/schedulePresets";
import { getVehicleTypeLabel } from "@/utils/vehicleUtils";
import { roomLeft } from "@/utils/plan";
import { starterIntervals } from "@/utils/starterSchedule";
import { guessType, importable, parseVehicleList, type ImportRow } from "@/utils/vehicleImport";

const EXAMPLE = `Name\tType\tVIN\tYear\tMake\tModel\tOdometer
Truck\tTruck\t\t2019\tFord\tRanger\t61,200
Mower\tMower\t\t2021\tJohn Deere\tX350\t`;

const plural = (n: number) => (n === 1 ? "vehicle" : "vehicles");

const inputClass =
  "w-full rounded border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 placeholder-stone-400 focus:border-accent focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white sm:text-sm dark:focus:border-accent";
const buttonClass =
  "min-h-11 rounded bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-accent disabled:opacity-50 dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white";

/** Skipped lines, then lines with warnings, then the rest. */
function rank(row: ImportRow): number {
  if (!importable(row)) return 0;
  return row.issues.length ? 1 : 2;
}

interface Review {
  rows: ImportRow[];
  decoded: Map<string, BatchDecodeResult>;
}

function nameFor(row: ImportRow, decoded: BatchDecodeResult | undefined): string {
  if (row.name) return row.name;
  const model = [row.make ?? decoded?.make, row.model ?? decoded?.model].filter(Boolean).join(" ") || "Vehicle";
  // The last four of the VIN tells five of the same van apart
  return row.vin ? `${model} ${row.vin.slice(-4)}` : model;
}

const typeFor = (row: ImportRow, decoded: BatchDecodeResult | undefined) =>
  row.type ?? (/motorcycle/i.test(decoded?.bodyClass ?? "") ? "motorcycle" : row.vin ? "auto" : (guessType(row) ?? "other"));

function ImportVehicles() {
  const { garageId, garage, vehicles, archived } = useGarage();
  const { showToast } = useToast();
  const router = useRouter();

  const [text, setText] = useState("");
  const [defaultSite, setDefaultSite] = useState<string | null>(null);
  // A garage already on severe duty most likely wants more of the same
  const [severe, setSevere] = useState(() => !!vehicles?.some((v) => v.scheduleId));
  const [review, setReview] = useState<Review | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  const sites = useMemo(() => garage?.sites ?? [], [garage]);
  const siteFallback = defaultSite ?? "";
  if (!garageId || !garage || !vehicles) return null;
  const room = roomLeft(garage);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setText(await file.text());
    setReview(null);
  };

  const check = async () => {
    const rows = parseVehicleList(text, [...vehicles, ...archived].map((v) => v.vin ?? "").filter(Boolean));
    if (!rows.length) return;
    setChecking(true);
    const decoded = await decodeVins(rows.filter((r) => importable(r) && r.vin).map((r) => r.vin));
    setReview({ rows, decoded });
    setChecking(false);
  };

  const ready = review?.rows.filter(importable) ?? [];
  const skipped = (review?.rows.length ?? 0) - ready.length;
  const siteName = (row: ImportRow) => row.site?.trim() || siteFallback.trim();
  const knownSite = (name: string) => sites.find((s) => s.name.toLowerCase() === name.toLowerCase());
  const newSites = [...new Set(ready.map(siteName).filter((n) => n && !knownSite(n)))];
  const short = Math.max(0, ready.length - room);

  const save = async () => {
    if (!review || !ready.length || short) return;
    setSaving(true);
    try {
      const allSites = newSites.length ? await addSites(garageId, sites, newSites) : sites;
      const siteIdFor = (name: string) => allSites.find((s) => s.name.toLowerCase() === name.toLowerCase())?.id;
      const batch = ready.map((row) => {
        const d = review.decoded.get(row.vin);
        const type = typeFor(row, d);
        const powertrain = d?.electric ? "electric" : "gas";
        const preset = severe && type === "auto" ? severeDuty(powertrain) : null;
        const data: NewVehicle = {
          name: nameFor(row, d),
          type,
          powertrain,
          year: row.year ?? d?.year ?? 0,
          make: row.make ?? d?.make ?? "",
          model: row.model ?? d?.model ?? "",
          currentMileage: row.odometer ?? 0,
          trim: d?.trim,
          engine: d?.engine,
          vin: row.vin || undefined,
          licensePlate: row.plate,
          siteId: siteIdFor(siteName(row)),
          isActive: true,
          scheduleId: preset?.id,
          serviceIntervals: preset ? preset.intervals : starterIntervals({ type, powertrain }),
          estimatedAnnualMileage: preset ? SEVERE_ANNUAL_MILES : undefined,
        };
        return { data: Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) as NewVehicle };
      });
      await addVehicles(garageId, batch);
      showToast(`Added ${batch.length} ${plural(batch.length)}.`, "success");
      router.replace("/vehicles");
    } catch (error) {
      console.error("Import failed:", error);
      showToast("The import didn't finish. Check which vehicles were added before trying again.", "error");
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <BackLink href="/vehicles">Garage</BackLink>
      <h1 className="mt-2 text-3xl font-display text-stone-900 dark:text-white sm:text-4xl">Add a list of vehicles</h1>
      <p className="mt-1 text-stone-600 dark:text-stone-300">
        Paste from a spreadsheet, one vehicle per line. A VIN is enough on its own: year, make and model come from it.
        Mowers and other things without one need a name.
      </p>

      {!review ? (
        <div className="mt-6 space-y-5">
          <label className="block">
            <span className="mb-1 flex items-baseline justify-between gap-4 text-sm font-medium text-stone-700 dark:text-stone-300">
              Vehicles
              <span className="font-normal text-stone-500 dark:text-stone-400">
                or{" "}
                <label className="cursor-pointer underline underline-offset-4 decoration-accent">
                  upload a CSV
                  <input type="file" accept=".csv,.tsv,.txt,text/csv" className="hidden" onChange={(e) => readFile(e.target.files?.[0])} />
                </label>
              </span>
            </span>
            <textarea
              aria-label="Your list of vehicles"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={10}
              spellCheck={false}
              wrap="off"
              placeholder={EXAMPLE}
              className={`${inputClass} font-mono !text-sm`}
            />
          </label>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Columns: name, type, VIN, year, make, model, plate, site, odometer. Any order, any you have, with a header row like the example.
          </p>

          <label className="block max-w-xs">
            <span className="mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300">
              Site for lines without one <span className="font-normal text-stone-500 dark:text-stone-400">(optional)</span>
            </span>
            <input
              list="garage-sites"
              value={siteFallback}
              onChange={(e) => setDefaultSite(e.target.value)}
              placeholder={sites[0]?.name ?? ""}
              className={inputClass}
            />
            <datalist id="garage-sites">
              {sites.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
          </label>

          <label className="flex min-h-11 items-center gap-2 text-sm text-stone-700 dark:text-stone-300">
            <input type="checkbox" checked={severe} onChange={(e) => setSevere(e.target.checked)} className="h-5 w-5 accent-accent" />
            Cars and vans are on severe duty (delivery, stop-and-go), so service them sooner
          </label>

          <div className="flex items-center gap-4">
            <button onClick={check} disabled={checking || !text.trim()} className={buttonClass}>
              {checking ? "Looking up VINs…" : "Review"}
            </button>
            <Link href="/vehicles" className="inline-flex min-h-11 items-center text-sm text-stone-600 underline-offset-4 hover:underline dark:text-stone-300">
              Cancel
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-y border-stone-200 py-3 text-sm dark:border-stone-800">
            <span className="font-medium text-stone-900 dark:text-white">
              {ready.length} {plural(ready.length)} ready
            </span>
            {skipped > 0 && <span className="text-red-700 dark:text-red-400">{skipped} skipped</span>}
            {newSites.length > 0 && (
              <span className="text-stone-500 dark:text-stone-400">New {newSites.length === 1 ? "site" : "sites"}: {newSites.join(", ")}</span>
            )}
          </div>
          {short > 0 && (
            <div className="mt-4">
              <PlanFull garage={garage} short={short} />
            </div>
          )}

          <ul className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
            {/* Problems first, so nobody scrolls past 80 good ones to find the two that need fixing */}
            {review.rows
              .slice()
              .sort((a, b) => rank(a) - rank(b) || a.line - b.line)
              .map((row) => {
              const d = review.decoded.get(row.vin);
              const ok = importable(row);
              const vehicle = [row.year ?? d?.year, row.make ?? d?.make, row.model ?? d?.model].filter(Boolean).join(" ");
              return (
                <li key={row.line} className={`py-3 ${ok ? "" : "opacity-70"}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="font-medium text-stone-900 dark:text-white">
                      {ok ? nameFor(row, d) : row.name || "—"}
                      <span className="ml-2 font-normal text-stone-600 dark:text-stone-300">
                        {vehicle || (ok ? "Not found by NHTSA" : "")}
                      </span>
                    </p>
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      {[siteName(row), row.odometer !== undefined ? `${row.odometer.toLocaleString()} mi` : "", row.plate]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-stone-500 dark:text-stone-400">
                    Line {row.line} · {ok ? getVehicleTypeLabel(typeFor(row, d)) : "—"}{row.vin && ` · ${row.vin}`}
                  </p>
                  {row.issues.map((issue) => (
                    <p
                      key={issue.message}
                      className={`mt-1 text-sm ${issue.level === "error" ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}
                    >
                      {issue.level === "error" ? "Skipped: " : ""}
                      {issue.message}
                    </p>
                  ))}
                </li>
              );
            })}
          </ul>

          <div className="sticky bottom-0 -mx-4 mt-4 flex items-center gap-4 border-t border-stone-200 bg-paper/95 px-4 py-3 backdrop-blur dark:border-stone-800 sm:mx-0 sm:px-0">
            <button onClick={save} disabled={saving || !ready.length || short > 0} className={buttonClass}>
              {saving ? "Adding…" : `Add ${ready.length} ${plural(ready.length)}`}
            </button>
            <button
              onClick={() => setReview(null)}
              disabled={saving}
              className="min-h-11 text-sm text-stone-600 underline-offset-4 hover:underline dark:text-stone-300"
            >
              Back to edit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ImportVehiclesPage() {
  return (
    <GaragePage>
      <ManagersOnly>
        <ImportVehicles />
      </ManagersOnly>
    </GaragePage>
  );
}
