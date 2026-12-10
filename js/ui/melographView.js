import { toolT } from "../core/i18nToolsLocales.js";
// @ts-check
import { uiIcon } from "./icons.js";
/**
 * Melógrafo Guiado & Raio-X de Taqsim (Etapa 3)
 * Analisa a performance em tempo real via detector YIN ou Zahfa/Hazza,
 * sobrepõe o trilho fantasma do Sayr/escala ativa, monta o Heatmap 24-TET
 * e gera diagnóstico automático de tendência de afinação por grau e Jins.
 */

import { showToast } from "./toastView.js";
import { formatMmSs, sanitizeCsvCell } from "../core/uiRuntime.js";

/**
 * Formata amostras capturadas do Melógrafo em CSV (UTF-8) para análise externa.
 * @param {Array<{ ts: number, pcq: number, label: string, cents: number, status: string, freqHz: number }>} samplesList
 */
export function formatMelographCsv(samplesList) {
  const rows = ["index,elapsed_ms,note_24tet,pcq,freq_hz,cents_off,status"];
  const list = Array.isArray(samplesList) ? samplesList : [];
  const t0 = list.length ? list[0].ts : 0;
  list.forEach((s, idx) => {
    const elapsed = Math.max(0, Math.round((Number(s.ts) || t0) - t0));
    const hz = Number.isFinite(s.freqHz) ? Number(s.freqHz).toFixed(2) : "0.00";
    const cents = Number.isFinite(s.cents) ? Number(s.cents).toFixed(1) : "0.0";
    const lbl = sanitizeCsvCell(String(s.label || ""));
    const statusCell = sanitizeCsvCell(String(s.status || "CLOSE"));
    const pcqCell = Number.isFinite(Number(s.pcq)) ? Math.trunc(Number(s.pcq)) : 0;
    rows.push(`${idx + 1},${elapsed},${lbl},${pcqCell},${hz},${cents},${statusCell}`);
  });
  return rows.join("\n");
}

/**
 * Constrói o trilho fantasma (ghost track) do Sayr ou da escala/Jins ativo
 * para guiar visualmente a afinação no Melógrafo.
 *
 * @param {any} activeStruct
 * @param {Array<{ flat?: string, micro?: boolean }>} pitchClasses24
 * @param {number} [sayrPhraseIndex=0]
 * @returns {{
 *   source: "SAYR" | "SCALE",
 *   entityName: string,
 *   steps: Array<{
 *     stepIndex: number,
 *     offsetQ: number,
 *     pcq: number,
 *     label: string,
 *     degree: string,
 *     micro: boolean,
 *     jinsRole: "LOWER" | "UPPER" | "GHAMMAZ",
 *     idealCentsDev: number
 *   }>
 * }}
 */
/**
 * Escolhe o primeiro MIME de áudio suportado pelo MediaRecorder (Chrome, Firefox, Safari/iOS).
 * @param {(mime: string) => boolean} [isTypeSupportedFn]
 * @returns {{ mimeType: string, ext: string }}
 */
export function pickSupportedAudioMimeType(isTypeSupportedFn) {
  const checker = typeof isTypeSupportedFn === "function"
    ? isTypeSupportedFn
    : (typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function"
      ? (m) => MediaRecorder.isTypeSupported(m)
      : () => false);
  const candidates = [
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
    { mimeType: "audio/mp4;codecs=mp4a.40.2", ext: "m4a" },
    { mimeType: "audio/mp4", ext: "m4a" },
    { mimeType: "audio/ogg;codecs=opus", ext: "ogg" }
  ];
  for (const c of candidates) {
    try {
      if (checker(c.mimeType)) return c;
    } catch {
      // Ignora
    }
  }
  return { mimeType: "", ext: "webm" };
}

/**
 * Calcula a posição sincronizada da agulha (playhead) sobre as amostras do Melógrafo.
 * @param {number} currentTimeSec
 * @param {number} durationSec
 * @param {Array<{ ts: number, label: string, cents: number, status?: string }>} samplesList
 */
export function computeMelographPlayhead(currentTimeSec, durationSec, samplesList) {
  const dur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const cur = Number.isFinite(currentTimeSec) && currentTimeSec >= 0 ? currentTimeSec : 0;
  const ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
  const list = Array.isArray(samplesList) ? samplesList : [];
  if (!list.length) {
    return { ratio, elapsedMs: Math.round(cur * 1000), activeSampleIndex: -1, activeSample: null };
  }
  const idx = Math.min(list.length - 1, Math.max(0, Math.round(ratio * (list.length - 1))));
  return {
    ratio,
    elapsedMs: Math.round(cur * 1000),
    activeSampleIndex: idx,
    activeSample: list[idx] || null
  };
}

