// @ts-check
/**
 * securityGuard.js — Fronteira de Segurança Zero-Dependência (Sayr Audio Labs v2.8.0)
 * - Anti-Prototype Pollution (__proto__, constructor, prototype) e limite de profundidade/tamanho JSON
 * - Validação de uploads (.scl <= 64 KB, .sayrpack <= 128 KB, sem bytes nulos)
 * - Sanitização de deep-link (#s=...), células CSV (anti-Formula Injection), nomes de arquivo e URLs HTTPS
 */

export const MAX_SCL_BYTES = 64 * 1024;
export const MAX_SCL_LINES = 400;
export const MAX_PACK_BYTES = 128 * 1024;
export const MAX_HASH_CHARS = 2048;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Remove recursivamente chaves perigosas (__proto__, constructor, prototype)
 * e limita profundidade de aninhamento contra DoS por JSON profundamente aninhado.
 *
 * @param {any} value
 * @param {number} [maxDepth=8]
 * @param {number} [depth=0]
 * @returns {any}
 */
export function stripDangerousKeys(value, maxDepth = 8, depth = 0) {
  if (depth > maxDepth) return null;
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 512).map((item) => stripDangerousKeys(item, maxDepth, depth + 1));
  }
  const clean = Object.create(null);
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys(value[key], maxDepth, depth + 1);
  }
  return clean;
}

/**
 * Faz parse seguro de JSON não-confiável com limite de bytes e proteção contra Prototype Pollution.
 *
 * @param {string} raw
 * @param {{ maxBytes?: number, maxDepth?: number, fallback?: any }} [opts={}]
 * @returns {any}
 */
export function safeParseUntrustedJson(raw, opts = {}) {
  const maxBytes = Number.isFinite(opts.maxBytes) ? Number(opts.maxBytes) : MAX_PACK_BYTES;
  const maxDepth = Number.isFinite(opts.maxDepth) ? Number(opts.maxDepth) : 8;
  const fallback = "fallback" in opts ? opts.fallback : null;

  if (typeof raw !== "string" || !raw.trim()) return fallback;
  if (raw.length > maxBytes) return fallback;
  if (raw.includes("\u0000")) return fallback;

  try {
    const parsed = JSON.parse(raw);
    return stripDangerousKeys(parsed, maxDepth, 0);
  } catch {
    return fallback;
  }
}

/**
 * Valida metadados de um File enviado pelo usuário antes de ler/processar.
 *
 * @param {{ name?: string, size?: number } | null | undefined} file
 * @param {{ allowedExts: string[], maxBytes: number }} policy
 * @returns {{ ok: boolean, reason: string }}
 */
export function validateImportedFile(file, policy) {
  if (!file || typeof file !== "object") {
    return { ok: false, reason: "Nenhum arquivo selecionado." };
  }
  const name = String(file.name || "").trim().toLowerCase();
  const size = Number(file.size);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, reason: "Arquivo vazio ou inválido." };
  }
  if (size > policy.maxBytes) {
    const kb = Math.round(policy.maxBytes / 1024);
    return { ok: false, reason: "Arquivo excede o limite de segurança (" + kb + " KB)." };
  }
  const hasAllowedExt = policy.allowedExts.some((ext) => name.endsWith(ext.toLowerCase()));
  if (!hasAllowedExt) {
    return { ok: false, reason: "Extensão não suportada. Use: " + policy.allowedExts.join(", ") };
  }
  return { ok: true, reason: "" };
}

/**
 * Sanitiza texto Scala (.scl) contra bytes nulos, caracteres de controle e arquivos abusivos.
 *
 * @param {string} raw
 * @returns {string | null}
 */
export function sanitizeSclText(raw) {
  if (typeof raw !== "string") return null;
  if (raw.length === 0 || raw.length > MAX_SCL_BYTES) return null;
  if (raw.includes("\u0000")) return null;

  const normalized = raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");

  const lines = normalized.split("\n");
  if (lines.length > MAX_SCL_LINES) return null;
  return lines.map((l) => l.slice(0, 240)).join("\n");
}

/**
 * Valida o hash de deep-link (#s=...) antes de qualquer decodificação.
 *
 * @param {string} hashStr
 * @returns {boolean}
 */
export function guardDeepLinkHash(hashStr) {
  if (typeof hashStr !== "string") return false;
  if (hashStr.length === 0) return true;
  if (hashStr.length > MAX_HASH_CHARS) return false;
  if (!hashStr.startsWith("#s=")) return true;
  const payload = hashStr.slice(3);
  if (!payload || payload.length > MAX_HASH_CHARS - 3) return false;
  return /^[A-Za-z0-9\-_=%+/.]+$/.test(payload);
}

/**
 * Protege células CSV contra Formula Injection (=, +, -, @, tab, CR no início).
 *
 * @param {any} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  let str = String(value ?? "").replace(/[\r\n]+/g, " ");
  if (/^[=+\-@\t]/.test(str)) {
    str = "'" + str;
  }
  if (/[",;]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * Sanitiza nome de arquivo para download local (remove traversal e caracteres perigosos).
 *
 * @param {string} name
 * @param {string} [fallback="sayr-export.txt"]
 * @returns {string}
 */
export function sanitizeFilename(name, fallback = "sayr-export.txt") {
  const cleaned = String(name || "")
    .replace(/[\\/:*?"<>|\x00-\x1F]/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 96);
  return cleaned || fallback;
}

/**
 * Valida URL externa garantindo exclusivamente protocolo https://.
 *
 * @param {string} rawUrl
 * @returns {string | null}
 */
export function safeExternalHref(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return null;
    return parsed.href;
  } catch {
    return null;
  }
}
