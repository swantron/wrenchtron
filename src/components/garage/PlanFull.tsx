import type { Garage } from "@/types/garage";
import { vehicleLimit } from "@/utils/plan";

export const CONTACT_HREF = "mailto:joe@swantron.com?subject=Wrenchtron%20for%20more%20vehicles";

/** Shown in place of adding a vehicle when the plan has no room. */
export function PlanFull({ garage, short = 0 }: { garage: Garage; /** How many too many, for an import */ short?: number }) {
  const limit = vehicleLimit(garage);
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-5 text-stone-700 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-stone-200">
      <p className="font-medium text-stone-900 dark:text-white">
        {short > 0 ? `That's ${short} more than fits` : "This garage is full"}
      </p>
      <p className="mt-1 text-sm">
        It holds {limit} vehicles{garage.plan && garage.plan.status !== "lapsed" ? " on its plan" : " for free"}. Archived
        ones don&apos;t count, so archiving one makes room. For more,{" "}
        <a href={CONTACT_HREF} className="font-medium underline underline-offset-4 decoration-accent">
          get in touch
        </a>
        .
      </p>
    </div>
  );
}
