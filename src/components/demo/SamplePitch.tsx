export type Sample = "household" | "delivery";

export const SAMPLES: Record<Sample, { path: string; label: string; heading: string; text: string; invite: string }> = {
  household: {
    path: "/demo",
    label: "A sample household garage",
    heading: "Everything you own, and what it needs next.",
    text: "Oil, tires, and the seasonal jobs, for the truck and the mower. Open one to see its history, or log a job to see how it works.",
    invite: "See the sample household",
  },
  delivery: {
    path: "/demo/fleet",
    label: "Demo Delivery Co. — sample vans, drawn photos",
    heading: "Know what was done to every van, and see the proof.",
    text: "Whoever does the work snaps the odometer, the part, and the invoice. You see it from one place, whether the van was serviced in the yard, at a partner shop, or by a mobile tech.",
    invite: "See it with 80 vans",
  },
};

/** What a demo is, above the board. Also what's in the page before the sample data is drawn, for search engines and link previews. */
export function SamplePitch({ sample }: { sample: Sample }) {
  const { label, heading, text } = SAMPLES[sample];
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6">
      <p className="text-sm text-stone-500 dark:text-stone-400">{label}</p>
      <h1 className="mt-1 max-w-2xl text-2xl font-semibold tracking-tight text-stone-900 dark:text-white sm:text-3xl">{heading}</h1>
      <p className="mt-3 max-w-2xl text-stone-600 dark:text-stone-300">{text}</p>
    </div>
  );
}
