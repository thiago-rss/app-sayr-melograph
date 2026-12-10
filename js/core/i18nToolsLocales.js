// @ts-check
/**
 * i18nToolsLocales.js — Shim leve para compatibilidade estática com melographView.js
 */

/**
 * @param {string} _lang
 * @param {string} key
 * @param {Record<string, any>} [params]
 */
export function toolT(_lang, key, params) {
  if (!params) return String(key || "");
  return String(key || "").replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ""));
}
