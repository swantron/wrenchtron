"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { hasFleetMembership } from "@/lib/firebase/fleet";
import { AccountMenu } from "./AccountMenu";
import { AppHeader, PRIMARY_BUTTON, SECONDARY_LINK } from "./AppHeader";

function useInFleet(uid: string | undefined): boolean {
  const [fleetUid, setFleetUid] = useState<string | null>(null);
  useEffect(() => {
    if (!uid) return;
    let active = true;
    hasFleetMembership(uid).then(
      (inFleet) => active && setFleetUid(inFleet ? uid : null),
      () => {}
    );
    return () => {
      active = false;
    };
  }, [uid]);
  return !!uid && fleetUid === uid;
}

export function NavBar({ isDemo, demoActiveTab = "garage" }: { isDemo?: boolean; demoActiveTab?: string }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const inFleet = useInFleet(isDemo ? undefined : user?.uid);

  if (isDemo) {
    return (
      <AppHeader
        home="/"
        tabs={[
          { href: "/demo?tab=garage", label: "Garage", active: demoActiveTab === "garage" },
          { href: "/demo?tab=hub", label: "Hub", active: demoActiveTab === "hub" },
          { href: "/demo/fleet", label: "Fleet", active: false },
        ]}
      >
        <Link href="/about" className={SECONDARY_LINK}>
          About
        </Link>
        <Link href="/login" className={PRIMARY_BUTTON}>
          Sign in
        </Link>
      </AppHeader>
    );
  }

  if (!user) {
    return (
      <AppHeader home="/">
        {!loading && (
          <Link href="/login" className={PRIMARY_BUTTON}>
            Sign in
          </Link>
        )}
      </AppHeader>
    );
  }

  return (
    <AppHeader
      home="/vehicles"
      tabs={[
        { href: "/vehicles", label: "Garage", active: pathname.startsWith("/vehicles") },
        { href: "/hub", label: "Hub", active: pathname.startsWith("/hub") },
        ...(inFleet ? [{ href: "/fleet", label: "Fleet", active: false }] : []),
      ]}
    >
      <AccountMenu name={user.displayName || user.email || "Account"} />
    </AppHeader>
  );
}
