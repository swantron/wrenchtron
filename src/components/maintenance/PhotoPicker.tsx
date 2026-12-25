"use client";

import { useRef } from "react";
import { PHOTO_KIND_LABELS } from "@/components/garage/ServicePhoto";
import type { PhotoKind } from "@/types/maintenance";

export interface PhotoDraft {
  file: File;
  /** Local preview. */
  url: string;
  kind: PhotoKind;
}

const KINDS = Object.keys(PHOTO_KIND_LABELS) as PhotoKind[];

/** Photos for a job, each labelled with what it shows. Nothing uploads until the job is saved. */
export function PhotoPicker({
  photos,
  onChange,
  firstKind = "part",
  children,
}: {
  photos: PhotoDraft[];
  onChange: (photos: PhotoDraft[]) => void;
  /** What the first photo most likely shows. */
  firstKind?: PhotoKind;
  /** Photos already saved, shown before the new ones. */
  children?: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);

  const add = (files: FileList | null) => {
    const added = Array.from(files ?? [])
      .filter((f) => f.type.startsWith("image/"))
      .map((file, i): PhotoDraft => ({
        file,
        url: URL.createObjectURL(file),
        kind: photos.length === 0 && i === 0 ? firstKind : firstKind === "damage" ? "damage" : "part",
      }));
    if (added.length) onChange([...photos, ...added]);
  };

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300">Photos</span>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {children}
        {photos.map((p) => (
          <div key={p.url}>
            <PhotoTile
              src={p.url}
              onRemove={() => {
                URL.revokeObjectURL(p.url);
                onChange(photos.filter((other) => other.url !== p.url));
              }}
            />
            <select
              value={p.kind}
              onChange={(e) =>
                onChange(photos.map((other) => (other.url === p.url ? { ...other, kind: e.target.value as PhotoKind } : other)))
              }
              aria-label="What the photo shows"
              className="mt-1 w-full rounded border border-stone-300 bg-white px-1 py-1 text-xs dark:border-stone-700 dark:bg-stone-900"
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {PHOTO_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        ))}
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded border border-dashed border-stone-400 text-sm text-stone-600 hover:border-stone-900 hover:text-stone-900 dark:border-stone-600 dark:text-stone-400 dark:hover:border-white dark:hover:text-white"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8.5A1.5 1.5 0 014.5 7h2.3l1.4-2h7.6l1.4 2h2.3A1.5 1.5 0 0121 8.5v10a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18.5v-10z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          Add photo
        </button>
      </div>
      <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">The part, the receipt, the odometer.</p>
    </div>
  );
}

export function PhotoTile({ src, onRemove }: { src: string; onRemove: () => void }) {
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded bg-stone-100 dark:bg-stone-900">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="h-full w-full object-cover" />
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove photo"
        className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-base text-white"
      >
        ×
      </button>
    </div>
  );
}
