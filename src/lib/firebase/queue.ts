/**
 * Waits for the server, but not forever. Offline, Firestore has already applied
 * the write on this device (every screen shows it) and sends it once there's
 * signal, so there's no reason to hold a form on "Saving…". Resolves false
 * while the write is still queued.
 */
export async function sentOrQueued(write: Promise<unknown>, label: string, waitMs = 5000): Promise<boolean> {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const sent = write.then(() => true);
  const acked = await Promise.race([
    sent,
    new Promise<false>((resolve) => setTimeout(() => resolve(false), offline ? 150 : waitMs)),
  ]);
  if (!acked) sent.catch((error) => console.error(`Queued ${label} was rejected:`, error));
  return acked;
}

/**
 * For reading documents: a server timestamp that hasn't been to the server yet
 * reads as this device's time instead of null. Offline that can last for days.
 */
export const LOCAL_TIMES = { serverTimestamps: "estimate" } as const;
