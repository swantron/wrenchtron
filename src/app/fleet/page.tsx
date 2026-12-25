"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { MovedPage } from "@/components/garage/MovedPage";

const RENAME = { van: "id" };

function Fleet() {
  const van = useSearchParams().get("van");
  return van ? <MovedPage to="/vehicles/detail" rename={RENAME} /> : <MovedPage to="/vehicles" />;
}

export default function Page() {
  return (
    <Suspense>
      <Fleet />
    </Suspense>
  );
}
