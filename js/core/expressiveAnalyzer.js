// @ts-check
/**
 * expressiveAnalyzer.js — Análise Expressiva & Etnomusicológica (Frente 3)
 * - Histograma de densidade de pitch (resolução 5¢ em 0..1200¢, estilo Praat)
 * - Telemetria de vibrato (Hazza): taxa (Hz) e profundidade (±¢) com detrending linear
 * - Diagnóstico Ataque (0..150ms) vs. Centro Sustentado (>150ms)
 */

export const HIST_BIN_CENTS = 5;
export const HIST_BIN_COUNT = Math.round(1200 / HIST_BIN_CENTS);

const VIBRATO_WINDOW_MS = 1200;
const VIBRATO_MIN_SAMPLES = 9;
const VIBRATO_MIN_HZ = 3.0;
const VIBRATO_MAX_HZ = 9.5;
const VIBRATO_MIN_DEPTH_CENTS = 6.0;
const VIBRATO_MAX_DEPTH_CENTS = 95.0;

const NOTE_GAP_BREAK_MS = 240;
const NOTE_JUMP_BREAK_CENTS = 75;
const ATTACK_WINDOW_MS = 150;
const MIN_NOTE_DURATION_MS = 300;
const MIN_SUSTAIN_SAMPLES = 3;

/**
 * @typedef {{
 *   active: boolean,
 *   rateHz: number,
 *   depthCents: number,
 *   classification: "NONE" | "SUBTLE" | "EXPRESSIVE" | "WIDE"
 * }} VibratoTelemetry
 */

/**
 * @typedef {{
 *   pcq: number,
 *   label: string,
 *   attackAvgCents: number,
 *   sustainAvgCents: number,
 *   deltaCents: number,
 *   durationMs: number
 * }} NoteAttackEvent
 */

/**
 * @param {Array<{ ts: number, val: number }>} points
 * @returns {VibratoTelemetry}
 */
export function analyzeVibratoWindow(points) {
  /** @type {VibratoTelemetry} */
  const empty = { active: false, rateHz: 0, depthCents: 0, classification: "NONE" };
  if (!Array.isArray(points) || points.length < VIBRATO_MIN_SAMPLES) return empty;

  const t0 = points[0].ts;
  const spanSec = (points[points.length - 1].ts - t0) / 1000;
  if (spanSec < 0.35) return empty;

  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  for (let i = 0; i < n; i++) {
    const x = (points[i].ts - t0) / 1000;
    const y = points[i].val;
    sumX += x;
    sumY += y;
    sumXX += x * x;
    sumXY += x * y;
  }
  const denom = n * sumXX - sumX * sumX;
  const slope = Math.abs(denom) > 1e-9 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;

  /** @type {number[]} */
  const residuals = new Array(n);
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const x = (points[i].ts - t0) / 1000;
    const r = points[i].val - (intercept + slope * x);
    residuals[i] = r;
    sumSq += r * r;
  }

  const rms = Math.sqrt(sumSq / n);
  const depthCents = Number((rms * Math.SQRT2).toFixed(1));
  if (depthCents < VIBRATO_MIN_DEPTH_CENTS || depthCents > VIBRATO_MAX_DEPTH_CENTS) {
    return empty;
  }

  /** @type {number[]} */
  const zeroCrossingsSec = [];
  const deadband = Math.max(1.2, rms * 0.18);
  let lastSign = 0;
  let lastSignIdx = -1;

  for (let i = 0; i < n; i++) {
    const r = residuals[i];
    if (Math.abs(r) < deadband) continue;
    const sign = r > 0 ? 1 : -1;
    if (lastSign !== 0 && sign !== lastSign && lastSignIdx >= 0) {
      const tA = (points[lastSignIdx].ts - t0) / 1000;
      const tB = (points[i].ts - t0) / 1000;
      const rA = residuals[lastSignIdx];
      const rB = residuals[i];
      const frac = Math.abs(rB - rA) > 1e-9 ? (-rA) / (rB - rA) : 0.5;
      zeroCrossingsSec.push(tA + Math.max(0, Math.min(1, frac)) * (tB - tA));
    }
    lastSign = sign;
    lastSignIdx = i;
  }

  if (zeroCrossingsSec.length < 3) return empty;

  const crossSpan = zeroCrossingsSec[zeroCrossingsSec.length - 1] - zeroCrossingsSec[0];
  if (crossSpan <= 0.12) return empty;

  const halfCycles = zeroCrossingsSec.length - 1;
  const rateHz = Number((halfCycles / (2 * crossSpan)).toFixed(1));

  if (rateHz < VIBRATO_MIN_HZ || rateHz > VIBRATO_MAX_HZ) return empty;

  /** @type {"SUBTLE" | "EXPRESSIVE" | "WIDE"} */
  const classification = depthCents < 14
    ? "SUBTLE"
    : (depthCents <= 34 ? "EXPRESSIVE" : "WIDE");

  return { active: true, rateHz, depthCents, classification };
}

