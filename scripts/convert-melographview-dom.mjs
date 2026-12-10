#!/usr/bin/env node
// @ts-check
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const filePath = path.join(ROOT, "js/ui/melographView.js");

const originalSrc = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
let src = originalSrc;

// 1. Limpezas vazias -> replaceChildren()
src = src.replace(
  /([a-zA-Z0-9_$.?[\]]+)\.innerHTML\s*=\s*(?:""|''|``)\s*;/g,
  "$1.replaceChildren();"
);

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr"
]);

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, "\u00A0")
    .replace(/&times;/g, "×")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&middot;/g, "·")
    .replace(/&plusmn;/g, "±");
}

/**
 * Extrai template literal a partir do índice da crase de abertura.
 * Retorna { rawBody, endIdx, exprs, placeholderHtml }.
 */
function extractTemplateLiteral(code, openTickIdx) {
  let i = openTickIdx + 1;
  let placeholderHtml = "";
  /** @type {string[]} */
  const exprs = [];

  while (i < code.length) {
    const ch = code[i];
    if (ch === "\\") {
      placeholderHtml += code[i + 1] ?? "";
      i += 2;
      continue;
    }
    if (ch === "`") {
      return { endIdx: i, exprs, placeholderHtml };
    }
    if (ch === "$" && code[i + 1] === "{") {
      i += 2;
      let depth = 1;
      let expr = "";
      while (i < code.length && depth > 0) {
        const c = code[i];
        if (c === '"' || c === "'" || c === "`") {
          const q = c;
          expr += c;
          i++;
          while (i < code.length && code[i] !== q) {
            if (code[i] === "\\") {
              expr += code[i] + (code[i + 1] ?? "");
              i += 2;
            } else {
              expr += code[i++];
            }
          }
          if (i < code.length) expr += code[i++];
          continue;
        }
        if (c === "{") depth++;
        else if (c === "}") {
          depth--;
          if (depth === 0) { i++; break; }
        }
        expr += c;
        i++;
      }
      const id = exprs.length;
      exprs.push(expr.trim());
      placeholderHtml += `__SAYR_EXPR_${id}__`;
      continue;
    }
    placeholderHtml += ch;
    i++;
  }
  return null;
}

function buildJsStringExpr(rawText, exprs) {
  const parts = rawText.split(/(__SAYR_EXPR_\d+__)/g).filter(Boolean);
  if (!parts.length) return '""';
  const jsParts = parts.map((p) => {
    const m = p.match(/^__SAYR_EXPR_(\d+)__$/);
    if (m) return `String(${exprs[Number(m[1])]})`;
    return JSON.stringify(decodeEntities(p));
  });
  return jsParts.join(" + ");
}

/**
 * Converte HTML estático (+ interpolações de texto/atributo) para código DOM puro.
 */
function htmlTemplateToDomCode(targetExpr, placeholderHtml, exprs, indent) {
  // Segurança: se alguma expressão ${...} gera tags HTML diretamente, aborta para revisão manual
  for (const ex of exprs) {
    if (/<\/?[a-zA-Z]/.test(ex)) {
      return null;
    }
  }

  const html = placeholderHtml.replace(/<!--[\s\S]*?-->/g, "");
  // Se não há nenhuma tag HTML, é puro textContent!
  if (!/<[a-zA-Z]/.test(html)) {
    return `${indent}${targetExpr}.textContent = ${buildJsStringExpr(html, exprs)};`;
  }

  const lines = [];
  lines.push(`${indent}(() => {`);
  lines.push(`${indent}  const _root = ${targetExpr};`);
  lines.push(`${indent}  _root.replaceChildren();`);

  const stack = [{ varName: "_root", isSvg: false }];
  let varSeq = 0;
  const tokenRe = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*?)(\/?)>|([^<]+)/g;
  let m;

  while ((m = tokenRe.exec(html)) !== null) {
    if (m[5] !== undefined) {
      const txt = m[5];
      if (!txt.trim() && !txt.includes("__SAYR_EXPR_")) continue;
      const parent = stack[stack.length - 1];
      lines.push(`${indent}  ${parent.varName}.appendChild(document.createTextNode(${buildJsStringExpr(txt, exprs)}));`);
      continue;
    }

    const isClose = m[1] === "/";
    const tag = m[2];
    const rawAttrs = m[3] || "";
    const selfClosing = m[4] === "/" || VOID_TAGS.has(tag.toLowerCase());

    if (isClose) {
      if (stack.length > 1) stack.pop();
      continue;
    }

    const parent = stack[stack.length - 1];
    const isSvg = parent.isSvg || tag.toLowerCase() === "svg";
    const varName = `_el${++varSeq}`;

    if (isSvg) {
      lines.push(`${indent}  const ${varName} = document.createElementNS("http://www.w3.org/2000/svg", ${JSON.stringify(tag)});`);
    } else {
      lines.push(`${indent}  const ${varName} = document.createElement(${JSON.stringify(tag.toLowerCase())});`);
    }

    // Parse de atributos
    const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let am;
    while ((am = attrRe.exec(rawAttrs)) !== null) {
      const aName = am[1];
      const aVal = am[2] ?? am[3] ?? am[4];
      if (aVal === undefined) {
        lines.push(`${indent}  ${varName}.setAttribute(${JSON.stringify(aName)}, "");`);
      } else {
        lines.push(`${indent}  ${varName}.setAttribute(${JSON.stringify(aName)}, ${buildJsStringExpr(aVal, exprs)});`);
      }
    }

    lines.push(`${indent}  ${parent.varName}.appendChild(${varName});`);
    if (!selfClosing) {
      stack.push({ varName, isSvg });
    }
  }

  lines.push(`${indent}})();`);
  return lines.join("\n");
}

