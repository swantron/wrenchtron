"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GaragePage } from "@/components/garage/GarageGate";
import { useAuth } from "@/hooks/useAuth";
import { useGarage } from "@/components/garage/GarageProvider";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  addSites,
  createInvite,
  deleteInvite,
  joinLink,
  leaveGarage,
  removeMember,
  renameGarage,
  setMemberRole,
  subscribeToInvites,
  subscribeToMembers,
} from "@/lib/firebase/garage";
import type { Garage, GarageInvite, GarageMember, GarageRole } from "@/types/garage";

const ROLE_LABELS: Record<GarageRole, string> = { owner: "Owner", manager: "Manager", tech: "Member" };
const ROLE_ORDER: Record<GarageRole, number> = { owner: 0, manager: 1, tech: 2 };
const ROLE_HELP = {
  tech: "Logs work and marks vehicles down or fixed.",
  manager: "Also adds and edits vehicles, invites members, and can change any log.",
} as const;

const inputClass =
  "w-full rounded border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 placeholder-stone-400 focus:border-accent focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white sm:text-sm dark:focus:border-accent";
const buttonClass =
  "rounded bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-accent disabled:opacity-50 dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white";
const linkButtonClass =
  "text-sm text-stone-600 underline-offset-4 hover:text-stone-900 hover:underline dark:text-stone-300 dark:hover:text-white";

type Pending =
  | { kind: "remove"; member: GarageMember }
  | { kind: "leave" };

