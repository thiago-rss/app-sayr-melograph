// @ts-check
import { safeJsonParse, sanitizeTextField } from "./uiRuntime.js";
/**
 * scalaTuning.js — Entonação Histórica: 53-TET Otomano, Justa/Zalzal & Scala (.scl) (v3.25.0)
 */
export const TEMPERAMENT_STORAGE_KEY = "oud_temperament_profile_v1";
export const CUSTOM_SCL_STORAGE_KEY = "oud_custom_scl_v1";
const COMMA_53_CENTS = 1200 / 53;

const OTTOMAN_53_KOMA_BY_REL_Q = Object.freeze({
  0: 0, 1: 2, 2: 4, 3: 7, 4: 9, 5: 11, 6: 13, 7: 17, 8: 18, 9: 20, 10: 22, 11: 24,
  12: 26, 13: 29, 14: 31, 15: 33, 16: 35, 17: 38, 18: 40, 19: 42, 20: 44, 21: 48, 22: 49, 23: 51, 24: 53
});

const JUST_CENTS_BY_REL_Q = Object.freeze({
  0: 0, 2: 111.73, 3: 150.64, 4: 203.91, 6: 294.13, 7: 347.41, 8: 386.31,
  10: 498.04, 12: 590.22, 14: 701.96, 16: 813.69, 17: 845.45, 18: 905.87,
  20: 996.09, 21: 1049.36, 22: 1088.27, 24: 1200.0
});

export const TEMPERAMENT_PROFILES = Object.freeze([
  { id: "arabic_24tet", namePt: "24-TET Árabe Clássico (Padrão)", nameEn: "Classic Arabic 24-TET (Default)",
    descPt: "Grade 24-TET com desvios tradicionais (cents_dev) por Maqam.",
    descEn: "24 quarter-tone grid using traditional per-Maqam cents_dev offsets." },
  { id: "ottoman_53tet", namePt: "53-TET Otomano (Arel-Ezgi-Uzdilek)", nameEn: "Ottoman 53-TET (Arel-Ezgi-Uzdilek)",
    descPt: "Komas de 22,64¢: Segâh (17 komas ≈ 385¢), 4ª/5ª puras (22/31 komas) e b2 estreito (4 komas).",
    descEn: "Turkish koma system (22.64¢): bright Segâh (17 komas ≈ 385¢), pure 4th/5th & narrow b2." },
  { id: "pythagorean_just", namePt: "Justo / Zalzal (Al-Farabi 11/9 & 3/2)", nameEn: "Just / Zalzal (Al-Farabi 11/9 & 3/2)",
    descPt: "Quintas (3/2) e quartas (4/3) puras com terça neutra de Zalzal (11/9 = 347,4¢).",
    descEn: "Pure 5ths (3/2) & 4ths (4/3) with Zalzal neutral 3rd (11/9 = 347.4¢)." },
  { id: "custom_scl", namePt: "Scala Customizado (.scl)", nameEn: "Custom Scala (.scl)",
    descPt: "Aplica os intervalos exatos de um arquivo Scala (.scl) importado sobre a grade 24-TET.",
    descEn: "Applies exact intervals from an imported Scala (.scl) file mapped onto 24-TET." }
]);

export const SAMPLE_SCALA_TEXT = `! al_farabi_rast.scl
Al-Farabi / Zalzal Oud Rast
 7
!
 9/8
 11/9
 4/3
 3/2
 27/16
 11/6
 2/1`;

export function parseScalaScl(rawText) {
  if (!rawText || typeof rawText !== "string" || rawText.length > 64 * 1024) return null;
  const rawLines = rawText.replace(/\r\n/g, "\n").split("\n");
  if (rawLines.length > 512) return null;
  const dataLines = rawLines.map((l) => l.trim()).filter((l) => l && !l.startsWith("!"));
  if (dataLines.length < 3) return null;
  const description = sanitizeTextField(String(dataLines[0] || "").replace(/<[^>]*>/g, "").replace(/[<>]/g, ""), 80) || "Custom Scala (.scl)";
  const declaredCount = parseInt(dataLines[1], 10);
  if (!Number.isFinite(declaredCount) || declaredCount < 1 || declaredCount > 128) return null;
  const centsList = [0];
  for (let i = 2; i < dataLines.length && centsList.length <= declaredCount; i++) {
    const token = dataLines[i].split(/\s+/)[0];
    if (!token) continue;
    let c = NaN;
    if (token.includes(".")) c = parseFloat(token);
    else if (token.includes("/")) {
      const [n, d] = token.split("/").map(Number);
      if (n > 0 && d > 0) c = 1200 * Math.log2(n / d);
    } else {
      const r = parseFloat(token);
      if (r > 0) c = 1200 * Math.log2(r);
    }
    if (Number.isFinite(c) && c >= 0 && c <= 2400) centsList.push(Math.round(c * 100) / 100);
  }
  if (centsList.length < 2) return null;
  const offsetByRelQ = { 0: 0, 24: 0 };
  centsList.forEach((cVal) => {
    const nearestQ = Math.max(0, Math.min(24, Math.round(cVal / 50)));
    offsetByRelQ[nearestQ] = Math.round((cVal - nearestQ * 50) * 10) / 10;
  });
  return { description, noteCount: centsList.length - 1, centsList, offsetByRelQ, rawText: rawText.slice(0, 4000) };
}

