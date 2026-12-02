
/* BLOOM - OFFLINE SERVICE WORKER */

"use strict";

const CACHE_NAME = "bloom-v1.0.0";

const CORE_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./puzzle.js",
  "./audio.js",
  "./countries.json",
  "./manifest.json",
  "./assets/bloom-home.PNG",
  "./assets/bloom-logo.PNG",
  "./assets/icon-180.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png"
];

const PHOTO_GROUPS = {
  turkiye: [
    "istanbul",
    "kapadokya",
    "pokut",
    "kaleici",
    "alacati"
  ],
  italya: [
    "venedik",
    "roma",
    "positano",
    "toskana",
    "como"
  ],
  fransa: [
    "paris",
    "provence",
    "colmar",
    "nice",
    "mont-saint-michel"
  ],
  japonya: [
    "fuji",
    "kyoto",
    "bambu",
    "tokyo",
    "sakura"
  ],
  isvicre: [
    "lauterbrunnen",
    "matterhorn",
    "grindelwald",
    "luzern",
    "brienz"
  ],
  yunanistan: [
    "santorini",
    "mikonos",
    "atina",
    "meteora",
    "navagio"
  ]
};

const PHOTO_FILES = Object.entries(
  PHOTO_GROUPS
).flatMap(([country, photos]) =>
  photos.map(photo =>
    `./assets/photos/${country}/${photo}.jpg`
  )
);

const ALL_FILES = [
  ...CORE_FILES,
  ...PHOTO_FILES
];

/* INSTALL */

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(
        CACHE_NAME
      );

      await cache.addAll(
        ALL_FILES.map(file =>
          new Request(file, {
            cache: "reload"
          })
        )
      );

      await self.skipWaiting();
    })()
  );
});

/* ACTIVATE */

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith("bloom-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

/* NETWORK AND OFFLINE CACHE */

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  if (
    url.origin !== self.location.origin ||
    !url.href.startsWith(
      self.registration.scope
    )
  ) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(
        CACHE_NAME
      );

      try {
        const response = await fetch(request);

        if (response.ok) {
          await cache.put(
            request,
            response.clone()
          );

          return response;
        }

        const cached = await cache.match(
          request,
          { ignoreSearch: true }
        );

        return cached || response;

      } catch (error) {
        const cached = await cache.match(
          request,
          { ignoreSearch: true }
        );

        if (cached) return cached;

        if (request.mode === "navigate") {
          const home = await cache.match(
            "./index.html"
          );

          if (home) return home;
        }

        return new Response(
          "BLOOM - Dosya çevrimdışı kullanılamıyor.",
          {
            status: 503,
            headers: {
              "Content-Type":
                "text/plain; charset=utf-8"
            }
          }
        );
      }
    })()
  );
});
