import { useState, useEffect } from "react";

export interface NHTSARecall {
  NHTSACampaignNumber: string;
  Component: string;
  Summary: string;
  Consequence: string;
  Remedy: string;
  ReportReceivedDate: string;
  Manufacturer: string;
}

// Hoisted outside the hook so setState calls happen in callbacks, not the effect body.
// NHTSA recallsByVehicle requires make/model/modelYear — it does not accept a VIN.
function fetchRecallsByVehicle(
  make: string,
  model: string,
  year: number,
  signal: AbortSignal,
  onResult: (recalls: NHTSARecall[]) => void,
  onError: (msg: string) => void,
): void {
  const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(make)}&model=${encodeURIComponent(model)}&modelYear=${year}`;
  fetch(url, { signal })
    .then(res => {
      // NHTSA answers 400 with an empty result list when it has nothing for that make/model/year
      if (!res.ok && res.status !== 400) throw new Error(`NHTSA returned ${res.status}`);
      return res.json();
    })
    .then(data => { onResult(data.results ?? []); })
    .catch(err => {
      if (err.name === "AbortError") return;
      onError("Could not load recall data from NHTSA.");
    });
}

interface UseRecallsResult {
  recalls: NHTSARecall[];
  loading: boolean;
  error: string | null;
}

export function useRecalls(
  make: string,
  model: string,
  year: number,
): UseRecallsResult {
  // null = fetch in-flight; [] = loaded with no results
  const [recalls, setRecalls] = useState<NHTSARecall[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!make || !model || !year) return;
    const controller = new AbortController();
    fetchRecallsByVehicle(make, model, year, controller.signal, setRecalls, setError);
    return () => { controller.abort(); };
  }, [make, model, year]);

  return {
    recalls: recalls ?? [],
    loading: !!make && !!model && !!year && recalls === null && error === null,
    error,
  };
}
