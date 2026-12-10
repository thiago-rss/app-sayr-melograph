#!/usr/bin/env node
// @ts-check
/**
 * scripts/apply-redesign-v200.mjs
 * Orquestrador atômico v2.0.0 — Redesenho Visual Profundo (Interface + Melógrafo + Estrobo Óptico)
 * Alinhado à identidade Sayr Audio Labs (Zero-Emoji, Ícones SVG autorais, 16 Temas, Estúdio Acústico).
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
// 1. MELOGRAPH CANVAS v2.0 — PALCO DE ESTÚDIO SAYR AUDIO LABS
// =========================================================================
const MELOGRAPH_CANVAS_V2_JS = `// @ts-check
import { formatSignedNumber } from "../core/tuningComparator.js";

/**
 * melographCanvas.js v2.0 — Palco de Estúdio Sayr Audio Labs
 * - Fundo com profundidade, watermark octagrama sutil e cabeçalho técnico integrado (exportável em PNG)
 * - Gutters dedicados (pílulas de graus à esquerda, cents/komas/delta à direita) + régua temporal
 * - Curva quadrática suave com halo vivo e Histograma de Densidade (estilo Praat) em gradiente
 * - Modos 1 Oitava Auto | 2 Oitavas | Zoom Microscópico (±115¢)
 * - Overlay Modo Cego com arco radial de travamento + Take Lab (alças DAW A–B e playhead)
 */

const MAX_BUFFER_AGE_MS = 60_000;
const MAX_BUFFER_SAMPLES = 3600;
const MICRO_ZOOM_HALF_SPAN = 115;

/** @typedef {"OCTAVE_AUTO" | "TWO_OCTAVES" | "MICRO_ZOOM"} CanvasViewMode */

function readThemePalette() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      scheme: "dark",
      bg: "#12100e",
      panel: "#191512",
      gutter: "#161310",
      text: "#f4ece0",
      muted: "#c2b6a6",
      accent: "#e2b963",
      micro: "#cca4e8",
      ok: "#5cd69a",
      warn: "#f0a94d",
      danger: "#f07575",
      compare: "#6ec0ff",
      gridLine: "rgba(239, 230, 216, 0.14)",
      borderStrong: "rgba(239, 230, 216, 0.28)"
    };
  }
  const root = document.documentElement;
  const cs = window.getComputedStyle(root);
  const scheme = root.dataset.colorScheme === "light" ? "light" : "dark";
  const pick = (varNames, fallback) => {
    for (const v of varNames) {
      const val = cs.getPropertyValue(v).trim();
      if (val) return val;
    }
    return fallback;
  };
  return {
    scheme,
    bg: pick(["--bg-stage", "--bg-primary"], "#12100e"),
    panel: pick(["--bg-panel", "--bg-elevated"], "#191512"),
    gutter: pick(["--gutter-bg", "--bg-panel"], scheme === "light" ? "#ebe5d9" : "#15120f"),
    text: pick(["--text-primary"], "#f4ece0"),
    muted: pick(["--text-muted"], "#c2b6a6"),
    accent: pick(["--accent-gold"], "#e2b963"),
    micro: pick(["--accent-micro"], "#cca4e8"),
    ok: pick(["--status-ok"], "#5cd69a"),
    warn: pick(["--status-warn"], "#f0a94d"),
    danger: pick(["--status-danger"], "#f07575"),
    compare: pick(["--accent-compare"], "#6ec0ff"),
    gridLine: pick(["--border-subtle"], "rgba(239, 230, 216, 0.14)"),
    borderStrong: pick(["--border-strong"], "rgba(239, 230, 216, 0.28)")
  };
}

/**
 * Desenha retângulo arredondado compatível com todos os navegadores.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 */
function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * @param {HTMLCanvasElement} canvasEl
 * @param {{
 *   windowSeconds?: number,
 *   toleranceCents?: number,
 *   viewMode?: CanvasViewMode,
 *   onScrubSample?: (sample: any | null, ratio: number) => void,
 *   onTakeSeek?: (ratio: number) => void
 * }} [options={}]
 */
