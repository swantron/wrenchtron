import { Suspense } from "react";
import type { Metadata } from "next";
import { SampleGarage } from "@/components/demo/SampleGarage";
import { SamplePitch } from "@/components/demo/SamplePitch";

const TITLE = "Sample garage — Wrenchtron";
const DESCRIPTION = "Try the maintenance log on a sample garage: a truck, a mower, and what each one needs next. No sign-up.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "https://wrenchtron.com/demo" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/demo",
    siteName: "Wrenchtron",
    type: "website",
    images: [{ url: "/og/wrenchtron.png", width: 1200, height: 630, alt: "Wrenchtron: know what's due on everything you own" }],
  },
};

export default function DemoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper"><SamplePitch sample="household" /></div>}>
      <SampleGarage sample="household" />
    </Suspense>
  );
}
