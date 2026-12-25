"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

/** Sends a signed-in person to their garage. Renders nothing, so the landing
 * page stays in the HTML a crawler saves. */
export function HomeRedirect() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace("/vehicles");
  }, [user, loading, router]);

  return null;
}
