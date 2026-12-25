"use client";

import { useState } from "react";

/** Draws a long list a page at a time, so 500 vehicles don't freeze a phone. */
export function ShowMore<T>({ items, step = 24, children }: { items: T[]; step?: number; children: (item: T) => React.ReactNode }) {
  const [shown, setShown] = useState(step);
  const left = items.length - shown;
  return (
    <>
      {items.slice(0, shown).map(children)}
      {left > 0 && (
        <button
          type="button"
          onClick={() => setShown(shown + step)}
          className="col-span-full min-h-11 w-full px-4 text-left text-sm text-stone-600 underline underline-offset-4 decoration-accent dark:text-stone-300"
        >
          Show {Math.min(step, left)} more of {left}
        </button>
      )}
    </>
  );
}
