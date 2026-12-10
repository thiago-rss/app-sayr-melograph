// @ts-check

const memoryStorage = new Map();

/**
 * Escapa caracteres especiais HTML para interpolação segura.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Lê chave do localStorage com fallback seguro em memória.
 * @param {string} key
 * @param {string | null} [fallback=null]
 * @returns {string | null}
 */
export function safeStorageGet(key, fallback = null) {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    }
  } catch (_) {
    // Fallback para memória quando localStorage está bloqueado ou indisponível
  }
  return memoryStorage.has(key) ? /** @type {string} */ (memoryStorage.get(key)) : fallback;
}

/**
 * Grava chave no localStorage com fallback seguro em memória.
 * @param {string} key
 * @param {string} value
 * @returns {boolean}
 */
export function safeStorageSet(key, value) {
  const strVal = String(value);
  memoryStorage.set(key, strVal);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, strVal);
      return true;
    }
  } catch (_) {
    // Mantém valor no fallback em memória
  }
  return false;
}

/**
 * Remove chave do localStorage e do fallback em memória.
 * @param {string} key
 * @returns {boolean}
 */
export function safeStorageRemove(key) {
  const k = String(key);
  memoryStorage.delete(k);
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

/**
 * Cria um registro isolado de timers de UI para evitar vazamentos.
 */
export function createUiTimerRegistry() {
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const timers = new Map();

  /**
   * @param {string} key
   * @returns {void}
   */
  function clear(key) {
    const existing = timers.get(key);
    if (existing !== undefined) {
      clearTimeout(existing);
      timers.delete(key);
    }
  }

  /**
   * @param {string} key
   * @param {() => void} fn
   * @param {number} delayMs
   * @returns {void}
   */
  function schedule(key, fn, delayMs) {
    clear(key);
    const id = setTimeout(() => {
      timers.delete(key);
      fn();
    }, Math.max(0, Number(delayMs) || 0));
    timers.set(key, id);
  }

  /**
   * @returns {void}
   */
  function clearAll() {
    for (const id of timers.values()) {
      clearTimeout(id);
    }
    timers.clear();
  }

  return { schedule, clear, clearAll };
}

const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Remove recursivamente chaves perigosas (__proto__, constructor, prototype)
 * de estruturas desserializadas para prevenir Prototype Pollution.
 * @param {any} value
 * @param {number} [depth=0]
 * @returns {any}
 */
export function stripUnsafeKeys(value, depth = 0) {
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  if (depth > 12) return null;
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item, depth + 1));
  }
  /** @type {Record<string, any>} */
  const clean = Object.create(null);
  for (const key of Object.keys(value)) {
    if (UNSAFE_OBJECT_KEYS.has(key)) continue;
    clean[key] = stripUnsafeKeys(value[key], depth + 1);
  }
  return Object.assign({}, clean);
}

/**
 * Faz JSON.parse seguro com limite de tamanho e bloqueio de Prototype Pollution.
 * @param {unknown} rawText
 * @param {{ maxBytes?: number, fallback?: any, throwOnError?: boolean }} [options]
 * @returns {any}
 */
export function safeJsonParse(rawText, options = {}) {
  const opts = (options && typeof options === "object") ? options : {};
  const { maxBytes = 512 * 1024, fallback = null, throwOnError = false } = opts;
  if (typeof rawText !== "string" || rawText.length === 0) {
    if (throwOnError) throw new Error("JSON vazio ou inválido.");
    return fallback;
  }
  if (rawText.length > maxBytes) {
    if (throwOnError) throw new Error(`Arquivo JSON excede o limite de ${Math.round(maxBytes / 1024)} KB.`);
    return fallback;
  }
  try {
    const parsed = JSON.parse(rawText, (key, val) => {
      if (UNSAFE_OBJECT_KEYS.has(key)) return undefined;
      return val;
    });
    return stripUnsafeKeys(parsed);
  } catch (err) {
    if (throwOnError) throw err;
    return fallback;
  }
}

/**
 * Sanitiza um campo de texto livre removendo caracteres de controle invisíveis.
 * @param {unknown} value
 * @param {number} [maxLength=280]
 * @param {{ allowNewlines?: boolean }} [options]
 * @returns {string}
 */
