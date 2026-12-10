// @ts-check
/**
 * synthEngine.js — Shim leve de sessão de áudio para compatibilidade direta com pitchEngine.js
 * Alterna navigator.audioSession (Safari/iOS 17+) entre "play-and-record" e "playback".
 */

let micSessionActive = false;

/**
 * @param {boolean} active
 */
export function setMicSessionActive(active) {
  micSessionActive = Boolean(active);
  try {
    const nav = /** @type {any} */ (typeof navigator !== "undefined" ? navigator : null);
    if (nav?.audioSession) {
      nav.audioSession.type = micSessionActive ? "play-and-record" : "playback";
    }
  } catch {
    // Navegador sem AudioSession API
  }
}

export function isMicSessionActive() {
  return micSessionActive;
}
