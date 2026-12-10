// @ts-check
import { degreeCentsToHz } from "./tuningComparator.js";

/**
 * phraseSimulator.js — Simulador de Frase Modelo ("Ouvir & Ver")
 * Gera curva contínua realista (Zahfa + Hazza) e síntese sonora sincronizada sem precisar de microfone.
 */

/**
 * Resolve passos da lição ou da grade ativa para uma linha do tempo absoluta em cents.
 * @param {Array<{ offsetQ: number, durationMs: number, glideMs?: number, vibratoCents?: number, centsOverride?: number }>} steps
 * @param {ReturnType<import("./tuningComparator.js").buildComparativeGrid>} grid
 */
export function buildDemoTimeline(steps, grid) {
  if (!grid?.degrees?.length) return [];
  const sourceSteps = Array.isArray(steps) && steps.length >= 2
    ? steps
    : grid.degrees.slice(0, 8).map((d) => ({ offsetQ: d.offsetQ, durationMs: 620, glideMs: 100, vibratoCents: 3.5 }));

  const degs = grid.degrees;
  let cursorMs = 0;

  return sourceSteps.map((st, idx) => {
    // Encontra o grau mais próximo na grade ativa
    let matched = degs.find((d) => d.offsetQ === st.offsetQ) || null;
    if (!matched && Number.isFinite(st.centsOverride)) {
      let bestDist = Infinity;
      for (const d of degs) {
        const dist = Math.abs(d.primaryAbsCents - /** @type {number} */ (st.centsOverride));
        if (dist < bestDist) { bestDist = dist; matched = d; }
      }
    }
    if (!matched) {
      let bestDist = Infinity;
      for (const d of degs) {
        const dist = Math.abs(d.offsetQ - st.offsetQ);
        if (dist < bestDist) { bestDist = dist; matched = d; }
      }
    }
    matched = matched || degs[0];
    const targetCents = Number.isFinite(st.centsOverride) ? Number(st.centsOverride) : matched.primaryAbsCents;
    const durationMs = Math.max(360, Math.min(2000, Number(st.durationMs) || 760));
    const glideMs = Math.max(40, Math.min(durationMs * 0.45, Number(st.glideMs) || 120));
    const vibratoCents = Math.max(0, Math.min(18, Number(st.vibratoCents ?? 4)));
    const startMs = cursorMs;
    cursorMs += durationMs;

    return {
      index: idx,
      degree: matched,
      targetCents,
      startMs,
      endMs: cursorMs,
      durationMs,
      glideMs,
      vibratoCents
    };
  });
}

/**
 * Avalia o ponto contínuo (em cents a partir da tônica) no instante elapsedMs.
 * @param {ReturnType<typeof buildDemoTimeline>} timeline
 * @param {number} elapsedMs
 */
export function sampleDemoAtTime(timeline, elapsedMs) {
  if (!timeline.length) return null;
  const seg = timeline.find((s) => elapsedMs >= s.startMs && elapsedMs < s.endMs);
  if (!seg) return null;

  const localMs = elapsedMs - seg.startMs;
  const prevSeg = seg.index > 0 ? timeline[seg.index - 1] : null;
  const fromCents = prevSeg ? prevSeg.targetCents : (seg.targetCents - 18);

  let centsFromRoot = seg.targetCents;
  if (localMs < seg.glideMs) {
    // Glissando orgânico (smoothstep cúbico — Zahfa)
    const u = Math.max(0, Math.min(1, localMs / seg.glideMs));
    const ease = u * u * (3 - 2 * u);
    centsFromRoot = fromCents + (seg.targetCents - fromCents) * ease;
  } else {
    // Sustentação com micro-vibrato orgânico (Hazza ~5.4 Hz) entrando gradualmente
    const holdSec = (localMs - seg.glideMs) / 1000;
    const env = Math.min(1, holdSec / 0.22);
    const hazza = Math.sin(holdSec * Math.PI * 2 * 5.4) * seg.vibratoCents * env;
    centsFromRoot = seg.targetCents + hazza;
  }

  const progress01 = Math.max(0, Math.min(1, localMs / Math.max(1, seg.durationMs)));
  const attackEnv = Math.min(1, localMs / Math.max(35, seg.glideMs * 0.8));
  const releaseEnv = progress01 > 0.85 ? Math.max(0.25, (1 - progress01) / 0.15) : 1;
  const rms = Number((0.065 + 0.095 * attackEnv * releaseEnv * (0.86 + 0.14 * Math.sin(progress01 * Math.PI * 2))).toFixed(4));
  const centsOff = centsFromRoot - seg.degree.primaryAbsCents;
  return {
    seg,
    centsFromRoot,
    centsOff,
    rms
  };
}

