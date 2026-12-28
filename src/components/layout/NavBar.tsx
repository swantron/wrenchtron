"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useGarageDue } from "@/hooks/useGarageDue";
import { needsWork } from "@/utils/due";
import { useGarage } from "@/components/garage/GarageProvider";
import { AccountMenu } from "./AccountMenu";
import { AppHeader, PRIMARY_BUTTON } from "./AppHeader";

/** Which garage you're in, and a way to switch when you belong to several. */
function GarageName() {
  const { memberships, garageId, garage, setActiveGarage } = useGarage();
  const router = useRouter();
  const pathname = usePathname();
  if (memberships.length < 2) return null;
  return (
    <select
      value={garageId ?? ""}
      onChange={(e) => {
        setActiveGarage(e.target.value);
        // A vehicle's page means nothing in another garage
        if (!/^\/(vehicles|due|people)$/.test(pathname)) router.push("/vehicles");
      }}
      aria-label="Switch garage"
      className="min-h-11 min-w-0 max-w-44 truncate rounded border border-stone-300 bg-white px-2 text-sm dark:border-stone-700 dark:bg-stone-900"
    >
      {memberships.map((m) => (
        <option key={m.fleetId} value={m.fleetId}>
          {m.fleetId === garageId && garage ? garage.name : m.fleetName || "Garage"}
        </option>
      ))}
    </select>
  );
}

export function NavBar() {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const { due } = useGarageDue();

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
      context={<GarageName />}
      tabs={[
        { href: "/vehicles", label: "Garage", active: /^\/(vehicles|maintenance)/.test(pathname) },
        { href: "/due", label: "Due", active: pathname.startsWith("/due"), count: due.filter(needsWork).length },
        { href: "/people", label: "People", active: pathname.startsWith("/people") },
      ]}
    >
      <AccountMenu name={user.displayName || user.email || "Account"} />
    </AppHeader>
  );
}
