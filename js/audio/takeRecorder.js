// @ts-check
import { pickSupportedAudioMimeType } from "../ui/melographView.js";

/**
 * takeRecorder.js — Take Lab (Frente 1)
 * Gravação sincronizada sobre o MediaStream ativo do pitchEngine,
 * replay lento com preservação de pitch (0.5x / 0.75x / 1.0x),
 * busca sincronizada com amostras do Melógrafo, Loop A-B e download de áudio.
 */

const MIN_LOOP_SPAN_RATIO = 0.02;

/**
 * Normaliza pontos A e B de loop em proporção [0..1].
 * @param {number | null} aRatio
 * @param {number | null} bRatio
 * @returns {{ startRatio: number, endRatio: number, valid: boolean }}
 */
export function normalizeLoopRange(aRatio, bRatio) {
  if (!Number.isFinite(aRatio) || !Number.isFinite(bRatio)) {
    return { startRatio: 0, endRatio: 1, valid: false };
  }
  const a = Math.max(0, Math.min(1, Number(aRatio)));
  const b = Math.max(0, Math.min(1, Number(bRatio)));
  const startRatio = Math.min(a, b);
  const endRatio = Math.max(a, b);
  return {
    startRatio,
    endRatio,
    valid: (endRatio - startRatio) >= MIN_LOOP_SPAN_RATIO
  };
}

/**
 * Localiza a amostra de pitch mais próxima de `targetTs` (busca binária).
 * @param {Array<{ ts: number, label: string, cents: number, freqHz: number }>} samples
 * @param {number} targetTs
 * @param {number} [maxDistMs=380]
 */
export function findTakeSampleAtTime(samples, targetTs, maxDistMs = 380) {
  if (!Array.isArray(samples) || samples.length === 0 || !Number.isFinite(targetTs)) {
    return null;
  }
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].ts < targetTs) lo = mid + 1;
    else hi = mid;
  }
  let best = samples[lo];
  let bestDist = Math.abs(best.ts - targetTs);
  if (lo > 0) {
    const prev = samples[lo - 1];
    const prevDist = Math.abs(prev.ts - targetTs);
    if (prevDist < bestDist) {
      best = prev;
      bestDist = prevDist;
    }
  }
  return bestDist <= maxDistMs ? best : null;
}

/**
 * Avalia posição de reprodução e verifica se deve reiniciar no ponto A do loop.
 * @param {number} currentSec
 * @param {number} durationSec
 * @param {{ startRatio: number, endRatio: number, valid: boolean }} loopRange
 * @param {boolean} loopEnabled
 */
export function computeLoopPlaybackAction(currentSec, durationSec, loopRange, loopEnabled) {
  const dur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const cur = Number.isFinite(currentSec) && currentSec >= 0 ? currentSec : 0;
  const ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
  if (loopEnabled && loopRange?.valid && dur > 0 && ratio >= loopRange.endRatio - 0.002) {
    return {
      ratio: loopRange.startRatio,
      shouldWrapToSec: loopRange.startRatio * dur
    };
  }
  return {
    ratio,
    shouldWrapToSec: null
  };
}

/**
 * @param {{
 *   onRecordingChange?: (recording: boolean) => void,
 *   onTakeReady?: (info: { samples: any[], startTs: number, endTs: number, durationSec: number, ext: string }) => void,
 *   onPlayheadUpdate?: (info: { ratio: number, currentSec: number, durationSec: number, sample: any | null, playing: boolean }) => void,
 *   onLoopChange?: (info: { loopA: number | null, loopB: number | null, loopEnabled: boolean, valid: boolean }) => void,
 *   onError?: (msg: string) => void
 * }} [callbacks={}]
 */