export function createMelographCanvasController(canvasEl, options = {}) {
  const ctx = canvasEl.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable for melographCanvas");
  }

  let windowMs = Math.max(4000, (options.windowSeconds || 10) * 1000);
  let toleranceCents = Number.isFinite(options.toleranceCents) ? Number(options.toleranceCents) : 8;
  /** @type {CanvasViewMode} */
  let viewMode = options.viewMode || "OCTAVE_AUTO";
  let showGhostTrack = true;
  let showCompareGrid = true;
  let showHistogram = true;
  let frozen = false;
  let frozenAtTs = 0;
  let scrubRatio = 1;
  let isPointerScrubbing = false;

  /** @type {{ samples: any[], startTs: number, endTs: number, playheadRatio: number, loopA: number | null, loopB: number | null, loopEnabled: boolean } | null} */
  let takeReview = null;

  /** @type {ReturnType<import("../core/tuningComparator.js").buildComparativeGrid> | null} */
  let grid = null;
  /** @type {ReturnType<import("./melographView.js").buildGuidedGhostTrack> | null} */
  let ghostTrack = null;
  /** @type {{ degree: any, progress01: number, blindMode?: boolean } | null} */
  let callLockOverlay = null;
  /** @type {{ modQ: number, phase: "A" | "B", label: string } | null} */
  let comparisonHighlight = null;
  /** @type {{ binCents: number, binCount: number, totalHits: number, normalized: Float32Array } | null} */
  let histogramData = null;
  /** @type {import("../core/expressiveAnalyzer.js").VibratoTelemetry | null} */
  let vibratoTelemetry = null;

  /** @type {any[]} */
  let buffer = [];
  let palette = readThemePalette();

  let autoOctaveShift = 0;
  let viewMinCents = -150;
  let viewMaxCents = 1350;
  let targetMinCents = -150;
  let targetMaxCents = 1350;

  let width = 800;
  let height = 420;
  let dpr = 1;
  /** @type {number | null} */
  let rafId = null;
  /** @type {ResizeObserver | null} */
  let resizeObserver = null;

  const PAD_LEFT = 90;
  const PAD_RIGHT = 82;
  const PAD_TOP = 34;
  const PAD_BOTTOM = 28;

  function applyTargetCameraForMode(snapImmediately = false) {
    if (viewMode === "TWO_OCTAVES") {
      targetMinCents = -180;
      targetMaxCents = 2520;
    } else if (viewMode === "OCTAVE_AUTO") {
      targetMinCents = autoOctaveShift * 1200 - 150;
      targetMaxCents = autoOctaveShift * 1200 + 1350;
    } else if (viewMode === "MICRO_ZOOM") {
      const center = (targetMinCents + targetMaxCents) / 2;
      const safeCenter = Number.isFinite(center) ? center : 350;
      targetMinCents = safeCenter - MICRO_ZOOM_HALF_SPAN;
      targetMaxCents = safeCenter + MICRO_ZOOM_HALF_SPAN;
    }
    if (snapImmediately) {
      viewMinCents = targetMinCents;
      viewMaxCents = targetMaxCents;
    }
  }

  function updateCameraFromSample(sample) {
    if (!sample || !Number.isFinite(sample.continuousCentsFromRoot)) return;
    const c = sample.continuousCentsFromRoot;

    if (viewMode === "OCTAVE_AUTO") {
      const upperGate = autoOctaveShift * 1200 + 1255;
      const lowerGate = autoOctaveShift * 1200 - 85;
      if (c > upperGate) {
        autoOctaveShift = Math.min(2, Math.floor((c + 50) / 1200));
        applyTargetCameraForMode(false);
      } else if (c < lowerGate) {
        autoOctaveShift = Math.max(-2, Math.floor((c - 50) / 1200));
        applyTargetCameraForMode(false);
      }
    } else if (viewMode === "MICRO_ZOOM" && sample.degree) {
      const octIdx = Math.floor((c - sample.degree.primaryModCents + 600) / 1200);
      const degreeCenter = octIdx * 1200 + sample.degree.primaryModCents;
      targetMinCents = degreeCenter - MICRO_ZOOM_HALF_SPAN;
      targetMaxCents = degreeCenter + MICRO_ZOOM_HALF_SPAN;
    }
  }

  function stepCameraSmoothing() {
    const alpha = 0.14;
    if (Math.abs(targetMinCents - viewMinCents) > 0.4) {
      viewMinCents += (targetMinCents - viewMinCents) * alpha;
    } else {
      viewMinCents = targetMinCents;
    }
    if (Math.abs(targetMaxCents - viewMaxCents) > 0.4) {
      viewMaxCents += (targetMaxCents - viewMaxCents) * alpha;
    } else {
      viewMaxCents = targetMaxCents;
    }
  }

  function resize() {
    const rect = canvasEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = Math.max(320, Math.round(rect.width));
    height = Math.max(220, Math.round(rect.height));
    canvasEl.width = Math.round(width * dpr);
    canvasEl.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    palette = readThemePalette();
    drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
  }

  function centsToY(cents) {
    const plotH = Math.max(1, height - PAD_TOP - PAD_BOTTOM);
    const norm = (cents - viewMinCents) / Math.max(100, viewMaxCents - viewMinCents);
    return PAD_TOP + (1 - norm) * plotH;
  }

  function getVisibleSlice(nowTs) {
    if (takeReview) {
      const startTs = takeReview.startTs;
      const endTs = Math.max(startTs + 400, takeReview.endTs);
      return { visible: takeReview.samples || [], startTs, endTs };
    }
    const endTs = frozen && frozenAtTs ? frozenAtTs : nowTs;
    const startTs = endTs - windowMs;
    const visible = [];
    for (let i = buffer.length - 1; i >= 0; i--) {
      const s = buffer[i];
      if (s.ts < startTs - 350) break;
      if (s.ts <= endTs) visible.push(s);
    }
    visible.reverse();
    return { visible, startTs, endTs };
  }

  function findSampleAtScrub(visible, startTs, endTs) {
    if (!visible.length) return null;
    const targetTs = startTs + Math.max(0, Math.min(1, scrubRatio)) * (endTs - startTs);
    let best = visible[0];
    let bestDist = Math.abs(best.ts - targetTs);
    for (let i = 1; i < visible.length; i++) {
      const d = Math.abs(visible[i].ts - targetTs);
      if (d < bestDist) {
        bestDist = d;
        best = visible[i];
      }
    }
    return bestDist <= 380 ? best : null;
  }

  /**
   * Fundo arquitetônico de estúdio + gutters + watermark octagrama Sayr Audio Labs.
   */
  function drawStudioBackdrop(plotW, plotH) {
    const isLight = palette.scheme === "light";

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    // Vinheta / gradiente sutil no palco central
    const grad = ctx.createLinearGradient(0, PAD_TOP, 0, PAD_TOP + plotH);
    grad.addColorStop(0, isLight ? "rgba(0, 0, 0, 0.025)" : "rgba(255, 255, 255, 0.025)");
    grad.addColorStop(0.5, "rgba(0, 0, 0, 0)");
    grad.addColorStop(1, isLight ? "rgba(0, 0, 0, 0.035)" : "rgba(0, 0, 0, 0.22)");
    ctx.fillStyle = grad;
    ctx.fillRect(PAD_LEFT, PAD_TOP, plotW, plotH);

    // Gutters laterais (réguas de graus e cents/komas)
    ctx.fillStyle = palette.gutter;
    ctx.fillRect(0, 0, PAD_LEFT, height);
    ctx.fillRect(PAD_LEFT + plotW, 0, PAD_RIGHT, height);

    // Divisórias verticais nítidas dos gutters
    ctx.strokeStyle = palette.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_LEFT + 0.5, 0);
    ctx.lineTo(PAD_LEFT + 0.5, height);
    ctx.moveTo(PAD_LEFT + plotW + 0.5, 0);
    ctx.lineTo(PAD_LEFT + plotW + 0.5, height);
    ctx.moveTo(PAD_LEFT, PAD_TOP + 0.5);
    ctx.lineTo(PAD_LEFT + plotW, PAD_TOP + 0.5);
    ctx.moveTo(PAD_LEFT, PAD_TOP + plotH + 0.5);
    ctx.lineTo(PAD_LEFT + plotW, PAD_TOP + plotH + 0.5);
    ctx.stroke();

    // Watermark geométrica Octagrama (assinatura Sayr Audio Labs) ultra-discreta
    const cx = PAD_LEFT + plotW * 0.5;
    const cy = PAD_TOP + plotH * 0.5;
    const r = Math.min(plotW, plotH) * 0.24;
    if (r > 36) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = isLight ? 0.045 : 0.035;
      ctx.lineWidth = 1.2;
      for (let rot = 0; rot < 2; rot++) {
        ctx.save();
        ctx.rotate((rot * Math.PI) / 4);
        ctx.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Cabeçalho técnico discreto no topo do palco (mantém contexto no Modo Zen e em PNG)
    ctx.save();
    ctx.font = "700 10px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = palette.muted;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const entityLabel = grid?.entityName ? grid.entityName.toUpperCase() : "SAYR MELOGRAPH";
    const sysPrimary = grid?.primaryProfileId === "ottoman_53tet"
      ? "53-TET"
      : (grid?.primaryProfileId === "pythagorean_just"
        ? "ZALZAL 11/9"
        : (grid?.primaryProfileId === "custom_scl" ? "SCALA .SCL" : "24-TET"));
    const sysCompare = grid?.compareProfileId
      ? (" vs " + (grid.compareProfileId === "ottoman_53tet"
        ? "53-TET"
        : (grid.compareProfileId === "pythagorean_just" ? "ZALZAL" : (grid.compareProfileId === "custom_scl" ? ".SCL" : "24-TET"))))
      : "";
    const modeTag = viewMode === "MICRO_ZOOM" ? " · ZOOM ±115¢" : (viewMode === "TWO_OCTAVES" ? " · 2 OITAVAS" : "");
    ctx.fillText(entityLabel + " · " + sysPrimary + sysCompare + " · ±" + toleranceCents + "¢" + modeTag, PAD_LEFT + 12, PAD_TOP / 2);

    ctx.textAlign = "right";
    ctx.fillStyle = palette.accent;
    ctx.globalAlpha = 0.72;
    ctx.fillText("SAYR AUDIO LABS", PAD_LEFT + plotW - 10, PAD_TOP / 2);
    ctx.restore();
  }

  /**
   * Régua vertical de tempo no eixo X (osciloscópio de estúdio).
   */
  function drawTimeGrid(plotW, plotH, startTs, endTs) {
    const spanSec = Math.max(0.4, (endTs - startTs) / 1000);
    const stepSec = spanSec <= 7 ? 1 : (spanSec <= 14 ? 2 : 4);
    const count = Math.floor(spanSec / stepSec);

    ctx.save();
    ctx.font = "500 9.5px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = palette.muted;
    ctx.textBaseline = "middle";

    for (let i = 1; i <= count; i++) {
      const secFromRight = i * stepSec;
      const ratio = 1 - (secFromRight / spanSec);
      if (ratio <= 0.04 || ratio >= 0.98) continue;
      const x = PAD_LEFT + ratio * plotW;

      ctx.strokeStyle = palette.gridLine;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 6]);
      ctx.beginPath();
      ctx.moveTo(x, PAD_TOP);
      ctx.lineTo(x, PAD_TOP + plotH);
      ctx.stroke();

      ctx.globalAlpha = 0.85;
      ctx.setLineDash([]);
      ctx.textAlign = "center";
      const lbl = takeReview
        ? ((spanSec - secFromRight).toFixed(1) + "s")
        : ("-" + secFromRight + "s");
      ctx.fillText(lbl, x, PAD_TOP + plotH + PAD_BOTTOM / 2);
    }

    ctx.globalAlpha = 0.85;
    ctx.textAlign = "right";
    ctx.fillText(takeReview ? (spanSec.toFixed(1) + "s") : "0s", PAD_LEFT + plotW - 4, PAD_TOP + plotH + PAD_BOTTOM / 2);
    ctx.restore();
  }

  /**
   * Grade multi-oitava com pílulas de grau no gutter esquerdo e cents/komas no direito.
   */
  function drawGridLines(plotW, plotH) {
    if (!grid?.degrees?.length) return;
    const plotLeft = PAD_LEFT;
    const plotRight = PAD_LEFT + plotW;
    const isLight = palette.scheme === "light";
    const tolPx = Math.max(2.5, Math.abs(centsToY(0) - centsToY(toleranceCents)));

    const minOct = Math.floor(viewMinCents / 1200) - 1;
    const maxOct = Math.ceil(viewMaxCents / 1200);
    const uniqueBaseDegrees = grid.degrees.filter((d) => d.offsetQ < 24);

    for (let oct = minOct; oct <= maxOct; oct++) {
      const octShift = oct * 1200;
      const octSuffix = oct === 0 ? "" : (oct > 0 ? "+" + oct : String(oct));

      for (const deg of uniqueBaseDegrees) {
        const lineCents = octShift + deg.primaryModCents;
        const y = centsToY(lineCents);
        if (y < PAD_TOP - 8 || y > PAD_TOP + plotH + 8) continue;

        const isCallTarget = Boolean(callLockOverlay?.degree && callLockOverlay.degree.modQ === deg.modQ);

        // Banda de tolerância modal (±5 / ±8 / ±12¢)
        ctx.save();
        ctx.beginPath();
        ctx.rect(plotLeft, PAD_TOP, plotW, plotH);
        ctx.clip();
        if (isCallTarget) {
          ctx.fillStyle = isLight ? "rgba(17, 105, 67, 0.16)" : "rgba(92, 214, 154, 0.20)";
        } else if (deg.micro) {
          ctx.fillStyle = isLight ? "rgba(106, 45, 148, 0.08)" : "rgba(204, 164, 232, 0.09)";
        } else if (deg.jinsRole === "QARAR") {
          ctx.fillStyle = isLight ? "rgba(125, 82, 7, 0.08)" : "rgba(226, 185, 99, 0.08)";
        } else {
          ctx.fillStyle = isLight ? "rgba(17, 105, 67, 0.045)" : "rgba(92, 214, 154, 0.045)";
        }
        ctx.fillRect(plotLeft, y - tolPx, plotW, tolPx * 2);

        // Linha primária do grau
        ctx.beginPath();
        if (deg.jinsRole === "GHAMMAZ") ctx.setLineDash([7, 4]);
        else ctx.setLineDash([]);
        ctx.lineWidth = isCallTarget ? 2.2 : (deg.jinsRole === "QARAR" ? 1.8 : (deg.micro ? 1.35 : 1));
        ctx.strokeStyle = isCallTarget
          ? palette.ok
          : (deg.jinsRole === "QARAR"
            ? palette.accent
            : (deg.micro ? palette.micro : palette.gridLine));
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(plotRight, y);
        ctx.stroke();

        // Linha secundária comparativa (24-TET vs 53-TET vs Zalzal)
        if (showCompareGrid && deg.compareModCents !== null && Math.abs(deg.deltaCompareCents || 0) >= 1.5) {
          const cy = centsToY(octShift + deg.compareModCents);
          if (cy >= PAD_TOP - 8 && cy <= PAD_TOP + plotH + 8) {
            ctx.beginPath();
            ctx.setLineDash([3, 4]);
            ctx.lineWidth = viewMode === "MICRO_ZOOM" ? 1.8 : 1.25;
            ctx.strokeStyle = palette.compare;
            ctx.globalAlpha = 0.85;
            ctx.moveTo(plotLeft, cy);
            ctx.lineTo(plotRight, cy);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Pílula de grau no gutter esquerdo
        const degText = oct === 1 && deg.modQ === 0 ? "8" : String(deg.degree);
        const pillLabel = degText + "º " + deg.label + octSuffix;
        const pillW = PAD_LEFT - 14;
        const pillH = 18;
        const pillX = 7;
        const pillY = y - pillH / 2;

        ctx.save();
        if (deg.jinsRole === "QARAR" || deg.micro || isCallTarget) {
          traceRoundedRect(ctx, pillX, pillY, pillW, pillH, 5);
          if (isCallTarget) {
            ctx.fillStyle = isLight ? "rgba(17, 105, 67, 0.16)" : "rgba(92, 214, 154, 0.18)";
            ctx.strokeStyle = palette.ok;
          } else if (deg.jinsRole === "QARAR") {
            ctx.fillStyle = isLight ? "rgba(125, 82, 7, 0.12)" : "rgba(226, 185, 99, 0.15)";
            ctx.strokeStyle = palette.accent;
          } else {
            ctx.fillStyle = isLight ? "rgba(106, 45, 148, 0.11)" : "rgba(204, 164, 232, 0.14)";
            ctx.strokeStyle = palette.micro;
          }
          ctx.lineWidth = 1;
          ctx.fill();
          ctx.stroke();
        }
        ctx.font = (deg.jinsRole === "QARAR" || deg.micro || isCallTarget)
          ? "700 10.5px system-ui, sans-serif"
          : "600 10px system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isCallTarget
          ? palette.ok
          : (deg.jinsRole === "QARAR" ? palette.accent : (deg.micro ? palette.micro : palette.text));
        ctx.fillText(pillLabel, PAD_LEFT - 12, y + 0.5);
        ctx.restore();

        // Rótulo no gutter direito (cents ou komas 53-TET + delta comparativo)
        ctx.save();
        ctx.font = "600 9.5px ui-monospace, SFMono-Regular, monospace";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = palette.muted;
        const rightLabel = grid.primaryProfileId === "ottoman_53tet"
          ? (deg.primaryKomas53.toFixed(0) + "H")
          : (Math.round(deg.primaryModCents) + "¢");
        ctx.fillText(rightLabel, plotRight + 8, y);

        if (showCompareGrid && deg.compareModCents !== null && Math.abs(deg.deltaCompareCents || 0) >= 1.5) {
          const cy = centsToY(octShift + deg.compareModCents);
          if (cy >= PAD_TOP - 8 && cy <= PAD_TOP + plotH + 8) {
            ctx.font = "700 9px ui-monospace, SFMono-Regular, monospace";
            ctx.fillStyle = palette.compare;
            const deltaTxt = formatSignedNumber(-(deg.deltaCompareCents || 0), 0) + "¢";
            ctx.fillText(deltaTxt, plotRight + 44, cy);
          }
        }
        ctx.restore();
      }
    }

    // Régua fina de 25¢ no modo ZOOM
    if (viewMode === "MICRO_ZOOM") {
      const startTick = Math.ceil(viewMinCents / 25) * 25;
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotLeft, PAD_TOP, plotW, plotH);
      ctx.clip();
      ctx.strokeStyle = palette.gridLine;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 0.7;
      ctx.setLineDash([2, 6]);
      for (let c = startTick; c <= viewMaxCents; c += 25) {
        const y = centsToY(c);
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(plotRight, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /**
   * Histograma de Densidade de Pitch (Praat) em gradiente suave na margem direita.
   */
  function drawPitchDensityHistogram(plotW, plotH) {
    if (!showHistogram || !histogramData || histogramData.totalHits < 5) return;
    const { binCents, binCount, normalized } = histogramData;
    const plotRight = PAD_LEFT + plotW;
    const maxBarW = Math.min(74, plotW * 0.13);

    const minOct = Math.floor(viewMinCents / 1200) - 1;
    const maxOct = Math.ceil(viewMaxCents / 1200);

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_LEFT, PAD_TOP, plotW, plotH);
    ctx.clip();

    const grad = ctx.createLinearGradient(plotRight - maxBarW, 0, plotRight, 0);
    grad.addColorStop(0, palette.scheme === "light" ? "rgba(125, 82, 7, 0.32)" : "rgba(226, 185, 99, 0.32)");
    grad.addColorStop(1, palette.scheme === "light" ? "rgba(125, 82, 7, 0.07)" : "rgba(226, 185, 99, 0.08)");

    for (let oct = minOct; oct <= maxOct; oct++) {
      const octShift = oct * 1200;
      ctx.beginPath();
      let started = false;

      for (let i = 0; i < binCount; i++) {
        const v = normalized[i];
        const c = octShift + (i + 0.5) * binCents;
        const y = centsToY(c);
        if (y < PAD_TOP - 16 || y > PAD_TOP + plotH + 16) continue;
        const x = plotRight - v * maxBarW;
        if (!started) {
          ctx.moveTo(plotRight, y);
          ctx.lineTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }

      if (started) {
        const topVisibleY = Math.max(PAD_TOP, centsToY(octShift + 1200));
        ctx.lineTo(plotRight, topVisibleY);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 1.15;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  /**
   * Trilho Fantasma do Sayr com nós numerados e conexão fluida.
   */
  function drawGhostTrackOverlay(plotW, plotH) {
    if (!showGhostTrack || viewMode === "MICRO_ZOOM" || !ghostTrack?.steps?.length || !grid?.degrees?.length) return;
    const steps = ghostTrack.steps;
    const degByOffset = new Map();
    grid.degrees.forEach((d) => degByOffset.set(d.offsetQ, d));
    const octBaseShift = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;

    const pts = steps.map((st, idx) => {
      const deg = degByOffset.get(st.offsetQ);
      const absCents = octBaseShift + (deg ? deg.primaryAbsCents : (st.offsetQ * 50 + (st.idealCentsDev || 0)));
      const x = PAD_LEFT + 18 + (idx / Math.max(1, steps.length - 1)) * Math.max(40, plotW - 36);
      const y = centsToY(absCents);
      return { x, y, st };
    });

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_LEFT, PAD_TOP, plotW, plotH);
    ctx.clip();

    ctx.beginPath();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.micro;
    ctx.globalAlpha = 0.44;
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    ctx.setLineDash([]);
    pts.forEach((p) => {
      const col = p.st.micro ? palette.micro : palette.accent;
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.st.micro ? 8.5 : 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.st.micro ? 3.8 : 2.9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  /**
   * Curva de pitch orgânica (suavização midpoint quadrática + glow sutil + cabeçote ao vivo).
   */
  function drawPitchCurve(visible, startTs, endTs, plotW, plotH) {
    if (callLockOverlay?.blindMode && !frozen && !takeReview) {
      // Modo Cego: anel radial central de progresso sem revelar direção do erro
      const cx = PAD_LEFT + plotW / 2;
      const cy = PAD_TOP + plotH / 2;
      const prog = Math.max(0, Math.min(1, callLockOverlay.progress01 || 0));

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.strokeStyle = palette.gridLine;
      ctx.lineWidth = 4;
      ctx.stroke();

      if (prog > 0.01) {
        ctx.beginPath();
        ctx.arc(cx, cy, 34, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        ctx.strokeStyle = palette.ok;
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      ctx.font = "700 13px system-ui, sans-serif";
      ctx.fillStyle = palette.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(callLockOverlay.degree?.label || "—", cx, cy);

      ctx.font = "600 11.5px system-ui, sans-serif";
      ctx.fillStyle = palette.muted;
      ctx.fillText("MODO CEGO · Confie no ouvido para travar a nota alvo", cx, cy + 54);
      ctx.restore();
      return;
    }

    if (visible.length < 2) return;
    const spanMs = Math.max(1, endTs - startTs);
    const isDark = palette.scheme === "dark";

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_LEFT, PAD_TOP, plotW, plotH);
    ctx.clip();

    ctx.lineWidth = viewMode === "MICRO_ZOOM" ? 3.2 : 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 1; i < visible.length; i++) {
      const prev = visible[i - 1];
      const curr = visible[i];
      if (curr.ts - prev.ts > 260) continue;
      if (Math.abs(curr.continuousCentsFromRoot - prev.continuousCentsFromRoot) > 450) continue;

      const x1 = PAD_LEFT + ((prev.ts - startTs) / spanMs) * plotW;
      const y1 = centsToY(prev.continuousCentsFromRoot);
      const x2 = PAD_LEFT + ((curr.ts - startTs) / spanMs) * plotW;
      const y2 = centsToY(curr.continuousCentsFromRoot);

      const col = curr.status === "IN_TUNE"
        ? palette.ok
        : (curr.status === "CLOSE" ? palette.warn : palette.danger);

      ctx.strokeStyle = col;
      if (isDark) {
        ctx.shadowColor = col;
        ctx.shadowBlur = 6;
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.beginPath();
      if (i >= 2 && (prev.ts - visible[i - 2].ts <= 260) && Math.abs(prev.continuousCentsFromRoot - visible[i - 2].continuousCentsFromRoot) <= 450) {
        const x0 = PAD_LEFT + ((visible[i - 2].ts - startTs) / spanMs) * plotW;
        const y0 = centsToY(visible[i - 2].continuousCentsFromRoot);
        const mx1 = (x0 + x1) / 2;
        const my1 = (y0 + y1) / 2;
        const mx2 = (x1 + x2) / 2;
        const my2 = (y1 + y2) / 2;
        ctx.moveTo(mx1, my1);
        ctx.quadraticCurveTo(x1, y1, mx2, my2);
      } else {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    }

    // Cabeçote ao vivo com halo concêntrico
    if (!frozen && !takeReview && visible.length) {
      const last = visible[visible.length - 1];
      if (endTs - last.ts < 280) {
        const lx = PAD_LEFT + ((last.ts - startTs) / spanMs) * plotW;
        const ly = centsToY(last.continuousCentsFromRoot);
        const headCol = last.status === "IN_TUNE" ? palette.ok : (last.status === "CLOSE" ? palette.warn : palette.danger);

        ctx.shadowBlur = 0;
        ctx.save();
        ctx.strokeStyle = headCol;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(PAD_LEFT + plotW, ly);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = headCol;
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.arc(lx, ly, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(lx, ly, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = palette.bg;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawComparisonHighlight(plotW, plotH) {
    if (!comparisonHighlight || !grid?.degrees?.length) return;
    const deg = grid.degrees.find((d) => d.modQ === comparisonHighlight.modQ);
    if (!deg) return;
    const octBase = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;
    const targetCents = comparisonHighlight.phase === "B" && deg.compareModCents !== null
      ? (octBase + deg.compareModCents)
      : (octBase + deg.primaryModCents);
    const y = centsToY(targetCents);
    if (y < PAD_TOP - 8 || y > PAD_TOP + plotH + 8) return;

    const col = comparisonHighlight.phase === "B" ? palette.compare : palette.accent;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PAD_LEFT, y);
    ctx.lineTo(PAD_LEFT + plotW, y);
    ctx.stroke();

    const badge = comparisonHighlight.phase + " · " + comparisonHighlight.label;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, monospace";
    const tw = ctx.measureText(badge).width + 18;
    const bx = PAD_LEFT + 12;
    const by = Math.max(PAD_TOP + 8, y - 26);

    traceRoundedRect(ctx, bx, by, tw, 22, 6);
    ctx.fillStyle = "rgba(18, 16, 14, 0.92)";
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(badge, bx + 9, by + 11);
    ctx.restore();
  }

  function drawVibratoBadge(plotW) {
    if (!vibratoTelemetry?.active) return;
    const text = "HAZZA  " + vibratoTelemetry.rateHz.toFixed(1) + " Hz · ±" + vibratoTelemetry.depthCents.toFixed(0) + "¢";
    ctx.save();
    ctx.font = "700 10.5px ui-monospace, SFMono-Regular, monospace";
    const tw = ctx.measureText(text).width + 18;
    const x = PAD_LEFT + plotW - tw - 12;
    const y = PAD_TOP + 10;

    traceRoundedRect(ctx, x, y, tw, 22, 6);
    ctx.fillStyle = "rgba(18, 16, 14, 0.88)";
    ctx.fill();
    ctx.strokeStyle = palette.micro;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = palette.micro;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 9, y + 11);
    ctx.restore();
  }

  function drawCallLockBadge(plotW, plotH) {
    if (!callLockOverlay?.degree || callLockOverlay.blindMode) return;
    const deg = callLockOverlay.degree;
    const octBase = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;
    const y = centsToY(octBase + deg.primaryModCents);
    const barW = Math.min(186, plotW * 0.28);
    const x = PAD_LEFT + plotW - barW - 12;
    const clampedY = Math.max(PAD_TOP + 38, Math.min(PAD_TOP + plotH - 26, y - 11));

    ctx.save();
    traceRoundedRect(ctx, x, clampedY, barW, 22, 6);
    ctx.fillStyle = "rgba(18, 16, 14, 0.86)";
    ctx.fill();

    const fillW = barW * Math.max(0, Math.min(1, callLockOverlay.progress01 || 0));
    if (fillW > 2) {
      traceRoundedRect(ctx, x, clampedY, fillW, 22, 6);
      ctx.fillStyle = palette.ok;
      ctx.globalAlpha = 0.72;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    traceRoundedRect(ctx, x, clampedY, barW, 22, 6);
    ctx.strokeStyle = palette.ok;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ALVO · " + deg.label + " (" + deg.degree + "º)", x + barW / 2, clampedY + 11);
    ctx.restore();
  }

  function drawFreezeCursor(visible, startTs, endTs, plotW, plotH) {
    if (!frozen || takeReview) return;
    const x = PAD_LEFT + Math.max(0, Math.min(1, scrubRatio)) * plotW;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.6;
    ctx.moveTo(x, PAD_TOP);
    ctx.lineTo(x, PAD_TOP + plotH);
    ctx.stroke();

    const sample = findSampleAtScrub(visible, startTs, endTs);
    if (sample) {
      const sy = centsToY(sample.continuousCentsFromRoot);
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(x, sy, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const tooltip = sample.label + " · " + sample.freqHz.toFixed(1) + " Hz · " + formatSignedNumber(sample.cents, 1) + "¢";
      ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
      const tw = ctx.measureText(tooltip).width + 18;
      const tx = Math.min(PAD_LEFT + plotW - tw - 6, Math.max(PAD_LEFT + 6, x - tw / 2));
      const ty = Math.max(PAD_TOP + 8, sy - 30);

      traceRoundedRect(ctx, tx, ty, tw, 22, 6);
      ctx.fillStyle = "rgba(18, 16, 14, 0.92)";
      ctx.fill();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(tooltip, tx + 9, ty + 11);
    }
    ctx.restore();
  }

  function drawTakeReviewOverlay(visible, startTs, endTs, plotW, plotH) {
    if (!takeReview) return;

    const hasA = typeof takeReview.loopA === "number" && Number.isFinite(takeReview.loopA);
    const hasB = typeof takeReview.loopB === "number" && Number.isFinite(takeReview.loopB);
    if (hasA && hasB) {
      const x1 = PAD_LEFT + Math.min(takeReview.loopA, takeReview.loopB) * plotW;
      const x2 = PAD_LEFT + Math.max(takeReview.loopA, takeReview.loopB) * plotW;
      ctx.save();
      if (takeReview.loopEnabled) {
        // Sombra sutil fora da área do Loop A-B
        ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
        ctx.fillRect(PAD_LEFT, PAD_TOP, Math.max(0, x1 - PAD_LEFT), plotH);
        ctx.fillRect(x2, PAD_TOP, Math.max(0, PAD_LEFT + plotW - x2), plotH);
      }
      ctx.fillStyle = takeReview.loopEnabled ? "rgba(226, 185, 99, 0.12)" : "rgba(226, 185, 99, 0.06)";
      ctx.fillRect(x1, PAD_TOP, Math.max(2, x2 - x1), plotH);
      ctx.restore();
    }

    const drawMarker = (ratio, tag) => {
      const mx = PAD_LEFT + Math.max(0, Math.min(1, ratio)) * plotW;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.5;
      ctx.moveTo(mx, PAD_TOP);
      ctx.lineTo(mx, PAD_TOP + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      traceRoundedRect(ctx, mx - 9, PAD_TOP + 2, 18, 16, 4);
      ctx.fillStyle = palette.accent;
      ctx.fill();
      ctx.font = "800 10px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle = "#12100e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, mx, PAD_TOP + 10);
      ctx.restore();
    };
    if (hasA) drawMarker(takeReview.loopA, "A");
    if (hasB) drawMarker(takeReview.loopB, "B");

    // Playhead estilo DAW
    const ratio = Math.max(0, Math.min(1, Number(takeReview.playheadRatio) || 0));
    const px = PAD_LEFT + ratio * plotW;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.moveTo(px, PAD_TOP);
    ctx.lineTo(px, PAD_TOP + plotH);
    ctx.stroke();

    // Triângulo superior da agulha
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.moveTo(px - 6, PAD_TOP);
    ctx.lineTo(px + 6, PAD_TOP);
    ctx.lineTo(px, PAD_TOP + 8);
    ctx.closePath();
    ctx.fill();

    const targetTs = startTs + ratio * (endTs - startTs);
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < visible.length; i++) {
      const d = Math.abs(visible[i].ts - targetTs);
      if (d < bestDist) { bestDist = d; best = visible[i]; }
    }
    if (best && bestDist <= 380) {
      const sy = centsToY(best.continuousCentsFromRoot);
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(px, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#12100e";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFrame(nowTs) {
    if (!frozen && !takeReview) stepCameraSmoothing();
    const plotW = Math.max(100, width - PAD_LEFT - PAD_RIGHT);
    const plotH = Math.max(100, height - PAD_TOP - PAD_BOTTOM);
    const { visible, startTs, endTs } = getVisibleSlice(nowTs);

    ctx.clearRect(0, 0, width, height);
    drawStudioBackdrop(plotW, plotH);
    drawTimeGrid(plotW, plotH, startTs, endTs);
    drawGridLines(plotW, plotH);
    drawPitchDensityHistogram(plotW, plotH);
    drawGhostTrackOverlay(plotW, plotH);
    drawPitchCurve(visible, startTs, endTs, plotW, plotH);
    drawComparisonHighlight(plotW, plotH);
    drawVibratoBadge(plotW);
    drawCallLockBadge(plotW, plotH);
    drawFreezeCursor(visible, startTs, endTs, plotW, plotH);
    drawTakeReviewOverlay(visible, startTs, endTs, plotW, plotH);
  }

  function loop() {
    if (!frozen && !takeReview) {
      drawFrame(Date.now());
    }
    rafId = window.requestAnimationFrame(loop);
  }

  function handlePointerScrub(clientX) {
    if (!frozen && !takeReview) return;
    const rect = canvasEl.getBoundingClientRect();
    const plotW = Math.max(1, rect.width - PAD_LEFT - PAD_RIGHT);
    const nextRatio = Math.max(0, Math.min(1, (clientX - rect.left - PAD_LEFT) / plotW));
    if (takeReview) {
      takeReview.playheadRatio = nextRatio;
      drawFrame(takeReview.endTs);
      options.onTakeSeek?.(nextRatio);
      return;
    }
    scrubRatio = nextRatio;
    const { visible, startTs, endTs } = getVisibleSlice(frozenAtTs);
    const sample = findSampleAtScrub(visible, startTs, endTs);
    drawFrame(frozenAtTs);
    options.onScrubSample?.(sample, scrubRatio);
  }

  const onPointerDown = (ev) => {
    if (!frozen && !takeReview) return;
    isPointerScrubbing = true;
    handlePointerScrub(ev.clientX);
  };
  const onPointerMove = (ev) => {
    if ((!frozen && !takeReview) || !isPointerScrubbing) return;
    handlePointerScrub(ev.clientX);
  };
  const onPointerUp = () => {
    isPointerScrubbing = false;
  };

  canvasEl.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);

  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvasEl);
  }
  applyTargetCameraForMode(true);
  resize();
  rafId = window.requestAnimationFrame(loop);

  return {
    resize,
    refreshTheme: () => {
      palette = readThemePalette();
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setGrid: (nextGrid) => {
      grid = nextGrid;
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setGhostTrack: (nextGhost, visible = showGhostTrack) => {
      ghostTrack = nextGhost;
      showGhostTrack = Boolean(visible);
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setShowCompareGrid: (visible) => {
      showCompareGrid = Boolean(visible);
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setShowHistogram: (visible) => {
      showHistogram = Boolean(visible);
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setHistogramData: (data) => {
      histogramData = data || null;
    },
    setVibratoTelemetry: (vib) => {
      vibratoTelemetry = vib || null;
    },
    /** @param {CanvasViewMode} nextMode */
    setViewMode: (nextMode) => {
      if (nextMode !== "OCTAVE_AUTO" && nextMode !== "TWO_OCTAVES" && nextMode !== "MICRO_ZOOM") return;
      viewMode = nextMode;
      if (viewMode === "OCTAVE_AUTO") autoOctaveShift = 0;
      if (viewMode === "MICRO_ZOOM" && buffer.length) {
        const last = buffer[buffer.length - 1];
        if (last?.degree) {
          const octIdx = Math.floor((last.continuousCentsFromRoot - last.degree.primaryModCents + 600) / 1200);
          const center = octIdx * 1200 + last.degree.primaryModCents;
          targetMinCents = center - MICRO_ZOOM_HALF_SPAN;
          targetMaxCents = center + MICRO_ZOOM_HALF_SPAN;
        }
      } else {
        applyTargetCameraForMode(false);
      }
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setToleranceCents: (tol) => {
      if (Number.isFinite(tol) && tol >= 2 && tol <= 25) {
        toleranceCents = tol;
        drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
      }
    },
    setWindowSeconds: (sec) => {
      if (Number.isFinite(sec) && sec >= 4 && sec <= 30) {
        windowMs = sec * 1000;
        drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
      }
    },
    setVerticalRange: (minCents, maxCents) => {
      if (Number.isFinite(minCents) && Number.isFinite(maxCents) && maxCents - minCents >= 160) {
        targetMinCents = minCents;
        targetMaxCents = maxCents;
        viewMinCents = minCents;
        viewMaxCents = maxCents;
        drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
      }
    },
    setComparisonHighlight: (hl) => {
      comparisonHighlight = hl || null;
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setCallLockOverlay: (overlay) => {
      callLockOverlay = overlay || null;
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setTakeReview: (nextTake) => {
      takeReview = nextTake ? {
        samples: nextTake.samples || [],
        startTs: Number(nextTake.startTs) || 0,
        endTs: Number(nextTake.endTs) || 400,
        playheadRatio: Number(nextTake.playheadRatio) || 0,
        loopA: typeof nextTake.loopA === "number" ? nextTake.loopA : null,
        loopB: typeof nextTake.loopB === "number" ? nextTake.loopB : null,
        loopEnabled: Boolean(nextTake.loopEnabled)
      } : null;
      drawFrame(takeReview ? takeReview.endTs : Date.now());
    },
    updateTakePlayhead: (ratio) => {
      if (!takeReview) return;
      takeReview.playheadRatio = Math.max(0, Math.min(1, Number(ratio) || 0));
      drawFrame(takeReview.endTs);
    },
    updateTakeLoop: (loopA, loopB, loopEnabled) => {
      if (!takeReview) return;
      takeReview.loopA = typeof loopA === "number" ? loopA : null;
      takeReview.loopB = typeof loopB === "number" ? loopB : null;
      takeReview.loopEnabled = Boolean(loopEnabled);
      drawFrame(takeReview.endTs);
    },
    isTakeReviewActive: () => Boolean(takeReview),
    pushSample: (sample) => {
      if (!sample || frozen || takeReview) return;
      buffer.push(sample);
      updateCameraFromSample(sample);
      const cutoff = sample.ts - MAX_BUFFER_AGE_MS;
      while (buffer.length > MAX_BUFFER_SAMPLES || (buffer.length > 0 && buffer[0].ts < cutoff)) {
        buffer.shift();
      }
    },
    setFrozen: (nextFrozen) => {
      frozen = Boolean(nextFrozen);
      if (frozen) {
        frozenAtTs = Date.now();
        scrubRatio = 1;
        drawFrame(frozenAtTs);
      } else {
        options.onScrubSample?.(null, 1);
      }
    },
    isFrozen: () => frozen,
    clear: () => {
      buffer = [];
      histogramData = null;
      vibratoTelemetry = null;
      takeReview = null;
      frozen = false;
      scrubRatio = 1;
      autoOctaveShift = 0;
      applyTargetCameraForMode(true);
      drawFrame(Date.now());
    },
    exportPng: (filename = "") => {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const a = document.createElement("a");
      a.href = canvasEl.toDataURL("image/png");
      a.download = filename || ("sayr-melograph-" + stamp + ".png");
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    destroy: () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      canvasEl.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    }
  };
}
`;

// =========================================================================
// 2. STROBE HUD v2.0 — ESTROBO ÓPTICO REAL (±4¢) + RÉGUA GRADUADA + ALVO HZ
// =========================================================================
const STROBE_HUD_V2_JS = `// @ts-check
import { formatSignedNumber } from "../core/tuningComparator.js";

/**
 * strobeHudView.js v2.0 — Estrobo Óptico de Bancada (±4¢) + Régua Graduada + Blindagem RTL
 */

/**
 * @param {HTMLElement} containerEl
 */
export function createStrobeHudView(containerEl) {
  containerEl.replaceChildren();
  containerEl.classList.add("sayr-strobe-hud");
  containerEl.dataset.state = "idle";

  let strobePhasePx = 0;

  // Bloco Esquerdo: Nota + Grau + Direção Corretiva
  const noteBlock = document.createElement("div");
  noteBlock.className = "sayr-hud-note";

  const noteLabelEl = document.createElement("strong");
  noteLabelEl.className = "sayr-hud-note-main";
  noteLabelEl.textContent = "—";

  const noteMetaStack = document.createElement("div");
  noteMetaStack.className = "sayr-hud-note-stack";

  const degreeMetaEl = document.createElement("span");
  degreeMetaEl.className = "sayr-hud-degree-meta";
  degreeMetaEl.textContent = "Aguardando sinal";

  const dirBadgeEl = document.createElement("span");
  dirBadgeEl.className = "sayr-hud-dir-badge";
  dirBadgeEl.textContent = "PRONTO";

  noteMetaStack.append(degreeMetaEl, dirBadgeEl);
  noteBlock.append(noteLabelEl, noteMetaStack);

  // Bloco Central: Trilho Estroboscópico Óptico + Agulha + Régua Graduada (blindado LTR)
  const meterWrap = document.createElement("div");
  meterWrap.className = "sayr-hud-meter-wrap";
  meterWrap.dir = "ltr";

  const trackEl = document.createElement("div");
  trackEl.className = "sayr-hud-track";
  trackEl.dataset.strobeTrack = "1";

  const strobeBandEl = document.createElement("div");
  strobeBandEl.className = "sayr-hud-strobe-band";

  const centerZoneEl = document.createElement("div");
  centerZoneEl.className = "sayr-hud-center-zone";

  const centerTickEl = document.createElement("div");
  centerTickEl.className = "sayr-hud-center-tick";

  const needleEl = document.createElement("div");
  needleEl.className = "sayr-hud-needle";

  trackEl.append(strobeBandEl, centerZoneEl, centerTickEl, needleEl);

  const scaleEl = document.createElement("div");
  scaleEl.className = "sayr-hud-scale";
  ["-50", "-25", "0¢", "+25", "+50"].forEach((txt, idx) => {
    const sp = document.createElement("span");
    if (idx === 2) sp.className = "is-zero";
    sp.textContent = txt;
    scaleEl.appendChild(sp);
  });

  meterWrap.append(trackEl, scaleEl);

  // Bloco Direito: Pílulas Telemetricas (cents, komas H, Hz -> Alvo Hz) em LTR
  const readoutsEl = document.createElement("div");
  readoutsEl.className = "sayr-hud-readouts";
  readoutsEl.dir = "ltr";

  const centsEl = document.createElement("span");
  centsEl.className = "sayr-hud-pill sayr-hud-cents";
  centsEl.textContent = "0.0¢";

  const komasEl = document.createElement("span");
  komasEl.className = "sayr-hud-pill sayr-hud-komas";
  komasEl.textContent = "0.00 H";

  const hzEl = document.createElement("span");
  hzEl.className = "sayr-hud-pill sayr-hud-hz";
  hzEl.textContent = "— Hz";

  readoutsEl.append(centsEl, komasEl, hzEl);
  containerEl.append(noteBlock, meterWrap, readoutsEl);

  /**
   * @param {ReturnType<import("../core/tuningComparator.js").evaluatePitchAgainstGrid> | null} sample
   * @param {{ showKomas?: boolean, strobeLockCents?: number }} [opts={}]
   */
  function update(sample, opts = {}) {
    const showKomas = Boolean(opts.showKomas);
    const lockCents = Number.isFinite(opts.strobeLockCents) ? Number(opts.strobeLockCents) : 4;
    komasEl.hidden = !showKomas;

    if (!sample) {
      containerEl.dataset.state = "idle";
      noteLabelEl.textContent = "—";
      degreeMetaEl.textContent = "Aguardando sinal";
      dirBadgeEl.textContent = "PRONTO";
      centsEl.textContent = "0.0¢";
      komasEl.textContent = "0.00 H";
      hzEl.textContent = "— Hz";
      needleEl.style.setProperty("--needle-pct", "50%");
      return;
    }

    const absCents = Math.abs(sample.cents);
    const state = absCents <= lockCents
      ? "locked"
      : (sample.status === "IN_TUNE" ? "in-tune" : (sample.status === "CLOSE" ? "close" : "out"));
    containerEl.dataset.state = state;

    noteLabelEl.textContent = sample.label;
    const arabicSuffix = sample.degree?.arabicName ? (" · " + sample.degree.arabicName) : "";
    degreeMetaEl.textContent = (sample.degree?.degree || "—") + "º" + arabicSuffix;

    if (absCents <= lockCents) {
      dirBadgeEl.textContent = "CRAVADO";
    } else if (sample.cents < 0) {
      dirBadgeEl.textContent = "BAIXO · SUBIR";
    } else {
      dirBadgeEl.textContent = "ALTO · DESCER";
    }

    centsEl.textContent = formatSignedNumber(sample.cents, 1) + "¢";
    komasEl.textContent = formatSignedNumber(sample.komasOff, 2) + " H";
    const targetTxt = Number.isFinite(sample.targetHz) ? (" / " + sample.targetHz.toFixed(1)) : "";
    hzEl.textContent = sample.freqHz.toFixed(1) + targetTxt + " Hz";

    const clamped = Math.max(-50, Math.min(50, sample.cents));
    const pct = 50 + clamped;
    needleEl.style.setProperty("--needle-pct", pct.toFixed(2) + "%");

    // Deslocamento óptico do estrobo: congela em ±4¢, desliza proporcionalmente fora da banda
    if (absCents > lockCents) {
      strobePhasePx = (strobePhasePx + clamped * 0.42 + 480) % 48;
      strobeBandEl.style.setProperty("--strobe-pos", strobePhasePx.toFixed(1) + "px");
    }
  }

  return {
    update,
    reset: () => update(null)
  };
}
`;

// =========================================================================
// 3. INDEX.HTML v2.0 — ZERO-EMOJI, ÍCONES SVG AUTORAIS E SWATCHES DE 16 TEMAS
// =========================================================================
const INDEX_HTML_V2 = `<!doctype html>
<html lang="pt-BR" dir="ltr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';"
  />
  <meta name="theme-color" content="#12100e" />
  <title>Sayr Audio Labs · Melograph &amp; Intonation Lab</title>
  <link rel="manifest" href="./manifest.json" />
  <link rel="icon" type="image/svg+xml" href="./assets/icon.svg" />
  <link rel="stylesheet" href="./styles/melograph.css" />
  <link rel="stylesheet" href="./styles/themes.css" />
</head>
<body>
  <div class="sayr-app" id="sayr-app">
    <!-- BARRA DE COMANDO UNIFICADA (ESTÉTICA SAYR AUDIO LABS) -->
    <header class="sayr-topbar" role="banner">
      <div class="sayr-brand">
        <svg class="sayr-brand-svg" viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
          <rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45" />
          <g opacity="0.22" stroke="currentColor" stroke-width="0.9" fill="none">
            <rect x="11" y="11" width="14" height="14" transform="rotate(45 18 18)" />
          </g>
          <line x1="6" y1="18" x2="30" y2="18" stroke="currentColor" stroke-width="1" stroke-dasharray="2.5 2.5" opacity="0.45" />
          <path d="M6 24 C10.5 23, 12.5 10.5, 18 12.5 C22.5 14, 24.5 19, 30 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="23.5" cy="18" r="2.7" fill="var(--status-ok)" />
        </svg>
        <div class="sayr-brand-text">
          <span class="sayr-eyebrow">SAYR AUDIO LABS</span>
          <strong>Melograph <small data-i18n="brandSub">24-TET · 53-TET · Intonation Lab</small></strong>
        </div>
      </div>

      <!-- Grupo Modal Principal -->
      <div class="sayr-toolbar-group sayr-pill-group" role="group" aria-label="Estrutura Modal">
        <select id="select-mode" class="sayr-select" aria-label="Modo">
          <option value="MAQAM">Maqam</option>
          <option value="JINS">Jins</option>
          <option value="SCALE">Escala</option>
        </select>
        <select id="select-entity" class="sayr-select sayr-select-wide" aria-label="Maqam ou Jins"></select>
        <select id="select-root" class="sayr-select" aria-label="Tônica (Qarar)"></select>
        <select id="select-jins-filter" class="sayr-select" aria-label="Região de Jins">
          <option value="ALL">Oitava</option>
          <option value="LOWER">Jins Base</option>
          <option value="UPPER">Jins Sup.</option>
        </select>
      </div>

      <!-- Grupo Temperamento & Comparador -->
      <div class="sayr-toolbar-group sayr-pill-group" role="group" aria-label="Sistema de Afinação">
        <select id="select-temperament" class="sayr-select" aria-label="Temperamento Primário"></select>
        <select id="select-compare" class="sayr-select" aria-label="Grade Comparativa Secundária"></select>
      </div>

      <!-- Captura ao Vivo, VU, Drone & Utilitários -->
      <div class="sayr-toolbar-group sayr-audio-group" role="group" aria-label="Áudio ao Vivo e Utilitários">
        <button type="button" id="btn-mic" class="sayr-btn sayr-btn-primary" aria-pressed="false">
          <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0" />
            <line x1="12" y1="18" x2="12" y2="21" />
          </svg>
          <span id="btn-mic-label" class="sayr-btn-text">Ouvir</span>
        </button>

        <div class="sayr-vu-wrap" dir="ltr" title="Nível de entrada (VU) e limiar de Noise Gate">
          <div class="sayr-vu-track">
            <div id="vu-bar-fill" class="sayr-vu-fill"></div>
            <div id="vu-gate-marker" class="sayr-vu-gate"></div>
          </div>
          <span id="vu-clip-led" class="sayr-clip-led" title="Clip">CLIP</span>
        </div>

        <button type="button" id="btn-drone" class="sayr-btn" aria-pressed="false" title="Drone na tônica (Qarar · atalho D)">
          <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12c2.5-5 5-5 7.5 0s5 5 7.5 0 3.5-3 5 0" />
          </svg>
          <span class="sayr-btn-text" data-i18n="btnDrone">Drone</span>
        </button>

        <button type="button" id="btn-ghammaz" class="sayr-btn sayr-btn-compact" aria-pressed="false" title="Incluir Ghammaz (5ª) no Drone">
          +5ª
        </button>

        <span class="sayr-sep" aria-hidden="true"></span>

        <button type="button" id="btn-guide" class="sayr-btn sayr-btn-guide" title="Guia Didático, Estudo Solo e Música Experimental (atalho G)">
          <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z" />
            <path d="M4 5.5V20" />
            <line x1="9" y1="8" x2="16" y2="8" />
            <line x1="9" y1="12" x2="15" y2="12" />
          </svg>
          <span class="sayr-btn-text" data-i18n="btnGuide">Guia</span>
        </button>

        <button type="button" id="btn-cmd-k" class="sayr-btn sayr-btn-compact" title="Paleta de Comandos (⌘K / Ctrl+K)">
          <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <line x1="16" y1="16" x2="20.5" y2="20.5" />
          </svg>
          <span class="sayr-kbd-inline">K</span>
        </button>

        <div class="sayr-popover-anchor">
          <button type="button" id="btn-settings-popover" class="sayr-btn" aria-expanded="false" aria-controls="settings-popover">
            <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
              <line x1="4" y1="6" x2="20" y2="6" />
              <circle cx="9" cy="6" r="2" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <circle cx="15" cy="12" r="2" />
              <line x1="4" y1="18" x2="20" y2="18" />
              <circle cx="10" cy="18" r="2" />
            </svg>
            <span class="sayr-btn-text" data-i18n="btnSettings">Ajustes</span>
          </button>

          <!-- Popover Unificado (Instrumento, Entrada, A4, Galeria 16 Temas, 6 Idiomas, Hub) -->
          <div id="settings-popover" class="sayr-popover" role="dialog" aria-label="Ajustes do Laboratório" hidden>
            <div class="sayr-pop-grid">
              <label class="sayr-field-stack">
                <span>Instrumento / Voz</span>
                <select id="select-instrument" class="sayr-select" aria-label="Perfil de Instrumento ou Voz"></select>
              </label>

              <div class="sayr-pop-row-2">
                <label class="sayr-field-stack">
                  <span>Entrada</span>
                  <select id="select-input-profile" class="sayr-select" aria-label="Perfil de Entrada">
                    <option value="MIC">Mic Acústico</option>
                    <option value="LINE">Linha DI</option>
                  </select>
                </label>

                <label class="sayr-a4-control" dir="ltr" title="Diapasão A4 (415–446 Hz)">
                  <span>A4</span>
                  <input id="input-a4" type="number" min="415" max="446" step="1" value="440" />
                  <span>Hz</span>
                </label>
              </div>

              <select id="select-input-channel" class="sayr-select" aria-label="Canal de Entrada" hidden>
                <option value="AUTO">Canal 1+2</option>
                <option value="CH1">Canal 1</option>
                <option value="CH2">Canal 2</option>
              </select>

              <div class="sayr-pop-row-2">
                <label class="sayr-field-stack">
                  <span>Tema (16 Paletas)</span>
                  <select id="select-theme" class="sayr-select" aria-label="Tema visual (16 paletas WCAG)"></select>
                </label>

                <label class="sayr-field-stack">
                  <span>Idioma (6)</span>
                  <select id="select-lang" class="sayr-select" aria-label="Idioma da interface"></select>
                </label>
              </div>

              <!-- Galeria Visual de 16 Paletas WCAG (8 Escuros + 8 Claros) -->
              <div id="theme-swatch-grid" class="sayr-swatch-grid" role="group" aria-label="Galeria rápida de 16 temas"></div>

              <div class="sayr-pop-actions">
                <button type="button" id="btn-share-link" class="sayr-btn sayr-btn-xs" title="Copiar link compartilhável (#s=...)">
                  <span class="sayr-btn-text" data-i18n="btnShare">Link</span>
                </button>
                <button type="button" id="btn-open-oud" class="sayr-btn sayr-btn-xs" title="Abrir este Maqam no Oud Visualizer">
                  <span class="sayr-btn-text" data-i18n="btnOpenOud">Abrir no Oud Visualizer</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <button type="button" id="btn-drawer-toggle" class="sayr-btn" aria-expanded="true" aria-controls="lab-drawer">
          <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <line x1="15" y1="4" x2="15" y2="20" />
          </svg>
          <span class="sayr-btn-text" data-i18n="btnPanel">Painel</span>
        </button>
      </div>
    </header>

    <!-- FAIXA HUD ESTROBOSCÓPICA ÓPTICA (±4¢) -->
    <section id="strobe-hud" aria-live="polite" aria-label="Leitura instantânea de entonação"></section>

    <!-- ÁREA PRINCIPAL: PALCO FULL-CANVAS + GAVETA EM 3 ABAS -->
    <main class="sayr-workspace">
      <section class="sayr-stage" aria-label="Melógrafo em tempo real">
        <div class="sayr-canvas-wrap" dir="ltr">
          <canvas id="melograph-canvas"></canvas>
          <div id="stage-status-readout" class="sayr-stage-pill" hidden></div>
        </div>

        <!-- Stage Dock: Console de Controle do Palco -->
        <div class="sayr-stage-bar" role="toolbar" aria-label="Controles do Melógrafo">
          <div class="sayr-bar-cluster">
            <button type="button" id="btn-take-rec" class="sayr-btn sayr-btn-rec" aria-pressed="false" title="Gravar áudio sincronizado com a curva de pitch">
              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="6" fill="currentColor" stroke="none" />
              </svg>
              <span class="sayr-btn-text" data-i18n="btnRecTake">Gravar Take</span>
            </button>
            <button type="button" id="btn-freeze" class="sayr-btn" aria-pressed="false" title="Congelar e inspecionar curva (atalho F)">
              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
              <span class="sayr-btn-text" data-i18n="btnFreeze">Congelar</span>
            </button>
          </div>

          <span class="sayr-sep" aria-hidden="true"></span>

          <div class="sayr-bar-cluster">
            <button type="button" id="btn-ghost" class="sayr-btn is-active" aria-pressed="true">
              <span class="sayr-btn-text" data-i18n="btnGhost">Trilho Sayr</span>
            </button>
            <button type="button" id="btn-call-lock" class="sayr-btn" aria-pressed="false">
              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="8" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span class="sayr-btn-text" data-i18n="btnCallLock">Call &amp; Lock</span>
            </button>
            <select id="select-call-mode" class="sayr-select" aria-label="Modo do treino Call &amp; Lock">
              <option value="SAYR" selected>Treino: Sayr</option>
              <option value="MICRO_FOCUS">Treino: Microtons</option>
              <option value="QAFLA">Treino: Qafla</option>
              <option value="SCALE">Treino: Escala</option>
            </select>
            <button type="button" id="btn-blind-lock" class="sayr-btn" aria-pressed="false" title="Oculta a curva e o estrobo até travar a nota pelo ouvido">
              <span class="sayr-btn-text" data-i18n="btnBlind">Modo Cego</span>
            </button>
          </div>

          <span class="sayr-sep" aria-hidden="true"></span>

          <div class="sayr-bar-cluster">
            <button type="button" id="btn-play-target" class="sayr-btn" title="Ouvir frequência exata do grau alvo">
              <span class="sayr-btn-text" data-i18n="btnPlayTarget">Ouvir Alvo</span>
            </button>
            <button type="button" id="btn-ab-compare" class="sayr-btn" title="Ouvir comparação A/B entre os dois sistemas ativos (atalho A)">
              <span class="sayr-btn-text" data-i18n="btnAbCompare">Ouvir A/B</span>
            </button>
            <button type="button" id="btn-play-scale" class="sayr-btn" title="Ouvir a escala completa no temperamento ativo (teclas 1–8 tocam cada grau)">
              <span class="sayr-btn-text">Ouvir Escala</span>
            </button>
          </div>

          <span class="sayr-sep" aria-hidden="true"></span>

          <div class="sayr-bar-cluster sayr-bar-right">
            <label class="sayr-inline-field">
              <span data-i18n="lblView">Vista</span>
              <select id="select-view-mode" class="sayr-select" aria-label="Modo de visão vertical">
                <option value="OCTAVE_AUTO" selected>1 Oitava</option>
                <option value="TWO_OCTAVES">2 Oitavas</option>
                <option value="MICRO_ZOOM">Zoom ±115¢</option>
              </select>
            </label>

            <label class="sayr-inline-field">
              <span data-i18n="lblTol">Tol.</span>
              <select id="select-tolerance" class="sayr-select">
                <option value="5">±5¢</option>
                <option value="8" selected>±8¢</option>
                <option value="12">±12¢</option>
              </select>
            </label>

            <label class="sayr-inline-field">
              <span data-i18n="lblWindow">Janela</span>
              <select id="select-window" class="sayr-select">
                <option value="6">6s</option>
                <option value="10" selected>10s</option>
                <option value="16">16s</option>
              </select>
            </label>

            <button type="button" id="btn-histogram" class="sayr-btn is-active" aria-pressed="true" title="Histograma de densidade de pitch no eixo Y">
              <span class="sayr-btn-text" data-i18n="btnHistogram">Densidade</span>
            </button>

            <button type="button" id="btn-clear" class="sayr-btn">
              <span class="sayr-btn-text" data-i18n="btnClear">Limpar</span>
            </button>

            <button type="button" id="btn-zen-mode" class="sayr-btn sayr-btn-compact" aria-pressed="false" title="Modo Zen tela cheia (atalho Z)">
              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
              <span class="sayr-btn-text">Zen</span>
            </button>
          </div>
        </div>

        <!-- Barra Take Lab: Replay Lento (0.5x/0.75x/1x) + Loop A-B -->
        <div id="take-replay-bar" class="sayr-take-bar" role="toolbar" aria-label="Replay do Take e Loop A-B" hidden>
          <button type="button" id="btn-take-play" class="sayr-btn sayr-btn-primary" aria-pressed="false">
            <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
              <polygon points="7 4 19 12 7 20 7 4" fill="currentColor" stroke="none" />
            </svg>
            <span class="sayr-btn-text" data-i18n="btnPlay">Reproduzir</span>
          </button>
          <label class="sayr-inline-field">
            <span data-i18n="lblSpeed">Vel.</span>
            <select id="select-take-rate" class="sayr-select" aria-label="Velocidade de replay">
              <option value="0.5">0.5×</option>
              <option value="0.75">0.75×</option>
              <option value="1" selected>1.0×</option>
            </select>
          </label>
          <span id="take-time-readout" class="sayr-take-readout" dir="ltr">00:00 / 00:00</span>
          <div class="sayr-loop-group" role="group" aria-label="Loop A-B">
            <button type="button" id="btn-loop-a" class="sayr-btn sayr-btn-xs" title="Marcar início A na posição atual"><span class="sayr-btn-text" data-i18n="btnLoopA">Marcar A</span></button>
            <button type="button" id="btn-loop-b" class="sayr-btn sayr-btn-xs" title="Marcar fim B na posição atual"><span class="sayr-btn-text" data-i18n="btnLoopB">Marcar B</span></button>
            <button type="button" id="btn-loop-toggle" class="sayr-btn sayr-btn-xs" aria-pressed="false"><span class="sayr-btn-text" data-i18n="btnLoopToggle">Loop A–B</span></button>
            <button type="button" id="btn-loop-clear" class="sayr-btn sayr-btn-xs" title="Limpar marcadores A e B">Limpar A–B</button>
          </div>
          <button type="button" id="btn-take-dl-audio" class="sayr-btn sayr-btn-xs"><span class="sayr-btn-text" data-i18n="btnDlAudio">Baixar Áudio</span></button>
          <button type="button" id="btn-take-exit" class="sayr-btn sayr-btn-xs"><span class="sayr-btn-text" data-i18n="btnExitReview">Voltar ao Vivo</span></button>
        </div>
      </section>

      <!-- GAVETA LATERAL EDITORIAL (3 ABAS + DICA DIDÁTICA CONTEXTUAL) -->
      <aside id="lab-drawer" class="sayr-drawer" aria-label="Assistente de Intonação e Calibração">
        <div class="sayr-context-tip">
          <p id="context-tip-text"></p>
          <button type="button" id="btn-context-guide" class="sayr-btn sayr-btn-xs"><span class="sayr-btn-text" data-i18n="btnGuide">Guia</span></button>
        </div>

        <div class="sayr-tabs" role="tablist" aria-label="Seções do Painel">
          <button type="button" id="tab-btn-analysis" class="sayr-tab is-active" role="tab" aria-selected="true" aria-controls="tab-panel-analysis" data-i18n="tabAnalysis">
            Análise
          </button>
          <button type="button" id="tab-btn-tuning" class="sayr-tab" role="tab" aria-selected="false" aria-controls="tab-panel-tuning" data-i18n="tabTuning">
            Afinação &amp; A/B
          </button>
          <button type="button" id="tab-btn-studio" class="sayr-tab" role="tab" aria-selected="false" aria-controls="tab-panel-studio" data-i18n="tabStudio">
            Estúdio
          </button>
        </div>

        <!-- ABA 1: ANÁLISE AO VIVO, EXPRESSÃO & EVOLUÇÃO -->
        <div id="tab-panel-analysis" class="sayr-tab-panel" role="tabpanel" aria-labelledby="tab-btn-analysis">
          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2 data-i18n="cardDiag">Diagnóstico ao Vivo</h2>
              <span id="diag-sample-count" class="sayr-badge">0 amostras</span>
            </div>
            <div id="diag-summary" class="sayr-diag-summary">
              Toque ou cante para iniciar o diagnóstico por grau, microtons e Jins.
            </div>
            <div id="diag-degrees-list" class="sayr-diag-list"></div>
          </section>

          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2 data-i18n="cardExpr">Expressão &amp; Ataque</h2>
              <span id="expr-habit-badge" class="sayr-badge">Aguardando</span>
            </div>
            <div class="sayr-expr-grid">
              <div class="sayr-expr-box">
                <small>Vibrato (Hazza)</small>
                <strong id="expr-vibrato-val" dir="ltr">—</strong>
                <span id="expr-vibrato-meta">Sem oscilação</span>
              </div>
              <div class="sayr-expr-box">
                <small>Ataque (0–150ms)</small>
                <strong id="expr-attack-val" dir="ltr">—</strong>
                <span id="expr-attack-meta">Sustent.: <b id="expr-sustain-val" dir="ltr">—</b></span>
              </div>
            </div>
          </section>

          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2>Evolução do Autoestudo</h2>
              <button type="button" id="btn-save-progress" class="sayr-btn sayr-btn-xs" title="Registrar precisão atual no histórico">Registrar</button>
            </div>
            <div id="progress-bars-wrap" class="sayr-progress-bars" dir="ltr"></div>
            <p id="progress-meta-text" class="sayr-hint">Conclua um Call &amp; Lock ou clique em Registrar para acompanhar sua evolução.</p>
          </section>
        </div>

        <!-- ABA 2: ESCOLAS, COMPARADOR A/B, CALIBRAÇÃO & LAB EXPERIMENTAL -->
        <div id="tab-panel-tuning" class="sayr-tab-panel" role="tabpanel" aria-labelledby="tab-btn-tuning" hidden>
          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2 data-i18n="cardSchools">Escolas &amp; Comparador A/B</h2>
            </div>
            <div class="sayr-preset-row">
              <select id="select-regional-preset" class="sayr-select" aria-label="Escola regional de entonação"></select>
              <button type="button" id="btn-apply-preset" class="sayr-btn sayr-btn-xs"><span class="sayr-btn-text" data-i18n="btnApply">Aplicar</span></button>
            </div>
            <div class="sayr-comp-table-wrap" dir="ltr">
              <table class="sayr-comp-table" aria-label="Tabela comparativa 24-TET, 53-TET e Zalzal">
                <thead>
                  <tr>
                    <th>Grau</th>
                    <th>24-TET</th>
                    <th>53-TET</th>
                    <th>Zalzal</th>
                    <th>A/B</th>
                  </tr>
                </thead>
                <tbody id="comparison-table-body"></tbody>
              </table>
            </div>
          </section>

          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2 data-i18n="cardCalib">Calibração por Grau</h2>
              <button type="button" id="btn-reset-offsets" class="sayr-btn sayr-btn-xs"><span class="sayr-btn-text" data-i18n="btnReset">Resetar</span></button>
            </div>
            <p class="sayr-hint">Clique na nota para ouvir o alvo ou deslize para esculpir o estilo regional ou experimental (±35¢).</p>
            <div id="calib-degrees-list" class="sayr-calib-list"></div>

            <div class="sayr-scl-actions">
              <label class="sayr-btn sayr-btn-xs sayr-file-btn">
                <span class="sayr-btn-text" data-i18n="btnImportScl">Importar .scl</span>
                <input id="input-import-scl" type="file" accept=".scl,text/plain" hidden />
              </label>
              <button type="button" id="btn-export-scl" class="sayr-btn sayr-btn-xs"><span class="sayr-btn-text" data-i18n="btnExportScl">Exportar .scl</span></button>
            </div>
          </section>

          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2>Lab Experimental (EDO &amp; Razões)</h2>
            </div>
            <p class="sayr-hint">Gere qualquer divisão N-TET ou digite frações acústicas e teste ao vivo ou exporte em .scl para sua DAW.</p>
            <div class="sayr-preset-row">
              <select id="select-edo-gen" class="sayr-select" aria-label="Divisão N-TET (EDO)"></select>
              <button type="button" id="btn-gen-edo" class="sayr-btn sayr-btn-xs">Gerar EDO</button>
            </div>
            <label class="sayr-field-stack">
              <span>Razões ou Cents (ex: 9/8, 7/6, 5/4, 11/8, 3/2, 7/4, 2/1)</span>
              <input id="input-custom-ratios" type="text" class="sayr-select" dir="ltr" value="9/8, 7/6, 5/4, 11/8, 3/2, 7/4, 2/1" />
            </label>
            <button type="button" id="btn-apply-ratios" class="sayr-btn sayr-btn-xs">Aplicar Razões no Palco (.scl)</button>
          </section>
        </div>

        <!-- ABA 3: ESTÚDIO, ENTRADA YIN, .SAYRPACK & EXPORTAÇÃO -->
        <div id="tab-panel-studio" class="sayr-tab-panel" role="tabpanel" aria-labelledby="tab-btn-studio" hidden>
          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2 data-i18n="cardInput">Entrada &amp; Detector YIN</h2>
              <span id="wake-lock-badge" class="sayr-badge">Tela: Auto</span>
            </div>

            <label class="sayr-field-stack">
              <span>Dispositivo de Áudio</span>
              <select id="select-input-device" class="sayr-select">
                <option value="">Entrada padrão do sistema</option>
              </select>
            </label>

            <label class="sayr-field-stack">
              <span>Noise Gate: <strong id="noise-gate-value" dir="ltr">0.008</strong></span>
              <input id="input-noise-gate" type="range" min="0.002" max="0.040" step="0.001" value="0.008" />
            </label>

            <label class="sayr-field-stack">
              <span>Sub-harmônicos (Graves)</span>
              <select id="select-bass-bias" class="sayr-select">
                <option value="BALANCED">Equilibrado</option>
                <option value="BASS_BOOST">Reforço Bordões (Oud/Cello)</option>
                <option value="STRICT_TREBLE">Agudos Estritos (Voz/Ney/Violino)</option>
              </select>
            </label>
          </section>

          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2>Pacote Portátil (.sayrpack)</h2>
            </div>
            <p class="sayr-hint">Salve ou compartilhe com alunos a afinação, calibração por grau e arquivo .scl em um único pacote.</p>
            <div class="sayr-scl-actions">
              <button type="button" id="btn-export-pack" class="sayr-btn sayr-btn-xs"><span class="sayr-btn-text" data-i18n="btnExportPack">Exportar .sayrpack</span></button>
              <label class="sayr-btn sayr-btn-xs sayr-file-btn">
                <span class="sayr-btn-text" data-i18n="btnImportPack">Importar .sayrpack</span>
                <input id="input-import-pack" type="file" accept=".sayrpack,.oudpack,.json,application/json" hidden />
              </label>
            </div>
          </section>

          <section class="sayr-card">
            <div class="sayr-card-head">
              <h2 data-i18n="cardExport">Exportar Sessão</h2>
            </div>
            <div class="sayr-export-grid">
              <button type="button" id="btn-export-csv" class="sayr-btn">CSV</button>
              <button type="button" id="btn-export-json" class="sayr-btn">JSON</button>
              <button type="button" id="btn-export-png" class="sayr-btn">PNG</button>
            </div>
          </section>
        </div>
      </aside>
    </main>

    <!-- MODAL GUIA DIDÁTICO & LABORATÓRIO MICROTONAL -->
    <div id="guide-modal-backdrop" class="sayr-guide-backdrop" hidden>
      <div class="sayr-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-modal-heading">
        <div class="sayr-guide-header">
          <div>
            <span class="sayr-eyebrow">SAYR AUDIO LABS · GUIA DIDÁTICO</span>
            <h2 id="guide-modal-heading" data-i18n="guideTitle">Autoestudo &amp; Laboratório Microtonal</h2>
          </div>
          <div class="sayr-guide-head-right">
            <input
              id="guide-search-input"
              type="search"
              class="sayr-select sayr-guide-search"
              data-i18n-placeholder="guideSearchPlaceholder"
              placeholder="Buscar no guia (ex: 53-TET, Blues, Espectral, .scl)..."
            />
            <button type="button" id="btn-guide-close" class="sayr-btn sayr-btn-compact" aria-label="Fechar guia">
              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>
          </div>
        </div>
        <div class="sayr-guide-layout">
          <nav id="guide-chapter-nav" class="sayr-guide-nav" aria-label="Capítulos do Guia"></nav>
          <article id="guide-chapter-body" class="sayr-guide-body"></article>
        </div>
      </div>
    </div>

    <!-- PALETA DE COMANDOS RÁPIDOS (⌘K / Ctrl+K) -->
    <div id="cmd-palette-backdrop" class="sayr-cmd-backdrop" hidden>
      <div class="sayr-cmd-dialog" role="dialog" aria-modal="true" aria-label="Paleta de Comandos">
        <div class="sayr-cmd-head">
          <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <line x1="16" y1="16" x2="20.5" y2="20.5" />
          </svg>
          <input
            id="cmd-palette-input"
            type="search"
            class="sayr-cmd-input"
            autocomplete="off"
            data-i18n-placeholder="cmdPlaceholder"
            placeholder="Buscar Maqam, tema, escola, idioma ou comando..."
          />
          <kbd class="sayr-kbd">ESC</kbd>
        </div>
        <ul id="cmd-palette-list" class="sayr-cmd-list" role="listbox"></ul>
      </div>
    </div>

    <!-- Toast de Status -->
    <div id="sayr-toast" class="sayr-toast" role="status" aria-live="polite" hidden></div>
  </div>

  <script type="module" src="./js/main.js"></script>
</body>
</html>
`;

// =========================================================================
// 4. STYLES/MELOGRAPH.CSS v2.0 — DESIGN SYSTEM DE ESTÚDIO SAYR AUDIO LABS
// =========================================================================
const MELOGRAPH_CSS_V2 = `:root {
  --bg-primary: #12100e;
  --bg-stage: #12100e;
  --bg-panel: #191512;
  --bg-elevated: #211c17;
  --bg-control: #2a241e;
  --gutter-bg: #15120f;
  --border-subtle: rgba(239, 230, 216, 0.14);
  --border-strong: rgba(239, 230, 216, 0.28);

  --text-primary: #f4ece0;
  --text-muted: #c2b6a6;
  --accent-gold: #e2b963;
  --accent-micro: #cca4e8;
  --accent-compare: #6ec0ff;
  --status-ok: #5cd69a;
  --status-warn: #f0a94d;
  --status-danger: #f07575;

  --radius-sm: 7px;
  --radius-md: 11px;
  --radius-lg: 15px;
  --shadow-soft: 0 10px 28px rgba(0, 0, 0, 0.32);
  --shadow-modal: 0 24px 64px rgba(0, 0, 0, 0.56);
  --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  padding: 0;
  height: 100%;
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 13.5px;
  line-height: 1.4;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}

.sayr-app {
  display: grid;
  grid-template-rows: auto auto 1fr;
  height: 100dvh;
  width: 100vw;
}

/* ÍCONES SVG AUTORAIS */
.sayr-ico {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
}

.sayr-kbd-inline {
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  opacity: 0.85;
}

/* =========================================================================
   COMMAND BAR DE ESTÚDIO (SAYR AUDIO LABS)
   ========================================================================= */
.sayr-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 8px 14px;
  background: linear-gradient(180deg, var(--bg-elevated) 0%, var(--bg-panel) 100%);
  border-bottom: 1px solid var(--border-subtle);
  position: relative;
  z-index: 20;
}

.sayr-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-inline-end: 6px;
}

.sayr-brand-svg {
  color: var(--accent-gold);
  flex-shrink: 0;
}

.sayr-brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.12;
}

.sayr-eyebrow {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.16em;
  color: var(--accent-gold);
  opacity: 0.92;
}

.sayr-brand-text strong {
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: -0.01em;
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.sayr-brand-text small {
  font-size: 10.5px;
  font-weight: 500;
  color: var(--text-muted);
}

.sayr-toolbar-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.sayr-pill-group {
  padding: 3px;
  border-radius: 10px;
  background: var(--bg-primary);
  border: 1px solid var(--border-subtle);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.18);
}

.sayr-audio-group {
  margin-inline-start: auto;
}

.sayr-sep {
  width: 1px;
  height: 18px;
  background: var(--border-subtle);
  margin: 0 3px;
}

.sayr-select,
.sayr-btn,
.sayr-a4-control input {
  background: var(--bg-control);
  color: var(--text-primary);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  font-family: inherit;
  font-size: 12.2px;
  height: 30px;
  padding: 0 9px;
}

.sayr-pill-group .sayr-select {
  height: 25px;
  background: transparent;
  border-color: transparent;
  padding: 0 7px;
  font-weight: 600;
}

.sayr-pill-group .sayr-select:hover {
  background: var(--bg-control);
}

.sayr-select-wide {
  min-width: 132px;
}

.sayr-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  font-weight: 600;
  white-space: nowrap;
  transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}

.sayr-btn:hover {
  border-color: var(--border-strong);
  background: var(--bg-elevated);
}

.sayr-btn:focus-visible,
.sayr-select:focus-visible,
.sayr-tab:focus-visible,
.sayr-swatch-btn:focus-visible,
input:focus-visible {
  outline: 2px solid var(--accent-gold);
  outline-offset: 1px;
}

.sayr-btn-primary {
  border-color: rgba(226, 185, 99, 0.45);
}

.sayr-btn-guide {
  background: rgba(226, 185, 99, 0.12);
  border-color: rgba(226, 185, 99, 0.48);
  color: var(--accent-gold);
}

.sayr-btn-primary.is-active,
.sayr-btn.is-active {
  background: rgba(226, 185, 99, 0.18);
  border-color: var(--accent-gold);
  color: var(--accent-gold);
}

.sayr-btn-primary.is-listening {
  background: rgba(92, 214, 154, 0.16);
  border-color: var(--status-ok);
  color: var(--status-ok);
  box-shadow: 0 0 0 2px rgba(92, 214, 154, 0.14);
}

.sayr-btn-rec.is-recording {
  background: rgba(240, 117, 117, 0.2);
  border-color: var(--status-danger);
  color: var(--status-danger);
  box-shadow: 0 0 0 2px rgba(240, 117, 117, 0.16);
}

.sayr-btn-compact {
  padding: 0 8px;
}

.sayr-btn-xs {
  height: 25px;
  font-size: 11.5px;
  padding: 0 9px;
}

/* SLIDERS CUSTOMIZADOS (ESTÚDIO) */
input[type="range"] {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: var(--bg-control);
  border: 1px solid var(--border-subtle);
  cursor: pointer;
}

input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--accent-gold);
  border: 2px solid var(--bg-primary);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
}

input[type="range"]::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--accent-gold);
  border: 2px solid var(--bg-primary);
}

/* POPOVER UNIFICADO & GALERIA DE 16 SWATCHES */
.sayr-popover-anchor {
  position: relative;
}

.sayr-popover {
  position: absolute;
  top: calc(100% + 8px);
  inset-inline-end: 0;
  width: 332px;
  max-width: 92vw;
  padding: 13px;
  border-radius: var(--radius-md);
  background: var(--bg-panel);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow-modal);
  z-index: 45;
}

.sayr-popover[hidden] {
  display: none;
}

.sayr-pop-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sayr-pop-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  align-items: end;
}

.sayr-swatch-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 5px;
  padding: 7px;
  border-radius: var(--radius-sm);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
}

.sayr-swatch-btn {
  height: 22px;
  padding: 0;
  border-radius: 5px;
  border: 1.5px solid var(--border-subtle);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: var(--sw-bg, #12100e);
  transition: transform 120ms ease, border-color 120ms ease;
}

.sayr-swatch-btn:hover {
  transform: scale(1.1);
}

.sayr-swatch-btn.is-active {
  border-color: var(--accent-gold);
  box-shadow: 0 0 0 2px rgba(226, 185, 99, 0.35);
}

.sayr-swatch-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--sw-accent, #e2b963);
}

.sayr-swatch-dot-micro {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--sw-micro, #cca4e8);
}

.sayr-pop-actions {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--border-subtle);
}

/* VU METER + GATE + CLIP */
.sayr-vu-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 7px;
  height: 30px;
  background: var(--bg-primary);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}

.sayr-vu-track {
  position: relative;
  width: 58px;
  height: 7px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  overflow: hidden;
}

.sayr-vu-fill {
  height: 100%;
  width: var(--vu-pct, 0%);
  background: linear-gradient(90deg, var(--status-ok) 0%, var(--accent-gold) 78%, var(--status-danger) 100%);
  transition: width 45ms linear;
}

.sayr-vu-gate {
  position: absolute;
  top: 0;
  bottom: 0;
  left: var(--gate-pct, 16%);
  width: 2px;
  background: var(--text-primary);
  opacity: 0.78;
}

.sayr-clip-led {
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 800;
  color: var(--text-muted);
  opacity: 0.42;
}

.sayr-clip-led.is-clipping {
  color: var(--status-danger);
  opacity: 1;
}

.sayr-a4-control {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 11.5px;
  color: var(--text-muted);
  height: 30px;
  padding: 0 7px;
  border-radius: var(--radius-sm);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
}

.sayr-a4-control input {
  width: 52px;
  height: 22px;
  text-align: center;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  padding: 0 4px;
  border: none;
  background: var(--bg-control);
}

/* =========================================================================
   ESTROBO ÓPTICO DE BANCADA (±4¢)
   ========================================================================= */
.sayr-strobe-hud {
  display: grid;
  grid-template-columns: minmax(175px, 230px) 1fr minmax(230px, 320px);
  align-items: center;
  gap: 16px;
  padding: 8px 16px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-subtle);
}

.sayr-hud-note {
  display: flex;
  align-items: center;
  gap: 11px;
}

.sayr-hud-note-main {
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1;
  min-width: 52px;
  font-variant-numeric: tabular-nums;
}

.sayr-hud-note-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sayr-hud-degree-meta {
  font-size: 11.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sayr-hud-dir-badge {
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.sayr-hud-meter-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
}

.sayr-hud-track {
  position: relative;
  height: 18px;
  border-radius: 999px;
  background: var(--bg-primary);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
  box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.25);
}

.sayr-hud-strobe-band {
  position: absolute;
  inset: 0;
  opacity: 0.26;
  background-image: repeating-linear-gradient(
    90deg,
    transparent 0px,
    transparent 12px,
    var(--accent-gold) 12px,
    var(--accent-gold) 18px,
    transparent 18px,
    transparent 24px
  );
  background-position: var(--strobe-pos, 0px) 0;
  transition: opacity 150ms ease;
}

.sayr-strobe-hud[data-state="idle"] .sayr-hud-strobe-band {
  opacity: 0.06;
}

.sayr-strobe-hud[data-state="locked"] .sayr-hud-strobe-band {
  opacity: 0.42;
  background-image: repeating-linear-gradient(
    90deg,
    transparent 0px,
    transparent 12px,
    var(--status-ok) 12px,
    var(--status-ok) 18px,
    transparent 18px,
    transparent 24px
  );
}

.sayr-hud-center-zone {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 46%;
  width: 8%;
  background: rgba(92, 214, 154, 0.22);
  border-inline: 1px solid rgba(92, 214, 154, 0.52);
}

.sayr-hud-center-tick {
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(50% - 0.5px);
  width: 1px;
  background: var(--text-primary);
  opacity: 0.45;
}

.sayr-hud-needle {
  position: absolute;
  top: 2px;
  bottom: 2px;
  width: 6px;
  border-radius: 3px;
  left: calc(var(--needle-pct, 50%) - 3px);
  background: var(--accent-gold);
  transition: left 40ms linear, background-color 120ms ease;
}

.sayr-hud-scale {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 9.5px;
  color: var(--text-muted);
  padding: 0 4px;
  opacity: 0.78;
}

.sayr-hud-scale .is-zero {
  color: var(--accent-gold);
  font-weight: 700;
}

.sayr-strobe-hud[data-state="locked"] .sayr-hud-note-main,
.sayr-strobe-hud[data-state="locked"] .sayr-hud-cents,
.sayr-strobe-hud[data-state="locked"] .sayr-hud-dir-badge {
  color: var(--status-ok);
}

.sayr-strobe-hud[data-state="locked"] .sayr-hud-needle {
  background: var(--status-ok);
  box-shadow: 0 0 12px var(--status-ok);
}

.sayr-strobe-hud[data-state="in-tune"] .sayr-hud-needle {
  background: var(--status-ok);
}

.sayr-strobe-hud[data-state="close"] .sayr-hud-needle,
.sayr-strobe-hud[data-state="close"] .sayr-hud-dir-badge {
  color: var(--status-warn);
}

.sayr-strobe-hud[data-state="close"] .sayr-hud-needle {
  background: var(--status-warn);
}

.sayr-strobe-hud[data-state="out"] .sayr-hud-needle {
  background: var(--status-danger);
}

.sayr-strobe-hud[data-state="out"] .sayr-hud-dir-badge {
  color: var(--status-danger);
}

.sayr-strobe-hud[data-state="idle"] .sayr-hud-needle {
  background: var(--text-muted);
  opacity: 0.4;
}

.sayr-strobe-hud[data-holding="1"] {
  opacity: 0.72;
}

.sayr-hud-readouts {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.sayr-hud-pill {
  padding: 4px 8px;
  border-radius: var(--radius-sm);
  background: var(--bg-primary);
  border: 1px solid var(--border-subtle);
  white-space: nowrap;
}

.sayr-hud-cents {
  font-size: 14.5px;
  font-weight: 800;
  min-width: 66px;
  text-align: right;
}

.sayr-hud-komas {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--accent-compare);
  min-width: 62px;
  text-align: right;
}

.sayr-hud-hz {
  font-size: 11px;
  color: var(--text-muted);
}

/* =========================================================================
   WORKSPACE: FULL-SCREEN CANVAS + TABBED DRAWER
   ========================================================================= */
.sayr-workspace {
  display: grid;
  grid-template-columns: 1fr 352px;
  min-height: 0;
  overflow: hidden;
}

.sayr-workspace.is-drawer-closed {
  grid-template-columns: 1fr 0px;
}

.sayr-stage {
  display: grid;
  grid-template-rows: 1fr auto auto;
  min-height: 0;
  position: relative;
  background: var(--bg-stage);
}

.sayr-canvas-wrap {
  position: relative;
  min-height: 0;
  width: 100%;
  height: 100%;
}

#melograph-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.sayr-stage-pill {
  position: absolute;
  top: 40px;
  left: 102px;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(18, 16, 14, 0.9);
  border: 1px solid var(--accent-gold);
  color: #f4ece0;
  font-family: var(--font-mono);
  font-size: 11.5px;
  box-shadow: var(--shadow-soft);
  pointer-events: none;
}

.sayr-stage-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  background: var(--bg-panel);
  border-top: 1px solid var(--border-subtle);
}

.sayr-bar-cluster {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.sayr-bar-right {
  margin-inline-start: auto;
}

.sayr-inline-field {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--text-muted);
}

.sayr-take-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 7px 14px;
  background: var(--bg-elevated);
  border-top: 1px solid var(--border-strong);
}

.sayr-take-bar[hidden] {
  display: none;
}

.sayr-take-readout {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--accent-gold);
  min-width: 114px;
}

.sayr-loop-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* =========================================================================
   SIDE DRAWER EDITORIAL (3 ABAS + MINI-BARRAS DE DIAGNÓSTICO)
   ========================================================================= */
.sayr-drawer {
  background: var(--bg-panel);
  border-inline-start: 1px solid var(--border-subtle);
  overflow-y: auto;
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sayr-workspace.is-drawer-closed .sayr-drawer {
  display: none;
}

.sayr-context-tip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 11px;
  border-radius: var(--radius-md);
  background: rgba(226, 185, 99, 0.08);
  border: 1px solid rgba(226, 185, 99, 0.28);
}

.sayr-context-tip p {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.38;
  color: var(--text-primary);
}

.sayr-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding: 3px;
  border-radius: var(--radius-md);
  background: var(--bg-primary);
  border: 1px solid var(--border-subtle);
}

.sayr-tab {
  height: 28px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
}

.sayr-tab.is-active {
  background: var(--bg-elevated);
  color: var(--accent-gold);
  border-color: var(--border-subtle);
}

.sayr-tab-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sayr-tab-panel[hidden] {
  display: none;
}

.sayr-card {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sayr-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sayr-card-head h2 {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--accent-gold);
}

.sayr-badge {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-muted);
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
}

.sayr-hint {
  margin: 0;
  font-size: 11.5px;
  color: var(--text-muted);
}

.sayr-diag-summary {
  font-size: 11.8px;
  color: var(--text-primary);
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
}

.sayr-diag-list,
.sayr-calib-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sayr-diag-row {
  display: grid;
  grid-template-columns: 56px 1fr 48px;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--border-subtle);
  font-size: 11.5px;
}

.sayr-diag-row[data-status="LOCKED"] {
  border-color: rgba(92, 214, 154, 0.36);
}

.sayr-diag-row[data-status="SHARP"],
.sayr-diag-row[data-status="FLAT"] {
  border-color: rgba(240, 169, 77, 0.42);
}

.sayr-diag-row .is-micro {
  color: var(--accent-micro);
}

.sayr-diag-center {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.sayr-diag-meta {
  font-size: 10.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sayr-diag-meter {
  position: relative;
  height: 5px;
  border-radius: 999px;
  background: var(--bg-primary);
  overflow: hidden;
}

.sayr-diag-meter::after {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1px;
  background: var(--text-muted);
  opacity: 0.45;
}

.sayr-diag-bar {
  position: absolute;
  top: 0;
  bottom: 0;
  left: var(--bar-left, 48%);
  width: var(--bar-width, 4%);
  border-radius: 999px;
  background: var(--status-warn);
}

.sayr-diag-row[data-status="LOCKED"] .sayr-diag-bar {
  background: var(--status-ok);
}

.sayr-diag-cents {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  text-align: right;
}

.sayr-expr-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.sayr-expr-box {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 9px;
  border-radius: var(--radius-sm);
  background: var(--bg-primary);
  border: 1px solid var(--border-subtle);
}

.sayr-expr-box small {
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.sayr-expr-box strong {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 13.5px;
  color: var(--accent-gold);
}

.sayr-expr-box span {
  font-size: 11px;
  color: var(--text-muted);
}

.sayr-preset-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 6px;
  align-items: center;
}

.sayr-comp-table-wrap {
  overflow-x: auto;
}

.sayr-comp-table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
}

.sayr-comp-table th,
.sayr-comp-table td {
  padding: 4.5px 4px;
  text-align: right;
  border-bottom: 1px solid var(--border-subtle);
  white-space: nowrap;
}

.sayr-comp-table th:first-child,
.sayr-comp-table td:first-child {
  text-align: left;
  font-family: var(--font-sans);
  font-weight: 600;
}

.sayr-comp-table th {
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 700;
}

.sayr-comp-table tr.is-micro td:first-child {
  color: var(--accent-micro);
}

.sayr-comp-ab-btn {
  height: 22px;
  padding: 0 7px;
  font-size: 10.5px;
}

.sayr-calib-row {
  display: grid;
  grid-template-columns: 64px 1fr 48px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.sayr-calib-note-btn {
  text-align: start;
  justify-content: flex-start;
  height: 26px;
  padding: 0 6px;
  font-size: 11.5px;
}

.sayr-calib-note-btn.is-micro {
  color: var(--accent-micro);
  border-color: rgba(204, 164, 232, 0.42);
}

.sayr-calib-val {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  text-align: right;
  color: var(--text-muted);
}

.sayr-scl-actions,
.sayr-export-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
  gap: 6px;
}

.sayr-file-btn {
  position: relative;
  overflow: hidden;
}

.sayr-field-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11.5px;
  color: var(--text-muted);
}

/* =========================================================================
   MODAL GUIA DIDÁTICO EDITORIAL
   ========================================================================= */
.sayr-guide-backdrop {
  position: fixed;
  inset: 0;
  z-index: 55;
  background: rgba(0, 0, 0, 0.68);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
}

.sayr-guide-backdrop[hidden] {
  display: none;
}

.sayr-guide-dialog {
  width: min(940px, 96vw);
  max-height: 86dvh;
  display: grid;
  grid-template-rows: auto 1fr;
  background: var(--bg-panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-modal);
  overflow: hidden;
}

.sayr-guide-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 15px 20px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-subtle);
}

