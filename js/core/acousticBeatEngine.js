// @ts-check
import { degreeCentsToHz, formatSignedNumber } from "./tuningComparator.js";

/**
 * acousticBeatEngine.js — Motor de Batimento Acústico (Hz), Inspetor de Intervalos (Bicorde)
 * e Cartão de Veredito Musical Pós-Frase (Sayr Audio Labs v2.7.0)
 */

export const JUST_RATIOS = Object.freeze([
  { p: 1, q: 1, label: "1/1", name: "Uníssono", cents: 0 },
  { p: 16, q: 15, label: "16/15", name: "2ª menor justa", cents: 111.73 },
  { p: 12, q: 11, label: "12/11", name: "2ª neutra (Bayati)", cents: 150.64 },
  { p: 9, q: 8, label: "9/8", name: "Tom maior (9/8)", cents: 203.91 },
  { p: 7, q: 6, label: "7/6", name: "3ª sub-menor (Blue)", cents: 266.87 },
  { p: 6, q: 5, label: "6/5", name: "3ª menor justa", cents: 315.64 },
  { p: 11, q: 9, label: "11/9", name: "3ª neutra (Zalzal)", cents: 347.41 },
  { p: 5, q: 4, label: "5/4", name: "3ª maior pura", cents: 386.31 },
  { p: 4, q: 3, label: "4/3", name: "4ª justa", cents: 498.04 },
  { p: 11, q: 8, label: "11/8", name: "11º harmônico", cents: 551.32 },
  { p: 7, q: 5, label: "7/5", name: "Trítono séptimal", cents: 582.51 },
  { p: 3, q: 2, label: "3/2", name: "5ª justa (Ghammaz)", cents: 701.96 },
  { p: 8, q: 5, label: "8/5", name: "6ª menor justa", cents: 813.69 },
  { p: 13, q: 8, label: "13/8", name: "13º harmônico", cents: 840.53 },
  { p: 5, q: 3, label: "5/3", name: "6ª maior justa", cents: 884.36 },
  { p: 7, q: 4, label: "7/4", name: "7ª harmônica (Blue)", cents: 968.83 },
  { p: 11, q: 6, label: "11/6", name: "7ª neutra (Rast)", cents: 1049.36 },
  { p: 15, q: 8, label: "15/8", name: "7ª maior justa", cents: 1088.27 },
  { p: 2, q: 1, label: "2/1", name: "Oitava pura", cents: 1200 }
]);

/**
 * Encontra a razão justa mais próxima para um intervalo em cents [0..1200].
 * @param {number} centsMod
 */
