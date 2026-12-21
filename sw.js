// @ts-check
/**
 * sw.js — Service Worker Offline (Sayr Melograph & Intonation Lab)
 */

const CACHE_PREFIX = "sayr-melograph-";
const CACHE_NAME = "sayr-melograph-v4.0.0";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/icon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/rosette.svg",
  "./styles/melograph.css",
  "./styles/themes.css",
  "./styles/sayrInstrumentarium.css",
  "./js/main.js",
  "./js/audio/pitchEngine.js",
  "./js/audio/instrumentAudioRegistry.js",
  "./js/audio/audioSignalChain.js",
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
  "./js/core/curriculum.js",
  "./js/core/phraseSimulator.js",
  "./js/core/acousticBeatEngine.js",
  "./js/core/securityGuard.js",
  "./js/core/sayrSyncBridge.js",
  "./js/core/soundPhysicsEngine.js",
  "./js/ui/physicsLabView.js",
  "./js/ui/commandPalette.js",
  "./js/ui/guideModalView.js",
  "./js/ui/melographView.js",
  "./js/ui/themeMotifs.js",
  "./js/ui/polarAstrolabeRenderer.js",
  "./js/ui/acousticOpticsRenderer.js",
  "./js/ui/melographCanvas.js",
  "./js/ui/strobeHudView.js",
  "./js/ui/icons.js",
  "./js/ui/toastView.js",
  "./js/ui/audioCalibrationPanel.js",
  "./js/audio/workletPitchBridge.js",
  "./js/audio/worklets/yinPitchWorklet.js",
  "./js/audio/midiMpeBridge.js",
  "./js/core/sayrpackCodec.js",
  "./js/core/bibliographyRegistry.js",
  "./js/audio/fieldReportEngine.js",
  "./js/core/sayrUrlCodec.js",
  "./js/audio/worklets/onsetDetectorWorklet.js",
  "./js/audio/workletOnsetBridge.js",
  "./js/audio/audioCaptureBus.js",
  "./js/audio/worklets/masterClockWorklet.js",
  "./js/audio/workletClockBridge.js",
  "./js/audio/workletSynthBridge.js",
  "./js/audio/sayrWasmWorkletBridge.js",
  "./js/audio/worklets/sayrSynthWorklet.js",
  "./js/audio/sayrDspEngine.js",
  "./js/audio/takeLabEngine.js",
  "./js/audio/polyCqtEngine.js",
  "./js/audio/microtonalTranscriber.js",
  "./js/ui/workbookExporter.js",
  "./js/ui/termPopover.js",
  "./js/ui/runtimeProfile.js"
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
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => cached || caches.match("./index.html"))
      )
  );
});
