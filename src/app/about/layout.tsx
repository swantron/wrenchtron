import type { Metadata } from "next";

const DESCRIPTION =
  "Wrenchtron is a maintenance log for every vehicle you look after, whether that's two cars and a mower or a yard of vans.";

export const metadata: Metadata = {
  title: { absolute: "About Wrenchtron — a maintenance log for every vehicle you look after" },
  description: DESCRIPTION,
  alternates: { canonical: "https://wrenchtron.com/about" },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