// 2. Localiza e converte cada `<target>.innerHTML = \`...\`;` restante em melographView.js
const sinkAssignRe = /^([ \t]*)([a-zA-Z0-9_$.?[\]]+)\.innerHTML\s*=\s*`/gm;
let match;
/** @type {Array<{ start: number, end: number, replacement: string }>} */
const edits = [];
/** @type {Array<{ line: number, snippet: string }>} */
const unconvertible = [];

while ((match = sinkAssignRe.exec(src)) !== null) {
  const indent = match[1];
  const targetExpr = match[2];
  const tickIdx = match.index + match[0].length - 1;
  const extracted = extractTemplateLiteral(src, tickIdx);
  const lineNum = src.slice(0, match.index).split("\n").length;

  if (!extracted) {
    unconvertible.push({ line: lineNum, snippet: src.slice(match.index, match.index + 240) });
    continue;
  }

  let endIdx = extracted.endIdx + 1;
  while (endIdx < src.length && /[ \t]/.test(src[endIdx])) endIdx++;
  if (src[endIdx] === ";") endIdx++;

  // Caso especial L416: se sampleTxt tiver HTML em outro ponto do arquivo, checa antes
  const domCode = htmlTemplateToDomCode(targetExpr, extracted.placeholderHtml, extracted.exprs, indent);
  if (!domCode) {
    unconvertible.push({ line: lineNum, snippet: src.slice(match.index, Math.min(src.length, endIdx + 80)) });
    continue;
  }

  edits.push({ start: match.index, end: endIdx, replacement: domCode });
}

if (unconvertible.length > 0) {
  console.log("⚠️ Trecho(s) exigem revisão manual (nenhum arquivo foi alterado):\n");
  for (const u of unconvertible) {
    console.log(`--- Linha ${u.line} ---\n${u.snippet}\n`);
  }
  process.exit(1);
}

// Aplica edições de trás para frente
for (let i = edits.length - 1; i >= 0; i--) {
  const e = edits[i];
  src = src.slice(0, e.start) + e.replacement + src.slice(e.end);
}

// Verifica se ainda restou qualquer sink perigoso
const dangerousRe = /(?:\.innerHTML\s*=|\.outerHTML\s*=|\.insertAdjacentHTML\s*\(|document\.write\s*\(|\beval\s*\(|\bnew\s+Function\s*\()/;
const noComments = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
if (dangerousRe.test(noComments)) {
  console.log("⚠️ Ainda restou algum sink em js/ui/melographView.js:");
  src.split("\n").forEach((l, idx) => {
    if (dangerousRe.test(l)) console.log(`  L${idx + 1}: ${l}`);
  });
  process.exit(1);
}

fs.writeFileSync(filePath, src, "utf8");

try {
  execFileSync(process.execPath, ["--check", filePath], { stdio: "inherit" });
  console.log(`  [PATCH] js/ui/melographView.js: ${edits.length} bloco(s) .innerHTML convertidos para DOM API pura`);
} catch {
  fs.writeFileSync(filePath, originalSrc, "utf8");
  console.error("❌ Erro de sintaxe após conversão — rollback aplicado.");
  process.exit(1);
}

console.log("\nExecutando bateria completa (npm run test:all)...\n");
execFileSync(process.execPath, [path.join(ROOT, "scripts/check.mjs")], { stdio: "inherit" });
execFileSync(process.execPath, [path.join(ROOT, "scripts/smoke-browser.mjs")], { stdio: "inherit" });
