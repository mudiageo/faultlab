/// <reference lib="webworker" />
import { version } from "$app/env";
import { assets, immutable, prerendered } from "$app/manifest";

declare const self: ServiceWorkerGlobalScope;

const cacheName = `faultlab-${version}`;
const scope = self.registration.scope;
const toUrl = (path: string) => new URL(path.replace(/^\//, ""), scope).href;
const shellAssets = [
  scope,
  ...immutable.map((file) => toUrl(file.path)),
  ...assets.map((file) => toUrl(file.path)),
  ...prerendered.map((page) => toUrl(page.path)),
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) => cache.addAll(shellAssets)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== cacheName).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(request);
      if (cached) return cached;

      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch {
        return (await cache.match(scope)) ?? Response.error();
      }
    })(),
  );
});
