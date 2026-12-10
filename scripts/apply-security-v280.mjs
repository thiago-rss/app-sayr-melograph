#!/usr/bin/env node
// @ts-check
/**
 * scripts/apply-security-v280.mjs
 * Orquestrador atômico v2.8.0 — Fase C: Hardening de Segurança, Ciclo de Vida de Áudio & Auditoria Adversária
 * - Cria js/core/securityGuard.js (anti-prototype-pollution, guarda de uploads .scl/.sayrpack, deep-link, CSV/URL)
 * - Reforça CSP e Referrer-Policy em index.html
 * - Blinda uploads (capture phase), deep-link #s=..., localStorage e ciclo pagehide/visibilitychange em js/main.js
 * - Blinda parsers de localStorage/entradas em curriculum.js, experimentalLab.js e sayrPack.js
 * - Atualiza sw.js (v2.8.0), package.json (2.8.0), scripts/check.mjs (Seção 18) e scripts/smoke-browser.mjs (Etapa 5I)
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

/** @type {Array<{ relPath: string, content: string, action: string }>} */
const plannedWrites = [];
/** @type {string[]} */
const preflightErrors = [];

function readFileNorm(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    preflightErrors.push("Arquivo esperado não encontrado: " + relPath);
    return "";
  }
  return fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n");
}

function patchOnce(relPath, src, spec) {
  if (src.includes(spec.marker)) return src;
  if (!src.includes(spec.anchor)) {
    preflightErrors.push("[" + relPath + "] Âncora não encontrada para: " + spec.label);
    return src;
  }
  return src.replace(spec.anchor, spec.replacement);
}

// =========================================================================
// 1. NOVO MÓDULO: js/core/securityGuard.js
// =========================================================================
const SECURITY_GUARD_JS = `// @ts-check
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
  if (raw.includes("\\u0000")) return fallback;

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
  if (raw.includes("\\u0000")) return null;

  const normalized = raw
    .replace(/\\r\\n/g, "\\n")
    .replace(/\\r/g, "\\n")
    .replace(/[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]/g, "");

  const lines = normalized.split("\\n");
  if (lines.length > MAX_SCL_LINES) return null;
  return lines.map((l) => l.slice(0, 240)).join("\\n");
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
  return /^[A-Za-z0-9\\-_=%+/.]+$/.test(payload);
}

/**
 * Protege células CSV contra Formula Injection (=, +, -, @, tab, CR no início).
 *
 * @param {any} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  let str = String(value ?? "").replace(/[\\r\\n]+/g, " ");
  if (/^[=+\\-@\\t]/.test(str)) {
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
    .replace(/[\\\\/:*?"<>|\\x00-\\x1F]/g, "-")
    .replace(/\\.{2,}/g, ".")
    .replace(/^\\.+/, "")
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
`;

plannedWrites.push({ relPath: "js/core/securityGuard.js", content: SECURITY_GUARD_JS, action: "CRIAR" });

