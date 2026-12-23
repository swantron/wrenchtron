"use client";

import { NavBar } from "./NavBar";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

export function AppShell({
  children,
  isDemo,
  demoActiveTab,
}: {
  children: React.ReactNode;
  isDemo?: boolean;
  demoActiveTab?: string;
}) {
  const isOnline = useOnlineStatus();

  return (
    <div className="min-h-screen bg-paper">
      <NavBar isDemo={isDemo} demoActiveTab={demoActiveTab} />
      {!isOnline && (
        <div className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-semibold text-white">
          You are offline. Changes will sync when reconnected.
        </div>
      )}
      <main className="pb-10">{children}</main>
    </div>
  );
}