let cachedProfileId = null;
let cachedCustomScl = undefined;

export function getActiveTemperamentId() {
  if (cachedProfileId) return cachedProfileId;
  try {
    const s = typeof window !== "undefined" ? window.localStorage?.getItem(TEMPERAMENT_STORAGE_KEY) : null;
    if (s && TEMPERAMENT_PROFILES.some((p) => p.id === s)) { cachedProfileId = s; return s; }
  } catch {}
  cachedProfileId = "arabic_24tet";
  return cachedProfileId;
}

export function setActiveTemperamentId(profileId) {
  const valid = TEMPERAMENT_PROFILES.some((p) => p.id === profileId) ? profileId : "arabic_24tet";
  cachedProfileId = valid;
  try { window.localStorage?.setItem(TEMPERAMENT_STORAGE_KEY, valid); } catch {}
  return valid;
}

export function getSavedCustomScl() {
  if (cachedCustomScl !== undefined) return cachedCustomScl;
  try {
    const raw = typeof window !== "undefined" ? window.localStorage?.getItem(CUSTOM_SCL_STORAGE_KEY) : null;
    if (raw) {
      const parsed = safeJsonParse(raw, { maxBytes: 64 * 1024, fallback: null });
      if (parsed?.offsetByRelQ) { cachedCustomScl = parsed; return parsed; }
    }
  } catch {}
  cachedCustomScl = null;
  return null;
}

export function saveCustomSclFromText(rawText) {
  const parsed = parseScalaScl(rawText);
  if (!parsed) return null;
  cachedCustomScl = parsed;
  try { window.localStorage?.setItem(CUSTOM_SCL_STORAGE_KEY, JSON.stringify(parsed)); } catch {}
  return parsed;
}

export function getTemperamentOffsetForRelQ(relQ, profileId = getActiveTemperamentId(), customSclOverride = null) {
  const q = ((Math.trunc(Number(relQ) || 0) % 24) + 24) % 24;
  if (profileId === "arabic_24tet") return null;
  if (profileId === "ottoman_53tet") {
    const k = OTTOMAN_53_KOMA_BY_REL_Q[q];
    return typeof k === "number" ? Math.round((k * COMMA_53_CENTS - q * 50) * 10) / 10 : 0;
  }
  if (profileId === "pythagorean_just") {
    const exact = JUST_CENTS_BY_REL_Q[q];
    return typeof exact === "number" ? Math.round((exact - q * 50) * 10) / 10 : 0;
  }
  if (profileId === "custom_scl") {
    const scl = customSclOverride || getSavedCustomScl();
    if (!scl?.offsetByRelQ) return null;
    return typeof scl.offsetByRelQ[q] === "number" ? scl.offsetByRelQ[q] : 0;
  }
  return null;
}

export function applyTemperamentToCentsMap(baseCentsMap, intervals, profileId = getActiveTemperamentId(), customSclOverride = null) {
  if (profileId === "arabic_24tet") return baseCentsMap || {};
  const out = { ...(baseCentsMap || {}) };
  const normList = (intervals || []).map((rawQ) => Math.trunc(Number(rawQ) || 0));
  normList.forEach((q) => {
    const modQ = ((q % 24) + 24) % 24;
    const off = getTemperamentOffsetForRelQ(modQ, profileId, customSclOverride);
    if (off !== null) { out[q] = off; out[modQ] = off; }
  });
  // Em 53-TET Otomano (Arel-Ezgi-Uzdilek), o tetracorde Hicaz (q, q+2, q+8, q+10)
  // usa 5 + 12 + 5 komas (b2=+13.2¢ acima de 100¢, 3M=-15.1¢ abaixo de 400¢ -> 2ª aum. suave de 271.7¢).
  if (profileId === "ottoman_53tet" && normList.length >= 4) {
    const modSet = new Set(normList.map((q) => ((q % 24) + 24) % 24));
    for (const q0 of normList) {
      const m0 = ((q0 % 24) + 24) % 24;
      const mB2 = (m0 + 2) % 24;
      const m3 = (m0 + 8) % 24;
      const m4 = (m0 + 10) % 24;
      if (modSet.has(mB2) && modSet.has(m3) && modSet.has(m4) && !modSet.has((m0 + 4) % 24) && !modSet.has((m0 + 6) % 24)) {
        const k0 = OTTOMAN_53_KOMA_BY_REL_Q[m0];
        if (typeof k0 === "number") {
          const b2Off = Math.round(((k0 + 5) * COMMA_53_CENTS - (m0 + 2) * 50) * 10) / 10;
          const m3Off = Math.round(((k0 + 17) * COMMA_53_CENTS - (m0 + 8) * 50) * 10) / 10;
          out[q0 + 2] = b2Off; out[mB2] = b2Off;
          out[q0 + 8] = m3Off; out[m3] = m3Off;
        }
      }
    }
  }
  return out;
}