// =========================================================================
// 2. PATCH CIRÚRGICO: index.html (CSP com worker-src/manifest-src + referrer no-referrer)
// =========================================================================
{
  const relPath = "index.html";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Reforçar meta CSP com worker-src e manifest-src + meta referrer no-referrer",
      marker: 'name="referrer"',
      anchor:
        '    content="default-src \'self\'; script-src \'self\'; style-src \'self\'; img-src \'self\' data: blob:; media-src \'self\' blob:; connect-src \'self\'; font-src \'self\'; object-src \'none\'; base-uri \'self\'; form-action \'self\';"\n' +
        "  />",
      replacement:
        '    content="default-src \'self\'; script-src \'self\'; style-src \'self\'; img-src \'self\' data: blob:; media-src \'self\' blob:; connect-src \'self\'; font-src \'self\'; worker-src \'self\'; manifest-src \'self\'; object-src \'none\'; base-uri \'self\'; form-action \'self\';"\n' +
        "  />\n" +
        '  <meta name="referrer" content="no-referrer" />'
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 3. PATCH CIRÚRGICO: js/core/curriculum.js & js/core/experimentalLab.js & js/core/sayrPack.js
// =========================================================================
{
  const relPath = "js/core/curriculum.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Importar safeParseUntrustedJson em curriculum.js",
      marker: "./securityGuard.js",
      anchor: 'import { safeJsonParse } from "./uiRuntime.js";',
      replacement:
        'import { safeJsonParse } from "./uiRuntime.js";\n' +
        'import { safeParseUntrustedJson } from "./securityGuard.js";'
    });

    src = patchOnce(relPath, src, {
      label: "Sanitizar JSON de localStorage contra Prototype Pollution em loadCurriculumProgress",
      marker: "safeParseUntrustedJson(raw, { maxBytes: 32 * 1024",
      anchor: "const parsed = safeJsonParse(raw, { maxBytes: 32 * 1024, fallback });",
      replacement:
        "const parsed = safeParseUntrustedJson(raw, { maxBytes: 32 * 1024, maxDepth: 6, fallback }) || safeJsonParse(raw, { maxBytes: 32 * 1024, fallback });"
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

{
  const relPath = "js/core/experimentalLab.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Importar safeParseUntrustedJson em experimentalLab.js",
      marker: "./securityGuard.js",
      anchor: 'import { safeJsonParse, sanitizeTextField } from "./uiRuntime.js";',
      replacement:
        'import { safeJsonParse, sanitizeTextField } from "./uiRuntime.js";\n' +
        'import { safeParseUntrustedJson } from "./securityGuard.js";'
    });

    src = patchOnce(relPath, src, {
      label: "Limitar tamanho da entrada livre de razões em buildSclFromCustomList",
      marker: "rawInput.length > 4096",
      anchor: 'if (!rawInput || typeof rawInput !== "string") return null;',
      replacement: 'if (!rawInput || typeof rawInput !== "string" || rawInput.length > 4096) return null;'
    });

    src = patchOnce(relPath, src, {
      label: "Sanitizar histórico de prática contra Prototype Pollution",
      marker: "safeParseUntrustedJson(raw, { maxBytes: 32 * 1024, maxDepth: 5",
      anchor: "const parsed = safeJsonParse(raw, { maxBytes: 32 * 1024, fallback: [] });",
      replacement:
        "const parsed = safeParseUntrustedJson(raw, { maxBytes: 32 * 1024, maxDepth: 5, fallback: [] }) || safeJsonParse(raw, { maxBytes: 32 * 1024, fallback: [] });"
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

{
  const relPath = "js/core/sayrPack.js";
  let src = readFileNorm(relPath);
  if (src && !src.includes("./securityGuard.js")) {
    src = 'import { safeParseUntrustedJson, sanitizeSclText } from "./securityGuard.js";\n' + src;
    const parseFnRe = /(export function parseSayrPack\s*\(\s*([a-zA-Z0-9_]+)\s*\)\s*\{)/;
    if (parseFnRe.test(src)) {
      src = src.replace(
        parseFnRe,
        "$1\n" +
        '  if (typeof $2 === "string") {\n' +
        "    const cleanObj = safeParseUntrustedJson($2);\n" +
        "    if (!cleanObj) return null;\n" +
        '    if (typeof cleanObj.customSclText === "string" && cleanObj.customSclText.length > 0) {\n' +
        "      const safeScl = sanitizeSclText(cleanObj.customSclText);\n" +
        "      if (!safeScl) return null;\n" +
        "      cleanObj.customSclText = safeScl;\n" +
        "    }\n" +
        "    $2 = JSON.stringify(cleanObj);\n" +
        "  }"
      );
    }
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 4. PATCH CIRÚRGICO: js/main.js
//    - Guarda de uploads (.scl / .sayrpack) em fase de captura
//    - Guarda de deep-link (#s=...)
//    - Endurecimento do ciclo de vida de áudio (pagehide + visibilitychange)
// =========================================================================
{
  const relPath = "js/main.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Imports de securityGuard.js em js/main.js",
      marker: "./core/securityGuard.js",
      anchor: '} from "./core/acousticBeatEngine.js";',
      replacement:
        '} from "./core/acousticBeatEngine.js";\n' +
        "import {\n" +
        "  MAX_SCL_BYTES,\n" +
        "  MAX_PACK_BYTES,\n" +
        "  validateImportedFile,\n" +
        "  guardDeepLinkHash\n" +
        '} from "./core/securityGuard.js";'
    });

    // Blinda restoreFromLocationHash contra payloads abusivos
    const restoreHashRe = /(function restoreFromLocationHash\s*\([^)]*\)\s*\{)/;
    if (!src.includes("guardDeepLinkHash(window.location.hash)")) {
      if (restoreHashRe.test(src)) {
        src = src.replace(
          restoreHashRe,
          "$1\n" +
          "  if (window.location.hash && !guardDeepLinkHash(window.location.hash)) {\n" +
          '    try { window.history?.replaceState?.(null, "", window.location.pathname + window.location.search); } catch {}\n' +
          "    return false;\n" +
          "  }"
        );
      } else {
        preflightErrors.push("[js/main.js] Função restoreFromLocationHash não encontrada");
      }
    }

    // Adiciona guarda em capture-phase nos inputs de arquivo + suspensão limpa em pagehide e visibilitychange
    src = patchOnce(relPath, src, {
      label: "Guardas de upload em fase de captura e endurecimento de visibilitychange/pagehide",
      marker: "function suspendAllActiveAudio(",
      anchor: '  window.addEventListener("pagehide", () => {',
      replacement:
        "  function suspendAllActiveAudio() {\n" +
        "    try { phraseSim.stop(); } catch {}\n" +
        "    try { dyadSynth.stop(); } catch {}\n" +
        "    try { synth.panicStop(); } catch {}\n" +
        "    try { if (takeRecorder.isRecording()) takeRecorder.stopRecording(); } catch {}\n" +
        "    try { wakeLock?.release?.(); } catch {}\n" +
        "  }\n\n" +
        '  document.addEventListener("visibilitychange", () => {\n' +
        "    if (document.hidden) {\n" +
        "      suspendAllActiveAudio();\n" +
        "    }\n" +
        "  });\n\n" +
        "  // Guardas de segurança em fase de captura para uploads .scl e .sayrpack\n" +
        '  const sclInputEl = document.getElementById("input-import-scl");\n' +
        '  sclInputEl?.addEventListener("change", (ev) => {\n' +
        "    const inp = /** @type {HTMLInputElement} */ (ev.currentTarget);\n" +
        '    const verdict = validateImportedFile(inp.files?.[0], { allowedExts: [".scl", ".txt"], maxBytes: MAX_SCL_BYTES });\n' +
        "    if (!verdict.ok) {\n" +
        "      ev.stopImmediatePropagation();\n" +
        '      inp.value = "";\n' +
        "      showToast(verdict.reason, 2800);\n" +
        "    }\n" +
        "  }, { capture: true });\n\n" +
        '  const packInputEl = document.getElementById("input-import-pack");\n' +
        '  packInputEl?.addEventListener("change", (ev) => {\n' +
        "    const inp = /** @type {HTMLInputElement} */ (ev.currentTarget);\n" +
        '    const verdict = validateImportedFile(inp.files?.[0], { allowedExts: [".sayrpack", ".oudpack", ".json"], maxBytes: MAX_PACK_BYTES });\n' +
        "    if (!verdict.ok) {\n" +
        "      ev.stopImmediatePropagation();\n" +
        '      inp.value = "";\n' +
        "      showToast(verdict.reason, 2800);\n" +
        "    }\n" +
        "  }, { capture: true });\n\n" +
        '  window.addEventListener("pagehide", () => {\n' +
        "    suspendAllActiveAudio();"
    });

    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 5. PATCH CIRÚRGICO: sw.js, package.json, scripts/check.mjs & smoke-browser.mjs
// =========================================================================
{
  const relPath = "sw.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = src.replace(/const CACHE_NAME = "sayr-melograph-v[^"]+";/, 'const CACHE_NAME = "sayr-melograph-v2.8.0";');
    src = patchOnce(relPath, src, {
      label: "Adicionar securityGuard.js em PRECACHE_ASSETS",
      marker: "./js/core/securityGuard.js",
      anchor: '  "./js/core/acousticBeatEngine.js",',
      replacement:
        '  "./js/core/acousticBeatEngine.js",\n' +
        '  "./js/core/securityGuard.js",'
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

{
  const relPath = "package.json";
  let src = readFileNorm(relPath);
  if (src) {
    const pkg = JSON.parse(src);
    pkg.version = "2.8.0";
    plannedWrites.push({ relPath, content: JSON.stringify(pkg, null, 2) + "\n", action: "PATCH" });
  }
}

{
  const relPath = "scripts/check.mjs";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Adicionar js/core/securityGuard.js em REQUIRED_FILES",
      marker: '"js/core/securityGuard.js"',
      anchor: '  "js/core/acousticBeatEngine.js",',
      replacement:
        '  "js/core/acousticBeatEngine.js",\n' +
        '  "js/core/securityGuard.js",'
    });

    src = patchOnce(relPath, src, {
      label: "Seção 18 (Hardening de Segurança: varredura XSS/eval, CSP/Referrer, ciclo de áudio e testes adversários)",
      marker: "18. Hardening & Segurança",
      anchor:
        '    assert.equal(v.grade, "B");\n' +
        "    assert.match(v.dialectNote, /53-TET/i);\n" +
        "  });\n" +
        "}\n\n" +
        "// =========================================================================\n" +
        "// RELATÓRIO FINAL",
      replacement:
        '    assert.equal(v.grade, "B");\n' +
        "    assert.match(v.dialectNote, /53-TET/i);\n" +
        "  });\n\n" +
        '  const secMod = await loadMod("js/core/securityGuard.js");\n\n' +
        '  await check("18. Hardening & Segurança", "Zero sinks XSS/eval (innerHTML=, outerHTML=, document.write, eval, new Function) em js/**", () => {\n' +
        '    const jsFiles = REQUIRED_FILES.filter((f) => f.startsWith("js/") && f.endsWith(".js"));\n' +
        "    const dangerousRe = /(?:\\.innerHTML\\s*=|\\.outerHTML\\s*=|\\.insertAdjacentHTML\\s*\\(|document\\.write\\s*\\(|\\beval\\s*\\(|\\bnew\\s+Function\\s*\\()/;\n" +
        "    for (const rel of jsFiles) {\n" +
        '      const raw = fs.readFileSync(path.join(ROOT, rel), "utf8");\n' +
        '      const noComments = raw.replace(/\\/\\*[\\s\\S]*?\\*\\//g, "").replace(/(^|[^:])\\/\\/[^\\n]*/g, "$1");\n' +
        '      assert.doesNotMatch(noComments, dangerousRe, "Sink inseguro detectado em " + rel);\n' +
        "    }\n" +
        "  });\n\n" +
        '  await check("18. Hardening & Segurança", "CSP reforçada (worker-src/manifest-src), Referrer no-referrer e suspensão de áudio em visibilitychange/pagehide", () => {\n' +
        '    assert.match(indexHtml, /worker-src\\s+\'self\'/, "CSP deve conter worker-src \'self\'");\n' +
        '    assert.match(indexHtml, /manifest-src\\s+\'self\'/, "CSP deve conter manifest-src \'self\'");\n' +
        '    assert.match(indexHtml, /name="referrer"\\s+content="no-referrer"/, "Meta referrer no-referrer ausente");\n' +
        '    const mainSrc = fs.readFileSync(path.join(ROOT, "js/main.js"), "utf8");\n' +
        '    assert.match(mainSrc, /visibilitychange/, "Handler visibilitychange ausente em js/main.js");\n' +
        '    assert.match(mainSrc, /suspendAllActiveAudio/, "Suspensão unificada de áudio ausente em js/main.js");\n' +
        "  });\n\n" +
        '  await check("18. Hardening & Segurança", "Bateria adversária: anti-Prototype Pollution, JSON Bomb, .scl nulo, CSV Formula Injection e URLs", () => {\n' +
        '    const polluted = secMod.safeParseUntrustedJson(\'{"__proto__":{"polluted":true},"ok":1}\');\n' +
        "    assert.equal(({}).polluted, undefined);\n" +
        '    assert.equal(Object.prototype.hasOwnProperty.call(polluted, "__proto__"), false);\n' +
        "    assert.equal(polluted.ok, 1);\n" +
        '    assert.equal(secMod.safeParseUntrustedJson("x".repeat(200_000)), null);\n' +
        '    assert.equal(secMod.sanitizeSclText("! test\\u0000bad\\n100.0"), null);\n' +
        '    assert.equal(secMod.sanitizeSclText("100.0\\n".repeat(450)), null);\n' +
        '    assert.equal(secMod.guardDeepLinkHash("#s=" + "A".repeat(2600)), false);\n' +
        '    assert.equal(secMod.guardDeepLinkHash("#s=valid_Base64-123"), true);\n' +
        '    assert.ok(secMod.sanitizeCsvCell("=CMD|\' /C calc\'!A0").startsWith("\'="));\n' +
        '    assert.equal(secMod.safeExternalHref("javascript:alert(1)"), null);\n' +
        '    assert.equal(secMod.safeExternalHref("https://thiago-rss.github.io/app-oud-visualizer/"), "https://thiago-rss.github.io/app-oud-visualizer/");\n' +
        '    assert.equal(secMod.validateImportedFile({ name: "evil.exe", size: 50 }, { allowedExts: [".scl"], maxBytes: 65536 }).ok, false);\n' +
        '    assert.equal(secMod.validateImportedFile({ name: "huge.scl", size: 90000 }, { allowedExts: [".scl"], maxBytes: 65536 }).ok, false);\n' +
        "  });\n" +
        "}\n\n" +
        "// =========================================================================\n" +
        "// RELATÓRIO FINAL"
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

{
  const relPath = "scripts/smoke-browser.mjs";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Etapa 5I no Smoke E2E (Regressão adversária localStorage/hash + pagehide suspende áudio)",
      marker: "Fase C v2.8",
      anchor: "    // 6. Mobile Viewport 390×844 (zero overflow horizontal)",
      replacement:
        "    // 5I. Fase C v2.8: Hardening Adversário (localStorage/hash hostil + pagehide suspende áudio)\n" +
        "    const secCheck = await cdp.evalJs(`(() => {\n" +
        '      window.localStorage.setItem("sayr_melo_curriculum_v1", \'{"__proto__":{"polluted":true},"activeLessonId":"invalid"}\');\n' +
        '      window.localStorage.setItem("sayr_melo_practice_history_v1", "{corrupted json");\n' +
        '      window.location.hash = "#s=" + "A".repeat(2500);\n' +
        '      window.dispatchEvent(new HashChangeEvent("hashchange"));\n' +
        '      const hashCleared = window.location.hash === "";\n' +
        "      const protoClean = ({}).polluted === undefined;\n" +
        '      document.getElementById("btn-mission-demo").click();\n' +
        '      const demoStarted = document.getElementById("btn-mission-demo").classList.contains("is-active");\n' +
        '      window.dispatchEvent(new Event("pagehide"));\n' +
        '      const demoStoppedOnPagehide = !document.getElementById("btn-mission-demo").classList.contains("is-active");\n' +
        '      window.localStorage.removeItem("sayr_melo_curriculum_v1");\n' +
        '      window.localStorage.removeItem("sayr_melo_practice_history_v1");\n' +
        "      return { hashCleared, protoClean, demoStarted, demoStoppedOnPagehide };\n" +
        "    })()`);\n" +
        "    assert.equal(secCheck.hashCleared, true);\n" +
        "    assert.equal(secCheck.protoClean, true);\n" +
        "    assert.equal(secCheck.demoStarted, true);\n" +
        "    assert.equal(secCheck.demoStoppedOnPagehide, true);\n" +
        '    console.log("  [OK] Fase C v2.8: Hardening Adversário (hash hostil, proto-pollution e pagehide áudio) validado");\n\n' +
        "    // 6. Mobile Viewport 390×844 (zero overflow horizontal)"
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 6. PRE-FLIGHT GATE & EXECUÇÃO ATÔMICA
// =========================================================================
if (preflightErrors.length > 0) {
  console.error("\n❌ Pre-flight falhou — nenhum arquivo foi modificado:\n");
  for (const err of preflightErrors) {
    console.error("  • " + err);
  }
  process.exit(1);
}

console.log("\nAplicando v2.8.0 (Fase C — Hardening de Segurança, Ciclo de Vida de Áudio & Auditoria Adversária)...\n");
for (const item of plannedWrites) {
  const full = path.join(ROOT, item.relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, item.content, "utf8");
  console.log("  [" + item.action + "] " + item.relPath);
}

console.log("\nExecutando bateria completa (npm run test:all)...\n");
try {
  execFileSync(process.execPath, [path.join(ROOT, "scripts/check.mjs")], { stdio: "inherit" });
  execFileSync(process.execPath, [path.join(ROOT, "scripts/smoke-browser.mjs")], { stdio: "inherit" });
} catch {
  process.exit(1);
}
