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
  const chromeProc = spawn(chromeBin, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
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
      pageErrors.push(p?.exceptionDetails?.text || "Runtime exception");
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
    await new Promise((r) => setTimeout(r, 900));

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
    server.close();
  }
}

run().catch((err) => {
  console.error("\n❌ Smoke E2E falhou:", err?.message || err);
  process.exit(1);
});