/**
 * Controlador de reprodução em tempo real do Simulador "Ouvir & Ver".
 * @param {{
 *   playTone: (hz: number, durationMs: number) => void,
 *   onFrame: (sample: any, seg: any) => void,
 *   onStepStart?: (seg: any) => void,
 *   onStateChange?: (playing: boolean) => void
 * }} callbacks
 */
export function createPhraseSimulator(callbacks) {
  let active = false;
  /** @type {number | null} */
  let intervalId = null;
  let startedAt = 0;
  let lastStepIdx = -1;
  /** @type {ReturnType<typeof buildDemoTimeline>} */
  let timeline = [];
  let totalDurationMs = 0;
  let rootQ = 0;
  let a4Hz = 440;
  let baseOctave = 3;
  let toleranceCents = 8;

  function stop() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
    if (active) {
      active = false;
      callbacks.onStateChange?.(false);
    }
  }

  /**
   * @param {{
   *   steps: any[],
   *   grid: any,
   *   a4Hz: number,
   *   baseOctave: number,
   *   toleranceCents: number
   * }} opts
   */
  function start(opts) {
    stop();
    timeline = buildDemoTimeline(opts.steps, opts.grid);
    if (!timeline.length) return false;
    totalDurationMs = timeline[timeline.length - 1].endMs;
    rootQ = opts.grid.rootQ || 0;
    a4Hz = Number(opts.a4Hz) || 440;
    baseOctave = Number(opts.baseOctave) || 3;
    toleranceCents = Number(opts.toleranceCents) || 8;
    startedAt = Date.now();
    lastStepIdx = -1;
    active = true;
    callbacks.onStateChange?.(true);

    const tick = () => {
      if (!active) return;
      const now = Date.now();
      const elapsed = now - startedAt;
      if (elapsed >= totalDurationMs) {
        stop();
        return;
      }
      const pt = sampleDemoAtTime(timeline, elapsed);
      if (!pt) return;

      if (pt.seg.index !== lastStepIdx) {
        lastStepIdx = pt.seg.index;
        const stepHz = degreeCentsToHz(rootQ, pt.seg.targetCents, a4Hz, baseOctave);
        callbacks.playTone(stepHz, Math.round(pt.seg.durationMs * 0.94));
        callbacks.onStepStart?.(pt.seg);
      }

      const freqHz = degreeCentsToHz(rootQ, pt.centsFromRoot, a4Hz, baseOctave);
      const targetHz = degreeCentsToHz(rootQ, pt.seg.degree.primaryAbsCents, a4Hz, baseOctave);
      const absErr = Math.abs(pt.centsOff);
      const status = absErr <= toleranceCents ? "IN_TUNE" : (absErr <= 22 ? "CLOSE" : "OUT_OF_TUNE");

      callbacks.onFrame({
        ts: now,
        freqHz,
        targetHz,
        continuousCentsFromRoot: pt.centsFromRoot,
        cents: pt.centsOff,
        komasOff: pt.centsOff / (1200 / 53),
        status,
        label: pt.seg.degree.label,
        degree: pt.seg.degree,
        rms: pt.rms,
        isDemo: true
      }, pt.seg);
    };

    tick();
    intervalId = window.setInterval(tick, 33);
    return true;
  }

  return {
    start,
    stop,
    isPlaying: () => active
  };
}
