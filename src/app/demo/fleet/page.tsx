import { Suspense } from "react";
import type { Metadata } from "next";
import { SampleGarage } from "@/components/demo/SampleGarage";
import { SamplePitch } from "@/components/demo/SamplePitch";

const TITLE = "Van maintenance log with photo proof — Wrenchtron";
const DESCRIPTION =
  "Know what was done to every van, and see the proof: photo-verified maintenance across every site. Try it on 80 sample vans, or start your own.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "https://wrenchtron.com/demo/fleet" },
  // What shows when the link is texted or posted
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/demo/fleet",
    siteName: "Wrenchtron",
    type: "website",
    images: [{ url: "/og/fleet-demo.png", width: 1200, height: 630, alt: "Wrenchtron fleet board with vans down, overdue, and due soon" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og/fleet-demo.png"],
  },
};

export default function FleetDemoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper"><SamplePitch sample="delivery" /></div>}>
      <SampleGarage sample="delivery" />
    </Suspense>
  );
}