export function findNearestJustRatio(centsMod) {
  const c = ((Number(centsMod) % 1200) + 1200) % 1200;
  let best = JUST_RATIOS[0];
  let bestDist = Infinity;
  for (const r of JUST_RATIOS) {
    const d = Math.abs(c - r.cents);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return {
    ratio: best,
    errorCents: Number((c - best.cents).toFixed(1)),
    absErrorCents: Number(bestDist.toFixed(1))
  };
}

/**
 * Calcula batimento acústico (beating em Hz) e consonância da nota tocada
 * em relação à tônica (Drone/Qarar) e ao alvo do grau ativo.
 *
 * @param {number} freqHz
 * @param {number} rootHz
 * @param {number} [targetHz]
 */
export function analyzeHarmonicBeating(freqHz, rootHz, targetHz = NaN) {
  if (!Number.isFinite(freqHz) || freqHz <= 20 || !Number.isFinite(rootHz) || rootHz <= 20) {
    return null;
  }
  const centsFromRoot = 1200 * Math.log2(freqHz / rootHz);
  const octShift = Math.floor((centsFromRoot + 20) / 1200);
  const centsMod = ((centsFromRoot % 1200) + 1200) % 1200;
  const nearest = findNearestJustRatio(centsMod);
  const { p, q, label, name } = nearest.ratio;

  const rootInOctHz = rootHz * Math.pow(2, octShift);
  const justFreqHz = rootInOctHz * (p / q);

  // Para consonâncias de baixa ordem (1/1, 3/2, 4/3, 5/4, 6/5, 7/4), calcula batimento real dos parciais coincidentes
  // Para razões de ordem mais alta, usa o batimento direto contra o alvo/justo para manter leitura prática
  let beatHz = 0;
  if (nearest.absErrorCents <= 38 && q <= 5) {
    beatHz = Math.abs(q * freqHz - p * rootInOctHz);
  } else if (Number.isFinite(targetHz) && targetHz > 20) {
    beatHz = Math.abs(freqHz - targetHz);
  } else {
    beatHz = Math.abs(freqHz - justFreqHz);
  }

  beatHz = Math.min(40, Number(beatHz.toFixed(2)));
  /** @type {"PURE" | "SLOW" | "FAST"} */
  const consonance = beatHz <= 0.35 ? "PURE" : (beatHz <= 2.2 ? "SLOW" : "FAST");

  return {
    ratioLabel: label,
    ratioName: name,
    errorCents: nearest.errorCents,
    beatHz,
    consonance
  };
}

/**
 * Analisa um par de graus selecionados no teclado óptico (Inspetor de Intervalos / Bicorde).
 * @param {any} degA
 * @param {any} degB
 * @param {number} rootQ
 * @param {number} a4Hz
 * @param {number} baseOctave
 */
export function analyzeIntervalPair(degA, degB, rootQ, a4Hz, baseOctave) {
  if (!degA || !degB) return null;
  const cA = Number(degA.primaryAbsCents) || 0;
  const cB = Number(degB.primaryAbsCents) || 0;
  const lowDeg = cA <= cB ? degA : degB;
  const highDeg = cA <= cB ? degB : degA;
  const deltaCents = Math.abs(cB - cA);
  const nearest = findNearestJustRatio(deltaCents);

  const freqA = degreeCentsToHz(rootQ, lowDeg.primaryAbsCents, a4Hz, baseOctave);
  const freqB = degreeCentsToHz(rootQ, highDeg.primaryAbsCents, a4Hz, baseOctave);
  const beat = analyzeHarmonicBeating(freqB, freqA, freqA * (nearest.ratio.p / nearest.ratio.q));

  return {
    lowDeg,
    highDeg,
    deltaCents: Number(deltaCents.toFixed(1)),
    freqA: Number(freqA.toFixed(1)),
    freqB: Number(freqB.toFixed(1)),
    ratioLabel: nearest.ratio.label,
    ratioName: nearest.ratio.name,
    ratioErrorCents: nearest.errorCents,
    beatHz: beat ? beat.beatHz : 0,
    consonance: beat ? beat.consonance : "SLOW"
  };
}

/**
 * Gera o Cartão de Veredito Pós-Frase traduzindo telemetria em orientação musical e dialetal.
 * @param {{ meanAbsCents?: number, completedSteps?: number }} summary
 * @param {any[]} samples
 * @param {any} grid
 * @param {any} [lesson]
 */
export function buildPhraseVerdict(summary, samples, grid, lesson = null) {
  const valid = Array.isArray(samples) ? samples.filter((s) => s && Number.isFinite(s.cents)) : [];
  const meanAbsCents = Number.isFinite(summary?.meanAbsCents)
    ? Number(summary.meanAbsCents)
    : (valid.length ? valid.reduce((a, s) => a + Math.abs(s.cents), 0) / valid.length : 0);

  const biasCents = valid.length
    ? valid.reduce((a, s) => a + s.cents, 0) / valid.length
    : 0;

  const variance = valid.length > 1
    ? valid.reduce((a, s) => a + Math.pow(s.cents - biasCents, 2), 0) / valid.length
    : 0;
  const stdDevCents = Math.sqrt(variance);

  const microSamples = valid.filter((s) => s.degree?.micro);
  const microBias = microSamples.length
    ? microSamples.reduce((a, s) => a + s.cents, 0) / microSamples.length
    : null;

  let grade = "C";
  let headline = "Frase registrada — ajuste o centro";
  if (meanAbsCents <= 4.5) {
    grade = "S";
    headline = "Entonação de Referência";
  } else if (meanAbsCents <= 7.8) {
    grade = "A";
    headline = "Centro Firme & Musical";
  } else if (meanAbsCents <= 12.0) {
    grade = "B";
    headline = "Boa Direção — Refine a Estabilidade";
  }

  let advice = "";
  if (meanAbsCents <= 5.0 && stdDevCents <= 7.5) {
    advice = "Excelente controle de centro e estabilidade. Experimente reduzir a tolerância para ±5¢ ou ativar o Modo Cego para consolidar a memória auditiva.";
  } else if (stdDevCents > 10.5) {
    advice = "Oscilação perceptível (σ " + stdDevCents.toFixed(1) + "¢). Pratique sustentar cada grau por 2 segundos em som liso antes de introduzir o Hazza.";
  } else if (biasCents >= 5.5) {
    advice = "Tendência geral ligeiramente alta (" + formatSignedNumber(biasCents, 1) + "¢). Relaxe o apoio na chegada das notas e ouça o batimento desacelerar contra o Drone.";
  } else if (biasCents <= -5.5) {
    advice = "Tendência geral ligeiramente baixa (" + formatSignedNumber(biasCents, 1) + "¢). Antecipe mentalmente a altura do grau antes do ataque (0–150 ms).";
  } else {
    advice = "Boa aproximação modal (" + meanAbsCents.toFixed(1) + "¢ médios). Use o botão Ouvir & Ver para comparar o contorno do Zahfa com sua gravação.";
  }

  let dialectNote = "";
  const primarySys = grid?.primaryProfileId || "arabic_24tet";
  if (microBias !== null && Math.abs(microBias) >= 6.5) {
    if (primarySys === "arabic_24tet" && microBias > 6.5) {
      dialectNote = "Leitura dialetal: seus microtons ficaram " + formatSignedNumber(microBias, 1) + "¢ altos — mais próximos à escola otomana (53-TET / Segah-Uşşak). Para o padrão Cairo/24-TET, ceda levemente a altura.";
    } else if (primarySys === "arabic_24tet" && microBias < -6.5) {
      dialectNote = "Leitura dialetal: seus microtons ficaram " + formatSignedNumber(microBias, 1) + "¢ baixos — nuance introspectiva comum em descidas sírias; firme o apoio nos momentos ascendentes.";
    } else if (primarySys === "ottoman_53tet" && microBias < -6.5) {
      dialectNote = "Leitura dialetal: seus microtons tenderam " + formatSignedNumber(microBias, 1) + "¢ abaixo do 53-TET, aproximando-se da cor árabe (24-TET).";
    }
  }

  return {
    grade,
    headline: lesson?.title ? (headline + " · " + lesson.title) : headline,
    meanAbsCents: Number(meanAbsCents.toFixed(1)),
    biasCents: Number(biasCents.toFixed(1)),
    stdDevCents: Number(stdDevCents.toFixed(1)),
    sampleCount: valid.length,
    advice,
    dialectNote
  };
}

/**
 * Sintetizador autônomo de bicordes (duas frequências simultâneas suaves) para ouvir batimentos reais.
 */
export function createDyadSynth() {
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {Array<{ osc: OscillatorNode, gain: GainNode }>} */
  let activeNodes = [];

  function stop() {
    const now = ctx ? ctx.currentTime : 0;
    activeNodes.forEach(({ osc, gain }) => {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.03);
        osc.stop(now + 0.09);
      } catch {}
    });
    activeNodes = [];
  }

  /**
   * @param {number} hzA
   * @param {number} hzB
   * @param {number} [durationMs=1500]
   */
  function playDyad(hzA, hzB, durationMs = 1500) {
    if (typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      stop();

      const now = ctx.currentTime;
      const durSec = Math.max(0.4, Math.min(3.5, durationMs / 1000));
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1850;
      filter.connect(ctx.destination);

      [hzA, hzB].forEach((hz) => {
        if (!Number.isFinite(hz) || hz <= 20) return;
        const osc = /** @type {AudioContext} */ (ctx).createOscillator();
        const gain = /** @type {AudioContext} */ (ctx).createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(hz, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.035);
        gain.gain.setValueAtTime(0.10, now + Math.max(0.08, durSec - 0.18));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

        osc.connect(gain);
        gain.connect(filter);
        osc.start(now);
        osc.stop(now + durSec + 0.04);
        activeNodes.push({ osc, gain });
      });
      return true;
    } catch {
      return false;
    }
  }

  return { playDyad, stop };
}
