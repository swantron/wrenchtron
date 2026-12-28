import type { StickerFace } from "@/utils/due";

// The service sticker: the one a shop puts on the windshield, for every
// vehicle. It's Wrenchtron's one signature, so it's the same object wherever a
// vehicle's next job is the point: home page, cards, vehicle page. It stays
// white paper in dark mode, because it's a thing and not a panel.

const BAND: Record<StickerFace["tone"], { label: string; className: string; nut: string }> = {
  overdue: { label: "Overdue", className: "bg-red-600 text-white", nut: "fill-white" },
  due_soon: { label: "Due soon", className: "bg-amber-400 text-stone-900", nut: "fill-stone-900" },
  ok: { label: "Next due", className: "bg-stone-900 text-white", nut: "fill-accent" },
  blank: { label: "Next due", className: "bg-stone-300 text-stone-700", nut: "fill-stone-500" },
};

/** The nut from the logo. */
function Nut({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 ${className}`}>
      <path fillRule="evenodd" d="M12 1.5 21 6.75v10.5L12 22.5 3 17.25V6.75ZM8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z" />
    </svg>
  );
}

const SIZE = {
  sm: { box: "w-36", pad: "px-2.5 pb-2 pt-1.5", band: "px-2.5 py-1 text-xs", service: "text-sm", big: "text-[1.625rem]", small: "text-xs" },
  lg: { box: "w-56", pad: "px-4 pb-3.5 pt-2.5", band: "px-4 py-1.5 text-sm", service: "text-base", big: "text-[2.5rem]", small: "text-sm" },
};

export function Sticker({ face, size = "sm", className = "" }: { face: StickerFace; size?: keyof typeof SIZE; className?: string }) {
  const band = BAND[face.tone];
  const s = SIZE[size];
  return (
    <div className={`overflow-hidden rounded-md bg-white text-stone-900 shadow-md ring-1 ring-stone-900/15 ${s.box} ${className}`}>
      <p className={`flex items-center justify-between gap-2 font-semibold ${s.band} ${band.className}`}>
        {band.label}
        <Nut className={band.nut} />
      </p>
      <div className={s.pad}>
        {face.service && <p className={`font-medium leading-tight ${s.service}`}>{face.service}</p>}
        <p className={`font-display leading-none ${s.big} ${face.service ? "mt-1" : ""} ${face.tone === "overdue" ? "text-red-600" : face.tone === "blank" ? "text-stone-500" : ""}`}>
          {face.big}
        </p>
        {face.small && <p className={`mt-1 leading-tight text-stone-600 ${s.small}`}>{face.small}</p>}
      </div>
    </div>
  );
}
