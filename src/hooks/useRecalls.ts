import { useState, useEffect } from "react";
import { recallModelNames } from "@/utils/recallModels";

export interface NHTSARecall {
  NHTSACampaignNumber: string;
  Component: string;
  Summary: string;
  Consequence: string;
  Remedy: string;
  ReportReceivedDate: string;
  Manufacturer: string;
}

interface RecallMatch {
  recalls: NHTSARecall[];
  /** The name NHTSA had recalls under, which can be shorter than the vehicle's model. */
  model: string;
}

// Hoisted outside the hook so setState calls happen in callbacks, not the effect body.
// NHTSA recallsByVehicle requires make/model/modelYear — it does not accept a VIN.
async function findRecalls(make: string, model: string, year: number, signal: AbortSignal): Promise<RecallMatch> {
  for (const name of recallModelNames(model)) {
    const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(make)}&model=${encodeURIComponent(name)}&modelYear=${year}`;
    const res = await fetch(url, { signal });
    // NHTSA answers 400 with an empty result list when it has nothing for that make/model/year
    if (!res.ok && res.status !== 400) throw new Error(`NHTSA returned ${res.status}`);
    const recalls: NHTSARecall[] = (await res.json()).results ?? [];
    if (recalls.length > 0) return { recalls, model: name };
  }
  return { recalls: [], model };
}

function fetchRecallsByVehicle(
  make: string,
  model: string,
  year: number,
  signal: AbortSignal,
  onResult: (match: RecallMatch) => void,
  onError: (msg: string) => void,
): void {
  findRecalls(make, model, year, signal)
    .then(onResult)
    .catch(err => {
      if (err.name === "AbortError") return;
      onError("Could not load recall data from NHTSA.");
    });
}

interface UseRecallsResult {
  recalls: NHTSARecall[];
  /** The model name the recalls were found under. */
  matchedModel: string;
  loading: boolean;
  error: string | null;
}

export function useRecalls(
  make: string,
  model: string,
  year: number,
): UseRecallsResult {
  // null = fetch in-flight
  const [match, setMatch] = useState<RecallMatch | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!make || !model || !year) return;
    const controller = new AbortController();
    fetchRecallsByVehicle(make, model, year, controller.signal, setMatch, setError);
    return () => { controller.abort(); };
  }, [make, model, year]);

  return {
    recalls: match?.recalls ?? [],
    matchedModel: match?.model ?? model,
    loading: !!make && !!model && !!year && match === null && error === null,
    error,
  };
}