.sayr-guide-header h2 {
  margin: 2px 0 0;
  font-size: 17px;
  font-weight: 700;
}

.sayr-guide-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sayr-guide-search {
  width: min(310px, 60vw);
}

.sayr-guide-layout {
  display: grid;
  grid-template-columns: 254px 1fr;
  min-height: 0;
  overflow: hidden;
}

.sayr-guide-nav {
  border-inline-end: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.sayr-guide-nav-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  text-align: start;
  padding: 9px 11px;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-primary);
  font-family: inherit;
  cursor: pointer;
}

.sayr-guide-nav-btn small {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-muted);
}

.sayr-guide-nav-btn span {
  font-size: 12.5px;
  font-weight: 600;
}

.sayr-guide-nav-btn:hover {
  background: var(--bg-control);
}

.sayr-guide-nav-btn.is-active {
  background: rgba(226, 185, 99, 0.14);
  border-color: rgba(226, 185, 99, 0.44);
  color: var(--accent-gold);
}

.sayr-guide-body {
  overflow-y: auto;
  padding: 22px 26px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sayr-guide-badge {
  align-self: flex-start;
  color: var(--accent-gold);
}

.sayr-guide-title {
  margin: 0;
  font-size: 21px;
  letter-spacing: -0.015em;
  line-height: 1.25;
}

.sayr-guide-lead {
  margin: 0;
  font-size: 14px;
  color: var(--text-muted);
  line-height: 1.55;
}

.sayr-guide-section {
  padding: 13px 15px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
}

.sayr-guide-section h4 {
  margin: 0 0 6px;
  font-size: 13.5px;
  color: var(--accent-gold);
}

.sayr-guide-section p {
  margin: 0;
  font-size: 13px;
  line-height: 1.58;
  color: var(--text-primary);
}

.sayr-guide-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 6px;
}

