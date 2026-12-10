#!/usr/bin/env node
// @ts-check
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const filePath = path.join(ROOT, "js/ui/melographView.js");

let src = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
const dangerousRe = /(?:\.innerHTML\s*=|\.outerHTML\s*=|\.insertAdjacentHTML\s*\(|document\.write\s*\(|\beval\s*\(|\bnew\s+Function\s*\()/;

// 1. Substitui limpezas seguras `.innerHTML = ""` / `''` / `` por `.replaceChildren()`
const replaced = src.replace(
  /([a-zA-Z0-9_$.?[\]]+)\.innerHTML\s*=\s*(?:""|''|``)\s*;/g,
  "$1.replaceChildren();"
);

const noComments = replaced.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
if (dangerousRe.test(noComments)) {
  console.log("Ainda há sink(s) não-vazios em js/ui/melographView.js:");
  replaced.split("\n").forEach((line, idx) => {
    if (dangerousRe.test(line)) {
      console.log(`  L${idx + 1}: ${line}`);
    }
  });
  process.exit(1);
}

if (replaced !== src) {
  fs.writeFileSync(filePath, replaced, "utf8");
  console.log("  [PATCH] js/ui/melographView.js: .innerHTML = \"\" convertido para .replaceChildren()");
}

console.log("\nExecutando bateria completa (npm run test:all)...\n");
execFileSync(process.execPath, [path.join(ROOT, "scripts/check.mjs")], { stdio: "inherit" });
execFileSync(process.execPath, [path.join(ROOT, "scripts/smoke-browser.mjs")], { stdio: "inherit" });
