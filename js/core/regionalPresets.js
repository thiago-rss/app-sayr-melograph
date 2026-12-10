// @ts-check
import {
  resolveSystemOffsetCents,
  centsToKomas53,
  degreeCentsToHz
} from "./tuningComparator.js";

/**
 * regionalPresets.js — Escolas Regionais de Entonação & Tabela Comparativa (Frente 4)
 * Fornece presets estilísticos (Cairo, Damasco/Alepo, Istambul 53-TET, Zalzal, Saba)
 * e tabela numérica unificada (24-TET | 53-TET (H) | Zalzal | Hz) por grau do Maqam.
 */

/**
 * @typedef {{
 *   id: string,
 *   namePt: string,
 *   nameEn: string,
 *   descPt: string,
 *   temperamentId: string,
 *   compareTemperamentId: string | null,
 *   offsetsByModQ: Record<number, number>
 * }} RegionalPreset
 */

/** @type {readonly RegionalPreset[]} */
export const REGIONAL_PRESETS = Object.freeze([
  {
    id: "neutral_24tet",
    namePt: "24-TET Clássico (Neutro)",
    nameEn: "Classic 24-TET (Neutral)",
    descPt: "Grade árabe padrão sem deslocamentos regionais extras.",
    temperamentId: "arabic_24tet",
    compareTemperamentId: "ottoman_53tet",
    offsetsByModQ: Object.freeze({})
  },
  {
    id: "cairo_egypt",
    namePt: "Cairo / Egípcio Clássico",
    nameEn: "Cairo / Classic Egyptian",
    descPt: "Sika (3º) e Awj (7º) levemente rebaixados (-8¢ a -10¢) com Bayati suave.",
    temperamentId: "arabic_24tet",
    compareTemperamentId: "ottoman_53tet",
    offsetsByModQ: Object.freeze({ 3: -10, 7: -8, 13: -10, 17: -8, 21: -10 })
  },
  {
    id: "damascus_levant",
    namePt: "Damasco / Alepo (Levantino)",
    nameEn: "Damascus / Aleppo (Levantine)",
    descPt: "2º grau neutro bem fundo (-16¢) em Bayati/Saba e 3º grau moderado (-4¢).",
    temperamentId: "arabic_24tet",
    compareTemperamentId: "pythagorean_just",
    offsetsByModQ: Object.freeze({ 3: -16, 7: -4, 13: -14, 17: -4, 21: -6 })
  },
  {
    id: "istanbul_53tet",
    namePt: "Istambul / 53-TET Otomano",
    nameEn: "Istanbul / Ottoman 53-TET",
    descPt: "Sistema Arel-Ezgi-Uzdilek em komas de Holder (Segâh brilhante a 17 komas).",
    temperamentId: "ottoman_53tet",
    compareTemperamentId: "arabic_24tet",
    offsetsByModQ: Object.freeze({})
  },
  {
    id: "baghdad_zalzal",
    namePt: "Bagdá / Zalzal (Al-Farabi 11/9)",
    nameEn: "Baghdad / Zalzal (Al-Farabi 11/9)",
    descPt: "Quintas (3/2) e quartas (4/3) puras com terça neutra de Zalzal (347,4¢).",
    temperamentId: "pythagorean_just",
    compareTemperamentId: "ottoman_53tet",
    offsetsByModQ: Object.freeze({})
  },
  {
    id: "saba_deep",
    namePt: "Saba / Bayati Profundo",
    nameEn: "Deep Saba / Bayati",
    descPt: "Acentua a tensão microtonal do 2º grau (-20¢) e do 4º diminuído.",
    temperamentId: "arabic_24tet",
    compareTemperamentId: "pythagorean_just",
    offsetsByModQ: Object.freeze({ 3: -20, 7: -12, 13: -18, 21: -12 })
  }
]);

/**
 * @param {string} id
 * @returns {RegionalPreset}
 */
export function getRegionalPresetById(id) {
  return REGIONAL_PRESETS.find((p) => p.id === id) || REGIONAL_PRESETS[0];
}

/**
 * Constrói tabela numérica comparativa entre 24-TET Árabe, 53-TET Otomano e Justo/Zalzal
 * para cada grau único do Maqam/Jins ativo.
 *
 * @param {any} activeStruct
 * @param {Array<{ flat?: string, micro?: boolean }>} pitchClasses24
 * @param {number} [a4Hz=440]
 * @param {number} [baseOctave=3]
 */
export function buildSystemComparisonTable(activeStruct, pitchClasses24, a4Hz = 440, baseOctave = 3) {
  const pcs = Array.isArray(pitchClasses24) ? pitchClasses24 : [];
  const rootQ = ((Math.round(Number(activeStruct?.effectiveRootQ || 0)) % 24) + 24) % 24;
  const rawIntervals = Array.isArray(activeStruct?.intervals) && activeStruct.intervals.length
    ? activeStruct.intervals
    : [0, 4, 7, 10, 14, 18, 21, 24];

  /** @type {Set<number>} */
  const seen = new Set();
  /** @type {Array<{
   *   offsetQ: number,
   *   modQ: number,
   *   pcq: number,
   *   degree: string,
   *   label: string,
   *   micro: boolean,
   *   cents24: number,
   *   cents53: number,
   *   komas53: number,
   *   centsZalzal: number,
   *   delta53vs24: number,
   *   deltaZalzalVs24: number,
   *   hz24: number,
   *   hz53: number,
   *   hzZalzal: number
   * }>} */
  const rows = [];

  rawIntervals.forEach((rawQ, idx) => {
    const offsetQ = Math.round(Number(rawQ) || 0);
    if (offsetQ === 24) return;
    const modQ = ((offsetQ % 24) + 24) % 24;
    if (seen.has(modQ)) return;
    seen.add(modQ);

    const pcq = ((rootQ + modQ) % 24 + 24) % 24;
    const pc = pcs[pcq] || {};
    const off24 = resolveSystemOffsetCents(offsetQ, activeStruct, "arabic_24tet");
    const off53 = resolveSystemOffsetCents(offsetQ, activeStruct, "ottoman_53tet");
    const offZal = resolveSystemOffsetCents(offsetQ, activeStruct, "pythagorean_just");

    const cents24 = Number((modQ * 50 + off24).toFixed(1));
    const cents53 = Number((modQ * 50 + off53).toFixed(1));
    const centsZalzal = Number((modQ * 50 + offZal).toFixed(1));

    rows.push({
      offsetQ,
      modQ,
      pcq,
      degree: String(activeStruct?.degrees?.[idx] ?? idx + 1),
      label: pc.flat || String(pcq),
      micro: Boolean(pc.micro) || (modQ % 2 !== 0),
      cents24,
      cents53,
      komas53: centsToKomas53(cents53),
      centsZalzal,
      delta53vs24: Number((cents53 - cents24).toFixed(1)),
      deltaZalzalVs24: Number((centsZalzal - cents24).toFixed(1)),
      hz24: Number(degreeCentsToHz(rootQ, cents24, a4Hz, baseOctave).toFixed(2)),
      hz53: Number(degreeCentsToHz(rootQ, cents53, a4Hz, baseOctave).toFixed(2)),
      hzZalzal: Number(degreeCentsToHz(rootQ, centsZalzal, a4Hz, baseOctave).toFixed(2))
    });
  });

  return rows;
}
