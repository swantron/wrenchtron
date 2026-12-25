"use client";

import { useCallback, useEffect, useState } from "react";
import type { LogPhoto } from "@/types/maintenance";
import { PHOTO_KIND_LABELS, ServicePhoto } from "./ServicePhoto";
import { useBackToClose } from "./useBackToClose";

interface Open {
  photo: LogPhoto;
  takenAt: Date;
  /** The lines under the photo: which vehicle, what was done, who and where. */
  title: string;
  lines: string[];
}

const label = (photo: LogPhoto) => photo.caption || PHOTO_KIND_LABELS[photo.kind];

/** A visit's photos as thumbnails; tapping one opens it full size with where it came from. */
export function Photos({
  photos,
  takenAt,
  title,
  lines,
  size = "sm",
  onView,
}: {
  photos: LogPhoto[];
  takenAt: Date;
  title: string;
  lines: string[];
  size?: "sm" | "md";
  /** Called when a photo is opened (the demo counts views). */
  onView?: (path: string) => void;
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const close = useCallback(() => setOpen(null), []);
  if (photos.length === 0) return null;
  return (
    <>
      <div className={size === "md" ? "grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap" : "flex flex-wrap gap-1.5"}>
        {photos.map((photo) => (
          <button
            key={photo.path}
            type="button"
            onClick={() => {
              onView?.(photo.path);
              setOpen({ photo, takenAt, title, lines });
            }}
            className={`${size === "md" ? "sm:w-36" : "w-16"} aspect-[4/3] overflow-hidden rounded-[3px] outline-offset-2 hover:outline hover:outline-2 hover:outline-stone-900 dark:hover:outline-stone-100`}
            aria-label={`View photo: ${label(photo)}`}
            title={label(photo)}
          >
            <ServicePhoto photo={photo} takenAt={takenAt} />
          </button>
        ))}
      </div>
      {open && <Lightbox state={open} onClose={close} />}
    </>
  );
}

function Lightbox({ state, onClose }: { state: Open; onClose: () => void }) {
  const close = useBackToClose("wrenchtronLightbox", onClose);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  const { photo, takenAt, title, lines } = state;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-4 backdrop-blur-sm"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label={label(photo)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          close();
        }}
        aria-label="Close photo"
        className="absolute right-3 top-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-5 sm:top-5"
      >
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <figure className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex max-h-[75vh] justify-center overflow-hidden rounded-md bg-black [&_img]:!h-auto [&_img]:max-h-[75vh] [&_img]:!w-auto [&_img]:!object-contain">
          <ServicePhoto photo={photo} takenAt={takenAt} showCaption />
        </div>
        <figcaption className="mt-3 text-sm text-stone-300 wrap-anywhere">
          <span className="font-medium text-white">{title}</span>
          {lines.filter(Boolean).map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </figcaption>
      </figure>
    </div>
  );
}
