import { useId } from "react";

/** The W made of two wrenches, with the nut between them. Ink follows the text
 * color, so it works on paper and in dark mode. App icons: public/icons/icon.svg. */
export function Logo({ className }: { className?: string }) {
  const id = `mark${useId().replace(/\W/g, "")}`;
  return (
    <svg viewBox="44 38 424 424" aria-hidden="true" className={className}>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
        <polyline points="122,152 180,390 256,250 332,390 390,152" fill="none" stroke="#fff" strokeWidth="54" strokeLinecap="round" strokeLinejoin="round"/>
        <path transform="translate(122 152) rotate(-13.69)" d="M-54 -50H54V15.0L32.0 50H-32.0L-54 15.0Z" fill="#fff" stroke="#fff" strokeWidth="20" strokeLinejoin="round"/>
        <path transform="translate(390 152) rotate(13.69)" d="M-54 -50H54V15.0L32.0 50H-32.0L-54 15.0Z" fill="#fff" stroke="#fff" strokeWidth="20" strokeLinejoin="round"/>
        <path transform="translate(122 152) rotate(-13.69)" d="M-27 -120V-5.0L-13.5 16.0H13.5L27 -5.0V-120Z" fill="#000"/>
        <path transform="translate(390 152) rotate(13.69)" d="M-27 -120V-5.0L-13.5 16.0H13.5L27 -5.0V-120Z" fill="#000"/>
        <polygon points="311.4,254.0 256.0,286.0 200.6,254.0 200.6,190.0 256.0,158.0 311.4,190.0" fill="#000"/>
      </mask>
      <rect width="512" height="512" fill="currentColor" mask={`url(#${id})`} />
      <path
        className="fill-accent"
        fillRule="evenodd"
        d="M299.3 247.0L256.0 272.0L212.7 247.0L212.7 197.0L256.0 172.0L299.3 197.0ZM236 222a20 20 0 1 0 40 0a20 20 0 1 0 -40 0Z"
      />
    </svg>
  );
}