export function buildGuidedGhostTrack(activeStruct, pitchClasses24, sayrPhraseIndex = 0) {
  const pcs = Array.isArray(pitchClasses24) ? pitchClasses24 : [];
  if (!activeStruct || !Array.isArray(activeStruct.intervals) || activeStruct.intervals.length === 0) {
    return { source: "SCALE", entityName: "", steps: [] };
  }

  const entity = activeStruct.entity || {};
  const rootQ = ((Math.round(Number(activeStruct.effectiveRootQ || 0)) % 24) + 24) % 24;
  const ghammazQ = Array.isArray(activeStruct.ghammazOffsets) && Number.isFinite(activeStruct.ghammazOffsets[0])
    ? Number(activeStruct.ghammazOffsets[0])
    : 14;
  const centsMap = activeStruct.centsMap || {};

  const degByMod = new Map();
  activeStruct.intervals.forEach((intQ, idx) => {
    const modQ = ((Math.round(Number(intQ)) % 24) + 24) % 24;
    if (!degByMod.has(modQ)) {
      degByMod.set(modQ, String(activeStruct.degrees?.[idx] ?? idx + 1));
    }
  });

  // Tenta extrair frase do Sayr do Maqam ativo; cai para os intervalos da escala caso não exista
  let rawOffsets = null;
  let source = /** @type {"SAYR" | "SCALE"} */ ("SCALE");
  const phrases = Array.isArray(entity.sayr_phrases) ? entity.sayr_phrases : null;
  if (phrases && phrases.length > 0) {
    const phrase = phrases[Math.max(0, Math.min(phrases.length - 1, sayrPhraseIndex))] || phrases[0];
    const seq = Array.isArray(phrase?.steps_q)
      ? phrase.steps_q
      : (Array.isArray(phrase?.offsets_q) ? phrase.offsets_q : (Array.isArray(phrase) ? phrase : null));
    if (seq && seq.length >= 2) {
      rawOffsets = seq;
      source = "SAYR";
    }
  } else if (Array.isArray(entity.sayr_q) && entity.sayr_q.length >= 2) {
    rawOffsets = entity.sayr_q;
    source = "SAYR";
  }

  if (!rawOffsets) {
    rawOffsets = activeStruct.intervals.slice(0, 10);
  }

  const steps = rawOffsets.slice(0, 14).map((rawQ, idx) => {
    const offsetQ = Number(rawQ) || 0;
    const modQ = ((Math.round(offsetQ) % 24) + 24) % 24;
    const pcq = ((rootQ + modQ) % 24 + 24) % 24;
    const pc = pcs[pcq] || {};
    const jinsRole = modQ === ((Math.round(ghammazQ) % 24) + 24) % 24
      ? "GHAMMAZ"
      : (offsetQ <= ghammazQ ? "LOWER" : "UPPER");
    const idealCentsDev = Number(centsMap[offsetQ] ?? centsMap[modQ] ?? 0) || 0;
    return {
      stepIndex: idx,
      offsetQ,
      pcq,
      label: pc.flat || String(pcq),
      degree: degByMod.get(modQ) || String(idx + 1),
      micro: Boolean(pc.micro),
      jinsRole,
      idealCentsDev
    };
  });

  return {
    source,
    entityName: String(entity.name_pt || entity.name || entity.id || ""),
    steps
  };
}

/**
 * Calcula relatório automático de tendência de afinação por grau e por Jins (Base vs. Superior).
 *
 * @param {Map<number, { count: number, sumCents: number, inTuneCount: number, label: string, micro: boolean }> | Array<[number, any]>} heatMapSource
 * @param {any} activeStruct
 * @param {Array<{ flat?: string, micro?: boolean }>} pitchClasses24
 */
