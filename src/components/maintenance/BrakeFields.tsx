"use client";

import type { BrakeDetails } from "@/types/maintenance";

interface BrakeFieldsProps {
    details: BrakeDetails;
    onChange: (details: BrakeDetails) => void;
}

export function BrakeFields({ details, onChange }: BrakeFieldsProps) {
    const update = (field: keyof BrakeDetails, value: BrakeDetails[keyof BrakeDetails]) => {
        onChange({ ...details, [field]: value });
    };

    return (
        <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor="bf-position" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                        Position
                    </label>
                    <select
                        id="bf-position"
                        value={details.position || ""}
                        onChange={(e) => update("position", e.target.value)}
                        className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                    >
                        <option value="">Select...</option>
                        <option value="front">Front</option>
                        <option value="rear">Rear</option>
                        <option value="all">All (Front & Rear)</option>
                    </select>
                </div>

                <div>
                    <label htmlFor="bf-pad-type" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                        Pad Type
                    </label>
                    <select
                        id="bf-pad-type"
                        value={details.padType || ""}
                        onChange={(e) => update("padType", e.target.value)}
                        className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                    >
                        <option value="">Select...</option>
                        <option value="ceramic">Ceramic</option>
                        <option value="semi-metallic">Semi-Metallic</option>
                        <option value="organic">Organic</option>
                    </select>
                </div>

                <div>
                    <label htmlFor="bf-brand" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                        Brand
                    </label>
                    <input
                        id="bf-brand"
                        type="text"
                        value={details.brand || ""}
                        onChange={(e) => update("brand", e.target.value)}
                        placeholder="e.g. Akebono"
                        className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                    />
                </div>

                <div>
                    <label htmlFor="bf-thickness" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                        Pad Thickness (mm)
                    </label>
                    <input
                        id="bf-thickness"
                        type="text"
                        value={details.padThickness || ""}
                        onChange={(e) => update("padThickness", e.target.value)}
                        placeholder="e.g. 10mm"
                        className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                    />
                </div>
            </div>

            <div className="flex gap-6">
                <label className="flex items-center gap-2 text-sm font-medium text-stone-700 dark:text-stone-300">
                    <input
                        type="checkbox"
                        checked={!!details.rotorReplaced}
                        onChange={(e) => update("rotorReplaced", e.target.checked)}
                        className="h-4 w-4 rounded border-stone-300 text-stone-900 focus:ring-accent dark:border-stone-600 dark:bg-stone-800"
                    />
                    Rotors Replaced
                </label>

                <label className="flex items-center gap-2 text-sm font-medium text-stone-700 dark:text-stone-300">
                    <input
                        type="checkbox"
                        checked={!!details.fluidFlushed}
                        onChange={(e) => update("fluidFlushed", e.target.checked)}
                        className="h-4 w-4 rounded border-stone-300 text-stone-900 focus:ring-accent dark:border-stone-600 dark:bg-stone-800"
                    />
                    Fluid Flushed
                </label>
            </div>
        </div>
    );
}
