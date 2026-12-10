// @ts-check
/**
 * wakeLockGuard.js — Guardião Mobile (Screen Wake Lock API)
 * Mantém a tela acesa enquanto o detector YIN ou o Drone estão ativos.
 */

export function createWakeLockGuard(onChange) {
  /** @type {any} */
  let sentinel = null;
  let desired = false;

  const isSupported = () =>
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    typeof /** @type {any} */ (navigator).wakeLock?.request === "function";

  async function acquire() {
    if (!desired || !isSupported() || sentinel) return false;
    try {
      sentinel = await /** @type {any} */ (navigator).wakeLock.request("screen");
      sentinel.addEventListener("release", () => {
        sentinel = null;
        onChange?.(false);
      });
      onChange?.(true);
      return true;
    } catch {
      sentinel = null;
      onChange?.(false);
      return false;
    }
  }

  async function release() {
    if (!sentinel) {
      onChange?.(false);
      return;
    }
    const prev = sentinel;
    sentinel = null;
    try {
      await prev.release();
    } catch {}
    onChange?.(false);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && desired) {
        acquire();
      } else if (document.visibilityState === "hidden") {
        release();
      }
    });
  }

  return {
    setActive: (nextDesired) => {
      desired = Boolean(nextDesired);
      if (desired) return acquire();
      return release();
    },
    isSupported,
    isLocked: () => Boolean(sentinel)
  };
}
