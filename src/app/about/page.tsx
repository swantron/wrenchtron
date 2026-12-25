"use client";

import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { useInstall } from "@/hooks/useInstall";
import { signOut } from "@/lib/firebase/auth";

export default function AboutPage() {
    const { user } = useAuth();
    return (
        <AppShell>
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
                <div className="space-y-12">
                    <section>
                        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-white">
                            About Wrenchtron
                        </h1>
                        <div className="mt-6 max-w-xl space-y-4 text-lg leading-relaxed text-stone-600 dark:text-stone-300">
                            <p>
                                Wrenchtron keeps the service history for everything you own,
                                and tells you what&apos;s due. It&apos;s the same app for two cars and a
                                mower or a yard of delivery vans.
                            </p>
                            <p>
                                You sign in with Google or an email link. Records, photos, and receipts stay
                                on Google&apos;s infrastructure, encrypted in transit and at rest.
                                A garage is visible only to you and the people you invite.
                            </p>
                        </div>
                    </section>

                    <InstallCard />

                    {user && (
                        <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-stone-200 p-6 dark:border-stone-800">
                            <div>
                                <h2 className="text-lg font-semibold text-stone-900 dark:text-white">Signed in</h2>
                                <p className="mt-1 text-stone-600 dark:text-stone-300">{user.displayName || user.email}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => void signOut()}
                                className="inline-flex min-h-11 items-center rounded border border-stone-300 px-4 text-sm font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                            >
                                Sign out
                            </button>
                        </section>
                    )}

                    <section>
                        <h2 className="text-2xl font-semibold text-stone-900 dark:text-white">
                            Get in touch
                        </h2>
                        <p className="mt-3 text-lg text-stone-900 dark:text-white">
                            Joseph Swanson
                        </p>
                        <p className="mt-1">
                            <a
                                href="mailto:joe@swantron.com"
                                className="inline-flex min-h-11 items-center text-lg font-semibold text-stone-900 underline underline-offset-4 dark:text-white decoration-accent"
                            >
                                joe@swantron.com
                            </a>
                        </p>
                        <p className="mt-1 flex flex-wrap gap-x-4">
                            <a
                                href="https://swantron.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center text-lg font-semibold text-stone-900 underline underline-offset-4 dark:text-white decoration-accent"
                            >
                                swantron.com
                            </a>
                            <a
                                href="https://tronswan.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center text-lg font-semibold text-stone-900 underline underline-offset-4 dark:text-white decoration-accent"
                            >
                                tronswan.com
                            </a>
                        </p>
                    </section>
                </div>
            </div>
        </AppShell>
    );
}

const iosSteps = (
    <div>
        <h3 className="font-semibold text-stone-900 dark:text-white">iOS (iPhone)</h3>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-stone-600 dark:text-stone-400">
            <li>Open Safari and go to wrenchtron.com</li>
            <li>Tap the &quot;Share&quot; icon (square with arrow)</li>
            <li>Scroll down and tap &quot;Add to Home Screen&quot;</li>
        </ol>
    </div>
);

const androidSteps = (
    <div>
        <h3 className="font-semibold text-stone-900 dark:text-white">Android</h3>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-stone-600 dark:text-stone-400">
            <li>Open Chrome and go to wrenchtron.com</li>
            <li>Tap the three dots (menu)</li>
            <li>Tap &quot;Install app&quot; or &quot;Add to Home Screen&quot;</li>
        </ol>
    </div>
);

/**
 * The prerendered page (and search engines) get both sets of steps. Once it runs on a device it
 * says whether this is already the installed app, offers a one-tap install where the browser
 * allows it (Chrome, Edge, Android), and narrows the steps to that phone.
 */
function InstallCard() {
    const { installed, platform, install } = useInstall();

    if (installed) {
        return (
            <section className="rounded-lg border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900 sm:p-8">
                <h2 className="text-2xl font-semibold text-stone-900 dark:text-white">Installed</h2>
                <p className="mt-2 text-stone-600 dark:text-stone-400">
                    ✓ Running as an installed app on this device. Updates install on their own
                    when you open it.
                </p>
            </section>
        );
    }

    return (
        <section className="rounded-lg border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900 sm:p-8">
            <h2 className="text-2xl font-semibold text-stone-900 dark:text-white">
                Add it to your home screen
            </h2>
            <p className="mt-2 text-stone-600 dark:text-stone-400">
                It opens like an app.
            </p>
            {install && (
                <button
                    type="button"
                    onClick={() => void install()}
                    className="mt-6 inline-flex min-h-11 items-center rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-5 text-sm font-semibold dark:hover:bg-accent dark:hover:text-white"
                >
                    Install Wrenchtron
                </button>
            )}
            {platform === "ios" ? (
                <div className="mt-6">{iosSteps}</div>
            ) : platform === "android" ? (
                !install && <div className="mt-6">{androidSteps}</div>
            ) : platform === "other" ? (
                !install && (
                    <p className="mt-4 text-sm text-stone-600 dark:text-stone-400">
                        On a phone, open wrenchtron.com and add it to your home screen. On a
                        computer, Chrome and Edge offer an install icon in the address bar.
                    </p>
                )
            ) : (
                <div className="mt-6 grid gap-8 sm:grid-cols-2">
                    {iosSteps}
                    {androidSteps}
                </div>
            )}
        </section>
    );
}
