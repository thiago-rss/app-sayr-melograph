// @ts-check
import {
  TEMPERAMENT_PROFILES,
  getActiveTemperamentId,
  getSavedCustomScl,
  getTemperamentOffsetForRelQ
} from "./scalaTuning.js";
import { safeJsonParse, sanitizeTextField } from "./uiRuntime.js";

/**
 * tuningComparator.js — Motor Comparativo 24-TET / 53-TET / Zalzal / Scala (.scl)
 * Aderente às assinaturas de scalaTuning.js e activeStruct (Oud Visualizer).
 */

export const COMMA_53_CENTS = 1200 / 53;
export const DEGREE_OFFSETS_STORAGE_KEY = "sayr_melo_degree_offsets_v1";
const MAX_USER_OFFSET_CENTS = 35;

/** @type {Record<string, Record<string, number>> | null} */
let cachedOffsetsMap = null;

/**
 * @param {number} cents
 * @returns {number}
 */
export function centsToKomas53(cents) {
  if (!Number.isFinite(cents)) return 0;
  return Math.round((cents / COMMA_53_CENTS) * 100) / 100;
}

/**
 * Formata valor assinado em cents ou komas (seguro para blocos dir="ltr").
 * @param {number} value
 * @param {number} [decimals=1]
 */
export function formatSignedNumber(value, decimals = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0.0";
  const rounded = Number(n.toFixed(decimals));
  if (Object.is(rounded, -0) || rounded === 0) return (0).toFixed(decimals);
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(decimals)}`;
}

/**
 * Diferença circular mínima em cents dentro de uma oitava (-600..+600].
 * @param {number} actualModCents
 * @param {number} targetModCents
 */
export function wrapOctaveCentsDiff(actualModCents, targetModCents) {
  let diff = ((actualModCents - targetModCents) % 1200 + 1200) % 1200;
  if (diff > 600) diff -= 1200;
  return diff;
}

function loadAllDegreeOffsets() {
  if (cachedOffsetsMap) return cachedOffsetsMap;
  try {
    const raw = typeof window !== "undefined"
      ? window.localStorage?.getItem(DEGREE_OFFSETS_STORAGE_KEY)
      : null;
    const parsed = raw ? safeJsonParse(raw, { maxBytes: 32 * 1024, fallback: {} }) : {};
    cachedOffsetsMap = parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    cachedOffsetsMap = {};
  }
  return cachedOffsetsMap;
}

function persistAllDegreeOffsets() {
  if (!cachedOffsetsMap) return;
  try {
    window.localStorage?.setItem(DEGREE_OFFSETS_STORAGE_KEY, JSON.stringify(cachedOffsetsMap));
  } catch {}
}

/**
 * Retorna mapa de calibração regional por relQ para uma entidade (Maqam/Jins).
 * @param {string} entityId
 * @returns {Record<number, number>}
 */
export function getDegreeOffsetsForEntity(entityId) {
  const key = sanitizeTextField(String(entityId || "default"), 64) || "default";
  const all = loadAllDegreeOffsets();
  const bucket = all[key];
  if (!bucket || typeof bucket !== "object") return {};
  /** @type {Record<number, number>} */
  const out = {};
  Object.entries(bucket).forEach(([k, v]) => {
    const q = Math.trunc(Number(k));
    const c = Number(v);
    if (Number.isFinite(q) && Number.isFinite(c)) {
      out[q] = Math.max(-MAX_USER_OFFSET_CENTS, Math.min(MAX_USER_OFFSET_CENTS, Math.round(c * 10) / 10));
    }
  });
  return out;
}

/**
 * Salva ajuste fino regional (em cents) para um grau específico do Maqam.
 * @param {string} entityId
 * @param {number} relQ
 * @param {number} deltaCents
 */
export function setDegreeOffsetForEntity(entityId, relQ, deltaCents) {
  const key = sanitizeTextField(String(entityId || "default"), 64) || "default";
  const modQ = ((Math.trunc(Number(relQ) || 0) % 24) + 24) % 24;
  const clamped = Math.max(-MAX_USER_OFFSET_CENTS, Math.min(MAX_USER_OFFSET_CENTS, Math.round((Number(deltaCents) || 0) * 10) / 10));
  const all = loadAllDegreeOffsets();
  if (!all[key] || typeof all[key] !== "object") all[key] = {};
  if (Math.abs(clamped) < 0.05) {
    delete all[key][String(modQ)];
  } else {
    all[key][String(modQ)] = clamped;
  }
  persistAllDegreeOffsets();
  return getDegreeOffsetsForEntity(key);
}

/**
 * @param {string} entityId
 */
export function resetDegreeOffsetsForEntity(entityId) {
  const key = sanitizeTextField(String(entityId || "default"), 64) || "default";
  const all = loadAllDegreeOffsets();
  delete all[key];
  persistAllDegreeOffsets();
}

/**
 * Resolve o desvio em cents relativo à grade 24-TET (relQ * 50) para um sistema específico,
 * respeitando a regra canônica de scalaTuning.js (arabic_24tet retorna null -> usa centsMap do Maqam).
 *
 * @param {number} offsetQ
 * @param {any} activeStruct
 * @param {string} profileId
 * @param {any} [customSclOverride=null]
 * @returns {number}
 */
export function resolveSystemOffsetCents(offsetQ, activeStruct, profileId, customSclOverride = null) {
  const q = Math.trunc(Number(offsetQ) || 0);
  const modQ = ((q % 24) + 24) % 24;
  if (modQ === 0) return 0;

  const tempOff = getTemperamentOffsetForRelQ(modQ, profileId, customSclOverride);
  if (tempOff !== null) return tempOff;

  const centsMap = activeStruct?.centsMap || {};
  const fallback = Number(centsMap[q] ?? centsMap[modQ] ?? 0);
  return Number.isFinite(fallback) ? Math.round(fallback * 10) / 10 : 0;
}

/**
 * @typedef {{
 *   index: number,
 *   offsetQ: number,
 *   modQ: number,
 *   pcq: number,
 *   label: string,
 *   arabicName: string,
 *   degree: string,
 *   micro: boolean,
 *   jinsRole: "QARAR" | "GHAMMAZ" | "LOWER" | "UPPER",
 *   primaryOffsetCents: number,
 *   primaryAbsCents: number,
 *   primaryModCents: number,
 *   primaryKomas53: number,
 *   userOffsetCents: number,
 *   compareOffsetCents: number | null,
 *   compareAbsCents: number | null,
 *   compareModCents: number | null,
 *   compareKomas53: number | null,
 *   deltaCompareCents: number | null
 * }} ComparativeDegree
 */

/**
 * Constrói a grade comparativa completa do Maqam/Jins ativo (primário + comparador opcional).
 *
 * @param {any} activeStruct
 * @param {Array<{ flat?: string, sharp?: string, micro?: boolean, arabic?: string }>} pitchClasses24
 * @param {{
 *   primaryProfileId?: string,
 *   compareProfileId?: string | null,
 *   customSclOverride?: any,
 *   applyUserOffsets?: boolean
 * }} [options={}]
 */
export function buildComparativeGrid(activeStruct, pitchClasses24, options = {}) {
  const pcs = Array.isArray(pitchClasses24) ? pitchClasses24 : [];
  const primaryProfileId = options.primaryProfileId || getActiveTemperamentId();
  const compareProfileId = options.compareProfileId && options.compareProfileId !== primaryProfileId
    ? options.compareProfileId
    : null;
  const customScl = options.customSclOverride || getSavedCustomScl();
  const applyUserOffsets = options.applyUserOffsets !== false;

  const entity = activeStruct?.entity || {};
  const entityId = String(entity.id || entity.name || "default");
  const rootQ = ((Math.round(Number(activeStruct?.effectiveRootQ || 0)) % 24) + 24) % 24;
  const ghammazQ = Array.isArray(activeStruct?.ghammazOffsets) && Number.isFinite(activeStruct.ghammazOffsets[0])
    ? Number(activeStruct.ghammazOffsets[0])
    : 14;
  const ghammazModQ = ((Math.round(ghammazQ) % 24) + 24) % 24;

  const rawIntervals = Array.isArray(activeStruct?.intervals) && activeStruct.intervals.length
    ? activeStruct.intervals.slice()
    : [0, 4, 7, 10, 14, 18, 21, 24];

  // Garante fechamento de oitava (24) para visualização contínua no Melógrafo
  if (!rawIntervals.includes(24) && Math.max(...rawIntervals) < 24) {
    rawIntervals.push(24);
  }

  const userOffsets = applyUserOffsets ? getDegreeOffsetsForEntity(entityId) : {};

  /** @type {ComparativeDegree[]} */
  const degrees = rawIntervals.map((rawQ, idx) => {
    const offsetQ = Math.round(Number(rawQ) || 0);
    const modQ = ((offsetQ % 24) + 24) % 24;
    const pcq = ((rootQ + modQ) % 24 + 24) % 24;
    const pc = pcs[pcq] || {};

    const userOffsetCents = modQ === 0 ? 0 : (Number(userOffsets[modQ]) || 0);
    const basePrimaryOff = resolveSystemOffsetCents(offsetQ, activeStruct, primaryProfileId, customScl);
    const primaryOffsetCents = Math.round((basePrimaryOff + userOffsetCents) * 10) / 10;
    const primaryAbsCents = Math.round((offsetQ * 50 + primaryOffsetCents) * 10) / 10;
    const primaryModCents = ((primaryAbsCents % 1200) + 1200) % 1200;

    let compareOffsetCents = null;
    let compareAbsCents = null;
    let compareModCents = null;
    let compareKomas53 = null;
    let deltaCompareCents = null;

    if (compareProfileId) {
      compareOffsetCents = resolveSystemOffsetCents(offsetQ, activeStruct, compareProfileId, customScl);
      compareAbsCents = Math.round((offsetQ * 50 + compareOffsetCents) * 10) / 10;
      compareModCents = ((compareAbsCents % 1200) + 1200) % 1200;
      compareKomas53 = centsToKomas53(compareAbsCents);
      deltaCompareCents = Math.round((primaryAbsCents - compareAbsCents) * 10) / 10;
    }

    /** @type {"QARAR" | "GHAMMAZ" | "LOWER" | "UPPER"} */
    let jinsRole = "LOWER";
    if (modQ === 0) jinsRole = "QARAR";
    else if (modQ === ghammazModQ) jinsRole = "GHAMMAZ";
    else if (offsetQ > ghammazQ) jinsRole = "UPPER";

    const isMicro = Boolean(pc.micro) || (modQ % 2 !== 0);

    return {
      index: idx,
      offsetQ,
      modQ,
      pcq,
      label: pc.flat || String(pcq),
      arabicName: pc.arabic || "",
      degree: String(activeStruct?.degrees?.[idx] ?? (offsetQ === 24 ? "8" : idx + 1)),
      micro: isMicro,
      jinsRole,
      primaryOffsetCents,
      primaryAbsCents,
      primaryModCents,
      primaryKomas53: centsToKomas53(primaryAbsCents),
      userOffsetCents,
      compareOffsetCents,
      compareAbsCents,
      compareModCents,
      compareKomas53,
      deltaCompareCents
    };
  });

  return {
    entityId,
    entityName: String(entity.name_pt || entity.name || entityId),
    rootQ,
    ghammazQ,
    primaryProfileId,
    compareProfileId,
    primaryProfile: TEMPERAMENT_PROFILES.find((p) => p.id === primaryProfileId) || TEMPERAMENT_PROFILES[0],
    compareProfile: compareProfileId ? (TEMPERAMENT_PROFILES.find((p) => p.id === compareProfileId) || null) : null,
    degrees
  };
}

/**
 * Converte uma frequência alvo de um grau (em uma oitava de referência) para Hz.
 * Convenção 24-TET: C = 0, D = 4, ..., A = 18 (MIDI 69 = A4).
 *
 * @param {number} rootQ
 * @param {number} degreeAbsCents
 * @param {number} [a4Hz=440]
 * @param {number} [baseOctave=3]
 */
export function degreeCentsToHz(rootQ, degreeAbsCents, a4Hz = 440, baseOctave = 3) {
  const safeA4 = Number.isFinite(a4Hz) && a4Hz >= 380 && a4Hz <= 480 ? a4Hz : 440;
  // MIDI C0 = 12; C3 = 48; C4 = 60; A4 = 69
  const rootMidi = (baseOctave + 1) * 12 + (((rootQ % 24) + 24) % 24) * 0.5;
  const targetMidi = rootMidi + (Number(degreeAbsCents) || 0) / 100;
  return safeA4 * Math.pow(2, (targetMidi - 69) / 12);
}

/**
 * Avalia uma frequência captada (freqHz) contra a grade comparativa ativa (24-TET / 53-TET / Zalzal / .scl).
 * Devolve amostra compatível com melographView.js + métricas comparativas.
 *
 * @param {number} freqHz
 * @param {ReturnType<typeof buildComparativeGrid>} grid
 * @param {{
 *   a4Hz?: number,
 *   toleranceCents?: number,
 *   outOfScaleCents?: number,
 *   baseOctave?: number,
 *   ts?: number,
 *   rms?: number,
 *   confidence?: number
 * }} [options={}]
 */
export function evaluatePitchAgainstGrid(freqHz, grid, options = {}) {
  const hz = Number(freqHz);
  if (!Number.isFinite(hz) || hz < 45 || hz > 2200 || !grid?.degrees?.length) {
    return null;
  }

  const a4Hz = Number.isFinite(options.a4Hz) ? Number(options.a4Hz) : 440;
  const toleranceCents = Number.isFinite(options.toleranceCents) ? Number(options.toleranceCents) : 8;
  const outOfScaleCents = Number.isFinite(options.outOfScaleCents) ? Number(options.outOfScaleCents) : 42;
  const baseOctave = Number.isFinite(options.baseOctave) ? Number(options.baseOctave) : 3;

  const midiFloat = 69 + 12 * Math.log2(hz / a4Hz);
  const absCentsFromC0 = (midiFloat - 12) * 100;
  const rootModCents = grid.rootQ * 50;
  const rootBaseCents = (baseOctave * 1200) + rootModCents;

  // Coordenada vertical contínua relativa à tônica na baseOctave (pode ser <0 ou >1200)
  const continuousCentsFromRoot = absCentsFromC0 - rootBaseCents;
  const relOctaveCents = ((absCentsFromC0 - rootModCents) % 1200 + 1200) % 1200;

  // Seleciona o grau da grade com menor distância circular (evita duplicata 0 vs 24 na busca)
  let bestDegree = grid.degrees[0];
  let bestDiff = Infinity;

  for (const deg of grid.degrees) {
    if (deg.offsetQ === 24) continue;
    const diff = wrapOctaveCentsDiff(relOctaveCents, deg.primaryModCents);
    if (Math.abs(diff) < Math.abs(bestDiff)) {
      bestDiff = diff;
      bestDegree = deg;
    }
  }

  const cents = Math.round(bestDiff * 10) / 10;
  const absErr = Math.abs(cents);
  /** @type {"IN_TUNE" | "CLOSE" | "OUT_OF_SCALE"} */
  const status = absErr <= toleranceCents
    ? "IN_TUNE"
    : (absErr <= outOfScaleCents ? "CLOSE" : "OUT_OF_SCALE");

  const compareCentsOff = bestDegree.compareModCents !== null
    ? Math.round(wrapOctaveCentsDiff(relOctaveCents, bestDegree.compareModCents) * 10) / 10
    : null;

  // Oitava relativa à tônica (0 = oitava base, +1 = oitava acima, -1 = abaixo)
  const octaveIndex = Math.floor((continuousCentsFromRoot - bestDegree.primaryModCents + 600) / 1200);
  const targetHz = degreeCentsToHz(grid.rootQ, bestDegree.primaryModCents + octaveIndex * 1200, a4Hz, baseOctave);

  return {
    // Campos canônicos exigidos por melographView.js (formatMelographCsv / computeMelographPlayhead)
    ts: Number.isFinite(options.ts) ? Number(options.ts) : Date.now(),
    pcq: bestDegree.pcq,
    label: bestDegree.label,
    cents,
    status,
    freqHz: Math.round(hz * 100) / 100,

    // Campos estendidos do Sayr Melograph Lab
    midiFloat,
    targetHz: Math.round(targetHz * 100) / 100,
    continuousCentsFromRoot: Math.round(continuousCentsFromRoot * 10) / 10,
    relOctaveCents: Math.round(relOctaveCents * 10) / 10,
    komasOff: centsToKomas53(cents),
    compareCentsOff,
    compareKomasOff: compareCentsOff !== null ? centsToKomas53(compareCentsOff) : null,
    degree: bestDegree,
    rms: Number(options.rms) || 0,
    confidence: Number(options.confidence) || 1
  };
}

/**
 * Exporta a grade atual (incluindo ajustes finos regionais) para formato Scala (.scl) válido
 * e 100% reimportável via parseScalaScl() de scalaTuning.js.
 *
 * @param {ReturnType<typeof buildComparativeGrid>} grid
 * @param {string} [customTitle]
 */
export function exportComparativeGridToScalaScl(grid, customTitle = "") {
  if (!grid?.degrees?.length) return "";
  const uniqueDegrees = grid.degrees
    .filter((d) => d.offsetQ > 0 && d.offsetQ <= 24)
    .sort((a, b) => a.primaryAbsCents - b.primaryAbsCents);

  const hasOctave = uniqueDegrees.some((d) => d.offsetQ === 24);
  const pitches = uniqueDegrees.map((d) => (d.offsetQ === 24 ? "2/1" : d.primaryAbsCents.toFixed(2)));
  if (!hasOctave) pitches.push("2/1");

  const safeName = sanitizeTextField(
    customTitle || `Sayr Lab - ${grid.entityName} (${grid.primaryProfileId})`,
    72
  );
  const slug = safeName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "sayr_scale";

  return [
    `! ${slug}.scl`,
    `! Exported by Sayr Melograph & Intonation Lab`,
    safeName,
    ` ${pitches.length}`,
    "!",
    ...pitches.map((p) => ` ${p}`)
  ].join("\n");
}
