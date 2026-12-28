export type Sample = "household" | "delivery";

export const SAMPLES: Record<Sample, { path: string; label: string; heading: string; text: string; invite: string }> = {
  household: {
    path: "/demo",
    label: "This is a sample garage. Nothing you log here is kept.",
    heading: "Everything you own, and what it needs next.",
    text: "Open one to see its history, or log a job and watch its sticker change.",
    invite: "See the sample household",
  },
  delivery: {
    path: "/demo/fleet",
    label: "Demo Delivery Co. These are sample vans with drawn photos.",
    heading: "Know what was done to every van, and see the proof.",
    text: "Whoever does the work snaps the odometer, the part, and the invoice. You see it from one place, whichever yard or shop it was done in.",
    invite: "See it with 80 vans",
  },
};

/** What a demo is, above the board. Also what's in the page before the sample data is drawn, for search engines and link previews. */
export function SamplePitch({ sample }: { sample: Sample }) {
  const { label, heading, text } = SAMPLES[sample];
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-6 sm:px-6">
      <div className="border-l-[3px] border-accent pl-4">
        <h1 className="font-semibold text-stone-900 dark:text-white">{heading}</h1>
        <p className="mt-0.5 max-w-3xl text-stone-600 dark:text-stone-300">{text}</p>
        <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">{label}</p>
      </div>
    </div>
  );
}
