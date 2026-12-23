"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { rememberArea } from "@/lib/homeArea";
import { useAuth } from "@/hooks/useAuth";
import { AccountMenu } from "@/components/layout/AccountMenu";
import { AppHeader } from "@/components/layout/AppHeader";
import { useFleet } from "./FleetProvider";

const ROLE_LABELS = { owner: "Owner", manager: "Manager", tech: "Tech" } as const;

export function FleetShell({ children }: { children: React.ReactNode }) {
  const { memberships, fleetId, member, setActiveFleet } = useFleet();
  const { user } = useAuth();
  const pathname = usePathname();
  useEffect(() => rememberArea("fleet"), []);
  const nav = [
    { href: "/fleet", label: "Board" },
    { href: "/fleet/team", label: "Team" },
    { href: "/vehicles", label: "Garage" },
  ];

  return (
    <div className="min-h-screen bg-paper text-stone-900 dark:text-stone-100">
      <AppHeader
        home="/fleet"
        tabs={member ? nav.map((item) => ({ ...item, active: pathname === item.href })) : undefined}
        context={
          <>
            {memberships.length > 1 ? (
              <select
                value={fleetId ?? ""}
                onChange={(e) => setActiveFleet(e.target.value)}
                aria-label="Switch fleet"
                className="min-w-0 truncate rounded border border-stone-300 bg-white px-2 py-1 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                {memberships.map((m) => (
                  <option key={m.fleetId} value={m.fleetId}>
                    {m.fleetName}
                  </option>
                ))}
              </select>
            ) : (
              memberships[0] && (
                <span className="hidden truncate text-sm text-stone-500 sm:inline dark:text-stone-400">{memberships[0].fleetName}</span>
              )
            )}
            {member && <span className="hidden text-sm text-stone-400 sm:inline">{ROLE_LABELS[member.role]}</span>}
          </>
        }
      >
        {user && <AccountMenu name={user.displayName || user.email || "Account"} />}
      </AppHeader>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
    </div>
  );
}
