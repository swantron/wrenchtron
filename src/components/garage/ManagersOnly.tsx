import { useGarage } from "./GarageProvider";

/** For pages that change the garage itself. Security rules hold the same line. */
export function ManagersOnly({ children }: { children: React.ReactNode }) {
  const { canManage } = useGarage();
  if (canManage) return <>{children}</>;
  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-white">Managers do this</h1>
      <p className="mt-2 text-stone-600 dark:text-stone-300">Ask the garage&apos;s owner or a manager to add or change vehicles.</p>
    </div>
  );
}
