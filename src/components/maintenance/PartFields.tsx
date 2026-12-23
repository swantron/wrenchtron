"use client";

import type { PartDetails } from "@/types/maintenance";

interface PartFieldsProps {
  details: PartDetails;
  onChange: (details: PartDetails) => void;
}

export function PartFields({ details, onChange }: PartFieldsProps) {
  const update = (field: keyof PartDetails, value: string) => {
    onChange({ ...details, [field]: value });
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="pf-brand" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Brand
        </label>
        <input
          id="pf-brand"
          type="text"
          value={details.brand || ""}
          onChange={(e) => update("brand", e.target.value)}
          placeholder="e.g. K&N"
          className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
        />
      </div>
      <div>
        <label htmlFor="pf-part-number" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Part Number
        </label>
        <input
          id="pf-part-number"
          type="text"
          value={details.partNumber || ""}
          onChange={(e) => update("partNumber", e.target.value)}
          placeholder="e.g. HA-1988"
          className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
        />
      </div>
    </div>
  );
}
