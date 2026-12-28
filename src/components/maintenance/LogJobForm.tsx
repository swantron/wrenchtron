"use client";

import { useState } from "react";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import type { VisitInput } from "@/lib/firebase/firestore";
import type { GarageSite } from "@/types/garage";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceDetails } from "@/types/maintenance";
import { byName } from "@/utils/due";
import { COST_HINT, localDate, MILES_HINT, parseCost, parseMiles } from "@/utils/format";
import { DAMAGE, serviceOptions } from "@/utils/services";
import { tracksMileage } from "@/utils/vehicleUtils";
import { cleanDetails, DetailFields, hasDetailFields } from "./DetailFields";
import { PhotoPicker, type PhotoDraft } from "./PhotoPicker";

// Logging work, the same form for a mower at home and a van in the yard: pick
// the vehicle, tick what was done, add photos, save. One visit can cover
// several services.

export const inputClass =
  "min-h-11 w-full rounded border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 focus:border-accent focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white dark:focus:border-accent";
export const labelClass = "mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300";
const CHIP_ON = "border-stone-900 bg-stone-900 text-white dark:border-white dark:bg-white dark:text-stone-900";
const CHIP_OFF = "border-stone-300 text-stone-700 hover:border-stone-500 dark:border-stone-700 dark:text-stone-300";

const Optional = () => <span className="font-normal text-stone-500 dark:text-stone-400">(optional)</span>;

export interface Job extends Omit<VisitInput, "photos"> {
  photos: PhotoDraft[];
}

