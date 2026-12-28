"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useGarage } from "@/components/garage/GarageProvider";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/ui/Toast";
import { createGarage } from "@/lib/firebase/garage";

const inputClass =
  "mt-1 w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-accent focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white dark:focus:border-accent";

function NewGarage() {
  const { user } = useAuth();
  const { setActiveGarage } = useGarage();
  const { showToast } = useToast();
  const router = useRouter();
  const [name, setName] = useState("");
  const [sites, setSites] = useState("");
  const [ownerName, setOwnerName] = useState<string | null>(null);
  const yourName = ownerName ?? user?.displayName ?? "";
  const [saving, setSaving] = useState(false);

  const siteNames = sites.split("\n").map((s) => s.trim()).filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true);
    try {
      const garageId = await createGarage(user, name, { siteNames, ownerName: yourName });
      setActiveGarage(garageId);
      router.replace("/vehicles");
    } catch (error) {
      console.error("Failed to create garage:", error);
      showToast("Couldn't create the garage. Please try again.", "error");
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-white">Set up a garage</h1>
      <p className="mt-2 text-stone-600 dark:text-stone-300">
        For a business, a club, or a second place you look after. You&apos;ll be the owner, and can add vehicles and invite people next.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-6">
        <label className="block text-sm font-medium text-stone-900 dark:text-white">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
            placeholder="Gallatin Delivery"
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-stone-900 dark:text-white">
          Your name <span className="font-normal text-stone-500 dark:text-stone-400">— shown on work you log</span>
          <input
            value={yourName}
            onChange={(e) => setOwnerName(e.target.value)}
            maxLength={60}
            autoComplete="name"
            placeholder="Joe S."
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-stone-900 dark:text-white">
          Sites <span className="font-normal text-stone-500 dark:text-stone-400">— one per line, only if vehicles live in more than one place</span>
          <textarea
            value={sites}
            onChange={(e) => setSites(e.target.value)}
            rows={3}
            placeholder={"Bozeman\nBillings"}
            className={inputClass}
          />
        </label>

        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="rounded bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-accent disabled:opacity-50 dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white"
        >
          {saving ? "Creating…" : "Create garage"}
        </button>
      </form>
    </div>
  );
}

export default function NewGaragePage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <NewGarage />
      </AppShell>
    </ProtectedRoute>
  );
}
