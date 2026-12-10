import { safeParseUntrustedJson, sanitizeSclText } from "./securityGuard.js";
// @ts-check
import { safeJsonParse, sanitizeTextField } from "./uiRuntime.js";
import { parseScalaScl } from "./scalaTuning.js";

/**
 * sayrPack.js — Container Portátil .sayrpack (schema sayrpack/v1)
 * Transporta sessão, temperamento, calibração regional por grau e arquivo .scl customizado.
 */

export const SAYRPACK_SCHEMA = "sayrpack/v1";
const MAX_PACK_BYTES = 128 * 1024;

/**
 * Monta objeto portátil sayrpack/v1 a partir da sessão atual.
 * @param {any} state
 * @param {Record<number, number>} degreeOffsets
 * @param {any} customScl
 */
export function buildSayrPack(state, degreeOffsets = {}, customScl = null) {
  /** @type {Record<string, number>} */
  const cleanOffsets = {};
  Object.entries(degreeOffsets || {}).forEach(([k, v]) => {
    const q = Math.trunc(Number(k));
    const c = Number(v);
    if (Number.isFinite(q) && q >= 0 && q < 24 && Number.isFinite(c) && Math.abs(c) <= 35) {
      cleanOffsets[String(q)] = Math.round(c * 10) / 10;
    }
  });

  return {
    schema: SAYRPACK_SCHEMA,
    app: "sayr-melograph",
    exportedAt: new Date().toISOString(),
    title: sanitizeTextField(String(state?.entityId || "session"), 64),
    session: {
      mode: state?.mode === "JINS" || state?.mode === "SCALE" ? state.mode : "MAQAM",
      entityId: sanitizeTextField(String(state?.entityId || "rast"), 48),
      rootQ: ((Math.trunc(Number(state?.rootQ) || 0) % 24) + 24) % 24,
      jinsFilter: state?.jinsFilter === "LOWER" || state?.jinsFilter === "UPPER" ? state.jinsFilter : "ALL",
      temperamentId: sanitizeTextField(String(state?.temperamentId || "arabic_24tet"), 32),
      compareTemperamentId: state?.compareTemperamentId ? sanitizeTextField(String(state.compareTemperamentId), 32) : null,
      a4Hz: Math.max(415, Math.min(446, Math.round(Number(state?.a4Hz) || 440))),
      instrumentProfileId: sanitizeTextField(String(state?.instrumentProfileId || "oud"), 32),
      toleranceCents: Math.max(5, Math.min(12, Math.round(Number(state?.toleranceCents) || 8)))
    },
    degreeOffsets: cleanOffsets,
    customSclRaw: customScl?.rawText ? String(customScl.rawText).slice(0, 4000) : null
  };
}

/**
 * Valida e decodifica texto JSON de um arquivo .sayrpack (retrocompatível com metadados básicos).
 * @param {string} rawText
 */
export function parseSayrPack(rawText) {
  if (typeof rawText === "string") {
    const cleanObj = safeParseUntrustedJson(rawText);
    if (!cleanObj) return null;
    if (typeof cleanObj.customSclText === "string" && cleanObj.customSclText.length > 0) {
      const safeScl = sanitizeSclText(cleanObj.customSclText);
      if (!safeScl) return null;
      cleanObj.customSclText = safeScl;
    }
    rawText = JSON.stringify(cleanObj);
  }
  if (!rawText || typeof rawText !== "string" || rawText.length > MAX_PACK_BYTES) return null;
  const parsed = safeJsonParse(rawText, { maxBytes: MAX_PACK_BYTES, fallback: null });
  if (!parsed || typeof parsed !== "object") return null;
  if (parsed.schema !== SAYRPACK_SCHEMA && parsed.schema !== "oudpack/v1") return null;

  const s = parsed.session && typeof parsed.session === "object" ? parsed.session : {};
  const modeRaw = String(s.mode || "MAQAM").toUpperCase();
  const mode = modeRaw === "JINS" || modeRaw === "SCALE" ? modeRaw : "MAQAM";
  const jinsRaw = String(s.jinsFilter || "ALL").toUpperCase();
  const jinsFilter = jinsRaw === "LOWER" || jinsRaw === "UPPER" ? jinsRaw : "ALL";

  /** @type {Record<number, number>} */
  const degreeOffsets = {};
  if (parsed.degreeOffsets && typeof parsed.degreeOffsets === "object") {
    Object.entries(parsed.degreeOffsets).forEach(([k, v]) => {
      const q = Math.trunc(Number(k));
      const c = Number(v);
      if (Number.isFinite(q) && q >= 0 && q < 24 && Number.isFinite(c) && Math.abs(c) <= 35) {
        degreeOffsets[q] = Math.round(c * 10) / 10;
      }
    });
  }

  let validatedScl = null;
  if (typeof parsed.customSclRaw === "string" && parsed.customSclRaw.trim()) {
    validatedScl = parseScalaScl(parsed.customSclRaw);
  }

  return {
    schema: parsed.schema,
    title: sanitizeTextField(String(parsed.title || s.entityId || "Sayr Pack"), 64),
    session: {
      mode,
      entityId: sanitizeTextField(String(s.entityId || ""), 48) || null,
      rootQ: Number.isFinite(Number(s.rootQ)) ? ((Math.trunc(Number(s.rootQ)) % 24) + 24) % 24 : null,
      jinsFilter,
      temperamentId: sanitizeTextField(String(s.temperamentId || ""), 32) || null,
      compareTemperamentId: s.compareTemperamentId !== undefined
        ? (sanitizeTextField(String(s.compareTemperamentId || ""), 32) || null)
        : undefined,
      a4Hz: Number.isFinite(Number(s.a4Hz)) ? Math.max(415, Math.min(446, Math.round(Number(s.a4Hz)))) : null,
      instrumentProfileId: sanitizeTextField(String(s.instrumentProfileId || ""), 32) || null,
      toleranceCents: Number.isFinite(Number(s.toleranceCents)) ? Math.max(5, Math.min(12, Math.round(Number(s.toleranceCents)))) : null
    },
    degreeOffsets,
    customSclRaw: validatedScl ? parsed.customSclRaw : null,
    customSclMeta: validatedScl
  };
}
