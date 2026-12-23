/** A W that is an open-end wrench, gripping a nut. The tile is ink in light mode
 * and paper in dark mode; the nut is the same rust in both. The app icons in
 * public/icons use the ink tile. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <rect width="512" height="512" rx="112" className="fill-stone-900 dark:fill-stone-100" />
      <g transform="translate(256 256) scale(0.92) translate(-256 -256)">
        <path
          className="fill-stone-50 stroke-stone-50 dark:fill-stone-900 dark:stroke-stone-900"
          strokeWidth="10"
          strokeLinejoin="round"
          d="M56 96H164.1L178.1 110V235L256 280L333.9 235V110L347.9 96H456L352 416H308L256 340L204 416H160Z"
        />
        <path className="fill-accent" fillRule="evenodd" d="M256 120L316.6 155V225L256 260L195.4 225V155ZM229 190a27 27 0 1 0 54 0a27 27 0 1 0 -54 0Z" />
      </g>
    </svg>
  );
}
