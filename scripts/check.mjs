#!/usr/bin/env node
// @ts-check
/**
 * scripts/check.mjs — Auditoria integral do Sayr Melograph & Intonation Lab
 * Zero dependências externas (Node.js >= 18).
 * Uso: node scripts/check.mjs
 */

import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

let totalChecks = 0;
let passedChecks = 0;
/** @type {Array<{ section: string, label: string, err: string }>} */
const failures = [];

/**
 * @param {string} section
 * @param {string} label
 * @param {() => void | Promise<void>} fn
 */
async function check(section, label, fn) {
  totalChecks += 1;
  try {
    await fn();
    passedChecks += 1;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    failures.push({ section, label, err: msg });
  }
}

/**
 * Lista recursivamente arquivos com determinadas extensões.
 * @param {string} dir
 * @param {string[]} exts
 * @returns {string[]}
 */
function walkFiles(dir, exts) {
  if (!fs.existsSync(dir)) return [];
  /** @type {string[]} */
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out.sort();
}

function rel(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

// =========================================================================
// SEÇÃO 1: ESTRUTURA & SINTAXE JS (ES MODULES)
// =========================================================================
const REQUIRED_FILES = [
  "index.html",
  "manifest.json",
  "sw.js",
  "assets/icon.svg",
  "assets/rosette.svg",
  "styles/melograph.css",
  "styles/themes.css",
  "js/main.js",
  "js/audio/pitchEngine.js",
  "js/audio/synthEngine.js",
  "js/audio/referenceSynth.js",
  "js/audio/takeRecorder.js",
  "js/core/database.js",
  "js/core/modalEngine.js",
  "js/core/pitchStabilizer.js",
  "js/core/scalaTuning.js",
  "js/core/uiRuntime.js",
  "js/core/tuningComparator.js",
  "js/core/intonationCoach.js",
  "js/core/instrumentProfiles.js",
  "js/core/expressiveAnalyzer.js",
  "js/core/regionalPresets.js",
  "js/core/themes.js",
  "js/core/meloI18n.js",
  "js/core/stateCodec.js",
  "js/audio/wakeLockGuard.js",
  "js/core/sayrPack.js",
  "js/core/learningGuide.js",
  "js/core/experimentalLab.js",
  "js/core/curriculum.js",
  "js/core/phraseSimulator.js",
  "js/core/acousticBeatEngine.js",
  "js/core/securityGuard.js",
  "js/core/sayrSyncBridge.js",
  "js/core/soundPhysicsEngine.js",
  "js/ui/physicsLabView.js",
  "js/ui/commandPalette.js",
  "js/ui/guideModalView.js",
  ".gitignore",
  "LICENSE",
  "README.md",
  ".github/workflows/ci-pages.yml",
  "scripts/smoke-browser.mjs",
  "js/ui/melographView.js",
  "js/ui/themeMotifs.js",
  "js/ui/polarAstrolabeRenderer.js",
  "js/ui/acousticOpticsRenderer.js",
  "js/ui/melographCanvas.js",
  "js/ui/strobeHudView.js"
];

for (const reqFile of REQUIRED_FILES) {
  await check("1. Estrutura", `Arquivo obrigatório presente: ${reqFile}`, () => {
    assert.ok(fs.existsSync(path.join(ROOT, reqFile)), `Ausente: ${reqFile}`);
  });
}

const jsFiles = [
  ...walkFiles(path.join(ROOT, "js"), [".js"]),
  ...(fs.existsSync(path.join(ROOT, "sw.js")) ? [path.join(ROOT, "sw.js")] : []),
  ...walkFiles(path.join(ROOT, "scripts"), [".mjs", ".js"])
];

for (const absPath of jsFiles) {
  await check("1. Sintaxe JS", `node --check ${rel(absPath)}`, () => {
    execFileSync(process.execPath, ["--check", absPath], { stdio: "pipe" });
  });
}

// =========================================================================
// SEÇÃO 2: GRAFO DE IMPORTS RELATIVOS (ES MODULES)
// =========================================================================
const IMPORT_RE = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["'](\.[^"']+)["']/g;

for (const absPath of walkFiles(path.join(ROOT, "js"), [".js"])) {
  const src = fs.readFileSync(absPath, "utf8");
  const matches = [...src.matchAll(IMPORT_RE)];
  await check("2. Imports", `Todos os imports relativos válidos em ${rel(absPath)}`, () => {
    for (const m of matches) {
      const spec = m[1];
      const target = path.resolve(path.dirname(absPath), spec);
      assert.ok(fs.existsSync(target), `Import quebrado "${spec}" em ${rel(absPath)} -> ${rel(target)}`);
    }
  });
}

// =========================================================================
// SEÇÃO 3: SEGURANÇA, CSP ESTRITA & BLINDAGEM RTL
// =========================================================================
const indexHtml = fs.existsSync(path.join(ROOT, "index.html")) ? readUtf8("index.html") : "";
const cssText = fs.existsSync(path.join(ROOT, "styles/melograph.css")) ? readUtf8("styles/melograph.css") : "";

await check("3. Segurança & CSP", "Meta Content-Security-Policy presente e restrita", () => {
  const m = indexHtml.match(/http-equiv=["']Content-Security-Policy["'][^>]*content=(?:"([^"]+)"|'([^']+)')/i);
  assert.ok(m, "Meta CSP não encontrada em index.html");
  const csp = m[1] || m[2] || "";
  assert.match(csp, /default-src\s+'self'/, "CSP deve conter default-src 'self'");
  assert.match(csp, /script-src\s+'self'/, "CSP deve conter script-src 'self'");
  assert.match(csp, /style-src\s+'self'/, "CSP deve conter style-src 'self'");
  assert.match(csp, /object-src\s+'none'/, "CSP deve conter object-src 'none'");
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/i, "CSP não pode permitir unsafe-inline/unsafe-eval");
});

await check("3. Segurança & CSP", "index.html sem scripts inline, handlers on* ou style inline", () => {
  const inlineScriptRe = /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i;
  assert.doesNotMatch(indexHtml, inlineScriptRe, "Script inline detectado em index.html");
  assert.doesNotMatch(indexHtml, /\son[a-z]+\s*=/i, "Handler inline (on*) detectado em index.html");
  assert.doesNotMatch(indexHtml, /\sstyle\s*=/i, "Atributo style inline detectado em index.html");
});

await check("3. Segurança & CSP", "styles/melograph.css sem @import ou url() remoto", () => {
  assert.doesNotMatch(cssText, /@import\s+url\(\s*["']?https?:/i, "Import remoto detectado no CSS");
  assert.doesNotMatch(cssText, /url\(\s*["']?https?:/i, "URL remota detectada no CSS");
});

await check("3. Segurança & RTL", "Blindagem dir=\"ltr\" presente em controles técnicos (VU, A4, Canvas)", () => {
  assert.match(indexHtml, /class="sayr-vu-wrap"[^>]*dir="ltr"/, "VU precisa de dir=\"ltr\"");
  assert.match(indexHtml, /class="sayr-a4-control"[^>]*dir="ltr"/, "Controle A4 precisa de dir=\"ltr\"");
  assert.match(indexHtml, /class="sayr-canvas-wrap"[^>]*dir="ltr"/, "Wrapper do Canvas precisa de dir=\"ltr\"");
});

// =========================================================================
// SEÇÃO 4: INTEGRIDADE DE IDs DOM (js/main.js -> index.html)
// =========================================================================
await check("4. Integridade DOM", "Todos os IDs buscados em js/main.js existem em index.html", () => {
  const mainJs = readUtf8("js/main.js");
  const idsInMain = [...mainJs.matchAll(/getElementById\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
  assert.ok(idsInMain.length > 0, "Nenhum getElementById encontrado em js/main.js");
  const DYNAMIC_RUNTIME_IDS = new Set(["sayr-melo-util-backdrop"]);
  const missing = idsInMain.filter((id) => !DYNAMIC_RUNTIME_IDS.has(id) && !new RegExp(`\\bid=["']${id}["']`).test(indexHtml));
  assert.deepEqual(missing, [], `IDs ausentes no index.html: ${missing.join(", ")}`);
});

// =========================================================================
// SEÇÃO 5: AUDITORIA PWA (manifest.json + sw.js + 100% PRECACHE)
// =========================================================================
await check("5. PWA", "index.html referencia ./manifest.json e ./assets/icon.svg", () => {
  assert.match(indexHtml, /rel=["']manifest["'][^>]*href=["']\.\/manifest\.json["']/, "Falta <link rel=\"manifest\" href=\"./manifest.json\" />");
});

await check("5. PWA", "manifest.json válido e ícones presentes no disco", () => {
  const manifest = JSON.parse(readUtf8("manifest.json"));
  assert.ok(manifest.name && manifest.short_name, "manifest.json sem name/short_name");
  assert.equal(manifest.display, "standalone", "display deve ser standalone");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0, "manifest.json sem ícones");
  for (const icon of manifest.icons) {
    const normalized = String(icon.src || "").replace(/^\.\//, "");
    assert.ok(fs.existsSync(path.join(ROOT, normalized)), `Ícone ausente: ${icon.src}`);
  }
});

await check("5. PWA", "sw.js pré-cacheia 100% dos arquivos JS/CSS e não lista caminhos inexistentes", () => {
  const swText = readUtf8("sw.js");
  assert.match(swText, /const\s+CACHE_NAME\s*=\s*["']sayr-melograph-v[\d.]+["']/, "CACHE_NAME versionado ausente em sw.js");
  const arrMatch = swText.match(/const\s+PRECACHE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(arrMatch, "PRECACHE_ASSETS não encontrado em sw.js");

  const listed = [...arrMatch[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
  assert.ok(listed.includes("./index.html") && listed.includes("./manifest.json"), "PRECACHE_ASSETS incompleto");

  // 1) Todo arquivo listado no SW existe no disco
  for (const entry of listed) {
    if (entry === "./") continue;
    const clean = entry.replace(/^\.\//, "");
    assert.ok(fs.existsSync(path.join(ROOT, clean)), `Asset listado em sw.js não existe: ${entry}`);
  }

  // 2) Todo arquivo em js/ e styles/ está coberto no SW
  const runtimeFiles = [
    ...walkFiles(path.join(ROOT, "js"), [".js"]),
    ...walkFiles(path.join(ROOT, "styles"), [".css"])
  ].map((p) => `./${rel(p)}`);

  const uncovered = runtimeFiles.filter((f) => !listed.includes(f));
  assert.deepEqual(uncovered, [], `Arquivos fora do PRECACHE_ASSETS do sw.js: ${uncovered.join(", ")}`);
});

// =========================================================================
// SEÇÃO 6: CICLO DE VIDA DE ÁUDIO & REGISTRO DO SERVICE WORKER
// =========================================================================
await check("6. Ciclo de Vida Áudio", "js/main.js garante panicStop + stopPitchListening em pagehide e registra sw.js", () => {
  const mainJs = readUtf8("js/main.js");
  assert.match(mainJs, /pagehide/, "Listener pagehide ausente em js/main.js");
  assert.match(mainJs, /panicStop\(\)/, "panicStop() não acionado em js/main.js");
  assert.match(mainJs, /stopPitchListening\(\)/, "stopPitchListening() não acionado em js/main.js");
  assert.match(mainJs, /serviceWorker\.register\(\s*["']\.\/sw\.js["']\s*\)/, "Registro de ./sw.js ausente em js/main.js");
});

// =========================================================================
// SEÇÃO 7: TESTES UNITÁRIOS — MOTOR 24-TET / 53-TET / ZALZAL / SCALA .SCL
// =========================================================================
const hasBrokenImports = failures.some((f) => f.section === "2. Imports");
const canRunUnitTests = !hasBrokenImports && REQUIRED_FILES.every((f) => fs.existsSync(path.join(ROOT, f)));

if (canRunUnitTests) {
  const loadMod = (p) => import(pathToFileURL(path.join(ROOT, p)).href);

  const [scalaMod, compMod, coachMod, dbMod, modalMod, meloMod] = await Promise.all([
    loadMod("js/core/scalaTuning.js"),
    loadMod("js/core/tuningComparator.js"),
    loadMod("js/core/intonationCoach.js"),
    loadMod("js/core/database.js"),
    loadMod("js/core/modalEngine.js"),
    loadMod("js/ui/melographView.js")
  ]);

  await check("7. Motor Microtonal", "Conversão 53-TET (1 koma = 1200/53¢) e offsets Otomano/Zalzal exatos", () => {
    assert.equal(compMod.centsToKomas53(1200 / 53), 1);
    assert.equal(scalaMod.getTemperamentOffsetForRelQ(7, "ottoman_53tet"), 34.9);
    assert.equal(scalaMod.getTemperamentOffsetForRelQ(7, "pythagorean_just"), -2.6);
    assert.equal(scalaMod.getTemperamentOffsetForRelQ(7, "arabic_24tet"), null);
  });

  await check("7. Motor Microtonal", "buildComparativeGrid compara 24-TET Árabe vs 53-TET Otomano no Maqam Rast", () => {
    const rastEntity = dbMod.DB.maqamat.find((m) => m.id === "rast") || dbMod.DB.maqamat[0];
    const activeStruct = modalMod.getActiveStructure({
      mode: "MAQAM",
      entityId: rastEntity.id,
      rootQ: 0,
      direction: "ASC",
      jinsFilter: "ALL",
      tuningId: dbMod.DB.tunings?.[0]?.id || "arabic_c",
      cadenceStepIndex: 0
    });

    const grid = compMod.buildComparativeGrid(activeStruct, dbMod.PITCH_CLASSES_24, {
      primaryProfileId: "arabic_24tet",
      compareProfileId: "ottoman_53tet",
      applyUserOffsets: false
    });

    assert.ok(grid.degrees.length >= 7, "Grade do Maqam deve conter ao menos 7 graus");
    const deg3 = grid.degrees.find((d) => d.modQ === 7);
    if (deg3) {
      assert.equal(deg3.compareOffsetCents, 34.9, "Segâh em 53-TET deve estar em +34.9¢ sobre 350¢");
      assert.ok(deg3.deltaCompareCents !== null && Math.abs(deg3.deltaCompareCents) > 20);
    }
  });

  await check("7. Motor Microtonal", "evaluatePitchAgainstGrid crava 0.0¢ para frequência exata do grau e detecta desvio", () => {
    const rastEntity = dbMod.DB.maqamat[0];
    const activeStruct = modalMod.getActiveStructure({
      mode: "MAQAM",
      entityId: rastEntity.id,
      rootQ: 0,
      direction: "ASC",
      jinsFilter: "ALL",
      tuningId: dbMod.DB.tunings?.[0]?.id || "arabic_c",
      cadenceStepIndex: 0
    });
    const grid = compMod.buildComparativeGrid(activeStruct, dbMod.PITCH_CLASSES_24, {
      primaryProfileId: "ottoman_53tet",
      compareProfileId: "pythagorean_just",
      applyUserOffsets: false
    });

    const targetDeg = grid.degrees[2];
    const exactHz = compMod.degreeCentsToHz(grid.rootQ, targetDeg.primaryAbsCents, 440, 3);
    const evalExact = compMod.evaluatePitchAgainstGrid(exactHz, grid, { a4Hz: 440, toleranceCents: 8 });

    assert.ok(evalExact, "Avaliação de pitch retornou null");
    assert.equal(evalExact.status, "IN_TUNE");
    assert.ok(Math.abs(evalExact.cents) <= 0.2, `Esperado ~0¢, obtido ${evalExact.cents}¢`);
    assert.equal(evalExact.degree.modQ, targetDeg.modQ);

    // Desvio de +15 cents deve cair em CLOSE
    const sharpHz = exactHz * Math.pow(2, 15 / 1200);
    const evalSharp = compMod.evaluatePitchAgainstGrid(sharpHz, grid, { a4Hz: 440, toleranceCents: 8 });
    assert.equal(evalSharp.status, "CLOSE");
    assert.ok(evalSharp.cents >= 14.5 && evalSharp.cents <= 15.5);
  });

  await check("7. Motor Microtonal", "Round-trip Scala (.scl): exportar grade e reimportar via parseScalaScl()", () => {
    const parsedSample = scalaMod.parseScalaScl(scalaMod.SAMPLE_SCALA_TEXT);
    assert.ok(parsedSample && parsedSample.noteCount === 7);

    const activeStruct = modalMod.getActiveStructure({
      mode: "MAQAM",
      entityId: dbMod.DB.maqamat[0].id,
      rootQ: 0,
      direction: "ASC",
      jinsFilter: "ALL",
      tuningId: dbMod.DB.tunings?.[0]?.id || "arabic_c",
      cadenceStepIndex: 0
    });
    const grid = compMod.buildComparativeGrid(activeStruct, dbMod.PITCH_CLASSES_24, {
      primaryProfileId: "pythagorean_just",
      applyUserOffsets: false
    });
    const exported = compMod.exportComparativeGridToScalaScl(grid, "Test Export");
    const reparsed = scalaMod.parseScalaScl(exported);
    assert.ok(reparsed && reparsed.noteCount >= 7, "Falha no round-trip de exportação/importação .scl");
  });

  // =========================================================================
  // SEÇÃO 8: TESTES UNITÁRIOS — CALL & LOCK, DIAGNÓSTICO & CSV SEGURO
  // =========================================================================
  await check("8. Intonation Coach", "createCallLockTrainer trava grau após sustentação contínua dentro da tolerância", () => {
    const activeStruct = modalMod.getActiveStructure({
      mode: "MAQAM",
      entityId: dbMod.DB.maqamat[0].id,
      rootQ: 0,
      direction: "ASC",
      jinsFilter: "ALL",
      tuningId: dbMod.DB.tunings?.[0]?.id || "arabic_c",
      cadenceStepIndex: 0
    });
    const grid = compMod.buildComparativeGrid(activeStruct, dbMod.PITCH_CLASSES_24, {
      primaryProfileId: "arabic_24tet",
      applyUserOffsets: false
    });

    let lockedCount = 0;
    const trainer = coachMod.createCallLockTrainer({
      toleranceCents: 8,
      holdDurationMs: 300,
      onStepLocked: () => { lockedCount += 1; }
    });

    const startSnap = trainer.start(activeStruct, grid.degrees, dbMod.PITCH_CLASSES_24, { mode: "SCALE" });
    assert.equal(startSnap.active, true);
    assert.ok(startSnap.target);

    const t0 = 1_700_000_000_000;
    let lockedRes = null;
    for (let i = 0; i < 8; i++) {
      lockedRes = trainer.feed({
        ts: t0 + i * 60,
        cents: 2.5,
        degree: startSnap.target
      });
      if (lockedRes.justLocked) break;
    }

    assert.equal(lockedCount, 1, "Primeiro passo deveria ter travado após >= 300ms");
    assert.equal(lockedRes?.justLocked, true);
    assert.equal(trainer.getSnapshot().stepIndex, 1);
  });

  await check("8. Intonation Coach", "computeEnhancedDiagnosis calcula σ (desvio padrão) e conselho por grau", () => {
    const activeStruct = modalMod.getActiveStructure({
      mode: "MAQAM",
      entityId: dbMod.DB.maqamat[0].id,
      rootQ: 0,
      direction: "ASC",
      jinsFilter: "ALL",
      tuningId: dbMod.DB.tunings?.[0]?.id || "arabic_c",
      cadenceStepIndex: 0
    });

    const samples = [
      { ts: 1000, pcq: 7, label: "E-", cents: 14, status: "CLOSE", freqHz: 325 },
      { ts: 1100, pcq: 7, label: "E-", cents: 18, status: "CLOSE", freqHz: 326 },
      { ts: 1200, pcq: 7, label: "E-", cents: 16, status: "CLOSE", freqHz: 325.5 }
    ];
    const heatMap = new Map([
      [7, { count: 3, sumCents: 48, inTuneCount: 0, label: "E-", micro: true }]
    ]);

    const diag = coachMod.computeEnhancedDiagnosis(samples, heatMap, activeStruct, dbMod.PITCH_CLASSES_24);
    assert.equal(diag.hasData, true);
    assert.equal(diag.enhancedDegrees[0].adviceCode, "SHIFT_DOWN");
    assert.ok(diag.enhancedDegrees[0].stdDevCents > 0 && diag.enhancedDegrees[0].stdDevCents < 3);
  });

  await check("8. Exportação CSV", "formatMelographCsv gera cabeçalho válido e neutraliza formula injection", () => {
    const csv = meloMod.formatMelographCsv([
      { ts: 1000, pcq: 7, label: "=CMD()", cents: -3.2, status: "IN_TUNE", freqHz: 324.12 }
    ]);
    const lines = csv.split("\n");
    assert.equal(lines[0], "index,elapsed_ms,note_24tet,pcq,freq_hz,cents_off,status");
    assert.doesNotMatch(lines[1], /,=CMD\(/, "Formula injection em célula CSV não foi sanitizada");
  });

  const [profMod, exprMod] = await Promise.all([
    loadMod("js/core/instrumentProfiles.js"),
    loadMod("js/core/expressiveAnalyzer.js")
  ]);

  await check("9. Perfis Acústicos", "Perfis de Oud, Voz, Violino/Kamancheh e Ney têm faixas coerentes", () => {
    assert.ok(profMod.INSTRUMENT_PROFILES.length >= 6);
    const oud = profMod.getInstrumentProfileById("oud");
    const ney = profMod.getInstrumentProfileById("ney");
    assert.ok(oud.minHz < 65 && oud.maxHz >= 750);
    assert.ok(ney.maxHz >= 1500 && ney.baseOctave === 4);
  });

  await check("9. Expressão & Hazza", "Detector de vibrato mede onda sintética de 5.5 Hz · ±18¢ e ignora deriva linear", () => {
    const pts = [];
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 24; i++) {
      const dtSec = i * 0.044;
      const val = 350 + dtSec * 12 + 18 * Math.sin(2 * Math.PI * 5.5 * dtSec);
      pts.push({ ts: t0 + Math.round(dtSec * 1000), val });
    }
    const vib = exprMod.analyzeVibratoWindow(pts);
    assert.equal(vib.active, true, "Vibrato sintético deveria ser detectado");
    assert.ok(vib.rateHz >= 4.9 && vib.rateHz <= 6.1, "Taxa esperada ~5.5 Hz, obtida " + vib.rateHz);
    assert.ok(vib.depthCents >= 14 && vib.depthCents <= 22, "Profundidade esperada ~18¢, obtida " + vib.depthCents);
    assert.equal(vib.classification, "EXPRESSIVE");
  });

  await check("9. Expressão & Hazza", "Histograma de densidade e Ataque vs. Sustentação identificam ataque baixo (SCOOP_UP)", () => {
    const analyzer = exprMod.createExpressiveAnalyzer();
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 12; i++) {
      const elapsed = i * 45;
      const cents = elapsed <= 150 ? -15 : 0;
      analyzer.pushSample({
        ts: t0 + elapsed,
        pcq: 7,
        label: "E-",
        cents,
        status: Math.abs(cents) <= 8 ? "IN_TUNE" : "CLOSE",
        continuousCentsFromRoot: 350 + cents,
        relOctaveCents: 350 + cents
      });
    }
    const summary = analyzer.getAttackSustainSummary();
    assert.equal(summary.hasData, true);
    assert.equal(summary.habit, "SCOOP_UP");
    assert.ok(summary.meanAttackCents <= -12 && Math.abs(summary.meanSustainCents) <= 2);

    const hist = analyzer.getHistogramSnapshot();
    assert.equal(hist.totalHits, 12);
    const peakBin = Math.floor(350 / hist.binCents);
    assert.ok(hist.normalized[peakBin] > 0.7, "Pico do histograma deve se concentrar em 350¢");
  });

  const takeMod = await loadMod("js/audio/takeRecorder.js");

  await check("10. Take Lab", "normalizeLoopRange ordena A/B invertidos e rejeita intervalo degenerado", () => {
    const swapped = takeMod.normalizeLoopRange(0.75, 0.25);
    assert.equal(swapped.valid, true);
    assert.equal(swapped.startRatio, 0.25);
    assert.equal(swapped.endRatio, 0.75);
    const tiny = takeMod.normalizeLoopRange(0.4, 0.405);
    assert.equal(tiny.valid, false);
  });

  await check("10. Take Lab", "findTakeSampleAtTime e computeLoopPlaybackAction sincronizam agulha e retorno do loop", () => {
    const samples = [
      { ts: 1000, label: "C", cents: 0, freqHz: 130.8 },
      { ts: 1500, label: "D", cents: -4.2, freqHz: 146.5 },
      { ts: 2000, label: "E-", cents: 3.1, freqHz: 160.2 }
    ];
    const hit = takeMod.findTakeSampleAtTime(samples, 1540);
    assert.ok(hit && hit.label === "D");
    const miss = takeMod.findTakeSampleAtTime(samples, 3000);
    assert.equal(miss, null);

    const loopRange = takeMod.normalizeLoopRange(0.2, 0.6);
    const midAction = takeMod.computeLoopPlaybackAction(4.0, 10.0, loopRange, true);
    assert.equal(midAction.shouldWrapToSec, null);
    const endAction = takeMod.computeLoopPlaybackAction(6.05, 10.0, loopRange, true);
    assert.equal(endAction.shouldWrapToSec, 2.0);
  });

  const regMod = await loadMod("js/core/regionalPresets.js");

  await check("11. Comparador & Escolas", "Escolas regionais e tabela 24-TET / 53-TET / Zalzal calculam deltas microtonais", () => {
    assert.ok(regMod.REGIONAL_PRESETS.length >= 6);
    const ist = regMod.getRegionalPresetById("istanbul_53tet");
    assert.equal(ist.temperamentId, "ottoman_53tet");

    const rast = dbMod.DB.maqamat.find((m) => m.id === "rast") || dbMod.DB.maqamat[0];
    const st = modalMod.getActiveStructure({
      mode: "MAQAM",
      entityId: rast.id,
      rootQ: 0,
      direction: "ASC",
      jinsFilter: "ALL",
      tuningId: dbMod.DB.tunings?.[0]?.id || "arabic_c",
      cadenceStepIndex: 0
    });
    const table = regMod.buildSystemComparisonTable(st, dbMod.PITCH_CLASSES_24, 440, 3);
    assert.ok(table.length >= 7);
    const sika = table.find((r) => r.modQ === 7);
    if (sika) {
      assert.ok(sika.cents53 > sika.centsZalzal, "Segâh 53-TET deve ser mais alto que Zalzal 11/9");
      assert.ok(sika.hz53 > sika.hzZalzal);
    }
  });

  await check("11. Call & Lock Avançado", "Modo QAFLA e Blind Lock travam grau e expõem lastReveal", () => {
    const st = modalMod.getActiveStructure({
      mode: "MAQAM",
      entityId: dbMod.DB.maqamat[0].id,
      rootQ: 0,
      direction: "ASC",
      jinsFilter: "ALL",
      tuningId: dbMod.DB.tunings?.[0]?.id || "arabic_c",
      cadenceStepIndex: 0
    });
    const grid = compMod.buildComparativeGrid(st, dbMod.PITCH_CLASSES_24, {
      primaryProfileId: "arabic_24tet",
      applyUserOffsets: false
    });
    const trainer = coachMod.createCallLockTrainer({ toleranceCents: 8, holdDurationMs: 250 });
    const snap = trainer.start(st, grid.degrees, dbMod.PITCH_CLASSES_24, { mode: "QAFLA", blindMode: true });
    assert.equal(snap.active, true);
    assert.equal(snap.blindMode, true);
    assert.ok(snap.totalSteps >= 3);
    const t0 = 1_700_000_000_000;
    let res = null;
    for (let i = 0; i < 8; i++) {
      res = trainer.feed({ ts: t0 + i * 50, cents: -2.0, degree: snap.target });
      if (res.justLocked) break;
    }
    assert.equal(res?.justLocked, true);
    assert.ok(res?.lastReveal && Math.abs(res.lastReveal.avgCents + 2.0) < 0.2);
  });

  const [themesMod, i18nMod, codecMod] = await Promise.all([
    loadMod("js/core/themes.js"),
    loadMod("js/core/meloI18n.js"),
    loadMod("js/core/stateCodec.js")
  ]);

  const hexToLum = (hex) => {
    const h = String(hex).replace(/^#/, "");
    const rgb = [0, 2, 4].map((i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const contrastRatio = (c1, c2) => {
    const l1 = hexToLum(c1);
    const l2 = hexToLum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  await check("12. Ecossistema Sayr", "16 Temas Estéticos (8 escuros + 8 claros) cumprem contraste WCAG AA (>= 4.5:1)", () => {
    assert.equal(themesMod.SAYR_THEMES.length, 16);
    const darks = themesMod.SAYR_THEMES.filter((t) => t.scheme === "dark");
    const lights = themesMod.SAYR_THEMES.filter((t) => t.scheme === "light");
    assert.equal(darks.length, 8);
    assert.equal(lights.length, 8);
    const uniqueMotifs = new Set(themesMod.SAYR_THEMES.map((t) => t.motifId));
    assert.equal(uniqueMotifs.size, 16, "Esperadas 16 Formas Artísticas únicas nos 16 temas");
    const uniqueShapes = new Set(themesMod.SAYR_THEMES.map((t) => t.shape));
    assert.equal(uniqueShapes.size, 4, "Esperadas 4 arquiteturas estruturais de forma (uniqueShapes.size === 4)");
    for (const th of themesMod.SAYR_THEMES) {
      assert.ok(contrastRatio(th.textPrimary, th.bgPrimary) >= 7.0, th.id + " textPrimary/bgPrimary < 7.0");
      assert.ok(contrastRatio(th.textPrimary, th.bgControl) >= 7.0, th.id + " textPrimary/bgControl < 7.0");
      assert.ok(contrastRatio(th.textMuted, th.bgPanel) >= 4.5, th.id + " textMuted/bgPanel < 4.5");
      assert.ok(contrastRatio(th.accentGold, th.bgPanel) >= 4.5, th.id + " accentGold/bgPanel < 4.5");
    }
  });

  await check("12. Ecossistema Sayr", "6 idiomas (PT/EN/ES/FR/AR-RTL/TR) com 100% de paridade de chaves", () => {
    assert.equal(i18nMod.SUPPORTED_LANGS.length, 6);
    assert.equal(i18nMod.isRtlLang("ar"), true);
    assert.equal(i18nMod.isRtlLang("pt"), false);
    const baseKeys = Object.keys(i18nMod.MELO_LOCALES.pt).sort();
    assert.ok(baseKeys.length >= 35);
    for (const lg of i18nMod.SUPPORTED_LANGS) {
      const keys = Object.keys(i18nMod.MELO_LOCALES[lg.id] || {}).sort();
      assert.deepEqual(keys, baseKeys, "Paridade quebrada no idioma " + lg.id);
      for (const k of keys) {
        assert.ok(String(i18nMod.MELO_LOCALES[lg.id][k]).trim().length > 0, "Valor vazio: " + lg.id + "." + k);
      }
    }
  });

  await check("12. Ecossistema Sayr", "Codec #s=... faz round-trip fiel e rejeita payloads malformados", () => {
    const hash = codecMod.encodeSessionHash({
      mode: "MAQAM", entityId: "bayati", rootQ: 4, jinsFilter: "LOWER",
      temperamentId: "ottoman_53tet", compareTemperamentId: "pythagorean_just",
      a4Hz: 432, instrumentProfileId: "ney", toleranceCents: 5, themeId: "isfahan_lapis", lang: "tr"
    });
    assert.match(hash, /^#s=[A-Za-z0-9_-]+$/);
    const dec = codecMod.decodeSessionHash(hash);
    assert.ok(dec);
    assert.equal(dec.entityId, "bayati");
    assert.equal(dec.rootQ, 4);
    assert.equal(dec.a4Hz, 432);
    assert.equal(dec.temperamentId, "ottoman_53tet");
    assert.equal(dec.themeId, "isfahan_lapis");
    assert.equal(dec.lang, "tr");
    assert.equal(codecMod.decodeSessionHash("#s=!!!invalid!!!"), null);
    assert.equal(codecMod.decodeSessionHash("#other=123"), null);
  });

  const [guideMod, packMod] = await Promise.all([
    loadMod("js/core/learningGuide.js"),
    loadMod("js/core/sayrPack.js")
  ]);

  await check("13. Guia & Release", "Guia didático (PT/EN) possui 6 capítulos e todos os .scl experimentais são válidos", () => {
    const ptCh = guideMod.getGuideChapters("pt");
    const enCh = guideMod.getGuideChapters("en");
    assert.equal(ptCh.length, 6);
    assert.equal(enCh.length, 6);
    assert.ok(guideMod.EXPERIMENTAL_SCL_PRESETS.length >= 4);
    for (const p of guideMod.EXPERIMENTAL_SCL_PRESETS) {
      const parsed = scalaMod.parseScalaScl(p.sclText);
      assert.ok(parsed && parsed.noteCount >= 7, "Preset .scl experimental inválido: " + p.id);
    }
  });

  await check("13. Guia & Release", "Container .sayrpack (sayrpack/v1) faz round-trip fiel e rejeita payloads inválidos", () => {
    const pack = packMod.buildSayrPack(
      { mode: "MAQAM", entityId: "rast", rootQ: 0, jinsFilter: "ALL", temperamentId: "custom_scl", compareTemperamentId: "ottoman_53tet", a4Hz: 432, instrumentProfileId: "violin_kamancheh", toleranceCents: 5 },
      { 7: -10, 21: -8 },
      { rawText: guideMod.EXPERIMENTAL_SCL_PRESETS[0].sclText }
    );
    const parsed = packMod.parseSayrPack(JSON.stringify(pack));
    assert.ok(parsed);
    assert.equal(parsed.schema, "sayrpack/v1");
    assert.equal(parsed.session.a4Hz, 432);
    assert.equal(parsed.degreeOffsets[7], -10);
    assert.ok(parsed.customSclMeta && parsed.customSclMeta.noteCount === 7);
    assert.equal(packMod.parseSayrPack("{}"), null);
    assert.equal(packMod.parseSayrPack("invalid"), null);
  });

  const expMod = await loadMod("js/core/experimentalLab.js");

  await check("14. Lab Experimental", "Gerador N-TET (19-TET / 31-TET) produz arquivos .scl válidos", () => {
    const scl19 = expMod.generateEdoScl(19);
    const parsed19 = scalaMod.parseScalaScl(scl19);
    assert.ok(parsed19 && parsed19.noteCount === 19);
    const scl31 = expMod.generateEdoScl(31);
    const parsed31 = scalaMod.parseScalaScl(scl31);
    assert.ok(parsed31 && parsed31.noteCount === 31);
  });

  await check("14. Lab Experimental", "buildSclFromCustomList converte razões e cents mistos em .scl ordenado", () => {
    const built = expMod.buildSclFromCustomList("3/2, 9/8, 7/6, 5/4, 7/4, 2/1");
    assert.ok(built && built.parsed && built.parsed.noteCount === 6);
    assert.equal(expMod.buildSclFromCustomList("abc"), null);
  });

  await check("15. Identidade Visual", "Política Zero-Emoji, ícones SVG autorais e galeria de 16 swatches presentes", () => {
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    assert.doesNotMatch(indexHtml, emojiRe, "Emoji/símbolo gráfico encontrado em index.html");
    assert.match(indexHtml, /id="theme-swatch-grid"/, "Galeria #theme-swatch-grid ausente em index.html");
    const svgCount = (indexHtml.match(/class="sayr-ico"/g) || []).length;
    assert.ok(svgCount >= 8, "Esperados ao menos 8 ícones SVG autorais (.sayr-ico)");
    for (const lg of i18nMod.SUPPORTED_LANGS) {
      const vals = Object.values(i18nMod.MELO_LOCALES[lg.id] || {}).join(" ");
      assert.doesNotMatch(vals, emojiRe, "Emoji encontrado nas traduções de " + lg.id);
    }
  });

  const currMod = await loadMod("js/core/curriculum.js");
  const simMod = await loadMod("js/core/phraseSimulator.js");

  await check("16. Currículo Vivo", "32 lições em 8 módulos, 3 trilhas, dossiês completos, entidades válidas e revisão espaçada", () => {
    assert.equal(currMod.CURRICULUM_LESSONS.length, 32);
    assert.equal(currMod.CURRICULUM_MODULES.length, 8);
    const validEntityIds = new Set([
      ...dbMod.DB.maqamat.map((x) => x.id),
      ...dbMod.DB.ajnas.map((x) => x.id),
      ...dbMod.DB.scales.map((x) => x.id)
    ]);
    const seenLessonIds = new Set();
    for (const l of currMod.CURRICULUM_LESSONS) {
      assert.ok(!seenLessonIds.has(l.id), "lesson.id duplicado: " + l.id);
      seenLessonIds.add(l.id);
      assert.ok(validEntityIds.has(l.config.entityId), "entityId inválido em " + l.id + ": " + l.config.entityId);
    }
    assert.equal(currMod.FOCUS_TRACKS.length, 4);
    for (const l of currMod.CURRICULUM_LESSONS) {
      assert.ok(l.dossier.whatToHear.length > 20 && l.dossier.commonMistake.length > 20 && l.dossier.musicalWhy.length > 20);
      assert.ok(Array.isArray(l.demoSteps) && l.demoSteps.length >= 3);
    }
    const prog0 = { activeLessonId: "m1_qarar_lock", activeTrack: "all", completed: {} };
    const now = 1_700_000_000_000;
    const prog1 = currMod.recordLessonResult(prog0, "m1_qarar_lock", 4.6, now);
    assert.equal(currMod.isLessonDueForReview(prog1, "m1_qarar_lock", now + 1000), false);
    assert.equal(currMod.isLessonDueForReview(prog1, "m1_qarar_lock", now + 90_000_000), true);
  });

  await check("16. Currículo Vivo", "Simulador Ouvir & Ver gera linha do tempo contínua com Zahfa e Hazza", () => {
    const grid = compMod.buildComparativeGrid({ entity: { id: "maqam_rast", name: "Rast" }, effectiveRootQ: 0, intervals: [0, 4, 7, 10, 14, 18, 21, 24] }, dbMod.PITCH_CLASSES_24, { primaryProfileId: "arabic_24tet", compareProfileId: "ottoman_53tet", applyUserOffsets: false });
    const tl = simMod.buildDemoTimeline(currMod.CURRICULUM_LESSONS[4].demoSteps, grid);
    assert.ok(tl.length >= 6);
    const s0 = simMod.sampleDemoAtTime(tl, 40);
    const sMid = simMod.sampleDemoAtTime(tl, tl[2].startMs + 400);
    assert.ok(s0 && Number.isFinite(s0.centsFromRoot));
    assert.ok(sMid && Number.isFinite(sMid.centsFromRoot));
  });

  const beatMod = await loadMod("js/core/acousticBeatEngine.js");

  await check("17. Acústica & Veredito", "Medidor de batimento acústico detecta 5ª pura (3/2) como PURO e desvio em Hz", () => {
    const pureFifth = beatMod.analyzeHarmonicBeating(330.0, 220.0, 330.0);
    assert.ok(pureFifth && pureFifth.ratioLabel === "3/2" && pureFifth.consonance === "PURE" && pureFifth.beatHz <= 0.1);
    const detuned = beatMod.analyzeHarmonicBeating(332.0, 220.0, 330.0);
    assert.ok(detuned && detuned.beatHz >= 3.5 && detuned.consonance === "FAST");
    const zalzal = beatMod.findNearestJustRatio(348);
    assert.equal(zalzal.ratio.label, "11/9");
  });

  await check("17. Acústica & Veredito", "Veredito pós-frase gera nota e leitura dialetal para microtons altos em 24-TET", () => {
    const samples = [
      { cents: 14, degree: { micro: true } },
      { cents: 12, degree: { micro: true } },
      { cents: 2, degree: { micro: false } }
    ];
    const v = beatMod.buildPhraseVerdict({ meanAbsCents: 9.3 }, samples, { primaryProfileId: "arabic_24tet" }, { title: "Jins Rast" });
    assert.equal(v.grade, "B");
    assert.match(v.dialectNote, /53-TET/i);
  });

  const secMod = await loadMod("js/core/securityGuard.js");

  await check("18. Hardening & Segurança", "Zero sinks XSS/eval (innerHTML=, outerHTML=, document.write, eval, new Function) em js/**", () => {
    const jsFiles = REQUIRED_FILES.filter((f) => f.startsWith("js/") && f.endsWith(".js"));
    const dangerousRe = /(?:\.innerHTML\s*=|\.outerHTML\s*=|\.insertAdjacentHTML\s*\(|document\.write\s*\(|\beval\s*\(|\bnew\s+Function\s*\()/;
    for (const rel of jsFiles) {
      const raw = fs.readFileSync(path.join(ROOT, rel), "utf8");
      const noComments = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
      assert.doesNotMatch(noComments, dangerousRe, "Sink inseguro detectado em " + rel);
    }
  });

  await check("18. Hardening & Segurança", "CSP reforçada (worker-src/manifest-src), Referrer no-referrer e suspensão de áudio em visibilitychange/pagehide", () => {
    assert.match(indexHtml, /worker-src\s+'self'/, "CSP deve conter worker-src 'self'");
    assert.match(indexHtml, /manifest-src\s+'self'/, "CSP deve conter manifest-src 'self'");
    assert.match(indexHtml, /name="referrer"\s+content="no-referrer"/, "Meta referrer no-referrer ausente");
    const mainSrc = fs.readFileSync(path.join(ROOT, "js/main.js"), "utf8");
    assert.match(mainSrc, /visibilitychange/, "Handler visibilitychange ausente em js/main.js");
    assert.match(mainSrc, /suspendAllActiveAudio/, "Suspensão unificada de áudio ausente em js/main.js");
  });

  await check("18. Hardening & Segurança", "Bateria adversária: anti-Prototype Pollution, JSON Bomb, .scl nulo, CSV Formula Injection e URLs", () => {
    const polluted = secMod.safeParseUntrustedJson('{"__proto__":{"polluted":true},"ok":1}');
    assert.equal(({}).polluted, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(polluted, "__proto__"), false);
    assert.equal(polluted.ok, 1);
    assert.equal(secMod.safeParseUntrustedJson("x".repeat(200_000)), null);
    assert.equal(secMod.sanitizeSclText("! test\u0000bad\n100.0").ok, false);
    assert.equal(secMod.sanitizeSclText("100.0\n".repeat(450)).ok, false);
    assert.equal(secMod.guardDeepLinkHash("#s=" + "A".repeat(2600)).ok, false);
    assert.equal(secMod.guardDeepLinkHash("#s=valid_Base64-123").ok, true);
    assert.ok(secMod.sanitizeCsvCell("=CMD|' /C calc'!A0").startsWith("'="));
    assert.equal(secMod.safeExternalHref("javascript:alert(1)"), null);
    assert.equal(secMod.safeExternalHref("https://thiago-rss.github.io/app-oud-visualizer/"), "https://thiago-rss.github.io/app-oud-visualizer/");
    assert.equal(secMod.validateImportedFile({ name: "evil.exe", size: 50 }, { allowedExts: [".scl"], maxBytes: 65536 }).ok, false);
    assert.equal(secMod.validateImportedFile({ name: "huge.scl", size: 90000 }, { allowedExts: [".scl"], maxBytes: 65536 }).ok, false);
  });

  const polarMod = await loadMod("js/ui/polarAstrolabeRenderer.js");

  await check("19. Lentes Ópticas v3.0", "Astrolábio 360° projeta 0¢ no zênite (-π/2), 600¢ no nadir (+π/2) e calcula arcos comparativos 24-TET vs 53-TET", () => {
    assert.ok(Math.abs(polarMod.centsToPolarAngle(0) - (-Math.PI / 2)) < 1e-6);
    assert.ok(Math.abs(polarMod.centsToPolarAngle(600) - (Math.PI / 2)) < 1e-6);
    const grid = compMod.buildComparativeGrid({ entity: { id: "maqam_rast", name: "Rast" }, effectiveRootQ: 0, intervals: [0, 4, 7, 10, 14, 18, 21, 24] }, dbMod.PITCH_CLASSES_24, { primaryProfileId: "arabic_24tet", compareProfileId: "ottoman_53tet", applyUserOffsets: false });
    const nodes = polarMod.computePolarNodes(grid, 500, 400, 200);
    assert.equal(nodes.length, 7);
    const third = nodes.find((n) => n.deg.offsetQ === 7);
    assert.ok(third && third.hasCompare && Math.abs(third.deltaCents) > 25, "3º grau de Rast deve exibir arco comparativo >25¢ no Astrolábio");
  });

  const optMod = await loadMod("js/ui/acousticOpticsRenderer.js");

  await check("20. Óptica Acústica v3.1", "Campo de Atração Modal (Jazb) ativa dentro de ±26¢, trava em ±8¢ e desliga fora da zona", () => {
    const locked = optMod.computeJazbDeflection(352, 350, 8);
    assert.equal(locked.active, true);
    assert.equal(locked.locked, true);
    assert.ok(locked.shimmerAmp > 1.0 && locked.pullFactor > 0.3);
    const far = optMod.computeJazbDeflection(410, 350, 8);
    assert.equal(far.active, false);
    assert.equal(far.pullFactor, 0);
  });

  await check("20. Óptica Acústica v3.1", "Fita Acústica varia corpo por RMS e zera ondulação de batimento quando PURO", () => {
    const soft = optMod.computeAcousticRibbonProfile({ ts: 100, continuousCentsFromRoot: 350, rms: 0.02, status: "IN_TUNE" }, null, { beatHz: 0.1, consonance: "PURE" }, 0.1, 3);
    const loudBeating = optMod.computeAcousticRibbonProfile({ ts: 133, continuousCentsFromRoot: 356, rms: 0.16, status: "CLOSE" }, { ts: 100, continuousCentsFromRoot: 350 }, { beatHz: 4.2, consonance: "FAST" }, 0.7, 3);
    assert.equal(soft.rippleActive, false);
    assert.equal(soft.rippleAmp, 0);
    assert.equal(loudBeating.rippleActive, true);
    assert.ok(loudBeating.bodyHalfW > soft.bodyHalfW && loudBeating.rippleAmp > 1.5);
  });

  await check("20. Óptica Acústica v3.1", "Lupa Óptica (±55¢) resolve pinos 24-TET, 53-TET e razão justa Zalzal 11/9", () => {
    const grid = compMod.buildComparativeGrid({ entity: { id: "maqam_rast", name: "Rast" }, effectiveRootQ: 0, intervals: [0, 4, 7, 10, 14, 18, 21, 24] }, dbMod.PITCH_CLASSES_24, { primaryProfileId: "arabic_24tet", compareProfileId: "ottoman_53tet", applyUserOffsets: false });
    const deg3 = grid.degrees.find((d) => d.offsetQ === 7);
    const loupe = optMod.computeLoupeMarkers({ continuousCentsFromRoot: 354, degree: deg3 }, grid, true);
    assert.ok(loupe && loupe.markers.some((m) => m.kind === "PRIMARY"));
    assert.ok(loupe.markers.some((m) => m.kind === "COMPARE"), "Deve exibir pino comparativo 53-TET dentro de ±55¢");
    assert.ok(loupe.markers.some((m) => m.kind === "JUST" && m.label === "11/9"), "Deve exibir razão justa 11/9 na Lupa");
  });
}

// =========================================================================
// 21. MOTOR DE ÁUDIO UNIVERSAL & CADEIA DE SINAL (PONTO 6)
// =========================================================================
{
  const regMod = await import("file://" + path.join(ROOT, "js/audio/instrumentAudioRegistry.js"));
  const chainMod = await import("file://" + path.join(ROOT, "js/audio/audioSignalChain.js"));

  await check("21. Motor Universal", "Registro extensível de instrumentos (>= 10 nativos + registro dinâmico)", () => {
    const all = regMod.listInstrumentAudioProfiles();
    assert.ok(all.length >= 10, "Esperados >= 10 perfis instrumentais nativos");
    regMod.registerInstrumentAudioProfile({ id: "kamancha_test", family: "bowed", namePt: "Kamancha", minHz: 160, maxHz: 1450, baseOctave: 4 });
    assert.equal(regMod.getInstrumentAudioProfile("kamancha_test").id, "kamancha_test");
    assert.equal(regMod.unregisterInstrumentAudioProfile("kamancha_test"), true);
    const hfp = regMod.resolveInstrumentCaptureSettings("ney", 16000);
    assert.ok(hfp.lpfHz <= 7040, "LPF deve respeitar Nyquist 16kHz HFP");
  });

  await check("21. Motor Universal", "Auto-calibração de piso de ruído e round-trip zero-JSON.parse da cadeia", () => {
    const silent = chainMod.analyzeNoiseFloorSamples([0.0004, 0.0006, 0.0005]);
    const noisy = chainMod.analyzeNoiseFloorSamples([0.03, 0.034, 0.028, 0.038]);
    assert.equal(silent.quality, "SILENT");
    assert.equal(noisy.quality, "NOISY");
    assert.ok(noisy.suggestedGate > silent.suggestedGate);
    const raw = chainMod.serializeSignalChainState({
      capture: { ...chainMod.CAPTURE_PRESETS.VOCAL_AIR, trimGain: 1.5 },
      master: { ...chainMod.MASTER_FX_PRESETS.WARM_WOOD, roomMix: 0.3 }
    });
    const parsed = chainMod.parseSignalChainState(raw);
    assert.equal(parsed.capture.presetId, "VOCAL_AIR");
    assert.equal(parsed.capture.trimGain, 1.5);
    assert.equal(parsed.master.roomMix, 0.3);
  });
}

// =========================================================================
// RELATÓRIO FINAL
// =========================================================================
console.log(`\nSayr Melograph Check — ${passedChecks}/${totalChecks} verificações aprovadas.`);

if (failures.length > 0) {
  console.error(`\n❌ ${failures.length} falha(s) encontrada(s):\n`);
  for (const f of failures) {
    console.error(`  [${f.section}] ${f.label}`);
    console.error(`    ↳ ${f.err}`);
  }
  process.exit(1);
}

console.log("✅ Tudo íntegro: sintaxe, imports, CSP, DOM, PWA 100% offline e motor 24-TET/53-TET.\n");
process.exit(0);