export function createTakeRecorder(callbacks = {}) {
  /** @type {MediaRecorder | null} */
  let mediaRecorder = null;
  /** @type {Blob[]} */
  let chunks = [];
  /** @type {Blob | null} */
  let audioBlob = null;
  let audioUrl = "";
  let audioExt = "webm";
  /** @type {HTMLAudioElement | null} */
  let audioEl = null;

  let recording = false;
  let reviewing = false;
  let playing = false;
  let playbackRate = 1.0;

  let takeStartTs = 0;
  let takeEndTs = 0;
  let durationSec = 0;
  let playheadRatio = 0;
  /** @type {any[]} */
  let takeSamples = [];

  /** @type {number | null} */
  let loopA = null;
  /** @type {number | null} */
  let loopB = null;
  let loopEnabled = false;

  /** @type {number | null} */
  let rafId = null;

  function stopRaf() {
    if (rafId !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function getEffectiveDuration() {
    if (audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 0 && audioEl.duration !== Infinity) {
      return audioEl.duration;
    }
    return Math.max(0.4, durationSec);
  }

  function emitPlayhead(ratio) {
    const dur = getEffectiveDuration();
    const clamped = Math.max(0, Math.min(1, ratio));
    playheadRatio = clamped;
    const spanMs = Math.max(400, takeEndTs - takeStartTs);
    const targetTs = takeStartTs + clamped * spanMs;
    const sample = findTakeSampleAtTime(takeSamples, targetTs);
    callbacks.onPlayheadUpdate?.({
      ratio: clamped,
      currentSec: clamped * dur,
      durationSec: dur,
      sample,
      playing
    });
  }

  function emitLoopState() {
    const norm = normalizeLoopRange(loopA, loopB);
    callbacks.onLoopChange?.({
      loopA,
      loopB,
      loopEnabled: loopEnabled && norm.valid,
      valid: norm.valid
    });
  }

  function tickPlayback() {
    if (!playing || !audioEl) {
      stopRaf();
      return;
    }
    const dur = getEffectiveDuration();
    const loopRange = normalizeLoopRange(loopA, loopB);
    const action = computeLoopPlaybackAction(audioEl.currentTime || 0, dur, loopRange, loopEnabled);

    if (action.shouldWrapToSec !== null) {
      try {
        audioEl.currentTime = action.shouldWrapToSec;
      } catch {}
    }

    emitPlayhead(action.ratio);
    rafId = window.requestAnimationFrame(tickPlayback);
  }

  function configurePitchPreservation(el) {
    try {
      el.preservesPitch = true;
      /** @type {any} */ (el).mozPreservesPitch = true;
      /** @type {any} */ (el).webkitPreservesPitch = true;
    } catch {}
  }

  function clearAudioResources() {
    stopRaf();
    playing = false;
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.src = "";
      } catch {}
      audioEl = null;
    }
    if (audioUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
      try { URL.revokeObjectURL(audioUrl); } catch {}
    }
    audioUrl = "";
    audioBlob = null;
  }

  /**
   * Inicia a gravação paralela usando o MediaStream já aberto pelo pitchEngine.
   * @param {MediaStream} stream
   */
  function start(stream) {
    if (!stream || typeof MediaRecorder === "undefined") {
      callbacks.onError?.("MediaRecorder indisponível neste navegador.");
      return false;
    }
    if (recording) return true;

    clearAudioResources();
    reviewing = false;
    takeSamples = [];
    chunks = [];
    loopA = null;
    loopB = null;
    loopEnabled = false;
    playheadRatio = 0;
    emitLoopState();

    try {
      const picked = pickSupportedAudioMimeType();
      audioExt = picked.ext || "webm";
      const opts = picked.mimeType ? { mimeType: picked.mimeType } : undefined;
      mediaRecorder = opts ? new MediaRecorder(stream, opts) : new MediaRecorder(stream);
      takeStartTs = Date.now();
      takeEndTs = takeStartTs;

      mediaRecorder.ondataavailable = (ev) => {
        if (ev?.data && ev.data.size > 0) chunks.push(ev.data);
      };

      mediaRecorder.onstop = () => {
        recording = false;
        callbacks.onRecordingChange?.(false);
        takeEndTs = Math.max(takeStartTs + 400, Date.now());
        durationSec = Math.max(0.4, (takeEndTs - takeStartTs) / 1000);

        if (!chunks.length) {
          callbacks.onError?.("Nenhum áudio capturado no take.");
          return;
        }

        const mime = (mediaRecorder && mediaRecorder.mimeType) || picked.mimeType || "audio/webm";
        audioBlob = new Blob(chunks, { type: mime });
        audioUrl = typeof URL !== "undefined" ? URL.createObjectURL(audioBlob) : "";

        if (typeof Audio !== "undefined" && audioUrl) {
          audioEl = new Audio(audioUrl);
          configurePitchPreservation(audioEl);
          audioEl.playbackRate = playbackRate;

          audioEl.addEventListener("loadedmetadata", () => {
            if (audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 0 && audioEl.duration !== Infinity) {
              durationSec = audioEl.duration;
            }
            emitPlayhead(playheadRatio);
          });

          audioEl.addEventListener("ended", () => {
            const loopRange = normalizeLoopRange(loopA, loopB);
            if (loopEnabled && loopRange.valid && audioEl) {
              const dur = getEffectiveDuration();
              audioEl.currentTime = loopRange.startRatio * dur;
              audioEl.play().catch(() => {});
              return;
            }
            playing = false;
            stopRaf();
            emitPlayhead(1);
          });
        }

        reviewing = true;
        playheadRatio = 0;
        callbacks.onTakeReady?.({
          samples: takeSamples.slice(),
          startTs: takeStartTs,
          endTs: takeEndTs,
          durationSec: getEffectiveDuration(),
          ext: audioExt
        });
        emitPlayhead(0);
      };

      mediaRecorder.start(250);
      recording = true;
      callbacks.onRecordingChange?.(true);
      return true;
    } catch {
      mediaRecorder = null;
      recording = false;
      callbacks.onError?.("Falha ao iniciar gravação do take.");
      return false;
    }
  }

  function stop() {
    if (!recording || !mediaRecorder) return;
    if (mediaRecorder.state !== "inactive") {
      try { mediaRecorder.stop(); } catch {}
    }
  }

  /** @param {any} sample */
  function pushSample(sample) {
    if (!recording || !sample) return;
    takeSamples.push(sample);
    if (takeSamples.length > 5000) takeSamples.shift();
  }

  function pause() {
    stopRaf();
    if (audioEl) {
      try { audioEl.pause(); } catch {}
    }
    playing = false;
    emitPlayhead(playheadRatio);
  }

  function play() {
    if (!audioEl || !audioUrl) return false;
    configurePitchPreservation(audioEl);
    audioEl.playbackRate = playbackRate;
    const dur = getEffectiveDuration();
    const loopRange = normalizeLoopRange(loopA, loopB);

    if (loopEnabled && loopRange.valid) {
      if (playheadRatio < loopRange.startRatio || playheadRatio >= loopRange.endRatio - 0.005) {
        playheadRatio = loopRange.startRatio;
      }
    } else if (playheadRatio >= 0.99) {
      playheadRatio = 0;
    }

    try {
      audioEl.currentTime = playheadRatio * dur;
    } catch {}

    audioEl.play().then(() => {
      playing = true;
      emitPlayhead(playheadRatio);
      tickPlayback();
    }).catch(() => {
      playing = false;
      emitPlayhead(playheadRatio);
    });
    return true;
  }

  function togglePlay() {
    if (playing) {
      pause();
      return false;
    }
    return play();
  }

  /** @param {number} ratio */
  function seekToRatio(ratio) {
    const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    playheadRatio = clamped;
    if (audioEl) {
      const dur = getEffectiveDuration();
      try { audioEl.currentTime = clamped * dur; } catch {}
    }
    emitPlayhead(clamped);
  }

  /** @param {number} rate */
  function setPlaybackRate(rate) {
    const r = Number(rate);
    if (!Number.isFinite(r) || r < 0.25 || r > 2.0) return playbackRate;
    playbackRate = r;
    if (audioEl) {
      configurePitchPreservation(audioEl);
      audioEl.playbackRate = playbackRate;
    }
    return playbackRate;
  }

  function setLoopPointA(ratio = playheadRatio) {
    loopA = Math.max(0, Math.min(1, Number(ratio) || 0));
    const norm = normalizeLoopRange(loopA, loopB);
    if (norm.valid) loopEnabled = true;
    emitLoopState();
  }

  function setLoopPointB(ratio = playheadRatio) {
    loopB = Math.max(0, Math.min(1, Number(ratio) || 0));
    const norm = normalizeLoopRange(loopA, loopB);
    if (norm.valid) loopEnabled = true;
    emitLoopState();
  }

  function toggleLoop() {
    const norm = normalizeLoopRange(loopA, loopB);
    if (!norm.valid) {
      loopEnabled = false;
      emitLoopState();
      return false;
    }
    loopEnabled = !loopEnabled;
    emitLoopState();
    return loopEnabled;
  }

  function clearLoop() {
    loopA = null;
    loopB = null;
    loopEnabled = false;
    emitLoopState();
  }

  function downloadAudio() {
    if (!audioBlob || !audioUrl || typeof document === "undefined") return false;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const a = document.createElement("a");
    a.href = audioUrl;
    a.download = "sayr-take-" + stamp + "." + (audioExt || "webm");
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  }

  function exitReview() {
    pause();
    reviewing = false;
  }

  function dispose() {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      try { mediaRecorder.stop(); } catch {}
    }
    mediaRecorder = null;
    recording = false;
    reviewing = false;
    chunks = [];
    takeSamples = [];
    loopA = null;
    loopB = null;
    loopEnabled = false;
    playheadRatio = 0;
    clearAudioResources();
    emitLoopState();
  }

  return {
    start,
    stop,
    pushSample,
    play,
    pause,
    togglePlay,
    seekToRatio,
    setPlaybackRate,
    setLoopPointA,
    setLoopPointB,
    toggleLoop,
    clearLoop,
    downloadAudio,
    exitReview,
    dispose,
    isRecording: () => recording,
    isReviewing: () => reviewing,
    isPlaying: () => playing,
    hasTake: () => Boolean(audioUrl),
    getPlayheadRatio: () => playheadRatio,
    getLoopState: () => ({ loopA, loopB, loopEnabled, ...normalizeLoopRange(loopA, loopB) })
  };
}
