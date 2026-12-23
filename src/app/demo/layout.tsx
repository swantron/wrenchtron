import type { Metadata } from "next";

const DESCRIPTION =
  "A sample maintenance log for a truck, a mower, and the rest of a household garage. The overdue work comes first. Start your own from the demo.";

export const metadata: Metadata = {
  title: { absolute: "Garage maintenance log demo — Wrenchtron" },
  description: DESCRIPTION,
  alternates: { canonical: "https://wrenchtron.com/demo" },
  openGraph: {
    title: "Garage maintenance log demo — Wrenchtron",
    description: DESCRIPTION,
    url: "/demo",
    images: [{ url: "/og/wrenchtron.png", width: 1200, height: 630, alt: "Wrenchtron: know what's due on everything you own" }],
  },
};

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
