// @ts-check
import {
  buildGuidedGhostTrack,
  computeMelographDiagnosis
} from "../ui/melographView.js";

/**
 * intonationCoach.js — Assistente de Intonação & Modo Call & Lock
 * Reaproveita buildGuidedGhostTrack e computeMelographDiagnosis de melographView.js.
 */

/**
 * Enriquecimento do diagnóstico padrão de melographView.js com desvio padrão por grau
 * e diagnóstico de causa provável (desvio sistemático vs. instabilidade/vibrato).
 *
 * @param {Array<{ pcq: number, cents: number, status: string }>} samples
 * @param {Map<number, { count: number, sumCents: number, inTuneCount: number, label: string, micro: boolean }>} heatMap
 * @param {any} activeStruct
 * @param {Array<{ flat?: string, micro?: boolean }>} pitchClasses24
 */
export function computeEnhancedDiagnosis(samples, heatMap, activeStruct, pitchClasses24) {
  const base = computeMelographDiagnosis(heatMap, activeStruct, pitchClasses24);
  if (!base.hasData) {
    return { ...base, enhancedDegrees: [], globalStdDevCents: null };
  }

  /** @type {Map<number, number[]>} */
  const buckets = new Map();
  (samples || []).forEach((s) => {
    if (!Number.isFinite(s?.pcq) || !Number.isFinite(s?.cents) || s.status === "OUT_OF_SCALE") return;
    const arr = buckets.get(s.pcq) || [];
    arr.push(s.cents);
    buckets.set(s.pcq, arr);
  });

  let totalVarWeighted = 0;
  let totalCount = 0;

  const enhancedDegrees = base.degrees.map((deg) => {
    const vals = buckets.get(deg.pcq) || [];
    const n = vals.length;
    let stdDevCents = 0;
    if (n >= 2) {
      const mean = vals.reduce((acc, v) => acc + v, 0) / n;
      const variance = vals.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
      stdDevCents = Number(Math.sqrt(variance).toFixed(1));
      totalVarWeighted += variance * n;
      totalCount += n;
    }

    /** @type {"STEADY" | "MODERATE" | "UNSTABLE"} */
    const stability = stdDevCents <= 6 ? "STEADY" : (stdDevCents <= 13 ? "MODERATE" : "UNSTABLE");

    /** @type {"LOCKED" | "SHIFT_DOWN" | "SHIFT_UP" | "STABILIZE"} */
    let adviceCode = "LOCKED";
    if (deg.status === "SHARP") adviceCode = "SHIFT_DOWN";
    else if (deg.status === "FLAT") adviceCode = "SHIFT_UP";
    else if (stability === "UNSTABLE") adviceCode = "STABILIZE";

    return {
      ...deg,
      stdDevCents,
      stability,
      adviceCode
    };
  });

  const globalStdDevCents = totalCount > 0
    ? Number(Math.sqrt(totalVarWeighted / totalCount).toFixed(1))
    : null;

  return {
    ...base,
    enhancedDegrees,
    globalStdDevCents
  };
}

/**
 * Controlador de treino guiado Call & Lock:
 * Pede um grau alvo do Maqam/Sayr e exige sustentação dentro da tolerância (±tol¢) por holdDurationMs.
 *
 * @param {{
 *   toleranceCents?: number,
 *   holdDurationMs?: number,
 *   maxGapMs?: number,
 *   onTargetChange?: (target: any, state: any) => void,
 *   onStepLocked?: (target: any, state: any) => void,
 *   onSessionComplete?: (summary: any) => void
 * }} [options={}]
 */
