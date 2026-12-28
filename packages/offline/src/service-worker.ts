import type { Build } from "./worker";
import { studioWorker } from "./worker";

declare const self: ServiceWorkerGlobalScope;
/** Written by `build.ts`. */
declare const __STUDIO_BUILD__: Build;

const worker = studioWorker(__STUDIO_BUILD__, {
  origin: self.location.origin,
  caches: self.caches,
  fetch: (request) => self.fetch(request),
  patience: 4000,
});

self.addEventListener("install", (event) => {
  event.waitUntil(worker.install());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(worker.activate());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const answer = worker.answer(request, {
    method: request.method,
    url: request.url,
    mode: request.mode,
    destination: request.destination,
    isPartial: request.headers.has("range"),
  });
  if (!answer) return;
  event.respondWith(answer.response);
  event.waitUntil(answer.rest);
});