export function sanitizeTextField(value, maxLength = 280, options = {}) {
  const allowNewlines = Boolean(options.allowNewlines);
  let text = String(value ?? "");
  text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  if (!allowNewlines) {
    text = text.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ");
  }
  text = text.trim();
  const limit = Math.max(1, Math.trunc(Number(maxLength) || 280));
  return text.length > limit ? text.slice(0, limit) : text;
}

/**
 * Valida uma URL externa exigindo estritamente protocolo https:.
 * @param {unknown} rawUrl
 * @returns {string | null}
 */
export function sanitizeExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Restringe um número finito ao intervalo [min, max], retornando fallback caso seja NaN/Infinity.
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 * @returns {number}
 */
export function clampFinite(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

/**
 * Escapa caracteres especiais XML/SVG (&, <, >, ").
 * @param {unknown} value
 * @returns {string}
 */
export function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Neutraliza CSV Formula Injection (DDE em Excel/Calc/Sheets) e escapa delimitadores RFC 4180.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  let s = String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  s = s.replace(/[\r\n]+/g, " ");
  if (/^[=+\-@\t]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Formata segundos em "M:SS" ou "MM:SS".
 * @param {number} sec
 * @param {{ padMinutes?: boolean }} [opts]
 * @returns {string}
 */
export function formatMmSs(sec, opts = {}) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const mStr = opts && opts.padMinutes ? String(m).padStart(2, "0") : String(m);
  return `${mStr}:${String(r).padStart(2, "0")}`;
}

/**
 * Calcula a frequência da tônica (C3 = 130.81278265 Hz @ A4=440) em 24-TET calibrada pelo A4.
 * @param {number} rootQ
 * @param {number} [a4Hz=440]
 * @returns {number}
 */
export function computeRootFreqHz(rootQ, a4Hz = 440) {
  const rq = ((Number(rootQ) || 0) % 24 + 24) % 24;
  const a4Num = Number(a4Hz);
  const a4Scale = Number.isFinite(a4Num) && a4Num >= 400 && a4Num <= 460 ? a4Num / 440 : 1;
  return 130.81278265 * a4Scale * Math.pow(2, rq / 24);
}

/**
 * Separa rótulo de ordem do Oud (ex.: "6ª C") em { ord, note }.
 * @param {string} label
 * @returns {{ ord: string, note: string }}
 */
export function parseCourseLabel(label) {
  const parts = String(label || "").trim().split(/\s+/);
  if (parts.length >= 2) {
    return { ord: parts[0], note: parts.slice(1).join("") };
  }
  return { ord: "", note: parts[0] || "" };
}
const RESERVED_WIN_FILENAMES = new Set([
  "CON", "PRN", "AUX", "NUL",
  "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
  "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"
]);

/**
 * Sanitiza nomes de arquivo para exportação (bloqueia path traversal, barras, controle e nomes reservados).
 * @param {unknown} rawName
 * @param {string} [fallback="oud-export"]
 * @param {number} [maxLength=96]
 * @returns {string}
 */
export function sanitizeFilename(rawName, fallback = "oud-export", maxLength = 96) {
  let s = String(rawName ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[/\\:*?"<>|]+/g, "-")
    .replace(/\.\.+/g, ".")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.\-\s]+|[.\-\s]+$/g, "");

  const limit = Math.max(8, Math.trunc(Number(maxLength) || 96));
  if (s.length > limit) s = s.slice(0, limit).replace(/[.\-]+$/g, "");

  const baseNoExt = s.split(".")[0].toUpperCase();
  if (!s || RESERVED_WIN_FILENAMES.has(baseNoExt)) {
    return fallback;
  }
  return s;
}

/**
 * Dispara download seguro via Blob URL com sanitização de nome de arquivo e revogação garantida.
 * @param {BlobPart | BlobPart[]} content
 * @param {string} filename
 * @param {string} [mimeType="application/octet-stream"]
 * @returns {boolean}
 */
export function triggerSafeBlobDownload(content, filename, mimeType = "application/octet-stream") {
  if (typeof document === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") {
    return false;
  }
  const safeName = sanitizeFilename(filename, "oud-visualizer-export.txt");
  const parts = Array.isArray(content) ? content : [content];
  const blob = new Blob(parts, { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = safeName;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } finally {
    if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
      window.setTimeout(() => {
        try { URL.revokeObjectURL(url); } catch {}
      }, 1500);
    } else {
      try { URL.revokeObjectURL(url); } catch {}
    }
  }
}
