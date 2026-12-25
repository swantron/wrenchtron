"use client";

import { useEffect, useState } from "react";
import { getFileURL } from "@/lib/firebase/storage";
import type { Vehicle } from "@/types/firestore";

/** Where to load a vehicle's photo from. Saved with the vehicle; looked up only for photos saved without a URL. */
export function useVehiclePhoto(vehicle: Pick<Vehicle, "photoUrl" | "photoPath">): string | null {
  const { photoUrl, photoPath } = vehicle;
  const known = photoUrl ?? (photoPath?.startsWith("/") ? photoPath : null);
  const [found, setFound] = useState<{ path: string; url: string } | null>(null);

  useEffect(() => {
    if (known || !photoPath) return;
    let active = true;
    getFileURL(photoPath).then(
      (url) => active && setFound({ path: photoPath, url }),
      () => {}
    );
    return () => {
      active = false;
    };
  }, [known, photoPath]);

  return known ?? (found && found.path === photoPath ? found.url : null);
}