function People() {
  const { user } = useAuth();
  const { garageId, garage, member: me, canManage: isManager } = useGarage();
  const { showToast } = useToast();
  const router = useRouter();

  const [members, setMembers] = useState<{ garageId: string; list: GarageMember[] } | null>(null);
  const [invites, setInvites] = useState<{ garageId: string; list: GarageInvite[] } | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<GarageInvite["role"]>("tech");
  const [sending, setSending] = useState(false);
  const [justInvited, setJustInvited] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  const isOwner = me?.role === "owner";

  useEffect(() => {
    if (!garageId || !me) return;
    return subscribeToMembers(garageId, (list) => setMembers({ garageId, list }));
  }, [garageId, me]);

  useEffect(() => {
    if (!garageId || !isManager) return;
    return subscribeToInvites(garageId, (list) => setInvites({ garageId, list }));
  }, [garageId, isManager]);

  if (!garageId || !garage || !me || !user) return null;

  const memberList = (members?.garageId === garageId ? members.list : [])
    .slice()
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.displayName.localeCompare(b.displayName));
  const inviteList = (invites?.garageId === garageId ? invites.list : []).slice().sort((a, b) => a.email.localeCompare(b.email));

  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address) return;
    if (memberList.some((m) => m.email.toLowerCase() === address)) {
      showToast(`${address} is already here.`, "info");
      return;
    }
    setSending(true);
    try {
      await createInvite(garageId, garage.name, address, isOwner ? role : "tech", user);
      setJustInvited(address);
      setEmail("");
    } catch (error) {
      console.error("Failed to invite:", error);
      showToast("Couldn't create the invite. Please try again.", "error");
    } finally {
      setSending(false);
    }
  };

  const confirmPending = async () => {
    if (!pending) return;
    const action = pending;
    setPending(null);
    try {
      if (action.kind === "remove") {
        await removeMember(garageId, action.member.uid);
        showToast(`Removed ${action.member.displayName}.`, "success");
      } else {
        await leaveGarage(garageId, user.uid);
        router.push("/vehicles");
      }
    } catch (error) {
      console.error("Failed to update team:", error);
      showToast("That didn't work. Please try again.", "error");
    }
  };

  const changeRole = async (target: GarageMember, next: Exclude<GarageRole, "owner">) => {
    try {
      await setMemberRole(garageId, target.uid, next);
    } catch (error) {
      console.error("Failed to change role:", error);
      showToast("Couldn't change the role. Please try again.", "error");
    }
  };

  const canRemove = (m: GarageMember) =>
    m.uid !== user.uid && m.role !== "owner" && (isOwner || (isManager && m.role === "tech"));

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-white sm:text-3xl">People</h1>
      <p className="mt-1 text-stone-600 dark:text-stone-300">
        Everyone here sees every vehicle in {garage.name} and can log work on it.
      </p>

      {isManager && (
        <section className="mt-8 rounded-lg border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="font-semibold text-stone-900 dark:text-white">Invite someone</h2>
          <form onSubmit={sendInvite} className="mt-4 space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300">Their email</span>
              <input
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
                className={inputClass}
              />
            </label>
            {isOwner && (
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-stone-700 dark:text-stone-300">Role</legend>
                <div className="space-y-2">
                  {(["tech", "manager"] as const).map((r) => (
                    <label key={r} className="flex items-start gap-2 text-sm">
                      <input
                        type="radio"
                        name="role"
                        checked={role === r}
                        onChange={() => setRole(r)}
                        className="mt-0.5 h-4 w-4 accent-accent"
                      />
                      <span>
                        <span className="font-medium text-stone-900 dark:text-white">{ROLE_LABELS[r]}</span>
                        <span className="text-stone-500 dark:text-stone-400"> — {ROLE_HELP[r]}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <button type="submit" disabled={sending || !email.trim()} className={buttonClass}>
              {sending ? "Inviting…" : "Invite"}
            </button>
          </form>

          {justInvited && (
            <div className="mt-5 rounded border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-700/60 dark:bg-amber-950/40">
              <p className="font-medium text-stone-900 dark:text-white">Now send {justInvited} the join link</p>
              <p className="mt-1 text-stone-600 dark:text-stone-300">
                Wrenchtron doesn&apos;t email invites. Text or email this link; they sign in with {justInvited} and
                they&apos;re in.
              </p>
              <ShareLink garageName={garage.name} url={joinLink(garageId)} className="mt-3" />
            </div>
          )}
        </section>
      )}

      {isManager && inviteList.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold text-stone-900 dark:text-white">Waiting to join</h2>
          <ul className="mt-3 divide-y divide-stone-200 border-y border-stone-200 dark:divide-stone-800 dark:border-stone-800">
            {inviteList.map((inv) => (
              <li key={inv.email} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900 dark:text-white">{inv.email}</p>
                  <p className="text-sm text-stone-500 dark:text-stone-400">Invited as {ROLE_LABELS[inv.role].toLowerCase()}</p>
                </div>
                <div className="flex items-center gap-4">
                  <ShareLink garageName={garage.name} url={joinLink(garageId)} compact />
                  <button
                    onClick={() =>
                      deleteInvite(garageId, inv.email).catch((error) => {
                        console.error("Failed to cancel invite:", error);
                        showToast("Couldn't cancel the invite.", "error");
                      })
                    }
                    className={linkButtonClass}
                  >
                    Cancel
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-semibold text-stone-900 dark:text-white">
          Members <span className="font-normal text-stone-500 dark:text-stone-400">{memberList.length || ""}</span>
        </h2>
        <ul className="mt-3 divide-y divide-stone-200 border-y border-stone-200 dark:divide-stone-800 dark:border-stone-800">
          {memberList.map((m) => (
            <li key={m.uid} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-stone-900 dark:text-white">
                  {m.displayName || m.email}
                  {m.uid === user.uid && <span className="font-normal text-stone-500 dark:text-stone-400"> (you)</span>}
                </p>
                {m.displayName && m.displayName !== m.email && (
                  <p className="truncate text-sm text-stone-500 dark:text-stone-400">{m.email}</p>
                )}
              </div>
              <div className="flex items-center gap-4">
                {isOwner && m.role !== "owner" ? (
                  <select
                    value={m.role}
                    onChange={(e) => changeRole(m, e.target.value as Exclude<GarageRole, "owner">)}
                    aria-label={`Role for ${m.displayName || m.email}`}
                    className="rounded border border-stone-300 bg-white px-2 py-1 text-sm dark:border-stone-700 dark:bg-stone-900"
                  >
                    <option value="tech">Member</option>
                    <option value="manager">Manager</option>
                  </select>
                ) : (
                  <span className="text-sm text-stone-500 dark:text-stone-400">{ROLE_LABELS[m.role]}</span>
                )}
                {canRemove(m) && (
                  <button onClick={() => setPending({ kind: "remove", member: m })} className={linkButtonClass}>
                    Remove
                  </button>
                )}
                {m.uid === user.uid && m.role !== "owner" && (
                  <button onClick={() => setPending({ kind: "leave" })} className={linkButtonClass}>
                    Leave
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {isManager && <Settings key={garageId} garageId={garageId} garage={garage} uid={user.uid} />}

      <ConfirmDialog
        open={!!pending}
        title={pending?.kind === "leave" ? `Leave ${garage.name}?` : `Remove ${pending?.kind === "remove" ? pending.member.displayName : ""}?`}
        description={
          pending?.kind === "leave"
            ? "You'll lose access to its vehicles and history. Someone will have to invite you again."
            : "They'll lose access right away. The work they logged stays in each vehicle's history."
        }
        confirmLabel={pending?.kind === "leave" ? "Leave" : "Remove"}
        destructive
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

/** The garage's name, and its sites if it has more than one place. */
function Settings({ garageId, garage, uid }: { garageId: string; garage: Garage; uid: string }) {
  const { showToast } = useToast();
  const [name, setName] = useState(garage.name);
  const [site, setSite] = useState("");
  const [saving, setSaving] = useState(false);

  const run = async (work: () => Promise<unknown>, done: string) => {
    setSaving(true);
    try {
      await work();
      showToast(done, "success");
    } catch (error) {
      console.error("Failed to save garage settings:", error);
      showToast("Couldn't save that. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mt-12 border-t border-stone-200 pt-8 dark:border-stone-800">
      <h2 className="font-semibold text-stone-900 dark:text-white">Garage</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => renameGarage(garageId, name, uid), "Renamed.");
        }}
        className="mt-4 flex items-end gap-3"
      >
        <label className="block min-w-0 flex-1">
          <span className="mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} className={inputClass} />
        </label>
        <button type="submit" disabled={saving || !name.trim() || name.trim() === garage.name} className={buttonClass}>
          Rename
        </button>
      </form>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await addSites(garageId, garage.sites, [site]);
            setSite("");
          }, "Site added.");
        }}
        className="mt-5 flex items-end gap-3"
      >
        <label className="block min-w-0 flex-1">
          <span className="mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300">
            Sites <span className="font-normal text-stone-500 dark:text-stone-400">— only if vehicles live in more than one place</span>
          </span>
          <input value={site} onChange={(e) => setSite(e.target.value)} maxLength={60} placeholder="North yard" className={inputClass} />
        </label>
        <button type="submit" disabled={saving || !site.trim()} className={buttonClass}>
          Add
        </button>
      </form>
      {garage.sites.length > 0 && (
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">{garage.sites.map((s) => s.name).join(", ")}</p>
      )}
    </section>
  );
}

/** Copy, or on a phone hand it to the share sheet (Messages, WhatsApp, email…). */
function ShareLink({
  garageName,
  url,
  compact = false,
  className = "",
}: {
  garageName: string;
  url: string;
  compact?: boolean;
  className?: string;
}) {
  const { showToast } = useToast();
  const text = `Join ${garageName} on Wrenchtron to see the vehicles and log work on them:`;
  // Only rendered after the garage loads, never in the static prerender
  const label = typeof navigator !== "undefined" && typeof navigator.share === "function" ? "Send link" : "Copy link";

  const share = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `Join ${garageName}`, text, url });
        return;
      } catch (error) {
        if ((error as DOMException)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied.", "success");
    } catch {
      showToast(url, "info");
    }
  };

  if (compact) {
    return (
      <button onClick={share} className={linkButtonClass}>
        {label}
      </button>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <code className="min-w-0 max-w-full truncate rounded bg-white px-2 py-1.5 text-xs text-stone-700 dark:bg-stone-950 dark:text-stone-300">
        {url}
      </code>
      <button onClick={share} className={buttonClass}>
        {label}
      </button>
    </div>
  );
}

export default function PeoplePage() {
  return (
    <GaragePage>
      <People />
    </GaragePage>
  );
}
