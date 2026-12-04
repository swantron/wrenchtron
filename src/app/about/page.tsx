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
                        <h1 className="text-4xl font-black tracking-tight text-gray-900 dark:text-white">
                            About Wrenchtron
                        </h1>
                        <div className="mt-6 max-w-xl space-y-4 text-lg leading-relaxed text-gray-600 dark:text-gray-300">
                            <p>
                                Wrenchtron keeps the service history for everything you own,
                                and tells you what&apos;s due. One app covers a household garage
                                and a delivery fleet.
                            </p>
                            <p>
                                You sign in with Google or an email link. Records, photos, and receipts stay
                                on Google&apos;s infrastructure, encrypted in transit and at rest.
                                A garage is visible only to you. A fleet is visible only to its members.
                            </p>
                        </div>
                    </section>

                    <InstallCard />

                    {user && (
                        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 p-6 dark:border-gray-800">
                            <div>
                                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Signed in</h2>
                                <p className="mt-1 text-gray-600 dark:text-gray-300">{user.displayName || user.email}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => void signOut()}
                                className="inline-flex min-h-11 items-center rounded-xl border border-gray-300 px-4 text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                            >
                                Sign out
                            </button>
                        </section>
                    )}

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            Get in touch
                        </h2>
                        <p className="mt-3 text-lg text-gray-900 dark:text-white">
                            Joseph Swanson
                        </p>
                        <p className="mt-1">
                            <a
                                href="mailto:joe@swantron.com"
                                className="inline-flex min-h-11 items-center text-lg font-semibold text-blue-600 hover:underline dark:text-blue-400"
                            >
                                joe@swantron.com
                            </a>
                        </p>
                        <p className="mt-1 flex flex-wrap gap-x-4">
                            <a
                                href="https://swantron.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center text-lg font-semibold text-blue-600 hover:underline dark:text-blue-400"
                            >
                                swantron.com
                            </a>
                            <a
                                href="https://tronswan.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center text-lg font-semibold text-blue-600 hover:underline dark:text-blue-400"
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
        <h3 className="font-semibold text-gray-900 dark:text-white">iOS (iPhone)</h3>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-gray-600 dark:text-gray-400">
            <li>Open Safari and go to wrenchtron.com</li>
            <li>Tap the &quot;Share&quot; icon (square with arrow)</li>
            <li>Scroll down and tap &quot;Add to Home Screen&quot;</li>
        </ol>
    </div>
);

const androidSteps = (
    <div>
        <h3 className="font-semibold text-gray-900 dark:text-white">Android</h3>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-gray-600 dark:text-gray-400">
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
            <section className="rounded-2xl bg-blue-50 p-6 dark:bg-blue-900/20 sm:p-8">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Installed</h2>
                <p className="mt-2 text-gray-600 dark:text-gray-400">
                    ✓ Running as an installed app on this device. Updates install on their own
                    when you open it.
                </p>
            </section>
        );
    }

    return (
        <section className="rounded-2xl bg-blue-50 p-6 dark:bg-blue-900/20 sm:p-8">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Add it to your home screen
            </h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400">
                Open wrenchtron.com in Safari or Chrome, then add it to your
                home screen. It opens like an app.
            </p>
            {install && (
                <button
                    type="button"
                    onClick={() => void install()}
                    className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-5 text-sm font-bold text-white hover:bg-blue-700"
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
                    <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">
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
