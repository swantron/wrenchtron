import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Never cache Firebase traffic (Firestore has its own offline cache; tokens and fleet data
// don't belong in Cache Storage) or Firebase Hosting's reserved /__/ paths, which carry the
// OAuth sign-in handler and its callback URLs.
const firebaseHostnames = [
  "firestore.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "www.googleapis.com",
  "apis.google.com",
  "accounts.google.com",
];
const bypass = (url: URL) =>
  firebaseHostnames.includes(url.hostname) ||
  url.hostname.endsWith(".firebaseio.com") ||
  url.hostname.endsWith(".firebaseapp.com") ||
  (url.origin === self.location.origin && url.pathname.startsWith("/__/"));

// Registered before Serwist's listener so it runs first. Not calling respondWith() leaves the
// request to the browser, but only stopping propagation keeps Serwist from answering it anyway
// (a bare `return` here did nothing). This matters beyond caching: Firestore holds a streaming
// request open for minutes, and while the worker is answering it the fetch event stays alive,
// which blocks a new worker from activating (even with skipWaiting), so deploys reach open
// apps minutes late. Same fix as drivetron.
self.addEventListener("fetch", (event) => {
  if (bypass(new URL(event.request.url))) event.stopImmediatePropagation();
});

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    // Query strings carry ids (/vehicles/detail?id=…, /join?g=…), not
    // different pages, so /vehicles/detail?id=x is served the precached /vehicles/detail.
    ignoreURLParametersMatching: [/.*/],
  },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: defaultCache,
});

serwist.addEventListeners();

// Earlier builds let Firestore and sign-in responses into these runtime caches. Drop them whenever
// a new worker activates; they only ever hold re-fetchable responses (vehicle photos refetch from
// Storage), and with the bypass above nothing sensitive goes back in.
self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all(["cross-origin", "others"].map((name) => caches.delete(name))));
});