export function computeMelographDiagnosis(heatMapSource, activeStruct, pitchClasses24) {
  const entries = heatMapSource instanceof Map
    ? Array.from(heatMapSource.entries())
    : (Array.isArray(heatMapSource) ? heatMapSource : []);

  if (!entries.length) {
    return {
      hasData: false,
      totalDegrees: 0,
      microAvgAbsCents: null,
      fixedAvgAbsCents: null,
      lowerAvgAbsCents: null,
      upperAvgAbsCents: null,
      driftBias: "BALANCED",
      worstDegree: null,
      degrees: []
    };
  }

  const pcs = Array.isArray(pitchClasses24) ? pitchClasses24 : [];
  const rootQ = ((Math.round(Number(activeStruct?.effectiveRootQ || 0)) % 24) + 24) % 24;
  const ghammazQ = Array.isArray(activeStruct?.ghammazOffsets) && Number.isFinite(activeStruct.ghammazOffsets[0])
    ? Number(activeStruct.ghammazOffsets[0])
    : 14;
  const intervals = Array.isArray(activeStruct?.intervals) ? activeStruct.intervals : [];
  const degreesList = Array.isArray(activeStruct?.degrees) ? activeStruct.degrees : [];

  const degreeMetaByPcq = new Map();
  intervals.forEach((intQ, idx) => {
    const modQ = ((Math.round(Number(intQ)) % 24) + 24) % 24;
    const pcq = ((rootQ + modQ) % 24 + 24) % 24;
    if (!degreeMetaByPcq.has(pcq)) {
      degreeMetaByPcq.set(pcq, {
        degree: String(degreesList[idx] ?? idx + 1),
        jinsBucket: Number(intQ) <= ghammazQ ? "LOWER" : "UPPER"
      });
    }
  });

  let microWeightedSum = 0;
  let microCount = 0;
  let fixedWeightedSum = 0;
  let fixedCount = 0;
  let lowerWeightedSum = 0;
  let lowerCount = 0;
  let upperWeightedSum = 0;
  let upperCount = 0;
  let signedSum = 0;
  let totalCount = 0;

  const degrees = entries.map(([pcq, info]) => {
    const count = Math.max(1, Number(info.count || 0));
    const avgCents = Number((Number(info.sumCents || 0) / count).toFixed(1));
    const absAvg = Math.abs(avgCents);
    const pc = pcs[pcq] || {};
    const micro = Boolean(info.micro ?? pc.micro);
    const meta = degreeMetaByPcq.get(pcq) || { degree: "—", jinsBucket: "LOWER" };
    const status = absAvg <= 8 ? "LOCKED" : (avgCents > 8 ? "SHARP" : "FLAT");

    signedSum += Number(info.sumCents || 0);
    totalCount += count;
    if (micro) {
      microWeightedSum += absAvg * count;
      microCount += count;
    } else {
      fixedWeightedSum += absAvg * count;
      fixedCount += count;
    }
    if (meta.jinsBucket === "UPPER") {
      upperWeightedSum += absAvg * count;
      upperCount += count;
    } else {
      lowerWeightedSum += absAvg * count;
      lowerCount += count;
    }

    return {
      pcq,
      label: info.label || pc.flat || String(pcq),
      degree: meta.degree,
      jinsBucket: meta.jinsBucket,
      micro,
      count,
      avgCents,
      absAvgCents: Number(absAvg.toFixed(1)),
      inTunePct: Math.round((Number(info.inTuneCount || 0) / count) * 100),
      status
    };
  });

  degrees.sort((a, b) => b.absAvgCents - a.absAvgCents || b.count - a.count);
  const globalSignedAvg = totalCount > 0 ? signedSum / totalCount : 0;
  const driftBias = Math.abs(globalSignedAvg) <= 5 ? "BALANCED" : (globalSignedAvg > 5 ? "SHARP" : "FLAT");
  const worstDegree = degrees.find(d => d.status !== "LOCKED") || degrees[0] || null;

  return {
    hasData: true,
    totalDegrees: degrees.length,
    microAvgAbsCents: microCount > 0 ? Number((microWeightedSum / microCount).toFixed(1)) : null,
    fixedAvgAbsCents: fixedCount > 0 ? Number((fixedWeightedSum / fixedCount).toFixed(1)) : null,
    lowerAvgAbsCents: lowerCount > 0 ? Number((lowerWeightedSum / lowerCount).toFixed(1)) : null,
    upperAvgAbsCents: upperCount > 0 ? Number((upperWeightedSum / upperCount).toFixed(1)) : null,
    driftBias,
    worstDegree,
    degrees
  };
}

function triggerTextDownload(content, mime, filename) {
  if (typeof document === "undefined" || typeof Blob === "undefined") return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * @param {any} deps
 */
/**
 * Stub seguro (v2.8.0): o widget DOM legado do Oud Visualizer foi substituído por melographCanvas.js.
 * Todas as funções puras (buildGuidedGhostTrack, computeIntonationDiagnosis, formatMelographCsv, etc.) permanecem intactas.
 */
export function createMelographController() {
  return {
    render() {},
    update() {},
    clear() {},
    destroy() {}
  };
}