/* =========================================================================
   PALETA ⌘K, EVOLUÇÃO, MODO ZEN & TOAST
   ========================================================================= */
.sayr-cmd-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.62);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: min(14vh, 110px);
}

.sayr-cmd-backdrop[hidden] {
  display: none;
}

.sayr-cmd-dialog {
  width: min(560px, 92vw);
  background: var(--bg-panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-modal);
  overflow: hidden;
}

.sayr-cmd-head {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 13px;
  border-bottom: 1px solid var(--border-subtle);
  color: var(--text-muted);
}

.sayr-cmd-input {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-family: inherit;
  font-size: 14px;
  outline: none;
}

.sayr-kbd {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  color: var(--text-muted);
}

.sayr-cmd-list {
  list-style: none;
  margin: 0;
  padding: 6px;
  max-height: 320px;
  overflow-y: auto;
}

.sayr-cmd-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 13px;
}

.sayr-cmd-item.is-selected {
  background: var(--bg-control);
  color: var(--accent-gold);
}

.sayr-cmd-group {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-muted);
  min-width: 82px;
}

.sayr-cmd-empty {
  padding: 14px;
  text-align: center;
  color: var(--text-muted);
  font-size: 12.5px;
}

.sayr-app.is-zen {
  grid-template-rows: auto 1fr;
}

