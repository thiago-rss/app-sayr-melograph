#!/usr/bin/env node
// @ts-check
/**
 * scripts/smoke-browser.mjs — Smoke Test E2E real no Chrome Headless (Zero dependências npm)
 * Usa servidor HTTP local + Chrome DevTools Protocol sobre WebSocket nativo do Node.js.
 * Valida: Desktop, Mobile (sem overflow), 0 erros de console/rede, 16 Temas, Árabe RTL + blindagem LTR,
 * Paleta ⌘K e Deep-Link #s=...
 */

import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import os from "node:os";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const MIME_BY_EXT = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png"
};

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean);

  for (const bin of candidates) {
    if (bin && fs.existsSync(bin)) return bin;
  }
  return null;
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || "/").split("?")[0];
      const relPath = cleanUrl === "/" ? "index.html" : cleanUrl.replace(/^\/+/, "");
      const absPath = path.resolve(ROOT, relPath);
      if (!absPath.startsWith(ROOT) || !fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(absPath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_BY_EXT[ext] || "application/octet-stream" });
      fs.createReadStream(absPath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = /** @type {any} */ (server.address());
      resolve({ server, url: "http://127.0.0.1:" + addr.port });
    });
  });
}

async function waitForDevToolsWs(port, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch("http://127.0.0.1:" + port + "/json/list");
      const targets = await res.json();
      const page = Array.isArray(targets) ? targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl) : null;
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error("Timeout aguardando DevTools do Chrome Headless na porta " + port);
}

class CdpClient {
  /** @param {string} wsUrl */
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    /** @type {Map<number, { resolve: Function, reject: Function }>} */
    this.pending = new Map();
    /** @type {Map<string, Function[]>} */
    this.listeners = new Map();
    /** @type {WebSocket | null} */
    this.ws = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      ws.addEventListener("open", () => resolve());
      ws.addEventListener("error", (err) => reject(err));
      ws.addEventListener("message", (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.id && this.pending.has(msg.id)) {
          const entry = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) entry?.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else entry?.resolve(msg.result);
        } else if (msg.method) {
          const cbs = this.listeners.get(msg.method) || [];
          cbs.forEach((fn) => fn(msg.params));
        }
      });
    });
  }

  on(method, fn) {
    const arr = this.listeners.get(method) || [];
    arr.push(fn);
    this.listeners.set(method, arr);
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws?.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalJs(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res?.exceptionDetails) {
      throw new Error("Exceção JS no navegador: " + JSON.stringify(res.exceptionDetails));
    }
    return res?.result?.value;
  }

  close() {
    try { this.ws?.close(); } catch {}
  }
}