export function LogJobForm({
  vehicles,
  sites,
  initialVehicleId = "",
  initialServices = [],
  onSave,
  onCancel,
  note,
}: {
  vehicles: Vehicle[];
  sites: GarageSite[];
  initialVehicleId?: string;
  /** Ticked to start with: maintenance types, or names of services on the vehicle's schedule. */
  initialServices?: string[];
  /** Rejects if it couldn't save; the form keeps everything for another try. */
  onSave: (vehicle: Vehicle, job: Job) => Promise<void>;
  onCancel: () => void;
  /** Small print under the button. */
  note?: string;
}) {
  const [vehicleId, setVehicleId] = useState(initialVehicleId);
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const options = vehicle ? serviceOptions(vehicle) : null;
  const all = options ? [...options.main, ...options.more] : [];

  const [picked, setPicked] = useState<string[]>(() =>
    all.filter((o) => initialServices.some((s) => o.key === s || o.key === `named:${s}`)).map((o) => o.key)
  );
  const [showMore, setShowMore] = useState(false);
  const [details, setDetails] = useState<Record<string, MaintenanceDetails>>({});
  // Starts empty: a prefilled last reading gets saved unchanged, and every
  // due-by-mileage after that is off.
  const [mileage, setMileage] = useState("");
  const [date, setDate] = useState(() => localDate(new Date()));
  const [shop, setShop] = useState("");
  const [cost, setCost] = useState("");
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<PhotoDraft[]>([]);
  // Off until someone says so, either way: a scratch doesn't park a car, and
  // an oil change doesn't clear a damage hold.
  const [offRoad, setOffRoad] = useState(false);
  const [backOnRoad, setBackOnRoad] = useState(false);
  const [saving, setSaving] = useState(false);

  const services = all.filter((o) => picked.includes(o.key));
  const isDamage = services.some((s) => s.key === DAMAGE.key);
  const isParked = !!vehicle?.status && vehicle.status !== "in_service";
  const hasOdometer = !!vehicle && tracksMileage(vehicle.type);
  const today = localDate(new Date());

  useUnsavedChanges(!saving && (picked.length > 0 || photos.length > 0 || !!notes));

  const pickVehicle = (id: string) => {
    setVehicleId(id);
    setBackOnRoad(false);
    setOffRoad(false);
  };
  const toggle = (key: string) =>
    setPicked((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]));

  const miles = hasOdometer ? parseMiles(mileage) : 0;
  const cents = parseCost(cost);
  const canSave = !!vehicle && services.length > 0 && !!date && miles !== null && cents !== null && !saving;
  const lastMiles = vehicle?.currentMileage ?? 0;
  // Catch typos (an extra digit) before they move the odometer for good
  const milesWarning =
    miles === null
      ? MILES_HINT
      : !lastMiles || !miles
      ? null
      : miles < lastMiles && date === today
        ? `Lower than the last reading (${lastMiles.toLocaleString()} mi). Check the number.`
        : miles > lastMiles + 10_000
          ? `${(miles - lastMiles).toLocaleString()} mi more than the last reading (${lastMiles.toLocaleString()} mi). Check the number.`
          : null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle || !canSave || miles === null || cents === null) return;
    setSaving(true);
    let status: Job["status"];
    // The note's first line is the reason lists show; the whole note stays on the log
    const reason = notes.trim().split("\n")[0].slice(0, 120);
    if (isDamage && offRoad) status = { status: "down", statusNote: reason || "Damage reported" };
    if (!isDamage && isParked && backOnRoad) status = { status: "in_service" };
    const [y, m, d] = date.split("-").map(Number);
    const when = new Date(y, m - 1, d, 12);
    // Today's visit keeps the time it was logged, so same-day visits stay in order
    if (date === today) when.setHours(new Date().getHours(), new Date().getMinutes());
    try {
      await onSave(vehicle, {
        services: services.map((s) => ({ type: s.type, title: s.title, details: cleanDetails(details[s.key]) })),
        date: when,
        mileage: miles,
        cost: cents,
        shop: shop.trim(),
        notes: notes.trim(),
        photos,
        status,
      });
    } catch {
      setSaving(false);
    }
  };

  const chips = (list: typeof all) =>
    list.map((s) => (
      <button
        key={s.key}
        type="button"
        onClick={() => toggle(s.key)}
        aria-pressed={picked.includes(s.key)}
        className={`min-h-11 rounded-full border px-4 text-sm ${picked.includes(s.key) ? CHIP_ON : CHIP_OFF}`}
      >
        {s.label}
      </button>
    ));

  const groups = [...sites, { id: "", name: sites.length ? "No site" : "" }]
    .map((site) => ({
      site,
      list: vehicles
        .filter((v) => (site.id ? v.siteId === site.id : !sites.some((s) => s.id === v.siteId)))
        .sort(byName),
    }))
    .filter((g) => g.list.length);
  const vehicleOptions = (list: Vehicle[]) =>
    list.map((v) => (
      <option key={v.id} value={v.id}>
        {v.name}
        {v.model && !v.name.includes(v.model) ? ` — ${v.model}` : ""}
      </option>
    ));

  return (
    <form onSubmit={save} className="space-y-6">
      <label className="block">
        <span className={labelClass}>Vehicle</span>
        <select value={vehicleId} onChange={(e) => pickVehicle(e.target.value)} className={inputClass}>
          <option value="">Pick a vehicle</option>
          {sites.length
            ? groups.map(({ site, list }) => (
                <optgroup key={site.id || "none"} label={site.name}>
                  {vehicleOptions(list)}
                </optgroup>
              ))
            : groups.flatMap(({ list }) => vehicleOptions(list))}
        </select>
      </label>

      {options && (
        <fieldset>
          <legend className={labelClass}>
            What was done <span className="font-normal text-stone-500 dark:text-stone-400">(tick all)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {chips(options.main)}
            {showMore ? (
              chips(options.more)
            ) : (
              <>
                {/* Picked from a link, or before folding: never hide something that will be saved */}
                {chips(options.more.filter((o) => picked.includes(o.key)))}
                {options.more.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowMore(true)}
                    className="min-h-11 px-2 text-sm text-stone-600 underline underline-offset-4 decoration-accent dark:text-stone-300"
                  >
                    More
                  </button>
                )}
              </>
            )}
          </div>
        </fieldset>
      )}

      {services
        .filter((s) => hasDetailFields(s.type))
        .map((s) => (
          <details key={s.key} className="rounded-lg border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-stone-700 dark:text-stone-300">
              {s.label} details <span className="ml-1 font-normal text-stone-500 dark:text-stone-400">(optional)</span>
            </summary>
            <div className="border-t border-stone-100 p-4 dark:border-stone-800">
              <DetailFields
                type={s.type}
                details={details[s.key] ?? {}}
                onChange={(d) => setDetails((current) => ({ ...current, [s.key]: d }))}
              />
            </div>
          </details>
        ))}

      <PhotoPicker photos={photos} onChange={setPhotos} firstKind={isDamage ? "damage" : hasOdometer ? "odometer" : "part"} />

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelClass}>Date</span>
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required className={inputClass} />
        </label>
        {hasOdometer && (
          <label className="block">
            <span className={labelClass}>
              Odometer <Optional />
            </span>
            <input
              inputMode="numeric"
              value={mileage}
              onChange={(e) => setMileage(e.target.value)}
              placeholder={lastMiles ? `Last ${lastMiles.toLocaleString()}` : "Miles"}
              aria-describedby={milesWarning ? "odometer-warning" : undefined}
              className={inputClass}
            />
          </label>
        )}
        {milesWarning && (
          <p id="odometer-warning" role="status" className="col-span-2 -mt-1 text-sm text-amber-700 dark:text-amber-400">
            {milesWarning}
          </p>
        )}
        <label className="block">
          <span className={labelClass}>
            Shop <Optional />
          </span>
          <input value={shop} onChange={(e) => setShop(e.target.value)} maxLength={80} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>
            Cost <Optional />
          </span>
          <input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="$" aria-describedby={cents === null ? "cost-warning" : undefined} className={inputClass} />
        </label>
        {cents === null && (
          <p id="cost-warning" role="status" className="col-span-2 -mt-1 text-sm text-amber-700 dark:text-amber-400">
            {COST_HINT}
          </p>
        )}
      </div>

      <label className="block">
        <span className={labelClass}>
          Notes <Optional />
        </span>
        <textarea
          value={notes}
          maxLength={2000}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder={isDamage ? "What happened?" : ""}
          className={inputClass}
        />
      </label>

      {isDamage && (
        <label className="flex min-h-11 items-center gap-2 text-sm text-stone-700 dark:text-stone-300">
          <input type="checkbox" checked={offRoad} onChange={(e) => setOffRoad(e.target.checked)} className="h-5 w-5 accent-accent" />
          It can&apos;t run. Mark it down.
        </label>
      )}
      {!isDamage && services.length > 0 && isParked && (
        <label className="flex min-h-11 items-center gap-2 text-sm text-stone-700 dark:text-stone-300">
          <input type="checkbox" checked={backOnRoad} onChange={(e) => setBackOnRoad(e.target.checked)} className="h-5 w-5 accent-accent" />
          Fixed. Put {vehicle!.name} back in service.
        </label>
      )}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={!canSave}
          className="min-h-12 flex-1 rounded bg-stone-900 px-6 text-base font-medium text-white hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white sm:flex-none"
        >
          {saving ? (photos.length ? `Uploading ${photos.length} ${photos.length === 1 ? "photo" : "photos"}…` : "Saving…") : "Save"}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className="min-h-11 px-2 text-sm text-stone-600 dark:text-stone-300">
          Cancel
        </button>
      </div>
      {note && <p className="text-xs text-stone-500 dark:text-stone-400">{note}</p>}
    </form>
  );
}
