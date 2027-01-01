import type { Build } from "./worker";
import { readNotice } from "./notice";
import { usualPatience, usualPictures } from "./usual";
import { studioWorker } from "./worker";

declare const self: ServiceWorkerGlobalScope;
/** Written by `build.ts`. */
declare const __STUDIO_BUILD__: Build;

const worker = studioWorker(__STUDIO_BUILD__, {
  origin: self.location.origin,
  caches: self.caches,
  fetch: (request) => self.fetch(request),
  patience: usualPatience,
  mostPictures: usualPictures,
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

self.addEventListener("push", (event) => {
  const notice = readNotice(event.data?.text() ?? "", self.location.origin);
  if (!notice) return;
  const { title, body, tag, url } = notice;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/icon-192.png",
      data: url,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url: unknown = event.notification.data;
  if (typeof url === "string") {
    event.waitUntil(self.clients.openWindow(url));
  }
});