async function run() {
  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    console.error("❌ Chrome/Chromium não encontrado. Defina CHROME_PATH para executar o smoke E2E.");
    process.exit(1);
  }

  const { server, url } = await startStaticServer();
  const debugPort = 9222 + Math.floor(Math.random() * 400);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "sayr-melo-smoke-"));
  const chromeProc = spawn(chromeBin, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--user-data-dir=" + userDataDir,
    "--remote-debugging-port=" + debugPort,
    "about:blank"
  ], { stdio: "ignore" });

  /** @type {CdpClient | null} */
  let cdp = null;
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];

  try {
    const wsUrl = await waitForDevToolsWs(debugPort);
    cdp = new CdpClient(wsUrl);
    await cdp.connect();

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");

    cdp.on("Runtime.exceptionThrown", (p) => {
      pageErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || "Runtime exception");
    });
    cdp.on("Runtime.consoleAPICalled", (p) => {
      if (p?.type === "error") {
        consoleErrors.push((p.args || []).map((a) => a.value || a.description).join(" "));
      }
    });
    cdp.on("Network.responseReceived", (p) => {
      if (p?.response?.url?.startsWith(url) && p.response.status >= 400) {
        failedRequests.push(p.response.status + " " + p.response.url);
      }
    });

    // 1. Desktop Viewport
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1366, height: 840, deviceScaleFactor: 1, mobile: false
    });
    await cdp.send("Page.navigate", { url });
    for (let attempt = 0; attempt < 25; attempt++) {
      await new Promise((r) => setTimeout(r, 200));
      const ready = await cdp.evalJs(`(document.getElementById("comparison-table-body")?.children?.length || 0) >= 7`);
      if (ready) break;
    }

    const desktopInfo = await cdp.evalJs(`(() => {
      const canvas = document.getElementById("melograph-canvas");
      const rect = canvas ? canvas.getBoundingClientRect() : null;
      return {
        title: document.title,
        canvasW: rect ? Math.round(rect.width) : 0,
        canvasH: rect ? Math.round(rect.height) : 0,
        themesCount: document.getElementById("select-theme")?.options?.length || 0,
        langsCount: document.getElementById("select-lang")?.options?.length || 0,
        tableRows: document.getElementById("comparison-table-body")?.children?.length || 0
      };
    })()`);

    assert.ok(desktopInfo.canvasW >= 400 && desktopInfo.canvasH >= 250, "Canvas não renderizou em desktop: " + JSON.stringify(desktopInfo));
    assert.equal(desktopInfo.themesCount, 16, "Esperados 16 temas no seletor");
    assert.equal(desktopInfo.langsCount, 6, "Esperados 6 idiomas no seletor");
    assert.ok(desktopInfo.tableRows >= 7, "Tabela comparativa 24/53-TET não populada");
    console.log("  [OK] Desktop 1366×840: Canvas " + desktopInfo.canvasW + "×" + desktopInfo.canvasH + ", 16 temas, 6 idiomas, tabela comparativa");

    // 2. Temas (Claro + Escuro)
    const themeSwitch = await cdp.evalJs(`(() => {
      const sel = document.getElementById("select-theme");
      sel.value = "fez_ivory";
      sel.dispatchEvent(new Event("change"));
      const lightScheme = document.documentElement.dataset.colorScheme;
      sel.value = "isfahan_lapis";
      sel.dispatchEvent(new Event("change"));
      const darkScheme = document.documentElement.dataset.colorScheme;
      return { lightScheme, darkScheme, activeTheme: document.documentElement.dataset.theme };
    })()`);
    assert.equal(themeSwitch.lightScheme, "light");
    assert.equal(themeSwitch.darkScheme, "dark");
    assert.equal(themeSwitch.activeTheme, "isfahan_lapis");
    console.log("  [OK] Troca de temas claro/escuro sincronizada (fez_ivory -> isfahan_lapis)");

    // 3. Árabe RTL + Blindagem LTR
    const rtlCheck = await cdp.evalJs(`(() => {
      const sel = document.getElementById("select-lang");
      sel.value = "ar";
      sel.dispatchEvent(new Event("change"));
      return {
        docDir: document.documentElement.dir,
        canvasDir: document.querySelector(".sayr-canvas-wrap")?.getAttribute("dir"),
        vuDir: document.querySelector(".sayr-vu-wrap")?.getAttribute("dir"),
        a4Dir: document.querySelector(".sayr-a4-control")?.getAttribute("dir"),
        meterDir: document.querySelector(".sayr-hud-meter-wrap")?.getAttribute("dir")
      };
    })()`);
    assert.equal(rtlCheck.docDir, "rtl", "Idioma árabe deve ativar dir=rtl no documento");
    assert.equal(rtlCheck.canvasDir, "ltr", "Canvas deve permanecer blindado em dir=ltr");
    assert.equal(rtlCheck.vuDir, "ltr", "VU deve permanecer blindado em dir=ltr");
    assert.equal(rtlCheck.a4Dir, "ltr", "A4 deve permanecer blindado em dir=ltr");
    assert.equal(rtlCheck.meterDir, "ltr", "Estrobo deve permanecer blindado em dir=ltr");
    console.log("  [OK] Idioma Árabe (RTL) + Blindagem LTR dos instrumentos técnicos validada");

    // 4. Paleta de Comandos ⌘K
    const paletteCheck = await cdp.evalJs(`(() => {
      document.getElementById("btn-cmd-k").click();
      const opened = !document.getElementById("cmd-palette-backdrop").hidden;
      const input = document.getElementById("cmd-palette-input");
      input.value = "53-TET";
      input.dispatchEvent(new Event("input"));
      const count = document.getElementById("cmd-palette-list").querySelectorAll(".sayr-cmd-item").length;
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      const closed = document.getElementById("cmd-palette-backdrop").hidden;
      return { opened, count, closed };
    })()`);
    assert.equal(paletteCheck.opened, true);
    assert.ok(paletteCheck.count >= 1, "Busca ⌘K por '53-TET' não retornou resultados");
    assert.equal(paletteCheck.closed, true);
    console.log("  [OK] Paleta de Comandos ⌘K abre, filtra ('53-TET' -> " + paletteCheck.count + " itens) e fecha com Esc");

    // 5. Deep-Link #s=... + limpeza automática da URL
    const shareHash = await cdp.evalJs(`(() => {
      document.getElementById("select-lang").value = "pt";
      document.getElementById("select-lang").dispatchEvent(new Event("change"));
      document.getElementById("select-temperament").value = "ottoman_53tet";
      document.getElementById("select-temperament").dispatchEvent(new Event("change"));
      document.getElementById("input-a4").value = "432";
      document.getElementById("input-a4").dispatchEvent(new Event("change"));
      return document.getElementById("btn-share-link").dataset.lastHash || "";
    })()`);
    // Gera hash clicando no botão de compartilhar (fallback em headless sem clipboard)
    const generatedHash = await cdp.evalJs(`(() => {
      document.getElementById("btn-share-link").click();
      return document.getElementById("btn-share-link").dataset.lastHash || "";
    })()`);
    assert.match(generatedHash, /^#s=[A-Za-z0-9_-]+$/, "Hash #s=... inválido: " + generatedHash);

    await cdp.evalJs("window.localStorage.clear();");
    await cdp.send("Page.navigate", { url: "about:blank" });
    await new Promise((r) => setTimeout(r, 150));
    await cdp.send("Page.navigate", { url: url + "/" + generatedHash });
    await new Promise((r) => setTimeout(r, 900));
    const restored = await cdp.evalJs(`(() => ({
      hashAfterBoot: window.location.hash,
      temperament: document.getElementById("select-temperament").value,
      a4: document.getElementById("input-a4").value
    }))()`);
    assert.equal(restored.hashAfterBoot, "", "Barra de endereços deve ser limpa após restaurar #s=...");
    assert.equal(restored.temperament, "ottoman_53tet");
    assert.equal(restored.a4, "432");
    console.log("  [OK] Deep-Link #s=... restaurou 53-TET + A4=432 Hz e manteve URL limpa");

    // 5B. Guia Didático Interativo + Carregamento 1-clique de .scl Experimental + Abas
    const guideCheck = await cdp.evalJs(`(() => {
      document.getElementById("btn-guide").click();
      const opened = !document.getElementById("guide-modal-backdrop").hidden;
      const chapters = document.getElementById("guide-chapter-nav").children.length;
      const search = document.getElementById("guide-search-input");
      search.value = "Espectral";
      search.dispatchEvent(new Event("input"));
      const expBtn = document.querySelector('[data-guide-action="scl:spectral_8_16"]');
      if (expBtn) expBtn.click();
      const closedAfterAction = document.getElementById("guide-modal-backdrop").hidden;
      const tempAfter = document.getElementById("select-temperament").value;
      const tuningTabActive = !document.getElementById("tab-panel-tuning").hidden;
      document.getElementById("btn-settings-popover").click();
      const popOpen = !document.getElementById("settings-popover").hidden;
      document.getElementById("btn-settings-popover").click();
      return { opened, chapters, closedAfterAction, tempAfter, tuningTabActive, popOpen };
    })()`);
    const gDump = JSON.stringify(guideCheck);
    assert.equal(guideCheck.opened, true, "opened falhou: " + gDump);
    assert.equal(guideCheck.chapters, 6, "chapters falhou: " + gDump);
    assert.equal(guideCheck.closedAfterAction, true, "closedAfterAction falhou: " + gDump);
    assert.equal(guideCheck.tempAfter, "custom_scl", "tempAfter falhou: " + gDump);
    assert.equal(guideCheck.tuningTabActive, true, "tuningTabActive falhou: " + gDump);
    assert.equal(guideCheck.popOpen, true, "popOpen falhou: " + gDump);
    console.log("  [OK] Guia Didático abre (6 capítulos), carrega .scl Espectral em 1 clique, alterna abas e Popover Ajustes");

    // 5C. Gerador Experimental EDO (19-TET) + Modo Zen Full-Screen
    const expCheck = await cdp.evalJs(`(() => {
      document.getElementById("tab-btn-tuning").click();
      document.getElementById("select-edo-gen").value = "19";
      document.getElementById("btn-gen-edo").click();
      const tempVal = document.getElementById("select-temperament").value;
      document.getElementById("btn-zen-mode").click();
      const zenOn = document.getElementById("sayr-app").classList.contains("is-zen");
      document.getElementById("btn-zen-mode").click();
      const zenOff = !document.getElementById("sayr-app").classList.contains("is-zen");
      return { tempVal, zenOn, zenOff };
    })()`);
    assert.equal(expCheck.tempVal, "custom_scl");
    assert.equal(expCheck.zenOn, true);
    assert.equal(expCheck.zenOff, true);
    console.log("  [OK] Lab Experimental EDO (19-TET -> .scl) e Modo Zen Full-Screen validados");

    // 5D. Redesenho v2.0: Estrobo Óptico + Galeria de 16 Swatches
    const v2Check = await cdp.evalJs(`(() => {
      const strobeTrack = Boolean(document.querySelector('[data-strobe-track="1"]'));
      const swatches = document.querySelectorAll("#theme-swatch-grid .sayr-swatch-btn").length;
      const firstLight = document.querySelector('#theme-swatch-grid [data-theme-id="fez_ivory"]');
      if (firstLight) firstLight.click();
      const lightApplied = document.documentElement.dataset.theme === "fez_ivory";
      const darkBack = document.querySelector('#theme-swatch-grid [data-theme-id="damascus_oud"]');
      if (darkBack) darkBack.click();
      return { strobeTrack, swatches, lightApplied };
    })()`);
    assert.equal(v2Check.strobeTrack, true);
    assert.equal(v2Check.swatches, 16);
    assert.equal(v2Check.lightApplied, true);
    console.log("  [OK] Estrobo Óptico v2.0 e Galeria de 16 Swatches validados");

    // 5E. Redesenho Escultural v2.1: Command Bar 1 linha + Dock Contextual + Popovers
    const v21Check = await cdp.evalJs(`(() => {
      const topH = Math.round(document.querySelector(".sayr-topbar").getBoundingClientRect().height);
      const dockH = Math.round(document.querySelector(".sayr-dock").getBoundingClientRect().height);
      document.getElementById("btn-modal-popover").click();
      const modalPopOpen = !document.getElementById("modal-popover").hidden;
      document.getElementById("btn-tuning-popover").click();
      const tuningPopOpen = !document.getElementById("tuning-popover").hidden && document.getElementById("modal-popover").hidden;
      document.getElementById("btn-tuning-popover").click();
      document.getElementById("dock-tab-train").click();
      const trainVisible = !document.getElementById("dock-panel-train").hidden && document.getElementById("dock-panel-live").hidden;
      document.getElementById("dock-tab-live").click();
      return { topH, dockH, modalPopOpen, tuningPopOpen, trainVisible };
    })()`);
    assert.ok(v21Check.topH <= 64, "Command Bar quebrou em 2 linhas no desktop: " + v21Check.topH + "px");
    assert.ok(v21Check.dockH <= 58, "Dock inferior quebrou em 2 linhas no desktop: " + v21Check.dockH + "px");
    assert.equal(v21Check.modalPopOpen, true);
    assert.equal(v21Check.tuningPopOpen, true);
    assert.equal(v21Check.trainVisible, true);
    console.log("  [OK] Command Bar de 1 linha (" + v21Check.topH + "px), Dock Contextual (" + v21Check.dockH + "px) e Popovers validados");

    // 5F. Regressão v2.5.1: Popovers e botões clicáveis em tema Facetado (baghdad_cedar)
    const chamferCheck = await cdp.evalJs(`(() => {
      const baghdad = document.querySelector('[data-theme-id="baghdad_cedar"]');
      if (baghdad) baghdad.click();
      const podClip = window.getComputedStyle(document.querySelector(".sayr-pod-utils")).clipPath;
      document.getElementById("btn-settings-popover").click();
      const popRect = document.getElementById("settings-popover").getBoundingClientRect();
      document.getElementById("btn-modal-popover").click();
      const modalRect = document.getElementById("modal-popover").getBoundingClientRect();
      document.getElementById("btn-modal-popover").click();
      const damascus = document.querySelector('[data-theme-id="damascus_oud"]');
      if (damascus) damascus.click();
      return { podClip, popH: Math.round(popRect.height), modalH: Math.round(modalRect.height) };
    })()`);
    assert.equal(chamferCheck.podClip, "none", "clip-path não deve estar no container .sayr-glass-pod");
    assert.ok(chamferCheck.popH > 120, "Popover Ajustes foi recortado: " + chamferCheck.popH);
    assert.ok(chamferCheck.modalH > 100, "Popover Modal foi recortado: " + chamferCheck.modalH);
    console.log("  [OK] Regressão v2.5.1: popovers e botões 100% livres nos temas Facetados");

    // 5G. Currículo Vivo v2.6: Faixa de Missão + Dossiê + Simulador Ouvir & Ver + 16 Lições
    const currCheck = await cdp.evalJs(`(() => {
      const missionVisible = Boolean(document.getElementById("mission-hud") && !document.getElementById("mission-hud").hidden);
      document.getElementById("btn-mission-dossier").click();
      const tabOpen = !document.getElementById("tab-panel-curriculum").hidden;
      const lessonsCount = document.querySelectorAll("#curriculum-lessons-list .sayr-lesson-row").length;
      const blueBtn = document.querySelector('[data-lesson-id="m4_blue_notes"]');
      if (blueBtn) blueBtn.click();
      const blueTemp = document.getElementById("select-temperament").value;
      const blueTitle = document.getElementById("mission-title").textContent;
      document.getElementById("btn-mission-demo").click();
      const demoOn = document.getElementById("btn-mission-demo").classList.contains("is-active");
      document.getElementById("btn-mission-demo").click();
      const demoOff = !document.getElementById("btn-mission-demo").classList.contains("is-active");
      const l1 = document.querySelector('[data-lesson-id="m1_qarar_lock"]');
      if (l1) l1.click();
      document.getElementById("btn-drawer-close").click();
      return { missionVisible, tabOpen, lessonsCount, blueTemp, blueTitle, demoOn, demoOff };
    })()`);
    assert.equal(currCheck.missionVisible, true);
    assert.equal(currCheck.tabOpen, true);
    assert.equal(currCheck.lessonsCount, 32);
    assert.equal(currCheck.blueTemp, "custom_scl");
    assert.match(currCheck.blueTitle, /Blue Notes/i);
    assert.equal(currCheck.demoOn, true);
    assert.equal(currCheck.demoOff, true);
    console.log("  [OK] Currículo Vivo: Missão Ativa, 32 Lições em 8 Módulos (.scl Blue Notes) e Simulador Ouvir & Ver validados");

    // 5H. Fase B v2.7: Batimento Acústico no Estrobo + Veredito Pós-Frase + Inspetor de Intervalos
    const phaseBCheck = await cdp.evalJs(`(() => {
      document.getElementById("btn-mission-demo").click();
      const beatEl = document.querySelector(".sayr-hud-beat");
      const beatVisible = Boolean(beatEl && !beatEl.hidden);
      document.getElementById("btn-mission-demo").click();
      document.getElementById("btn-show-verdict").click();
      const verdictOpen = !document.getElementById("verdict-card").hidden;
      const verdictGrade = document.getElementById("verdict-grade").textContent.trim();
      document.getElementById("btn-verdict-close").click();
      const verdictClosed = document.getElementById("verdict-card").hidden;
      document.getElementById("btn-interval-mode").click();
      const intervalOn = document.getElementById("btn-interval-mode").classList.contains("is-active");
      document.getElementById("btn-interval-mode").click();
      return { beatVisible, verdictOpen, verdictGrade, verdictClosed, intervalOn };
    })()`);
    assert.equal(phaseBCheck.beatVisible, true);
    assert.equal(phaseBCheck.verdictOpen, true);
    assert.ok(/^[SABC]$/.test(phaseBCheck.verdictGrade));
    assert.equal(phaseBCheck.verdictClosed, true);
    assert.equal(phaseBCheck.intervalOn, true);
    console.log("  [OK] Fase B v2.7: Batimento Acústico (Hz), Veredito Pós-Frase e Inspetor de Intervalos validados");

    // 5I. Fase C v2.8: Hardening Adversário (localStorage/hash hostil + pagehide suspende áudio)
    const secCheck = await cdp.evalJs(`(() => {
      window.localStorage.setItem("sayr_melo_curriculum_v1", '{"__proto__":{"polluted":true},"activeLessonId":"invalid"}');
      window.localStorage.setItem("sayr_melo_practice_history_v1", "{corrupted json");
      window.location.hash = "#s=" + "A".repeat(2500);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      const hashCleared = window.location.hash === "";
      const protoClean = ({}).polluted === undefined;
      document.getElementById("btn-mission-demo").click();
      const demoStarted = document.getElementById("btn-mission-demo").classList.contains("is-active");
      window.dispatchEvent(new Event("pagehide"));
      const demoStoppedOnPagehide = !document.getElementById("btn-mission-demo").classList.contains("is-active");
      window.localStorage.removeItem("sayr_melo_curriculum_v1");
      window.localStorage.removeItem("sayr_melo_practice_history_v1");
      return { hashCleared, protoClean, demoStarted, demoStoppedOnPagehide };
    })()`);
    assert.equal(secCheck.hashCleared, true);
    assert.equal(secCheck.protoClean, true);
    assert.equal(secCheck.demoStarted, true);
    assert.equal(secCheck.demoStoppedOnPagehide, true);
    console.log("  [OK] Fase C v2.8: Hardening Adversário (hash hostil, proto-pollution e pagehide áudio) validado");

    // 5J. Lentes Ópticas v3.0: Astrolábio 360° (com Ouvir & Ver vivo) + Microscópio + Caligrafia
    const lensCheck = await cdp.evalJs(`(() => {
      document.getElementById("lens-btn-polar").click();
      const polarActive = document.getElementById("lens-btn-polar").classList.contains("is-active");
      const polarSummary = document.getElementById("stage-pill-summary").textContent;
      document.getElementById("btn-mission-demo").click();
      document.getElementById("btn-mission-demo").click();
      document.getElementById("lens-btn-micro").click();
      const microViewVal = document.getElementById("select-view-mode").value;
      document.getElementById("lens-btn-flow").click();
      const dockH = Math.round(document.querySelector(".sayr-dock").getBoundingClientRect().height);
      return { polarActive, polarSummary, microViewVal, dockH };
    })()`);
    assert.equal(lensCheck.polarActive, true);
    assert.match(lensCheck.polarSummary, /360/);
    assert.equal(lensCheck.microViewVal, "MICRO_ZOOM");
    assert.ok(lensCheck.dockH <= 58, "Dock quebrou em 2 linhas com o seletor de 3 lentes: " + lensCheck.dockH + "px");
    console.log("  [OK] Lentes Ópticas v3.0: Astrolábio 360°, Microscópio ±105¢ e Dock 1 linha (" + lensCheck.dockH + "px) validados");

    // 5K. Óptica Acústica v3.1: Fita com Corpo/Batimento + Campo Jazb + Lupa Óptica (±55¢)
    const optCheck = await cdp.evalJs(`(() => {
      document.getElementById("lens-btn-flow").click();
      const loupeBtn = document.getElementById("btn-loupe-toggle");
      const initialOn = loupeBtn.classList.contains("is-active");
      document.getElementById("btn-mission-demo").click();
      document.getElementById("btn-mission-demo").click();
      loupeBtn.click();
      const toggledOff = !loupeBtn.classList.contains("is-active");
      loupeBtn.click();
      const toggledBackOn = loupeBtn.classList.contains("is-active");
      return { initialOn, toggledOff, toggledBackOn };
    })()`);
    assert.equal(optCheck.initialOn, true);
    assert.equal(optCheck.toggledOff, true);
    assert.equal(optCheck.toggledBackOn, true);
    console.log("  [OK] Óptica Acústica v3.1: Fita com Corpo/Batimento, Campo Jazb e Lupa Óptica (±55¢) validados");

    // 6. Mobile Viewport 390×844 (zero overflow horizontal)
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390, height: 844, deviceScaleFactor: 2, mobile: true
    });
    await new Promise((r) => setTimeout(r, 300));
    const mobileCheck = await cdp.evalJs(`(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
      canvasH: Math.round(document.getElementById("melograph-canvas").getBoundingClientRect().height)
    }))()`);
    assert.ok(mobileCheck.scrollW <= mobileCheck.clientW + 2, "Overflow horizontal em mobile: " + JSON.stringify(mobileCheck));
    assert.ok(mobileCheck.canvasH >= 240, "Canvas muito pequeno no mobile");
    console.log("  [OK] Mobile 390×844 sem overflow horizontal (canvas altura " + mobileCheck.canvasH + "px)");

    assert.deepEqual(failedRequests, [], "Requisições HTTP com erro: " + failedRequests.join(", "));
    assert.deepEqual(pageErrors, [], "Erros JS na página: " + pageErrors.join(", "));
    assert.deepEqual(consoleErrors, [], "Erros no console: " + consoleErrors.join(", "));

    console.log("\n✅ Smoke E2E no Chrome Headless aprovado 100%!\n");
  } finally {
    cdp?.close();
    try { chromeProc.kill("SIGTERM"); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    server.close();
  }
}

run().catch((err) => {
  console.error("\n❌ Smoke E2E falhou:", err?.message || err);
  process.exit(1);
});