export function createCallLockTrainer(options = {}) {
  let active = false;
  let blindMode = false;
  let activeMode = "SAYR";
  /** @type {{ label: string, degree: string, avgCents: number, lockMs: number } | null} */
  let lastReveal = null;
  let toleranceCents = Number.isFinite(options.toleranceCents) ? Number(options.toleranceCents) : 8;
  let holdDurationMs = Number.isFinite(options.holdDurationMs) ? Number(options.holdDurationMs) : 750;
  const maxGapMs = Number.isFinite(options.maxGapMs) ? Number(options.maxGapMs) : 260;

  /** @type {any[]} */
  let sequence = [];
  let stepIndex = 0;
  let holdAccMs = 0;
  let lastValidTs = 0;
  let streak = 0;
  /** @type {Array<{ label: string, degree: string, avgCents: number, lockMs: number }>} */
  let results = [];
  /** @type {number[]} */
  let currentHoldCents = [];
  let stepStartedAt = 0;

  function getSnapshot() {
    const target = active ? (sequence[stepIndex] || null) : null;
    return {
      active,
      target,
      stepIndex,
      totalSteps: sequence.length,
      progress01: Math.max(0, Math.min(1, holdAccMs / Math.max(100, holdDurationMs))),
      streak,
      blindMode,
      mode: activeMode,
      lastReveal,
      results: results.slice()
    };
  }

  /**
   * @param {any} activeStruct
   * @param {import("./tuningComparator.js").ComparativeDegree[]} comparativeDegrees
   * @param {Array<{ flat?: string, micro?: boolean }>} pitchClasses24
   * @param {{ mode?: "SCALE" | "SAYR" | "MICRO_FOCUS" | "QAFLA", sayrPhraseIndex?: number, blindMode?: boolean }} [cfg={}]
   */
  function start(activeStruct, comparativeDegrees, pitchClasses24, cfg = {}) {
    const mode = cfg.mode || "SAYR";
    activeMode = mode;
    if (typeof cfg.blindMode === "boolean") blindMode = cfg.blindMode;
    lastReveal = null;
    const degByModQ = new Map();
    (comparativeDegrees || []).forEach((d) => {
      if (!degByModQ.has(d.modQ)) degByModQ.set(d.modQ, d);
    });

    /** @type {any[]} */
    let planned = [];
    if (mode === "SAYR") {
      const ghost = buildGuidedGhostTrack(activeStruct, pitchClasses24, cfg.sayrPhraseIndex || 0);
      planned = ghost.steps
        .map((st) => degByModQ.get(((st.offsetQ % 24) + 24) % 24))
        .filter(Boolean);
    } else if (mode === "MICRO_FOCUS") {
      const micros = (comparativeDegrees || []).filter((d) => d.micro && d.offsetQ < 24);
      const root = (comparativeDegrees || []).find((d) => d.modQ === 0);
      if (micros.length && root) {
        micros.forEach((m) => { planned.push(root, m); });
        planned.push(root);
      }
    } else if (mode === "QAFLA") {
      const baseAsc = (comparativeDegrees || []).filter((d) => d.offsetQ < 24);
      const ghammazIdx = baseAsc.findIndex((d) => d.jinsRole === "GHAMMAZ");
      const topIdx = ghammazIdx >= 2 ? ghammazIdx : Math.min(4, baseAsc.length - 1);
      for (let i = topIdx; i >= 0; i--) {
        planned.push(baseAsc[i]);
      }
      if (baseAsc.length >= 2) {
        planned.push(baseAsc[1], baseAsc[0]);
      }
    }

    if (planned.length < 2) {
      planned = (comparativeDegrees || []).slice(0, 8);
    }

    sequence = planned;
    stepIndex = 0;
    holdAccMs = 0;
    lastValidTs = 0;
    streak = 0;
    results = [];
    currentHoldCents = [];
    stepStartedAt = Date.now();
    active = sequence.length > 0;

    const snap = getSnapshot();
    if (active && snap.target) {
      options.onTargetChange?.(snap.target, snap);
    }
    return snap;
  }

  function stop() {
    active = false;
    holdAccMs = 0;
    lastValidTs = 0;
    currentHoldCents = [];
    return getSnapshot();
  }

  /**
   * Alimenta uma amostra já avaliada pelo tuningComparator.evaluatePitchAgainstGrid().
   * @param {ReturnType<import("./tuningComparator.js").evaluatePitchAgainstGrid>} evalSample
   */
  function feed(evalSample) {
    if (!active || !sequence[stepIndex]) return { ...getSnapshot(), justLocked: false, sessionComplete: false };

    const now = evalSample?.ts || Date.now();
    const target = sequence[stepIndex];

    const isMatchingDegree = Boolean(evalSample) && evalSample.degree?.modQ === target.modQ;
    const isWithinTol = isMatchingDegree && Math.abs(evalSample.cents) <= toleranceCents;

    if (isWithinTol) {
      const dt = lastValidTs > 0 ? Math.min(maxGapMs, Math.max(0, now - lastValidTs)) : 45;
      holdAccMs += dt;
      lastValidTs = now;
      currentHoldCents.push(evalSample.cents);

      if (holdAccMs >= holdDurationMs) {
        const avgCents = currentHoldCents.length
          ? Number((currentHoldCents.reduce((a, b) => a + b, 0) / currentHoldCents.length).toFixed(1))
          : 0;
        const stepRecord = {
          label: target.label,
          degree: target.degree,
          avgCents,
          lockMs: Math.max(holdDurationMs, now - stepStartedAt)
        };
        lastReveal = stepRecord;
        results.push(stepRecord);
        streak += 1;
        holdAccMs = 0;
        lastValidTs = 0;
        currentHoldCents = [];

        const lockedTarget = target;
        stepIndex += 1;
        stepStartedAt = now;

        const sessionComplete = stepIndex >= sequence.length;
        if (sessionComplete) {
          active = false;
          const summary = {
            completedSteps: results.length,
            meanAbsCents: results.length
              ? Number((results.reduce((acc, r) => acc + Math.abs(r.avgCents), 0) / results.length).toFixed(1))
              : 0,
            results: results.slice()
          };
          const snap = getSnapshot();
          options.onStepLocked?.(lockedTarget, snap);
          options.onSessionComplete?.(summary);
          return { ...snap, justLocked: true, sessionComplete: true, summary };
        }

        const snap = getSnapshot();
        options.onStepLocked?.(lockedTarget, snap);
        options.onTargetChange?.(snap.target, snap);
        return { ...snap, justLocked: true, sessionComplete: false };
      }
    } else if (lastValidTs > 0 && now - lastValidTs > maxGapMs) {
      // Decai suavemente o progresso quando o músico sai da banda por tempo demais
      holdAccMs = Math.max(0, holdAccMs - 90);
      if (holdAccMs === 0) currentHoldCents = [];
      lastValidTs = now;
    }

    return { ...getSnapshot(), justLocked: false, sessionComplete: false };
  }

  function skipStep() {
    if (!active || !sequence.length) return getSnapshot();
    holdAccMs = 0;
    lastValidTs = 0;
    currentHoldCents = [];
    streak = 0;
    stepIndex = (stepIndex + 1) % sequence.length;
    stepStartedAt = Date.now();
    const snap = getSnapshot();
    options.onTargetChange?.(snap.target, snap);
    return snap;
  }

  return {
    start,
    stop,
    feed,
    skipStep,
    setToleranceCents: (tol) => {
      if (Number.isFinite(tol) && tol >= 2 && tol <= 25) toleranceCents = tol;
    },
    setBlindMode: (enabled) => {
      blindMode = Boolean(enabled);
    },
    isBlindMode: () => blindMode,
    setHoldDurationMs: (ms) => {
      if (Number.isFinite(ms) && ms >= 250 && ms <= 3000) holdDurationMs = ms;
    },
    isActive: () => active,
    getSnapshot
  };
}
