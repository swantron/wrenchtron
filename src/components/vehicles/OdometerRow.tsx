"use client";

import { useState } from "react";
import { MILES_HINT, parseMiles } from "@/utils/format";

/** The odometer, with a way to update it without logging work. Every sticker that counts miles depends on it. */
export function OdometerRow({ miles, shown, onSave }: { miles: number; shown: string | null; onSave: (miles: number) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const value = parseMiles(text);
  const hint =
    value === null
      ? MILES_HINT
      : value > 0 && value < miles
        ? `Lower than the last reading (${miles.toLocaleString()} mi). Check the number.`
        : miles > 0 && value > miles + 10_000
          ? `${(value - miles).toLocaleString()} mi more than the last reading. Check the number.`
          : null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value) return;
    setSaving(true);
    try {
      await onSave(value);
      setEditing(false);
    } catch {
      // The page has said what went wrong; keep what was typed
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="py-1 text-sm">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <dt className="shrink-0 text-stone-500 dark:text-stone-400">Odometer</dt>
        <dd className="flex items-center gap-4 font-medium text-stone-900 dark:text-white">
          {shown ? `${shown} mi` : "Not set"}
          {!editing && (
            <button
              type="button"
              onClick={() => {
                setText("");
                setEditing(true);
              }}
              aria-label="Update odometer"
              className="min-h-11 underline decoration-accent underline-offset-4"
            >
              Update
            </button>
          )}
        </dd>
      </div>
      {editing && (
        <form onSubmit={save} className="pb-2">
          <div className="flex items-center gap-3">
            <input
              autoFocus
              inputMode="numeric"
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="New odometer reading"
              aria-describedby={hint ? "odometer-hint" : undefined}
              placeholder={shown ? `Last ${shown}` : "Miles"}
              className="min-h-11 min-w-0 flex-1 rounded border border-stone-300 bg-white px-3 text-base text-stone-900 focus:border-accent focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={!value || saving}
              className="min-h-11 rounded bg-stone-900 px-4 font-medium text-white hover:bg-accent disabled:opacity-40 dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white"
            >
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className="min-h-11 text-stone-600 dark:text-stone-300">
              Cancel
            </button>
          </div>
          {hint && (
            <p id="odometer-hint" role="status" className="mt-1 text-amber-700 dark:text-amber-400">
              {hint}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
