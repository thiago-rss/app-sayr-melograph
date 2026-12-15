// @ts-check
/**
 * physicsLabView.js — Laboratório de Física Sonora do Sayr Melograph v4.0.0
 * 100% DOM API / SVG (zero innerHTML, zero emojis, CSP 'self').
 */
import {
  computeHarmonicSeries,
  buildJustTonnetzLattice,
  computePlompLeveltCurve
} from "../core/soundPhysicsEngine.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function mkEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

function mkSvg(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export function createPhysicsLabView(host, deps) {
  if (!host) return { render() {} };
  let activeSubTab = "harmonics";

  function renderHarmonics(body, baseHz, a4Hz) {
    const f0 = baseHz > 220 ? baseHz / 2 : baseHz;
    const series = computeHarmonicSeries({ baseHz: f0, count: 16, a4Hz });
    const grid = mkEl("div", "sayr-phys-harm-grid");
    for (const h of series) {
      const btn = mkEl("button", "sayr-phys-harm-btn" + (h.isMicrotonal ? " is-micro" : ""));
      btn.type = "button";
      btn.title = h.hint + " (" + h.freqHz.toFixed(1) + " Hz)";
      const barWrap = mkEl("div", "sayr-phys-bar-wrap");
      const bar = mkEl("div", "sayr-phys-bar");
      bar.style.height = Math.max(12, Math.round(h.amplitude * 100)) + "%";
      barWrap.append(bar);
      const sign = h.centsFrom12Tet >= 0 ? "+" : "";
      btn.append(barWrap, mkEl("strong", "", h.n + "H"), mkEl("span", "sayr-phys-note", h.noteLabel), mkEl("small", "", sign + h.centsFrom12Tet.toFixed(0) + "¢"));
      btn.addEventListener("click", () => deps.onPlayFreq?.(h.freqHz, h.n + "H · " + h.noteLabel));
      grid.append(btn);
    }
    body.replaceChildren(grid, mkEl("p", "sayr-phys-hint", "Clique em qualquer parcial (1H–16H) para ouvir sua frequência pura e comparar o desvio em cents."));
  }

  function renderTonnetz(body, baseHz, rootPc) {
    const lattice = buildJustTonnetzLattice({ baseHz, rootPc, cols: 5, rows: 3 });
    const grid = mkEl("div", "sayr-phys-tonnetz-grid");
    for (const node of lattice.nodes) {
      const btn = mkEl("button", "sayr-phys-tonnetz-node" + (node.isOrigin ? " is-origin" : ""));
      btn.type = "button";
      const sign = node.deltaFrom12Tet >= 0 ? "+" : "";
      btn.title = node.noteName + " (" + node.freqHz.toFixed(1) + " Hz · " + sign + node.deltaFrom12Tet.toFixed(1) + "¢)";
      btn.append(mkEl("strong", "", node.noteName), mkEl("small", "", sign + node.deltaFrom12Tet.toFixed(0) + "¢"));
      btn.addEventListener("click", () => deps.onPlayFreq?.(node.freqHz, "Tonnetz " + node.noteName));
      grid.append(btn);
    }
    body.replaceChildren(grid, mkEl("p", "sayr-phys-hint", "Eixo horizontal: quintas justas (3:2). Eixo vertical: terças maiores puras (5:4). Clique para ouvir."));
  }

  function renderPlompLevelt(body, baseHz) {
    const curve = computePlompLeveltCurve({ baseHz, stepCents: 15, partials: 6 });
    const scaleCents = deps.getScaleCents?.() || [];
    const w = 360, h = 124, padX = 16, padY = 14, innerW = w - padX * 2, innerH = h - padY * 2 - 14;
    const svg = mkSvg("svg", { viewBox: "0 0 " + w + " " + h, class: "sayr-phys-plomp-svg", role: "img", "aria-label": "Curva de Rugosidade Sensorial Plomp-Levelt (0 a 1200 cents)" });
    svg.append(mkSvg("line", { x1: padX, y1: padY + innerH, x2: padX + innerW, y2: padY + innerH, stroke: "currentColor", "stroke-opacity": "0.2", "stroke-width": "1" }));
    for (const c of scaleCents) {
      const x = padX + (Math.max(0, Math.min(1200, Number(c) || 0)) / 1200) * innerW;
      svg.append(mkSvg("line", { x1: x.toFixed(1), y1: padY, x2: x.toFixed(1), y2: padY + innerH, stroke: "var(--accent, #d4a654)", "stroke-opacity": "0.38", "stroke-dasharray": "2 2", "stroke-width": "1" }));
    }
    const pts = curve.points.map((p) => (padX + (p.cents / 1200) * innerW).toFixed(1) + "," + (padY + innerH - p.roughness * innerH).toFixed(1)).join(" ");
    svg.append(mkSvg("polyline", { points: pts, fill: "none", stroke: "var(--accent, #d4a654)", "stroke-width": "2", "stroke-linejoin": "round" }));
    for (const v of curve.valleys) {
      const lbl = mkSvg("text", { x: (padX + (v.cents / 1200) * innerW).toFixed(1), y: h - 3, "text-anchor": "middle", fill: "currentColor", "fill-opacity": "0.75", "font-size": "9" });
      lbl.textContent = v.label;
      svg.append(lbl);
    }
    body.replaceChildren(svg, mkEl("p", "sayr-phys-hint", "Vales baixos indicam máxima consonância (5:4, 4:3, 3:2); linhas tracejadas mostram os graus da escala ativa."));
  }

  function render() {
    const baseHz = Number(deps.getBaseHz?.()) || 261.6256;
    const a4Hz = Number(deps.getA4Hz?.()) || 440;
    const rootPc = Number(deps.getRootPc?.()) || 0;
    const tabs = mkEl("div", "sayr-phys-tabs");
    tabs.setAttribute("role", "tablist");
    for (const d of [{ id: "harmonics", label: "Série 1–16" }, { id: "tonnetz", label: "Tonnetz 5-Limit" }, { id: "plomp", label: "Plomp–Levelt" }]) {
      const b = mkEl("button", "sayr-chip-btn" + (activeSubTab === d.id ? " is-active" : ""), d.label);
      b.type = "button";
      b.dataset.physTab = d.id;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(activeSubTab === d.id));
      b.addEventListener("click", () => { activeSubTab = d.id; render(); });
      tabs.append(b);
    }
    const body = mkEl("div", "sayr-phys-body");
    if (activeSubTab === "harmonics") renderHarmonics(body, baseHz, a4Hz);
    else if (activeSubTab === "tonnetz") renderTonnetz(body, baseHz, rootPc);
    else renderPlompLevelt(body, baseHz);
    host.replaceChildren(tabs, body);
  }

  render();
  return { render };
}
