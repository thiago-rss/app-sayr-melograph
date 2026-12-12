// @ts-check
import { safeJsonParse, sanitizeTextField } from "./uiRuntime.js";

/**
 * stateCodec.js — Codificador/Decodificador de Deep-Link Compacto (#s=...)
 * Compatível com o ecossistema Sayr Audio Labs (mantém barra limpa durante o estudo).
 */

const MAX_ENCODED_LEN = 2048;

/** @param {string} str */
function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** @param {string} b64url */
function fromBase64Url(b64url) {
  const norm = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
  const bin = atob(norm + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Codifica o estado essencial da sessão em hash compacto "#s=...".
 * @param {any} state
 * @returns {string}
 */
export function encodeSessionHash(state) {
  const payload = {
    v: 1,
    m: state?.mode || "MAQAM",
    e: sanitizeTextField(String(state?.entityId || "rast"), 48),
    r: ((Math.trunc(Number(state?.rootQ) || 0) % 24) + 24) % 24,
    j: state?.jinsFilter || "ALL",
    t: sanitizeTextField(String(state?.temperamentId || "arabic_24tet"), 32),
    c: state?.compareTemperamentId ? sanitizeTextField(String(state.compareTemperamentId), 32) : "",
    a: Math.max(415, Math.min(446, Math.round(Number(state?.a4Hz) || 440))),
    i: sanitizeTextField(String(state?.instrumentProfileId || "oud"), 32),
    tol: Math.max(5, Math.min(12, Math.round(Number(state?.toleranceCents) || 8))),
    th: sanitizeTextField(String(state?.themeId || "damascus_oud"), 32),
    arch: sanitizeTextField(String(state?.arch || state?.archId || ""), 24) || undefined,
    l: sanitizeTextField(String(state?.lang || "pt"), 4),
    lang: sanitizeTextField(String(state?.lang || "pt"), 4)
  };
  return "#s=" + toBase64Url(JSON.stringify(payload));
}

/**
 * Decodifica "#s=..." com sanitização estrita. Aceita também chaves longas de cross-app (Oud Visualizer).
 * @param {string} hashStr
 */
export function decodeSessionHash(hashStr) {
  if (!hashStr || typeof hashStr !== "string") return null;
  const trimmed = hashStr.trim();
  const match = trimmed.match(/^#?s=([A-Za-z0-9_-]{4,2048})$/);
  if (!match || match[1].length > MAX_ENCODED_LEN) return null;

  try {
    const jsonText = fromBase64Url(match[1]);
    const raw = safeJsonParse(jsonText, { maxBytes: 4096, fallback: null });
    if (!raw || typeof raw !== "object") return null;

    const modeRaw = String(raw.m ?? raw.mode ?? "MAQAM").toUpperCase();
    const mode = modeRaw === "JINS" || modeRaw === "SCALE" ? modeRaw : "MAQAM";
    const jinsRaw = String(raw.j ?? raw.jinsFilter ?? "ALL").toUpperCase();
    const jinsFilter = jinsRaw === "LOWER" || jinsRaw === "UPPER" ? jinsRaw : "ALL";

    const rootNum = Number(raw.r ?? raw.rootQ);
    const a4Num = Number(raw.a ?? raw.a4Hz);
    const tolNum = Number(raw.tol ?? raw.toleranceCents);

    const rawI = sanitizeTextField(String(raw.i ?? ""), 48);
    const iLooksLikeEntity = /^(maqam_|jins_|scale_)/.test(rawI);
    const resolvedEntity = sanitizeTextField(
      String(raw.e ?? raw.entityId ?? raw.s ?? (iLooksLikeEntity ? rawI : "")),
      48
    ) || null;
    const resolvedInstrument = !iLooksLikeEntity
      ? (sanitizeTextField(String(raw.i ?? raw.instrumentProfileId ?? ""), 32) || null)
      : null;
    const rawArch = sanitizeTextField(String(raw.arch ?? ""), 24);
    const arch = /^(fluid|faceted|editorial|monolith|pill_liquid|chamfer_architectural|arch_editorial|monolith_swiss)$/.test(rawArch)
      ? rawArch
      : null;

    return {
      src: sanitizeTextField(String(raw.src ?? ""), 24) || null,
      mode,
      entityId: resolvedEntity,
      rootQ: Number.isFinite(rootNum) ? ((Math.trunc(rootNum) % 24) + 24) % 24 : null,
      jinsFilter,
      temperamentId: sanitizeTextField(String(raw.t ?? raw.temperamentId ?? ""), 32) || null,
      compareTemperamentId: raw.c !== undefined
        ? (sanitizeTextField(String(raw.c), 32) || null)
        : undefined,
      a4Hz: Number.isFinite(a4Num) ? Math.max(415, Math.min(446, Math.round(a4Num))) : null,
      instrumentProfileId: resolvedInstrument,
      toleranceCents: Number.isFinite(tolNum) ? Math.max(5, Math.min(12, Math.round(tolNum))) : null,
      themeId: sanitizeTextField(String(raw.th ?? raw.theme ?? ""), 32) || null,
      arch,
      lang: sanitizeTextField(String(raw.lang ?? raw.l ?? ""), 4) || null
    };
  } catch {
    return null;
  }
}