.sayr-app.is-zen .sayr-topbar,
.sayr-app.is-zen .sayr-drawer {
  display: none;
}

.sayr-app.is-zen .sayr-workspace {
  grid-template-columns: 1fr;
}

.sayr-progress-bars {
  display: flex;
  align-items: flex-end;
  gap: 5px;
  height: 54px;
  padding: 6px 5px 3px;
  border-radius: var(--radius-sm);
  background: var(--bg-primary);
  border: 1px solid var(--border-subtle);
}

.sayr-prog-col {
  flex: 1;
  min-width: 10px;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
}

.sayr-prog-bar {
  width: 100%;
  border-radius: 3px 3px 0 0;
  background: var(--accent-gold);
  min-height: 4px;
}

.sayr-prog-bar.is-high {
  background: var(--status-ok);
}

.sayr-toast {
  position: fixed;
  bottom: 18px;
  inset-inline-end: 18px;
  z-index: 70;
  padding: 9px 14px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--accent-gold);
  color: var(--text-primary);
  font-size: 12.5px;
  box-shadow: var(--shadow-soft);
}

/* =========================================================================
   RESPONSIVO MOBILE / TABLET (ZERO OVERFLOW HORIZONTAL)
   ========================================================================= */
@media (max-width: 980px) {
  html,
  body {
    overflow-x: hidden;
    overflow-y: auto;
  }

  .sayr-app {
    height: auto;
    min-height: 100dvh;
    width: 100%;
    max-width: 100vw;
  }

  .sayr-audio-group,
  .sayr-bar-right {
    margin-inline-start: 0;
  }

  .sayr-strobe-hud {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .sayr-hud-readouts {
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .sayr-workspace,
  .sayr-workspace.is-drawer-closed {
    grid-template-columns: 1fr;
  }

  .sayr-canvas-wrap {
    height: 54dvh;
    min-height: 300px;
  }

  .sayr-drawer {
    border-inline-start: none;
    border-top: 1px solid var(--border-subtle);
  }

  .sayr-guide-layout {
    grid-template-columns: 1fr;
  }

  .sayr-guide-nav {
    border-inline-end: none;
    border-bottom: 1px solid var(--border-subtle);
    flex-direction: row;
    overflow-x: auto;
  }

  .sayr-guide-nav-btn {
    min-width: 170px;
  }
}
`;

plannedWrites.push(
  { relPath: "js/ui/melographCanvas.js", content: MELOGRAPH_CANVAS_V2_JS, action: "ATUALIZAR" },
  { relPath: "js/ui/strobeHudView.js", content: STROBE_HUD_V2_JS, action: "ATUALIZAR" },
  { relPath: "index.html", content: INDEX_HTML_V2, action: "ATUALIZAR" },
  { relPath: "styles/melograph.css", content: MELOGRAPH_CSS_V2, action: "ATUALIZAR" }
);

// =========================================================================
// 5. PATCH CIRÚRGICO: styles/themes.css (tokens de gutter e claro/escuro)
// =========================================================================
{
  const relPath = "styles/themes.css";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Tokens de gutter e superfícies refinadas nos temas claros e escuros",
      marker: "--gutter-bg:",
      anchor: ':root[data-color-scheme="light"] .sayr-vu-track,',
      replacement:
        ':root[data-color-scheme="dark"] {\n' +
        "  --gutter-bg: color-mix(in srgb, var(--bg-panel) 84%, #000000 16%);\n" +
        "}\n\n" +
        ':root[data-color-scheme="light"] {\n' +
        "  --gutter-bg: color-mix(in srgb, var(--bg-panel) 92%, #000000 8%);\n" +
        "}\n\n" +
        ':root[data-color-scheme="light"] .sayr-vu-track,'
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 6. PATCH CIRÚRGICO: js/core/meloI18n.js (Zero-Emoji / símbolos limpos)
// =========================================================================
{
  const relPath = "js/core/meloI18n.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = src
      .replace(/btnRecTake: "● /g, 'btnRecTake: "')
      .replace(/btnStopTake: "■ /g, 'btnStopTake: "')
      .replace(/btnPlay: "▶ /g, 'btnPlay: "')
      .replace(/btnPause: "⏸ /g, 'btnPause: "');
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 7. PATCH CIRÚRGICO: js/main.js (setButtonLabel, Swatches 16 Temas, Mini-barras Diagnóstico)
// =========================================================================
{
  const relPath = "js/main.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Referência #theme-swatch-grid em els",
      marker: "themeSwatchGrid:",
      anchor: '  selectTheme: /** @type {HTMLSelectElement} */ (document.getElementById("select-theme")),',
      replacement:
        '  selectTheme: /** @type {HTMLSelectElement} */ (document.getElementById("select-theme")),\n' +
        '  themeSwatchGrid: /** @type {HTMLElement} */ (document.getElementById("theme-swatch-grid")),'
    });

    src = patchOnce(relPath, src, {
      label: "Helper setButtonLabel preservando ícones SVG",
      marker: "function setButtonLabel(",
      anchor: "function showToast(",
      replacement:
        "/** @param {HTMLElement | null} el @param {string} text */\n" +
        "function setButtonLabel(el, text) {\n" +
        "  if (!el) return;\n" +
        '  const span = el.querySelector(".sayr-btn-text");\n' +
        "  if (span) span.textContent = text;\n" +
        "  else el.textContent = text;\n" +
        "}\n\n" +
        "function showToast("
    });

    // Preserva ícones SVG em Take Lab / Freeze / Clear
    src = src
      .replace(
        'els.btnTakeRec.textContent = rec ? "■ Parar Take" : "● Gravar Take";',
        'setButtonLabel(els.btnTakeRec, rec ? tMelo(state.lang, "btnStopTake") : tMelo(state.lang, "btnRecTake"));'
      )
      .replace(
        'els.btnTakePlay.textContent = info.playing ? "⏸ Pausar" : "▶ Reproduzir";',
        'setButtonLabel(els.btnTakePlay, info.playing ? tMelo(state.lang, "btnPause") : tMelo(state.lang, "btnPlay"));'
      )
      .replace(/els\.btnFreeze\.textContent = "Congelar";/g, 'setButtonLabel(els.btnFreeze, tMelo(state.lang, "btnFreeze"));')
      .replace(
        'els.btnFreeze.textContent = next ? "Retomar" : "Congelar";',
        'setButtonLabel(els.btnFreeze, next ? tMelo(state.lang, "btnResume") : tMelo(state.lang, "btnFreeze"));'
      )
      .replace(
        'els.btnTakeRec.textContent = "● Gravar Take";',
        'setButtonLabel(els.btnTakeRec, tMelo(state.lang, "btnRecTake"));'
      );

    // Atualiza populateThemeAndLangSelects para optgroups limpos (Zero-Emoji) + Galeria de 16 Swatches
    src = patchOnce(relPath, src, {
      label: "Optgroups limpos + Galeria de 16 Swatches em populateThemeAndLangSelects",
      marker: "els.themeSwatchGrid.replaceChildren()",
      anchor:
        "function populateThemeAndLangSelects() {\n" +
        "  els.selectTheme.replaceChildren();\n" +
        "  SAYR_THEMES.forEach((th) => {\n" +
        '    const opt = document.createElement("option");\n' +
        "    opt.value = th.id;\n" +
        '    opt.textContent = (th.scheme === "dark" ? "☾ " : "☀ ") + th.name;\n' +
        "    els.selectTheme.appendChild(opt);\n" +
        "  });\n" +
        "  els.selectTheme.value = state.themeId;",
      replacement:
        "function populateThemeAndLangSelects() {\n" +
        "  els.selectTheme.replaceChildren();\n" +
        '  const grpDark = document.createElement("optgroup");\n' +
        '  grpDark.label = "Escuros (8)";\n' +
        '  const grpLight = document.createElement("optgroup");\n' +
        '  grpLight.label = "Claros (8)";\n' +
        "  els.themeSwatchGrid.replaceChildren();\n" +
        "  SAYR_THEMES.forEach((th) => {\n" +
        '    const opt = document.createElement("option");\n' +
        "    opt.value = th.id;\n" +
        "    opt.textContent = th.name;\n" +
        '    if (th.scheme === "dark") grpDark.appendChild(opt);\n' +
        "    else grpLight.appendChild(opt);\n\n" +
        '    const sw = document.createElement("button");\n' +
        '    sw.type = "button";\n' +
        '    sw.className = "sayr-swatch-btn";\n' +
        "    sw.dataset.themeId = th.id;\n" +
        "    sw.title = th.name + (th.scheme === \"dark\" ? \" (Escuro)\" : \" (Claro)\");\n" +
        '    sw.setAttribute("aria-label", sw.title);\n' +
        '    sw.style.setProperty("--sw-bg", th.bgPrimary);\n' +
        '    sw.style.setProperty("--sw-accent", th.accentGold);\n' +
        '    sw.style.setProperty("--sw-micro", th.accentMicro);\n' +
        '    const d1 = document.createElement("span");\n' +
        '    d1.className = "sayr-swatch-dot";\n' +
        '    const d2 = document.createElement("span");\n' +
        '    d2.className = "sayr-swatch-dot-micro";\n' +
        "    sw.append(d1, d2);\n" +
        '    sw.addEventListener("click", () => applyTheme(th.id));\n' +
        "    els.themeSwatchGrid.appendChild(sw);\n" +
        "  });\n" +
        "  els.selectTheme.append(grpDark, grpLight);\n" +
        "  els.selectTheme.value = state.themeId;"
    });

    // Sincroniza estado ativo dos swatches em applyTheme
    src = patchOnce(relPath, src, {
      label: "Sincronizar swatches ativos em applyTheme",
      marker: 'els.themeSwatchGrid.querySelectorAll(".sayr-swatch-btn")',
      anchor:
        "  els.selectTheme.value = applied.id;\n" +
        "  canvasCtrl.refreshTheme();",
      replacement:
        "  els.selectTheme.value = applied.id;\n" +
        '  els.themeSwatchGrid.querySelectorAll(".sayr-swatch-btn").forEach((b) => {\n' +
        '    b.classList.toggle("is-active", b.getAttribute("data-theme-id") === applied.id);\n' +
        "  });\n" +
        "  canvasCtrl.refreshTheme();"
    });

    // Limpa símbolos ☾ / ☀ da paleta ⌘K
    src = src.replace(
      'label: (th.scheme === "dark" ? "☾ " : "☀ ") + th.name,',
      'label: (th.scheme === "dark" ? "Escuro · " : "Claro · ") + th.name,'
    );

    // Usa setButtonLabel em applyLanguage para preservar todos os ícones SVG
    src = patchOnce(relPath, src, {
      label: "Usar setButtonLabel em applyLanguage",
      marker: 'setButtonLabel(els.btnDrone, tMelo(state.lang, "btnDrone"));',
      anchor:
        '  els.btnDrone.textContent = tMelo(state.lang, "btnDrone");\n' +
        '  els.btnFreeze.textContent = canvasCtrl.isFrozen() ? tMelo(state.lang, "btnResume") : tMelo(state.lang, "btnFreeze");\n' +
        '  els.btnGhost.textContent = tMelo(state.lang, "btnGhost");\n' +
        '  els.btnCallLock.textContent = tMelo(state.lang, "btnCallLock");\n' +
        '  els.btnBlindLock.textContent = tMelo(state.lang, "btnBlind");\n' +
        '  els.btnPlayTarget.textContent = tMelo(state.lang, "btnPlayTarget");\n' +
        '  els.btnAbCompare.textContent = tMelo(state.lang, "btnAbCompare");\n' +
        '  els.btnHistogram.textContent = tMelo(state.lang, "btnHistogram");\n' +
        '  els.btnClear.textContent = tMelo(state.lang, "btnClear");\n' +
        '  els.btnTakeRec.textContent = takeRecorder.isRecording() ? tMelo(state.lang, "btnStopTake") : tMelo(state.lang, "btnRecTake");\n' +
        '  els.btnApplyPreset.textContent = tMelo(state.lang, "btnApply");\n' +
        '  els.btnResetOffsets.textContent = tMelo(state.lang, "btnReset");\n' +
        '  els.btnExportScl.textContent = tMelo(state.lang, "btnExportScl");',
      replacement:
        '  setButtonLabel(els.btnDrone, tMelo(state.lang, "btnDrone"));\n' +
        '  setButtonLabel(els.btnFreeze, canvasCtrl.isFrozen() ? tMelo(state.lang, "btnResume") : tMelo(state.lang, "btnFreeze"));\n' +
        '  setButtonLabel(els.btnGhost, tMelo(state.lang, "btnGhost"));\n' +
        '  setButtonLabel(els.btnCallLock, tMelo(state.lang, "btnCallLock"));\n' +
        '  setButtonLabel(els.btnBlindLock, tMelo(state.lang, "btnBlind"));\n' +
        '  setButtonLabel(els.btnPlayTarget, tMelo(state.lang, "btnPlayTarget"));\n' +
        '  setButtonLabel(els.btnAbCompare, tMelo(state.lang, "btnAbCompare"));\n' +
        '  setButtonLabel(els.btnHistogram, tMelo(state.lang, "btnHistogram"));\n' +
        '  setButtonLabel(els.btnClear, tMelo(state.lang, "btnClear"));\n' +
        '  setButtonLabel(els.btnTakeRec, takeRecorder.isRecording() ? tMelo(state.lang, "btnStopTake") : tMelo(state.lang, "btnRecTake"));\n' +
        '  setButtonLabel(els.btnApplyPreset, tMelo(state.lang, "btnApply"));\n' +
        '  setButtonLabel(els.btnResetOffsets, tMelo(state.lang, "btnReset"));\n' +
        '  setButtonLabel(els.btnExportScl, tMelo(state.lang, "btnExportScl"));'
    });

    // Mini-barra bidirecional de desvio em renderDiagnosticsPanel
    src = patchOnce(relPath, src, {
      label: "Mini-barra bidirecional centrada em 0¢ em renderDiagnosticsPanel",
      marker: "sayr-diag-meter",
      anchor:
        '    const metaEl = document.createElement("span");\n' +
        '    metaEl.textContent = `${actionMap[deg.adviceCode]} · σ ${deg.stdDevCents}¢`;\n\n' +
        '    const centsEl = document.createElement("span");\n' +
        '    centsEl.dir = "ltr";\n' +
        '    centsEl.textContent = `${formatSignedNumber(deg.avgCents, 1)}¢`;\n\n' +
        '    row.append(noteEl, metaEl, centsEl);',
      replacement:
        '    const centerEl = document.createElement("div");\n' +
        '    centerEl.className = "sayr-diag-center";\n\n' +
        '    const metaEl = document.createElement("span");\n' +
        '    metaEl.className = "sayr-diag-meta";\n' +
        '    metaEl.textContent = actionMap[deg.adviceCode] + " · σ " + deg.stdDevCents + "¢";\n\n' +
        '    const meterEl = document.createElement("div");\n' +
        '    meterEl.className = "sayr-diag-meter";\n' +
        '    meterEl.dir = "ltr";\n' +
        '    const barEl = document.createElement("div");\n' +
        '    barEl.className = "sayr-diag-bar";\n' +
        "    const clamped = Math.max(-35, Math.min(35, deg.avgCents));\n" +
        "    const magPct = Math.max(4, (Math.abs(clamped) / 35) * 50);\n" +
        "    const leftPct = clamped >= 0 ? 50 : Math.max(0, 50 - magPct);\n" +
        '    barEl.style.setProperty("--bar-left", leftPct.toFixed(1) + "%");\n' +
        '    barEl.style.setProperty("--bar-width", magPct.toFixed(1) + "%");\n' +
        "    meterEl.appendChild(barEl);\n" +
        "    centerEl.append(metaEl, meterEl);\n\n" +
        '    const centsEl = document.createElement("span");\n' +
        '    centsEl.className = "sayr-diag-cents";\n' +
        '    centsEl.dir = "ltr";\n' +
        '    centsEl.textContent = formatSignedNumber(deg.avgCents, 1) + "¢";\n\n' +
        "    row.append(noteEl, centerEl, centsEl);"
    });

    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 8. PATCH CIRÚRGICO: sw.js, package.json, scripts/check.mjs & smoke-browser.mjs
// =========================================================================
{
  const relPath = "sw.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = src.replace(/const CACHE_NAME = "sayr-melograph-v[^"]+";/, 'const CACHE_NAME = "sayr-melograph-v2.0.0";');
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

{
  const relPath = "package.json";
  let src = readFileNorm(relPath);
  if (src) {
    const pkg = JSON.parse(src);
    pkg.version = "2.0.0";
    plannedWrites.push({ relPath, content: JSON.stringify(pkg, null, 2) + "\n", action: "PATCH" });
  }
}

{
  const relPath = "scripts/check.mjs";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Seção 15 (Política Zero-Emoji, SVG autorais e Galeria 16 Swatches)",
      marker: "15. Identidade Visual",
      anchor:
        '    assert.equal(expMod.buildSclFromCustomList("abc"), null);\n' +
        "  });\n" +
        "}\n\n" +
        "// =========================================================================\n" +
        "// RELATÓRIO FINAL",
      replacement:
        '    assert.equal(expMod.buildSclFromCustomList("abc"), null);\n' +
        "  });\n\n" +
        '  await check("15. Identidade Visual", "Política Zero-Emoji, ícones SVG autorais e galeria de 16 swatches presentes", () => {\n' +
        '    const emojiRe = /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u;\n' +
        '    assert.doesNotMatch(indexHtml, emojiRe, "Emoji/símbolo gráfico encontrado em index.html");\n' +
        '    assert.match(indexHtml, /id="theme-swatch-grid"/, "Galeria #theme-swatch-grid ausente em index.html");\n' +
        '    const svgCount = (indexHtml.match(/class="sayr-ico"/g) || []).length;\n' +
        '    assert.ok(svgCount >= 8, "Esperados ao menos 8 ícones SVG autorais (.sayr-ico)");\n' +
        "    for (const lg of i18nMod.SUPPORTED_LANGS) {\n" +
        "      const vals = Object.values(i18nMod.MELO_LOCALES[lg.id] || {}).join(\" \");\n" +
        '      assert.doesNotMatch(vals, emojiRe, "Emoji encontrado nas traduções de " + lg.id);\n' +
        "    }\n" +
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
      label: "Validação do Estrobo Óptico v2.0 e Galeria de 16 Swatches no Smoke E2E",
      marker: "Estrobo Óptico v2.0",
      anchor: "    // 6. Mobile Viewport 390×844 (zero overflow horizontal)",
      replacement:
        "    // 5D. Redesenho v2.0: Estrobo Óptico + Galeria de 16 Swatches\n" +
        "    const v2Check = await cdp.evalJs(`(() => {\n" +
        '      const strobeTrack = Boolean(document.querySelector("[data-strobe-track=\\"1\\"]"));\n' +
        '      const swatches = document.querySelectorAll("#theme-swatch-grid .sayr-swatch-btn").length;\n' +
        '      const firstLight = document.querySelector(\'#theme-swatch-grid [data-theme-id="fez_ivory"]\');\n' +
        "      if (firstLight) firstLight.click();\n" +
        '      const lightApplied = document.documentElement.dataset.theme === "fez_ivory";\n' +
        '      const darkBack = document.querySelector(\'#theme-swatch-grid [data-theme-id="damascus_oud"]\');\n' +
        "      if (darkBack) darkBack.click();\n" +
        "      return { strobeTrack, swatches, lightApplied };\n" +
        "    })()`);\n" +
        "    assert.equal(v2Check.strobeTrack, true);\n" +
        "    assert.equal(v2Check.swatches, 16);\n" +
        "    assert.equal(v2Check.lightApplied, true);\n" +
        '    console.log("  [OK] Estrobo Óptico v2.0 e Galeria de 16 Swatches validados");\n\n' +
        "    // 6. Mobile Viewport 390×844 (zero overflow horizontal)"
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 9. PRE-FLIGHT GATE & EXECUÇÃO ATÔMICA
// =========================================================================
if (preflightErrors.length > 0) {
  console.error("\n❌ Pre-flight falhou — nenhum arquivo foi modificado:\n");
  for (const err of preflightErrors) {
    console.error("  • " + err);
  }
  process.exit(1);
}

console.log("\nAplicando Redesenho Visual v2.0.0 (Interface + Melógrafo + Estrobo Óptico Sayr Audio Labs)...\n");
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
