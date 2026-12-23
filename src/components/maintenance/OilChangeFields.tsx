"use client";

import type { OilChangeDetails } from "@/types/maintenance";

interface OilChangeFieldsProps {
  details: OilChangeDetails;
  onChange: (details: OilChangeDetails) => void;
}

export function OilChangeFields({ details, onChange }: OilChangeFieldsProps) {
  const update = (field: keyof OilChangeDetails, value: string | number) => {
    onChange({ ...details, [field]: value });
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="oc-oil-type" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Oil Type
        </label>
        <select
          id="oc-oil-type"
          value={details.oilType || ""}
          onChange={(e) => update("oilType", e.target.value)}
          className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
        >
          <option value="">Select...</option>
          <option value="conventional">Conventional</option>
          <option value="synthetic">Full Synthetic</option>
          <option value="synthetic_blend">Synthetic Blend</option>
          <option value="high_mileage">High Mileage</option>
        </select>
      </div>

      <div>
        <label htmlFor="oc-oil-weight" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Oil Weight
        </label>
        <select
          id="oc-oil-weight"
          value={details.oilWeight || ""}
          onChange={(e) => update("oilWeight", e.target.value)}
          className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
        >
          <option value="">Select...</option>
          <option value="0W-20">0W-20</option>
          <option value="5W-20">5W-20</option>
          <option value="5W-30">5W-30</option>
          <option value="10W-30">10W-30</option>
          <option value="10W-40">10W-40</option>
          <option value="15W-40">15W-40</option>
          <option value="20W-50">20W-50</option>
        </select>
      </div>

      <div>
        <label htmlFor="oc-oil-brand" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Oil Brand
        </label>
        <input
          id="oc-oil-brand"
          type="text"
          value={details.oilBrand || ""}
          onChange={(e) => update("oilBrand", e.target.value)}
          placeholder="e.g. Mobil 1"
          className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
        />
      </div>

      <div>
        <label htmlFor="oc-oil-qty" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Oil Quantity (quarts)
        </label>
        <input
          id="oc-oil-qty"
          type="number"
          value={details.oilQuantity || ""}
          onChange={(e) =>
            update("oilQuantity", e.target.value ? parseFloat(e.target.value) : 0)
          }
          step="0.5"
          min="0"
          placeholder="e.g. 5"
          className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
        />
      </div>

      <div>
        <label htmlFor="oc-filter-brand" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Filter Brand
        </label>
        <input
          id="oc-filter-brand"
          type="text"
          value={details.filterBrand || ""}
          onChange={(e) => update("filterBrand", e.target.value)}
          placeholder="e.g. Wix"
          className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
        />
      </div>

      <div>
        <label htmlFor="oc-filter-pn" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Filter Part Number
        </label>
        <input
          id="oc-filter-pn"
          type="text"
          value={details.filterPartNumber || ""}
          onChange={(e) => update("filterPartNumber", e.target.value)}
          placeholder="e.g. XP10060"
          className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
        />
      </div>
    </div>
  );
}
