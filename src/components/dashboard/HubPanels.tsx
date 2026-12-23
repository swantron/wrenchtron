import { MaintenanceHubOverview } from "./MaintenanceHubOverview";
import { TimelineView } from "./TimelineView";
import type { ActionItem } from "@/utils/maintenance";

export type HubPanel = "overview" | "timeline";

const PANELS: { key: HubPanel; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "timeline", label: "Timeline" },
];

/** The hub's two views, shared by /hub and the demo. */
export function HubPanels({
  panel,
  onPanel,
  items,
  readOnly = false,
}: {
  panel: HubPanel;
  onPanel: (panel: HubPanel) => void;
  items: ActionItem[];
  /** Sample data: logging goes to sign-in. */
  readOnly?: boolean;
}) {
  return (
    <>
      <div className="mb-8 flex gap-2">
        {PANELS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => onPanel(key)}
            aria-pressed={panel === key}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm ${panel === key
              ? "border-stone-900 bg-stone-900 text-white dark:border-white dark:bg-white dark:text-stone-900"
              : "border-stone-300 text-stone-700 hover:border-stone-500 dark:border-stone-700 dark:text-stone-300"
              }`}
          >
            {label}
          </button>
        ))}
      </div>
      {panel === "overview" ? (
        <MaintenanceHubOverview actionItems={items} readOnly={readOnly} />
      ) : (
        <TimelineView items={items} readOnly={readOnly} />
      )}
    </>
  );
}
