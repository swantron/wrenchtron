"use client";

import { useState, useMemo } from "react";
import { useRecalls, type NHTSARecall } from "@/hooks/useRecalls";
import { updateVehicle } from "@/lib/firebase/firestore";
import { useAuth } from "@/hooks/useAuth";
import type { Vehicle } from "@/types/firestore";

interface RecallPanelProps {
  vehicle: Vehicle;
}

function summarizeByComponent(recalls: NHTSARecall[]): string {
  const byComponent = new Map<string, number>();
  for (const r of recalls) {
    const key = r.Component.split(":")[0] || r.Component;
    byComponent.set(key, (byComponent.get(key) || 0) + 1);
  }
  const parts = Array.from(byComponent.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, count]) => `${count} ${name}`);
  return parts.join(", ");
}

export function RecallPanel({ vehicle }: RecallPanelProps) {
  const { user } = useAuth();
  const { recalls, loading, error } = useRecalls(vehicle.make, vehicle.model, vehicle.year);
  const [listExpanded, setListExpanded] = useState(false);

  // null = use vehicle prop; non-null = optimistic override after user action
  const [optimisticResolved, setOptimisticResolved] = useState<string[] | null>(null);
  const resolved = optimisticResolved ?? vehicle.resolvedRecalls ?? [];

  const pending = recalls.filter(r => !resolved.includes(r.NHTSACampaignNumber));
  const done = recalls.filter(r => resolved.includes(r.NHTSACampaignNumber));
  const summary = useMemo(() => summarizeByComponent(pending), [pending]);

  const handleResolve = async (campaignNumber: string) => {
    if (!user || !vehicle.id) return;
    const updated = [...resolved, campaignNumber];
    setOptimisticResolved(updated);
    await updateVehicle(user.uid, vehicle.id, { resolvedRecalls: updated });
  };

  const handleUnresolve = async (campaignNumber: string) => {
    if (!user || !vehicle.id) return;
    const updated = resolved.filter(n => n !== campaignNumber);
    setOptimisticResolved(updated);
    await updateVehicle(user.uid, vehicle.id, { resolvedRecalls: updated });
  };

  if (!vehicle.make || !vehicle.model || !vehicle.year) return null;

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-stone-500 dark:text-stone-400">
          Recalls
        </h3>
        {pending.length > 0 && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            {pending.length} by model
          </span>
        )}
      </div>
      <p className="mb-4 text-xs text-stone-400 dark:text-stone-500">
        Recalls for <strong>{vehicle.year} {vehicle.make} {vehicle.model}</strong> — not VIN-specific. Some may not apply to your vehicle.{" "}
        <a
          href={`https://www.nhtsa.gov/recalls${vehicle.vin ? `?vymm=${encodeURIComponent(vehicle.vin)}` : ""}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-stone-900 underline underline-offset-4 dark:text-white decoration-accent"
        >
          Check NHTSA with your VIN for exact results →
        </a>
      </p>

      {loading && (
        <p className="text-sm text-stone-400 dark:text-stone-500">Checking NHTSA records…</p>
      )}

      {error && (
        <p className="text-sm text-red-500 dark:text-red-400">{error}</p>
      )}

      {!loading && !error && recalls.length === 0 && (
        <p className="text-sm text-stone-400 dark:text-stone-500">NHTSA has no recalls on file for this make, model, and year.</p>
      )}

      {pending.length > 0 && (
        <div className="space-y-3">
          {!listExpanded ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-800/50 dark:bg-amber-900/10">
              <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
                {pending.length} pending recall{pending.length !== 1 ? "s" : ""}
              </p>
              {summary && (
                <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">{summary}</p>
              )}
              <button
                onClick={() => setListExpanded(true)}
                className="mt-3 text-sm font-semibold text-stone-900 underline underline-offset-4 hover:text-stone-600 dark:text-white dark:hover:text-stone-300 decoration-accent"
              >
                Show all →
              </button>
            </div>
          ) : (
            <>
              <button
                onClick={() => setListExpanded(false)}
                className="text-sm font-medium text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-300"
              >
                ← Collapse
              </button>
              <div className="space-y-3">
                {pending.map(recall => (
                  <RecallRow
                    key={recall.NHTSACampaignNumber}
                    recall={recall}
                    resolved={false}
                    onResolve={user ? () => handleResolve(recall.NHTSACampaignNumber) : undefined}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {done.length > 0 && (
        <div className={`space-y-3 ${pending.length > 0 ? "mt-4 border-t border-stone-100 pt-4 dark:border-stone-700" : ""}`}>
          <p className="text-xs font-semibold text-stone-400">Resolved</p>
          {done.map(recall => (
            <RecallRow
              key={recall.NHTSACampaignNumber}
              recall={recall}
              resolved={true}
              onUnresolve={user ? () => handleUnresolve(recall.NHTSACampaignNumber) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function RecallRow({
  recall,
  resolved,
  onResolve,
  onUnresolve,
}: {
  recall: NHTSARecall;
  resolved: boolean;
  onResolve?: () => void;
  onUnresolve?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`rounded-lg border p-3 ${resolved ? "border-stone-100 bg-stone-50/50 dark:border-stone-700/50 dark:bg-stone-900/20" : "border-amber-200 bg-amber-50/50 dark:border-amber-800/50 dark:bg-amber-900/10"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold ${resolved ? "text-stone-400" : "text-amber-700 dark:text-amber-400"}`}>
              {recall.NHTSACampaignNumber}
            </span>
            {resolved && (
              <span className="text-xs text-stone-400">✓ Resolved</span>
            )}
          </div>
          <p className={`mt-0.5 text-sm font-medium ${resolved ? "text-stone-400 dark:text-stone-500" : "text-stone-800 dark:text-stone-200"}`}>
            {recall.Component}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setExpanded(e => !e)}
            className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
          >
            {expanded ? "Less" : "Details"}
          </button>
          {!resolved && onResolve && (
            <button
              onClick={onResolve}
              className="rounded bg-green-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-green-700"
            >
              Mark Fixed
            </button>
          )}
          {resolved && onUnresolve && (
            <button
              onClick={onUnresolve}
              className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
            >
              Undo
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2 border-t border-stone-100 pt-3 text-xs text-stone-600 dark:border-stone-700 dark:text-stone-400">
          {recall.Summary && <p><span className="font-semibold">Summary:</span> {recall.Summary}</p>}
          {recall.Consequence && <p><span className="font-semibold">Consequence:</span> {recall.Consequence}</p>}
          {recall.Remedy && <p><span className="font-semibold">Remedy:</span> {recall.Remedy}</p>}
        </div>
      )}
    </div>
  );
}