export function createExpressiveAnalyzer() {
  const histRaw = new Float32Array(HIST_BIN_COUNT);
  const histSmoothed = new Float32Array(HIST_BIN_COUNT);
  let histTotalHits = 0;

  /** @type {Array<{ ts: number, val: number }>} */
  let vibWindow = [];
  /** @type {VibratoTelemetry} */
  let lastVibrato = { active: false, rateHz: 0, depthCents: 0, classification: "NONE" };

  /** @type {{ startTs: number, lastTs: number, anchorContCents: number, pcq: number, label: string, attack: number[], sustain: number[] } | null} */
  let activeNote = null;
  /** @type {NoteAttackEvent[]} */
  let noteEvents = [];

  function commitActiveNote() {
    if (!activeNote) return;
    const dur = activeNote.lastTs - activeNote.startTs;
    if (
      dur >= MIN_NOTE_DURATION_MS &&
      activeNote.attack.length >= 1 &&
      activeNote.sustain.length >= MIN_SUSTAIN_SAMPLES
    ) {
      const attackAvg = activeNote.attack.reduce((a, b) => a + b, 0) / activeNote.attack.length;
      const sustainAvg = activeNote.sustain.reduce((a, b) => a + b, 0) / activeNote.sustain.length;
      noteEvents.push({
        pcq: activeNote.pcq,
        label: activeNote.label,
        attackAvgCents: Number(attackAvg.toFixed(1)),
        sustainAvgCents: Number(sustainAvg.toFixed(1)),
        deltaCents: Number((attackAvg - sustainAvg).toFixed(1)),
        durationMs: Math.round(dur)
      });
      if (noteEvents.length > 80) noteEvents.shift();
    }
    activeNote = null;
  }

  /** @param {any} sample */
  function pushSample(sample) {
    if (!sample || !Number.isFinite(sample.ts) || !Number.isFinite(sample.continuousCentsFromRoot)) {
      return;
    }

    if (Number.isFinite(sample.relOctaveCents)) {
      const bin = Math.floor((((sample.relOctaveCents % 1200) + 1200) % 1200) / HIST_BIN_CENTS) % HIST_BIN_COUNT;
      histRaw[bin] += 1;
      histTotalHits += 1;
    }

    const prevVib = vibWindow.length ? vibWindow[vibWindow.length - 1] : null;
    if (
      prevVib &&
      (sample.ts - prevVib.ts > NOTE_GAP_BREAK_MS ||
        Math.abs(sample.continuousCentsFromRoot - prevVib.val) > NOTE_JUMP_BREAK_CENTS)
    ) {
      vibWindow = [];
    }
    vibWindow.push({ ts: sample.ts, val: sample.continuousCentsFromRoot });
    const cutoff = sample.ts - VIBRATO_WINDOW_MS;
    while (vibWindow.length > 0 && vibWindow[0].ts < cutoff) {
      vibWindow.shift();
    }
    lastVibrato = analyzeVibratoWindow(vibWindow);

    if (sample.status === "OUT_OF_SCALE") {
      commitActiveNote();
      return;
    }

    const isSameNote = Boolean(activeNote) &&
      (sample.ts - activeNote.lastTs <= NOTE_GAP_BREAK_MS) &&
      Math.abs(sample.continuousCentsFromRoot - activeNote.anchorContCents) <= NOTE_JUMP_BREAK_CENTS;

    if (!isSameNote) {
      commitActiveNote();
      activeNote = {
        startTs: sample.ts,
        lastTs: sample.ts,
        anchorContCents: sample.continuousCentsFromRoot,
        pcq: sample.pcq,
        label: sample.label,
        attack: [sample.cents],
        sustain: []
      };
    } else if (activeNote) {
      activeNote.lastTs = sample.ts;
      activeNote.anchorContCents = activeNote.anchorContCents * 0.85 + sample.continuousCentsFromRoot * 0.15;
      const elapsed = sample.ts - activeNote.startTs;
      if (elapsed <= ATTACK_WINDOW_MS) {
        activeNote.attack.push(sample.cents);
      } else {
        activeNote.sustain.push(sample.cents);
      }
    }
  }

  function notifySilence() {
    commitActiveNote();
    vibWindow = [];
    lastVibrato = { active: false, rateHz: 0, depthCents: 0, classification: "NONE" };
  }

  function getHistogramSnapshot() {
    let maxVal = 0;
    const kernel = [0.1, 0.22, 0.36, 0.22, 0.1];
    for (let i = 0; i < HIST_BIN_COUNT; i++) {
      let acc = 0;
      for (let k = -2; k <= 2; k++) {
        const idx = (i + k + HIST_BIN_COUNT) % HIST_BIN_COUNT;
        acc += histRaw[idx] * kernel[k + 2];
      }
      histSmoothed[i] = acc;
      if (acc > maxVal) maxVal = acc;
    }

    const normalized = new Float32Array(HIST_BIN_COUNT);
    if (maxVal > 0) {
      for (let i = 0; i < HIST_BIN_COUNT; i++) {
        normalized[i] = histSmoothed[i] / maxVal;
      }
    }

    return {
      binCents: HIST_BIN_CENTS,
      binCount: HIST_BIN_COUNT,
      totalHits: histTotalHits,
      normalized
    };
  }

  function getAttackSustainSummary() {
    const events = noteEvents.slice();
    if (
      activeNote &&
      activeNote.lastTs - activeNote.startTs >= MIN_NOTE_DURATION_MS &&
      activeNote.attack.length >= 1 &&
      activeNote.sustain.length >= MIN_SUSTAIN_SAMPLES
    ) {
      const aAvg = activeNote.attack.reduce((a, b) => a + b, 0) / activeNote.attack.length;
      const sAvg = activeNote.sustain.reduce((a, b) => a + b, 0) / activeNote.sustain.length;
      events.push({
        pcq: activeNote.pcq,
        label: activeNote.label,
        attackAvgCents: Number(aAvg.toFixed(1)),
        sustainAvgCents: Number(sAvg.toFixed(1)),
        deltaCents: Number((aAvg - sAvg).toFixed(1)),
        durationMs: Math.round(activeNote.lastTs - activeNote.startTs)
      });
    }

    if (!events.length) {
      return {
        hasData: false,
        noteCount: 0,
        meanAttackCents: 0,
        meanSustainCents: 0,
        meanAttackAbsCents: 0,
        meanSustainAbsCents: 0,
        meanDeltaCents: 0,
        habit: /** @type {"NONE" | "DIRECT" | "SCOOP_UP" | "OVERSHOOT"} */ ("NONE"),
        lastEvent: null
      };
    }

    const n = events.length;
    const meanAttackCents = Number((events.reduce((acc, e) => acc + e.attackAvgCents, 0) / n).toFixed(1));
    const meanSustainCents = Number((events.reduce((acc, e) => acc + e.sustainAvgCents, 0) / n).toFixed(1));
    const meanAttackAbsCents = Number((events.reduce((acc, e) => acc + Math.abs(e.attackAvgCents), 0) / n).toFixed(1));
    const meanSustainAbsCents = Number((events.reduce((acc, e) => acc + Math.abs(e.sustainAvgCents), 0) / n).toFixed(1));
    const meanDeltaCents = Number((events.reduce((acc, e) => acc + e.deltaCents, 0) / n).toFixed(1));

    /** @type {"DIRECT" | "SCOOP_UP" | "OVERSHOOT"} */
    const habit = meanDeltaCents <= -6
      ? "SCOOP_UP"
      : (meanDeltaCents >= 6 ? "OVERSHOOT" : "DIRECT");

    return {
      hasData: true,
      noteCount: n,
      meanAttackCents,
      meanSustainCents,
      meanAttackAbsCents,
      meanSustainAbsCents,
      meanDeltaCents,
      habit,
      lastEvent: events[events.length - 1]
    };
  }

  function reset() {
    histRaw.fill(0);
    histSmoothed.fill(0);
    histTotalHits = 0;
    vibWindow = [];
    lastVibrato = { active: false, rateHz: 0, depthCents: 0, classification: "NONE" };
    activeNote = null;
    noteEvents = [];
  }

  return {
    pushSample,
    notifySilence,
    getVibrato: () => lastVibrato,
    getHistogramSnapshot,
    getAttackSustainSummary,
    reset
  };
}
