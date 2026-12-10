#!/usr/bin/env node
// @ts-check
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// 1. CORRIGE js/main.js: detecta a função real que popula #select-entity e blinda startPractice
{
  const p = path.join(ROOT, "js/main.js");
  let src = fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");

  // Encontra o nome real da função que limpa/popula els.selectEntity
  let realPopFn = null;
  const fnRe = /function\s+([a-zA-Z0-9_]+)\s*\([^)]*\)\s*\{[\s\S]*?\n\}/g;
  for (const m of src.matchAll(fnRe)) {
    if (m[1] !== "applyCurriculumLesson" && m[0].includes("els.selectEntity.replaceChildren")) {
      realPopFn = m[1];
      break;
    }
  }

  if (src.includes("    populateEntitySelect();")) {
    const replacement = realPopFn
      ? `    ${realPopFn}();`
      : '    els.selectMode.dispatchEvent(new Event("change"));';
    src = src.replace("    populateEntitySelect();", replacement);
    console.log("  [PATCH] js/main.js: populateEntitySelect() -> " + replacement.trim());
  }

  // Blinda verificações de estado ativo no startPractice sem depender de métodos opcionais
  src = src
    .replace(
      "if (lesson.config.droneOn && !synth.isDroneActive()) {",
      'if (lesson.config.droneOn && els.btnDrone.getAttribute("aria-pressed") !== "true") {'
    )
    .replace(
      "if (!coach.isActive()) {",
      'if (els.btnCallLock.getAttribute("aria-pressed") !== "true") {'
    );

  fs.writeFileSync(p, src, "utf8");
}

// 2. MELHORA scripts/smoke-browser.mjs: mostra description do erro JS e valida troca real na 5G
{
  const p = path.join(ROOT, "scripts/smoke-browser.mjs");
  let smoke = fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");

  // Exibe description completa em Runtime.exceptionThrown
  smoke = smoke.replace(
    /pageErrors\.push\([^)]+exceptionDetails\?\.text[^)]+\);/,
    'pageErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || "Runtime exception");'
  );

  // Valida também o título da lição Blue Notes na 5G (garante que a troca realmente executou)
  if (!smoke.includes("blueTitle")) {
    smoke = smoke
      .replace(
        '      const blueTemp = document.getElementById("select-temperament").value;',
        '      const blueTemp = document.getElementById("select-temperament").value;\n      const blueTitle = document.getElementById("mission-title").textContent;'
      )
      .replace(
        "return { missionVisible, tabOpen, lessonsCount, blueTemp, demoOn, demoOff };",
        "return { missionVisible, tabOpen, lessonsCount, blueTemp, blueTitle, demoOn, demoOff };"
      )
      .replace(
        '    assert.equal(currCheck.blueTemp, "custom_scl");',
        '    assert.equal(currCheck.blueTemp, "custom_scl");\n    assert.match(currCheck.blueTitle, /Blue Notes/i);'
      );
  }

  fs.writeFileSync(p, smoke, "utf8");
  console.log("  [PATCH] scripts/smoke-browser.mjs atualizado");
}

// 3. EXECUTA BATERIA COMPLETA
console.log("\nExecutando bateria completa (npm run test:all)...\n");
execFileSync(process.execPath, [path.join(ROOT, "scripts/check.mjs")], { stdio: "inherit" });
execFileSync(process.execPath, [path.join(ROOT, "scripts/smoke-browser.mjs")], { stdio: "inherit" });
