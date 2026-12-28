import { verdict, type VehicleDue } from "@/utils/due";

/** The answer to "what's due?", said out loud at the top of the garage. */
export function Verdict({ due, as: Heading = "h1" }: { due: VehicleDue[]; as?: "h1" | "h2" }) {
  const { headline, detail } = verdict(due);
  return (
    <>
      <Heading className="font-display text-4xl text-stone-900 dark:text-white sm:text-5xl">{headline}</Heading>
      <p className="mt-1 text-stone-600 wrap-anywhere dark:text-stone-300">{detail}</p>
    </>
  );
}
