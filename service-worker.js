"use strict";

const CACHE_NAME = "just-train-website-v145";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./styles.css?v=145",
  "./app.js",
  "./app.js?v=145",
  "./workout-flow.js",
  "./workout-flow.js?v=138",
  "./training-report.js",
  "./training-report.js?v=144",
  "./training-report.css",
  "./training-report.css?v=144",
  "./vendor/pdf-lib.min.js",
  "./assets/report-logo.js",
  "./manifest.webmanifest",
  "./assets/logo.svg",
  "./assets/icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => caches.match("./index.html")));
    return;
  }
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});
