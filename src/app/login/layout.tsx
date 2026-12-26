import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Sign in — Wrenchtron" },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
