// @ts-check
/**
 * sw.js — Service Worker Offline (Sayr Melograph & Intonation Lab)
 */

const CACHE_PREFIX = "sayr-melograph-";
const CACHE_NAME = "sayr-melograph-v1.6.0";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/icon.svg",
  "./styles/melograph.css",
  "./styles/themes.css",
  "./js/main.js",
  "./js/audio/pitchEngine.js",
  "./js/audio/synthEngine.js",
  "./js/audio/referenceSynth.js",
  "./js/audio/takeRecorder.js",
  "./js/audio/wakeLockGuard.js",
  "./js/core/database.js",
  "./js/core/modalEngine.js",
  "./js/core/pitchStabilizer.js",
  "./js/core/scalaTuning.js",
  "./js/core/uiRuntime.js",
  "./js/core/i18nToolsLocales.js",
  "./js/core/tuningComparator.js",
  "./js/core/intonationCoach.js",
  "./js/core/instrumentProfiles.js",
  "./js/core/expressiveAnalyzer.js",
  "./js/core/regionalPresets.js",
  "./js/core/themes.js",
  "./js/core/meloI18n.js",
  "./js/core/stateCodec.js",
  "./js/core/sayrPack.js",
  "./js/core/learningGuide.js",
  "./js/core/experimentalLab.js",
  "./js/ui/commandPalette.js",
  "./js/ui/guideModalView.js",
  "./js/ui/melographView.js",
  "./js/ui/melographCanvas.js",
  "./js/ui/strobeHudView.js",
  "./js/ui/icons.js",
  "./js/ui/toastView.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event?.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // Navegação: tenta rede primeiro para pegar deploys novos; cai para cache offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match("./index.html").then((cached) => cached || caches.match("./")))
    );
    return;
  }

  // Assets estáticos (JS/CSS/SVG/JSON): cache-first com atualização silenciosa em segundo plano
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
