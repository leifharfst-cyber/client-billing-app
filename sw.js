// Minimal service worker — exists only to satisfy browser installability
// requirements. No offline caching: all requests pass straight to the
// network so the app always reflects the current data files on disk.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
