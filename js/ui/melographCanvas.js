// @ts-check
import { formatSignedNumber } from "../core/tuningComparator.js";
import { getThemeById } from "../core/themes.js";
import { drawThemeArtisticStage, drawSculpturalDegreeJewel, traceThemedKeyPath, traceThemedNode } from "./themeMotifs.js";
import { drawPolarAstrolabe } from "./polarAstrolabeRenderer.js";
import {
  computeJazbDeflection,
  traceJazbString,
  drawAcousticRibbonCurve,
  drawJewelerLoupe
} from "./acousticOpticsRenderer.js";

/**
 * melographCanvas.js v2.3 — Óptica Vernier, Cordas de Luz & Caligrafia do Sayr
 * - Teclado óptico unificado no eixo esquerdo (cápsulas coerentes para todos os graus, notação limpa)
 * - Régua Vernier graduada à direita com tipografia hierárquica (valor + unidade)
 * - Caliper comparativo luminoso ligando o temperamento primário ao secundário (sem linhas azuis poluindo o centro)
 * - Cordas ressonantes com vibração física amortecida + filete duplo no Qarar
 * - Trilho do Sayr em curva caligráfica cúbica (plateau + zahfa) com nós em losango Sadaf
 */

const MAX_BUFFER_AGE_MS = 60_000;
const MAX_BUFFER_SAMPLES = 3600;
const MICRO_ZOOM_HALF_SPAN = 115;

/** @typedef {"OCTAVE_AUTO" | "TWO_OCTAVES" | "MICRO_ZOOM"} CanvasViewMode */

function readThemePalette() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      scheme: "dark",
      bg: "#0e0c0a",
      panel: "#191512",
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
    bg: pick(["--bg-stage", "--bg-primary"], "#0e0c0a"),
    panel: pick(["--bg-panel", "--bg-elevated"], "#191512"),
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

/** @param {string} hex @param {number} alpha */
function hexWithAlpha(hex, alpha) {
  const clean = String(hex || "").trim();
  if (!clean.startsWith("#")) return clean;
  const h = clean.slice(1);
  if (h.length !== 6) return clean;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
}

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

function drawSadafDiamond(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
}

/**
 * Formata o rótulo da nota com acidentes musicais limpos (sem duplo hífen feio).
 * @param {string} rawLabel
 */
function getActiveShape() {
  return typeof document !== "undefined" ? (document.documentElement.dataset.shape || "pill_liquid") : "pill_liquid";
}

function formatCleanNoteLabel(rawLabel) {
  return String(rawLabel || "")
    .replace(/bb/g, "𝄫")
    .replace(/-/g, "♭½")
    .replace(/b/g, "♭")
    .replace(/#/g, "♯")
    .replace(/\+/g, "♯½");
}

/**
 * @param {HTMLCanvasElement} canvasEl
 * @param {{
 *   windowSeconds?: number,
 *   toleranceCents?: number,
 *   viewMode?: CanvasViewMode,
 *   onScrubSample?: (sample: any | null, ratio: number) => void,
 *   onTakeSeek?: (ratio: number) => void,
 *   onDegreeClick?: (degree: any) => void
 * }} [options={}]
 */
export function createMelographCanvasController(canvasEl, options = {}) {
  const ctx = canvasEl.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable for melographCanvas");

  let windowMs = Math.max(4000, (options.windowSeconds || 10) * 1000);
  let toleranceCents = Number.isFinite(options.toleranceCents) ? Number(options.toleranceCents) : 8;
  /** @type {CanvasViewMode} */
  let viewMode = options.viewMode || "OCTAVE_AUTO";
  let showGhostTrack = true;
  let showCompareGrid = true;
  let showHistogram = true;
  let showLoupe = true;
  let frozen = false;
  let frozenAtTs = 0;
  let scrubRatio = 1;
  let isPointerScrubbing = false;

  /** @type {Array<{ y: number, deg: any }>} */
  let leftKeyHits = [];
  /** @type {number | null} */
  let hoveredModQ = null;
  /** @type {Map<number, { startTs: number, strength: number }>} */
  const excitedStrings = new Map();
  let ambientEnergy = 0;
  let smoothEnergy = 0;

  /** @type {{ samples: any[], startTs: number, endTs: number, playheadRatio: number, loopA: number | null, loopB: number | null, loopEnabled: boolean } | null} */
  let takeReview = null;
  /** @type {ReturnType<import("../core/tuningComparator.js").buildComparativeGrid> | null} */
  let grid = null;
  /** @type {ReturnType<import("./melographView.js").buildGuidedGhostTrack> | null} */
  let ghostTrack = null;
  /** @type {{ degree: any, progress01: number, blindMode?: boolean } | null} */
  let callLockOverlay = null;
  let activeSayrStepIndex = -1;
  /** @type {{ samples: any[], startTs: number, endTs: number } | null} */
  let referenceGhostTake = null;
  /** @type {"FLOW" | "POLAR" | "MICRO"} */
  let lensMode = "FLOW";
  /** @type {CanvasViewMode} */
  let savedFlowViewMode = viewMode === "MICRO_ZOOM" ? "OCTAVE_AUTO" : viewMode;
  /** @type {Array<{ x: number, y: number, deg: any }>} */
  let polarNodeHits = [];
  let beatTelemetry = null;
  let intervalPairHighlight = null;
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

  let width = 1000;
  let height = 560;
  let dpr = 1;
  /** @type {number | null} */
  let rafId = null;
  /** @type {ResizeObserver | null} */
  let resizeObserver = null;

  function getLayoutPads() {
    const isDesktop = width >= 960 && height >= 460;
    const isCompact = width < 640;
    return {
      left: isCompact ? 96 : 124,
      right: isCompact ? 86 : 114,
      top: isDesktop ? 22 : 16,
      bottom: isDesktop ? 30 : 22
    };
  }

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
    if (Math.abs(targetMinCents - viewMinCents) > 0.4) viewMinCents += (targetMinCents - viewMinCents) * alpha;
    else viewMinCents = targetMinCents;
    if (Math.abs(targetMaxCents - viewMaxCents) > 0.4) viewMaxCents += (targetMaxCents - viewMaxCents) * alpha;
    else viewMaxCents = targetMaxCents;
    smoothEnergy += (ambientEnergy - smoothEnergy) * 0.12;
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

  function centsToY(cents, pads) {
    const plotH = Math.max(80, height - pads.top - pads.bottom);
    const norm = (cents - viewMinCents) / Math.max(100, viewMaxCents - viewMinCents);
    return pads.top + (1 - norm) * plotH;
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
      if (d < bestDist) { bestDist = d; best = visible[i]; }
    }
    return bestDist <= 380 ? best : null;
  }

  function exciteDegree(modQ, strength = 1) {
    if (!Number.isFinite(modQ)) return;
    excitedStrings.set(modQ, { startTs: Date.now(), strength: Math.max(0.4, Math.min(1.4, strength)) });
  }

  /**
   * Atmosfera Smoke & Mirrors + Roseta Sadaf + Régua Vernier Vertical à Direita.
   */
  function drawSmokeAndMirrorsStage(pads, plotW, plotH, nowTs) {
    const isLight = palette.scheme === "light";
    const t = nowTs * 0.00026;
    const energyBoost = smoothEnergy * 0.06;

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    const activeTheme = getThemeById(typeof document !== "undefined" ? (document.documentElement.dataset.theme || "damascus_oud") : "damascus_oud");
    drawThemeArtisticStage(ctx, { width, height, pads, plotW, plotH, theme: activeTheme, nowTs, smoothEnergy });
    // 4. Trilho de ancoragem esquerdo & Régua Vernier óptica direita
    const vFade = ctx.createLinearGradient(0, pads.top - 14, 0, pads.top + plotH + 14);
    vFade.addColorStop(0, "rgba(255,255,255,0)");
    vFade.addColorStop(0.12, hexWithAlpha(palette.text, isLight ? 0.16 : 0.14));
    vFade.addColorStop(0.88, hexWithAlpha(palette.text, isLight ? 0.16 : 0.14));
    vFade.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = vFade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pads.left + 0.5, pads.top - 14);
    ctx.lineTo(pads.left + 0.5, pads.top + plotH + 14);
    ctx.moveTo(pads.left + plotW + 0.5, pads.top - 14);
    ctx.lineTo(pads.left + plotW + 0.5, pads.top + plotH + 14);
    ctx.stroke();

    // Micro-ticks da régua vernier à direita (a cada 50¢ ou 10¢ no Zoom)
    const tickStep = viewMode === "MICRO_ZOOM" ? 10 : 50;
    const majorStep = viewMode === "MICRO_ZOOM" ? 50 : 200;
    const firstTick = Math.ceil(viewMinCents / tickStep) * tickStep;
    const rightAxisX = pads.left + plotW + 0.5;
    ctx.save();
    ctx.strokeStyle = hexWithAlpha(palette.muted, isLight ? 0.34 : 0.28);
    ctx.lineWidth = 1;
    for (let c = firstTick; c <= viewMaxCents; c += tickStep) {
      const ty = centsToY(c, pads);
      if (ty < pads.top - 4 || ty > pads.top + plotH + 4) continue;
      const isMajor = Math.abs(c % majorStep) < 0.01;
      const len = isMajor ? 7 : 3.5;
      ctx.beginPath();
      ctx.moveTo(rightAxisX, ty);
      ctx.lineTo(rightAxisX + len, ty);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Régua temporal óptica na base do palco (posicionada limpa acima do Dock).
   */
  function drawTimeGrid(pads, plotW, plotH, startTs, endTs) {
    const spanSec = Math.max(0.4, (endTs - startTs) / 1000);
    const stepSec = spanSec <= 7 ? 1 : (spanSec <= 14 ? 2 : 4);
    const count = Math.floor(spanSec / stepSec);
    const baseY = pads.top + plotH + 8;

    ctx.save();
    // Linha fina de horizonte temporal com fade nas pontas
    const hFade = ctx.createLinearGradient(pads.left, 0, pads.left + plotW, 0);
    hFade.addColorStop(0, "rgba(255,255,255,0)");
    hFade.addColorStop(0.1, hexWithAlpha(palette.text, 0.12));
    hFade.addColorStop(0.9, hexWithAlpha(palette.text, 0.12));
    hFade.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = hFade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pads.left, baseY);
    ctx.lineTo(pads.left + plotW, baseY);
    ctx.stroke();

    const vLineGrad = ctx.createLinearGradient(0, pads.top, 0, pads.top + plotH);
    vLineGrad.addColorStop(0, "rgba(255,255,255,0)");
    vLineGrad.addColorStop(0.5, hexWithAlpha(palette.text, palette.scheme === "light" ? 0.055 : 0.05));
    vLineGrad.addColorStop(1, "rgba(255,255,255,0)");

    ctx.font = "500 9px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = hexWithAlpha(palette.muted, 0.62);
    ctx.textBaseline = "top";

    for (let i = 1; i <= count; i++) {
      const secFromRight = i * stepSec;
      const ratio = 1 - (secFromRight / spanSec);
      if (ratio <= 0.04 || ratio >= 0.96) continue;
      const x = pads.left + ratio * plotW;

      ctx.strokeStyle = vLineGrad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, pads.top);
      ctx.lineTo(x, pads.top + plotH);
      ctx.stroke();

      // Micro-tick na linha de base
      ctx.strokeStyle = hexWithAlpha(palette.muted, 0.35);
      ctx.beginPath();
      ctx.moveTo(x, baseY - 2);
      ctx.lineTo(x, baseY + 3);
      ctx.stroke();

      ctx.textAlign = "center";
      const lbl = takeReview ? ((spanSec - secFromRight).toFixed(1) + "s") : ("-" + secFromRight + "s");
      ctx.fillText(lbl, x, baseY + 5);
    }

    ctx.textAlign = "right";
    ctx.fillStyle = hexWithAlpha(palette.accent, 0.68);
    ctx.fillText(takeReview ? (spanSec.toFixed(1) + "s") : "AGORA", pads.left + plotW, baseY + 5);
    ctx.restore();
  }

  /**
   * Cordas de Luz + Teclado Óptico Unificado (Esquerda) + Vernier & Caliper Comparativo (Direita).
   */
  function drawResonantStringsAndOptics(pads, plotW, plotH, nowTs) {
    leftKeyHits = [];
    if (!grid?.degrees?.length) return;
    const plotLeft = pads.left;
    const plotRight = pads.left + plotW;
    const isLight = palette.scheme === "light";
    const tolPx = Math.max(3.5, Math.abs(centsToY(0, pads) - centsToY(toleranceCents, pads)));

    for (const [k, ex] of excitedStrings.entries()) {
      if (nowTs - ex.startTs > 1100) excitedStrings.delete(k);
    }

    const minOct = Math.floor(viewMinCents / 1200) - 1;
    const maxOct = Math.ceil(viewMaxCents / 1200);
    const uniqueBaseDegrees = grid.degrees.filter((d) => d.offsetQ < 24);
    const jazbLiveHead = (!frozen && !takeReview && buffer.length && (nowTs - buffer[buffer.length - 1].ts < 320))
      ? buffer[buffer.length - 1]
      : null;

    // Guarda faixas ocupadas à direita para evitar sobreposição de etiquetas caliper
    /** @type {number[]} */
    const usedRightChipYs = [];

    for (let oct = minOct; oct <= maxOct; oct++) {
      const octShift = oct * 1200;
      const octTag = oct === 0 ? "" : (oct > 0 ? "+" + oct : String(oct));

      for (const deg of uniqueBaseDegrees) {
        const lineCents = octShift + deg.primaryModCents;
        const y = centsToY(lineCents, pads);
        if (y < pads.top - 6 || y > pads.top + plotH + 6) continue;

        leftKeyHits.push({ y, deg });
        const isCallTarget = Boolean(callLockOverlay?.degree && callLockOverlay.degree.modQ === deg.modQ);
        const isHovered = hoveredModQ === deg.modQ;
        const isQarar = deg.jinsRole === "QARAR";
        const isGhammaz = deg.jinsRole === "GHAMMAZ";
        const ex = excitedStrings.get(deg.modQ);
        const exAge = ex ? (nowTs - ex.startTs) / 1100 : 1;
        const exEnv = ex ? Math.pow(1 - exAge, 2.1) * ex.strength : 0;

        const baseCol = (isCallTarget || exEnv > 0.18)
          ? palette.ok
          : (isQarar
            ? palette.accent
            : (deg.micro ? palette.micro : (isHovered ? palette.accent : palette.text)));

        // --- ÁREA INTERNA DO PALCO (CORDAS DE LUZ) ---
        ctx.save();
        ctx.beginPath();
        ctx.rect(plotLeft, pads.top - 10, plotW, plotH + 20);
        ctx.clip();

        // 1. Corredor de tolerância calibrado (±toleranceCents · plano, limpo e nítido)
        const corridorAlpha = isCallTarget
          ? 0.16
          : (exEnv > 0.05
            ? (0.06 + exEnv * 0.12)
            : (isHovered ? 0.09 : (deg.micro ? 0.065 : (isQarar ? 0.055 : 0))));
        if (corridorAlpha > 0) {
          ctx.fillStyle = hexWithAlpha(baseCol, corridorAlpha);
          ctx.fillRect(plotLeft, y - tolPx, plotW, tolPx * 2);
          ctx.strokeStyle = hexWithAlpha(baseCol, Math.min(0.32, corridorAlpha * 2.2));
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(plotLeft, y - tolPx);
          ctx.lineTo(plotRight, y - tolPx);
          ctx.moveTo(plotLeft, y + tolPx);
          ctx.lineTo(plotRight, y + tolPx);
          ctx.stroke();
        }

        // 2. Linha de referência horizontal calibrada (precisão de osciloscópio)
        const coreAlpha = (isCallTarget || exEnv > 0.08)
          ? 0.94
          : (isQarar ? 0.82 : (deg.micro ? 0.72 : (isGhammaz ? 0.44 : (isHovered ? 0.68 : (isLight ? 0.18 : 0.14)))));
        ctx.strokeStyle = hexWithAlpha(baseCol, coreAlpha);
        ctx.lineWidth = (isCallTarget || exEnv > 0.15)
          ? 1.75
          : (isQarar ? 1.35 : (deg.micro ? 1.15 : (isHovered ? 1.2 : 0.8)));
        ctx.setLineDash([]);

        const isLiveNear = Boolean(jazbLiveHead && Math.abs(jazbLiveHead.continuousCentsFromRoot - lineCents) <= Math.max(toleranceCents * 1.5, 16));
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(plotRight, y);
        ctx.stroke();

        // Indicador minimalista de Ghammaz (dominante) nas margens
        if (isGhammaz) {
          ctx.fillStyle = hexWithAlpha(palette.accent, 0.52);
          drawSadafDiamond(ctx, plotLeft + 8, y, 2.4);
          ctx.fill();
          drawSadafDiamond(ctx, plotRight - 8, y, 2.4);
          ctx.fill();
        }

        // Marcador nítido na borda AGORA quando o grau está ativo, travado ou excitado
        if (isCallTarget || isLiveNear || exEnv > 0.08) {
          ctx.fillStyle = baseCol;
          ctx.beginPath();
          ctx.arc(plotRight - 4, y, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = hexWithAlpha(baseCol, 0.42);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(plotRight - 4, y, 6.2, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 3. Guia Comparativa Fantasma (53-TET / Zalzal) — sutil no centro, nítida perto do Vernier direito e no Zoom
        const hasCompareDelta = showCompareGrid && deg.compareModCents !== null && Math.abs(deg.deltaCompareCents || 0) >= 2.0;
        let cy = null;
        if (hasCompareDelta) {
          cy = centsToY(octShift + deg.compareModCents, pads);
          if (cy >= pads.top - 6 && cy <= pads.top + plotH + 6) {
            const cmpGrad = ctx.createLinearGradient(plotLeft, 0, plotRight, 0);
            const midAlpha = viewMode === "MICRO_ZOOM" ? 0.52 : 0.08;
            const edgeAlpha = viewMode === "MICRO_ZOOM" ? 0.82 : 0.46;
            cmpGrad.addColorStop(0, hexWithAlpha(palette.compare, 0.04));
            cmpGrad.addColorStop(0.55, hexWithAlpha(palette.compare, midAlpha));
            cmpGrad.addColorStop(0.88, hexWithAlpha(palette.compare, edgeAlpha));
            cmpGrad.addColorStop(1, hexWithAlpha(palette.compare, 0.78));

            ctx.beginPath();
            ctx.setLineDash([2, 5]);
            ctx.lineWidth = viewMode === "MICRO_ZOOM" ? 1.45 : 1.0;
            ctx.strokeStyle = cmpGrad;
            ctx.moveTo(plotLeft, cy);
            ctx.lineTo(plotRight, cy);
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            cy = null;
          }
        }
        ctx.restore();

        // --- EIXO ESQUERDO: JOALHERIA EM 3 CAMADAS SOBRE O CABEÇOTE ESCULTÓRICO ---
        const degNum = oct === 1 && deg.modQ === 0 ? "8" : String(deg.degree).replace(/-$/, "");
        const cleanNote = formatCleanNoteLabel(deg.label);
        const keyW = pads.left - 28;
        const keyH = (isQarar || deg.micro || isCallTarget) ? 24 : 20;
        const keyX = 12;
        const keyY = y - keyH / 2;
        const prominent = isQarar || deg.micro || isCallTarget || isHovered || exEnv > 0.08;
        const activeShape = getActiveShape();

        ctx.save();
        // Apenas Qarar, Microtons ou graus ativos/hover recebem filete translúcido; diatônicos flutuam limpos sobre o cabeçote
        if (prominent) {
          traceThemedKeyPath(ctx, activeShape, keyX, keyY, keyW, keyH);
          ctx.fillStyle = isLight
            ? hexWithAlpha(baseCol, isQarar ? 0.11 : 0.09)
            : hexWithAlpha(baseCol, isQarar ? 0.14 : 0.12);
          ctx.fill();
          ctx.strokeStyle = hexWithAlpha(baseCol, 0.42 + exEnv * 0.42);
          ctx.lineWidth = 0.95;
          ctx.stroke();

          if (activeShape === "monolith_swiss" || activeShape === "monolith") {
            ctx.fillStyle = baseCol;
            ctx.fillRect(keyX, keyY + 3, 2, keyH - 6);
          }
        }

        // Joalheria de grau ancorada na ponte esquerda (Qarar octógono, Micro Sadaf, Ghammaz duplo anel, Fixo ponto)
        const jewelKind = isQarar ? "QARAR" : (deg.micro ? "MICRO" : (isGhammaz ? "GHAMMAZ" : "FIXED"));
        const jewelR = isQarar ? 5.8 : (deg.micro ? 4.9 : (isGhammaz ? 4.3 : (isHovered || isCallTarget ? 3.4 : 2.3)));
        const jewelCol = (isCallTarget || exEnv > 0.15)
          ? palette.ok
          : (prominent || isGhammaz ? baseCol : hexWithAlpha(palette.muted, 0.56));
        drawSculpturalDegreeJewel(ctx, jewelKind, activeShape, plotLeft + 0.5, y, jewelR, jewelCol, palette.bg, isLight);

        // Tipografia de precisão no trilho esquerdo + indicador de audição no hover
        ctx.textBaseline = "middle";
        ctx.font = "600 9px ui-monospace, SFMono-Regular, monospace";
        ctx.textAlign = "left";
        ctx.fillStyle = isHovered ? palette.accent : (prominent ? hexWithAlpha(baseCol, 0.86) : hexWithAlpha(palette.muted, 0.58));
        ctx.fillText(isHovered ? "▸" : (degNum + "º"), keyX + 8, y + 0.5);

        const keyFontFamily = (activeShape === "arch_editorial" || activeShape === "editorial")
          ? "Georgia, serif"
          : ((activeShape === "monolith_swiss" || activeShape === "monolith") ? "ui-monospace, monospace" : "system-ui, sans-serif");
        ctx.font = (prominent ? "700 12px " : (isGhammaz ? "650 11.2px " : "500 10.6px ")) + keyFontFamily;
        ctx.textAlign = "right";
        ctx.fillStyle = prominent
          ? (isCallTarget || exEnv > 0.15 ? palette.ok : (isQarar ? palette.accent : (deg.micro ? palette.micro : palette.text)))
          : hexWithAlpha(palette.text, isGhammaz ? 0.84 : 0.66);
        const noteRightX = keyX + keyW - (octTag ? 20 : 8);
        ctx.fillText(cleanNote, noteRightX, y + 0.5);

        if (octTag) {
          ctx.font = "600 8px ui-monospace, SFMono-Regular, monospace";
          ctx.fillStyle = hexWithAlpha(palette.muted, 0.66);
          ctx.fillText(octTag, keyX + keyW - 7, y - 3);
        }
        ctx.restore();

        // --- EIXO DIREITO: VERNIER INTEGRADO AO CORPO RESSONADOR + CALIPER LIMPO ---
        ctx.save();
        ctx.strokeStyle = prominent ? hexWithAlpha(baseCol, 0.72) : hexWithAlpha(palette.muted, 0.34);
        ctx.lineWidth = prominent ? 1.3 : 0.85;
        ctx.beginPath();
        ctx.moveTo(plotRight, y);
        ctx.lineTo(plotRight + (prominent ? 10 : 6), y);
        ctx.stroke();

        const is53 = grid.primaryProfileId === "ottoman_53tet";
        const valStr = is53 ? deg.primaryKomas53.toFixed(0) : String(Math.round(deg.primaryModCents));
        const unitStr = is53 ? "H" : "¢";

        ctx.textBaseline = "middle";
        ctx.textAlign = "right";
        ctx.font = prominent
          ? "700 10.5px ui-monospace, SFMono-Regular, monospace"
          : "500 9.5px ui-monospace, SFMono-Regular, monospace";
        ctx.fillStyle = prominent ? baseCol : hexWithAlpha(palette.muted, 0.66);
        ctx.fillText(valStr, plotRight + 44, y + 0.5);

        ctx.textAlign = "left";
        ctx.font = "600 8px ui-monospace, SFMono-Regular, monospace";
        ctx.fillStyle = hexWithAlpha(palette.muted, 0.52);
        ctx.fillText(unitStr, plotRight + 46, y + 0.5);

        // Caliper comparativo silencioso (filete técnico + leitura limpa sem caixinhas azuis pesadas)
        if (cy !== null) {
          const deltaVal = -(deg.deltaCompareCents || 0);
          const absDelta = Math.abs(deltaVal);
          if (absDelta >= 4 || viewMode === "MICRO_ZOOM") {
            const brX = plotRight + 60;
            const midY = (Math.min(y, cy) + Math.max(y, cy)) / 2;

            ctx.strokeStyle = hexWithAlpha(palette.compare, 0.62);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(brX - 3, y);
            ctx.lineTo(brX, y);
            ctx.lineTo(brX, cy);
            ctx.lineTo(brX - 3, cy);
            ctx.stroke();

            let chipY = midY;
            if (usedRightChipYs.some((uy) => Math.abs(uy - chipY) < 14)) {
              chipY = cy < y ? cy - 2 : cy + 2;
            }
            usedRightChipYs.push(chipY);

            const chipTxt = formatSignedNumber(deltaVal, 0) + "¢";
            ctx.font = "600 9px ui-monospace, SFMono-Regular, monospace";
            ctx.fillStyle = palette.compare;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(chipTxt, brX + 5, chipY + 0.5);
          }
        }
        ctx.restore();
      }
    }

    // Arcos caligráficos celestiais de Jins (Jins Base & Jins Superior) na margem extrema esquerda
    if (viewMode !== "MICRO_ZOOM" && uniqueBaseDegrees.length >= 5) {
      const ghammazDeg = uniqueBaseDegrees.find((d) => d.jinsRole === "GHAMMAZ");
      const octBase = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;
      const yQarar = centsToY(octBase, pads);
      const yGhammaz = ghammazDeg ? centsToY(octBase + ghammazDeg.primaryModCents, pads) : null;
      const yOctave = centsToY(octBase + 1200, pads);
      const bx = 9;
      ctx.save();
      ctx.lineWidth = 1.25;
      ctx.lineCap = "round";
      if (yGhammaz !== null && yQarar <= pads.top + plotH + 8 && yGhammaz >= pads.top - 8) {
        const y0 = Math.min(pads.top + plotH, yQarar);
        const y1 = Math.max(pads.top, yGhammaz + 4);
        const midBase = (y0 + y1) / 2;
        // Jins Base (Qarar -> Ghammaz) em arco curvo caligráfico
        ctx.strokeStyle = hexWithAlpha(palette.accent, 0.56);
        ctx.beginPath();
        ctx.moveTo(bx, y0);
        ctx.quadraticCurveTo(2.5, midBase, bx, y1);
        ctx.stroke();
        ctx.fillStyle = hexWithAlpha(palette.accent, 0.72);
        drawSadafDiamond(ctx, 4.5, midBase, 2.2);
        ctx.fill();
        // Jins Superior (Ghammaz -> Oitava)
        if (yOctave >= pads.top - 8) {
          const y2 = Math.min(pads.top + plotH, yGhammaz - 4);
          const y3 = Math.max(pads.top, yOctave);
          const midUp = (y2 + y3) / 2;
          ctx.strokeStyle = hexWithAlpha(palette.micro, 0.52);
          ctx.beginPath();
          ctx.moveTo(bx, y2);
          ctx.quadraticCurveTo(2.5, midUp, bx, y3);
          ctx.stroke();
          ctx.fillStyle = hexWithAlpha(palette.micro, 0.68);
          drawSadafDiamond(ctx, 4.5, midUp, 2.0);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    if (viewMode === "MICRO_ZOOM") {
      const startTick = Math.ceil(viewMinCents / 25) * 25;
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotLeft, pads.top, plotW, plotH);
      ctx.clip();
      ctx.strokeStyle = palette.gridLine;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 0.7;
      ctx.setLineDash([2, 6]);
      for (let c = startTick; c <= viewMaxCents; c += 25) {
        const y = centsToY(c, pads);
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(plotRight, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPitchDensityHistogram(pads, plotW, plotH) {
    if (!showHistogram || !histogramData || histogramData.totalHits < 5) return;
    const { binCents, binCount, normalized } = histogramData;
    const plotRight = pads.left + plotW;
    const maxBarW = Math.min(82, plotW * 0.13);
    const minOct = Math.floor(viewMinCents / 1200) - 1;
    const maxOct = Math.ceil(viewMaxCents / 1200);

    ctx.save();
    ctx.beginPath();
    ctx.rect(pads.left, pads.top, plotW, plotH);
    ctx.clip();

    const grad = ctx.createLinearGradient(plotRight - maxBarW, 0, plotRight, 0);
    grad.addColorStop(0, hexWithAlpha(palette.accent, 0.34));
    grad.addColorStop(1, hexWithAlpha(palette.accent, 0.04));

    for (let oct = minOct; oct <= maxOct; oct++) {
      const octShift = oct * 1200;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < binCount; i++) {
        const v = normalized[i];
        const c = octShift + (i + 0.5) * binCents;
        const y = centsToY(c, pads);
        if (y < pads.top - 16 || y > pads.top + plotH + 16) continue;
        const x = plotRight - v * maxBarW;
        if (!started) { ctx.moveTo(plotRight, y); ctx.lineTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      if (started) {
        ctx.lineTo(plotRight, Math.max(pads.top, centsToY(octShift + 1200, pads)));
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = hexWithAlpha(palette.accent, 0.56);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * Indicadores horizontais do Sayr (sem linha diagonal cruzando o palco em stand-by).
   * Em repouso, exibe filetes harmônicos sutis nas margens dos graus e cursor vertical respirando no eixo AGORA.
   * Em treino guiado (Ouvir e Cravar / Demo), marca o plateau horizontal do passo ativo.
   */
  function drawCalligraphicSayrTrack(pads, plotW, plotH, nowTs) {
    if (!showGhostTrack || viewMode === "MICRO_ZOOM" || !ghostTrack?.steps?.length || !grid?.degrees?.length) return;
    const steps = ghostTrack.steps;
    const degByOffset = new Map();
    grid.degrees.forEach((d) => degByOffset.set(d.offsetQ, d));
    const octBaseShift = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;

    const callTargetOffsetQ = callLockOverlay?.degree ? callLockOverlay.degree.offsetQ : null;
    const isGuidedActive = activeSayrStepIndex >= 0 || callTargetOffsetQ !== null;
    const isStandby = !frozen && !takeReview && buffer.length === 0 && !isGuidedActive;
    const tSec = (nowTs || 0) * 0.001;

    ctx.save();
    ctx.beginPath();
    ctx.rect(pads.left, pads.top - 10, plotW, plotH + 20);
    ctx.clip();

    if (isStandby) {
      const seenOffsets = new Set();
      steps.forEach((st, idx) => {
        if (seenOffsets.has(st.offsetQ)) return;
        seenOffsets.add(st.offsetQ);
        const deg = degByOffset.get(st.offsetQ);
        if (!deg) return;
        const absCents = octBaseShift + deg.primaryAbsCents;
        const y = centsToY(absCents, pads);
        if (y < pads.top || y > pads.top + plotH) return;
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 1.45 + idx * 0.85);
        const col = deg.micro ? palette.micro : palette.accent;
        const segW = Math.min(54, plotW * 0.09);
        const lGrad = ctx.createLinearGradient(pads.left, y, pads.left + segW, y);
        lGrad.addColorStop(0, hexWithAlpha(col, 0.22 + pulse * 0.22));
        lGrad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = lGrad;
        ctx.lineWidth = deg.micro ? 1.6 : 1.25;
        ctx.beginPath();
        ctx.moveTo(pads.left + 12, y);
        ctx.lineTo(pads.left + 12 + segW, y);
        ctx.stroke();

        const rGrad = ctx.createLinearGradient(pads.left + plotW - segW, y, pads.left + plotW, y);
        rGrad.addColorStop(0, "rgba(255,255,255,0)");
        rGrad.addColorStop(1, hexWithAlpha(col, 0.22 + pulse * 0.22));
        ctx.strokeStyle = rGrad;
        ctx.beginPath();
        ctx.moveTo(pads.left + plotW - 12 - segW, y);
        ctx.lineTo(pads.left + plotW - 12, y);
        ctx.stroke();
      });

      const playheadX = pads.left + plotW - 1.5;
      const breath = 0.28 + 0.18 * Math.sin(tSec * 1.8);
      const phGrad = ctx.createLinearGradient(0, pads.top, 0, pads.top + plotH);
      phGrad.addColorStop(0, "rgba(255,255,255,0)");
      phGrad.addColorStop(0.5, hexWithAlpha(palette.accent, breath));
      phGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = phGrad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(playheadX, pads.top);
      ctx.lineTo(playheadX, pads.top + plotH);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (isGuidedActive) {
      const pts = steps.map((st, idx) => {
        const deg = degByOffset.get(st.offsetQ);
        const absCents = octBaseShift + (deg ? deg.primaryAbsCents : (st.offsetQ * 50 + (st.idealCentsDev || 0)));
        const x = pads.left + 44 + (idx / Math.max(1, steps.length - 1)) * Math.max(40, plotW - 88);
        const y = centsToY(absCents, pads);
        return { x, y, st };
      });
      const resolvedActiveIdx = activeSayrStepIndex >= 0
        ? Math.min(pts.length - 1, activeSayrStepIndex)
        : (callTargetOffsetQ !== null ? pts.findIndex((p) => p.st.offsetQ === callTargetOffsetQ) : -1);

      const sayrShape = getActiveShape();
      const plateauHalf = Math.max(12, Math.min(26, (plotW - 88) / Math.max(4, pts.length * 2.6)));
      pts.forEach((p, idx) => {
        const isStepActive = resolvedActiveIdx >= 0 && idx === resolvedActiveIdx;
        const isStepDone = resolvedActiveIdx >= 0 && idx < resolvedActiveIdx;
        const col = isStepDone ? palette.ok : (isStepActive ? palette.ok : (p.st.micro ? palette.micro : palette.accent));

        ctx.strokeStyle = hexWithAlpha(col, isStepActive ? 0.82 : (isStepDone ? 0.48 : 0.28));
        ctx.lineWidth = isStepActive ? 2.2 : 1.3;
        ctx.beginPath();
        ctx.moveTo(p.x - plateauHalf, p.y);
        ctx.lineTo(p.x + plateauHalf, p.y);
        ctx.stroke();

        if (isStepActive) {
          ctx.strokeStyle = hexWithAlpha(palette.ok, 0.78);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
          ctx.stroke();
          const nextPt = pts[idx + 1];
          const dirSym = nextPt ? (nextPt.y < p.y - 4 ? "↑" : (nextPt.y > p.y + 4 ? "↓" : "→")) : "●";
          ctx.font = "700 9.5px ui-monospace, SFMono-Regular, monospace";
          ctx.fillStyle = palette.ok;
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText((idx + 1) + "/" + pts.length + " " + dirSym, p.x, p.y - 11);
        }

        traceThemedNode(ctx, sayrShape, p.x, p.y, isStepActive ? 4.5 : (p.st.micro ? 3.5 : 2.6));
        ctx.fillStyle = hexWithAlpha(col, isStepActive ? 0.98 : 0.76);
        ctx.fill();
        ctx.strokeStyle = palette.bg;
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    }
    ctx.restore();
  }

  /**
   * Desenha o Take de Referência fixado como curva fantasma translúcida (Antes vs. Depois).
   */
  function drawReferenceTakeGhost(pads, plotW, plotH) {
    if (!referenceGhostTake || !referenceGhostTake.samples?.length) return;
    const ref = referenceGhostTake.samples;
    const span = Math.max(1, referenceGhostTake.endTs - referenceGhostTake.startTs);
    const isLight = palette.scheme === "light";
    ctx.save();
    ctx.beginPath();
    ctx.rect(pads.left, pads.top - 8, plotW, plotH + 16);
    ctx.clip();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const traceGhostSegments = () => {
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < ref.length; i++) {
        const curr = ref[i];
        const prev = i > 0 ? ref[i - 1] : null;
        const x = pads.left + ((curr.ts - referenceGhostTake.startTs) / span) * plotW;
        const y = centsToY(curr.continuousCentsFromRoot, pads);
        const broken = !prev || (curr.ts - prev.ts > 280) || Math.abs(curr.continuousCentsFromRoot - prev.continuousCentsFromRoot) > 450;
        if (broken) {
          ctx.moveTo(x, y);
          drawing = true;
        } else if (drawing) {
          ctx.lineTo(x, y);
        }
      }
    };

    // Pass 1: Véu prateado-ciano translúcido (Ghost Trace etéreo)
    traceGhostSegments();
    ctx.strokeStyle = hexWithAlpha(palette.compare, isLight ? 0.2 : 0.24);
    ctx.lineWidth = 7.5;
    ctx.stroke();

    // Pass 2: Filamento caligráfico fantasma A/B
    traceGhostSegments();
    ctx.strokeStyle = hexWithAlpha(palette.compare, isLight ? 0.68 : 0.72);
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    const tag = "FANTASMA A/B · REF";
    ctx.font = "700 9px ui-monospace, SFMono-Regular, monospace";
    const tw = ctx.measureText(tag).width + 18;
    const bx = pads.left + 12;
    const by = pads.top + 8;
    traceRoundedRect(ctx, bx, by, tw, 20, 10);
    ctx.fillStyle = isLight ? "rgba(255, 252, 246, 0.82)" : "rgba(12, 11, 14, 0.72)";
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha(palette.compare, 0.58);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = palette.compare;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, bx + 9, by + 10);
    ctx.restore();
  }

  function drawLiquidPitchCurve(visible, startTs, endTs, pads, plotW, plotH) {
    if (callLockOverlay?.blindMode && !frozen && !takeReview) {
      const cx = pads.left + plotW / 2;
      const cy = pads.top + plotH / 2;
      const prog = Math.max(0, Math.min(1, callLockOverlay.progress01 || 0));
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.fillStyle = palette.scheme === "light" ? "rgba(255,255,255,0.65)" : "rgba(18,16,14,0.62)";
      ctx.fill();
      ctx.strokeStyle = palette.gridLine;
      ctx.lineWidth = 4;
      ctx.stroke();
      if (prog > 0.01) {
        ctx.beginPath();
        ctx.arc(cx, cy, 42, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        ctx.strokeStyle = palette.ok;
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.stroke();
      }
      ctx.font = "700 16px system-ui, sans-serif";
      ctx.fillStyle = palette.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(formatCleanNoteLabel(callLockOverlay.degree?.label || "—"), cx, cy);
      ctx.font = "600 11.5px system-ui, sans-serif";
      ctx.fillStyle = palette.muted;
      ctx.fillText("MODO CEGO · Confie no ouvido para travar a nota alvo", cx, cy + 62);
      ctx.restore();
      return;
    }
    drawAcousticRibbonCurve(ctx, {
      visible, startTs, endTs, pads, plotW, plotH,
      centsToY: (c) => centsToY(c, pads),
      palette, viewMode, frozen, takeReview, beatTelemetry, smoothEnergy
    });
  }

  function drawComparisonHighlight(pads, plotW, plotH) {
    if (!comparisonHighlight || !grid?.degrees?.length) return;
    const deg = grid.degrees.find((d) => d.modQ === comparisonHighlight.modQ);
    if (!deg) return;
    const octBase = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;
    const targetCents = comparisonHighlight.phase === "B" && deg.compareModCents !== null
      ? (octBase + deg.compareModCents)
      : (octBase + deg.primaryModCents);
    const y = centsToY(targetCents, pads);
    if (y < pads.top - 8 || y > pads.top + plotH + 8) return;

    const col = comparisonHighlight.phase === "B" ? palette.compare : palette.accent;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(pads.left, y);
    ctx.lineTo(pads.left + plotW, y);
    ctx.stroke();

    const badge = comparisonHighlight.phase + " · " + comparisonHighlight.label;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, monospace";
    const tw = ctx.measureText(badge).width + 22;
    const bx = pads.left + 16;
    const by = Math.max(pads.top + 8, y - 30);

    traceRoundedRect(ctx, bx, by, tw, 24, 12);
    ctx.fillStyle = "rgba(14, 12, 10, 0.86)";
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(badge, bx + 11, by + 12);
    ctx.restore();
  }

  function drawVibratoBadge(pads, plotW) {
    if (!vibratoTelemetry?.active) return;
    const text = "VIBRATO  " + vibratoTelemetry.rateHz.toFixed(1) + " Hz · ±" + vibratoTelemetry.depthCents.toFixed(0) + "¢";
    ctx.save();
    ctx.font = "700 10.5px ui-monospace, SFMono-Regular, monospace";
    const tw = ctx.measureText(text).width + 22;
    const x = pads.left + plotW - tw - 14;
    const y = pads.top + 8;

    traceRoundedRect(ctx, x, y, tw, 24, 12);
    ctx.fillStyle = "rgba(14, 12, 10, 0.82)";
    ctx.fill();
    ctx.strokeStyle = palette.micro;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = palette.micro;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 11, y + 12);
    ctx.restore();
  }

  function drawCallLockBadge(pads, plotW, plotH) {
    if (!callLockOverlay?.degree || callLockOverlay.blindMode) return;
    const deg = callLockOverlay.degree;
    const octBase = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;
    const y = centsToY(octBase + deg.primaryModCents, pads);
    const barW = Math.min(194, plotW * 0.28);
    const x = pads.left + plotW - barW - 14;
    const clampedY = Math.max(pads.top + 38, Math.min(pads.top + plotH - 28, y - 12));

    ctx.save();
    traceRoundedRect(ctx, x, clampedY, barW, 24, 12);
    ctx.fillStyle = "rgba(14, 12, 10, 0.82)";
    ctx.fill();

    const fillW = barW * Math.max(0, Math.min(1, callLockOverlay.progress01 || 0));
    if (fillW > 2) {
      traceRoundedRect(ctx, x, clampedY, fillW, 24, 12);
      ctx.fillStyle = hexWithAlpha(palette.ok, 0.7);
      ctx.fill();
    }

    traceRoundedRect(ctx, x, clampedY, barW, 24, 12);
    ctx.strokeStyle = palette.ok;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ALVO · " + formatCleanNoteLabel(deg.label) + " (" + deg.degree + "º)", x + barW / 2, clampedY + 12);
    ctx.restore();
  }

  function drawFreezeCursor(visible, startTs, endTs, pads, plotW, plotH) {
    if (!frozen || takeReview) return;
    const x = pads.left + Math.max(0, Math.min(1, scrubRatio)) * plotW;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.6;
    ctx.moveTo(x, pads.top);
    ctx.lineTo(x, pads.top + plotH);
    ctx.stroke();

    const sample = findSampleAtScrub(visible, startTs, endTs);
    if (sample) {
      const sy = centsToY(sample.continuousCentsFromRoot, pads);
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(x, sy, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const tooltip = formatCleanNoteLabel(sample.label) + " · " + sample.freqHz.toFixed(1) + " Hz · " + formatSignedNumber(sample.cents, 1) + "¢";
      ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
      const tw = ctx.measureText(tooltip).width + 20;
      const tx = Math.min(pads.left + plotW - tw - 6, Math.max(pads.left + 6, x - tw / 2));
      const ty = Math.max(pads.top + 8, sy - 32);

      traceRoundedRect(ctx, tx, ty, tw, 24, 12);
      ctx.fillStyle = "rgba(14, 12, 10, 0.9)";
      ctx.fill();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(tooltip, tx + 10, ty + 12);
    }
    ctx.restore();
  }

  function drawTakeReviewOverlay(visible, startTs, endTs, pads, plotW, plotH) {
    if (!takeReview) return;
    const hasA = typeof takeReview.loopA === "number" && Number.isFinite(takeReview.loopA);
    const hasB = typeof takeReview.loopB === "number" && Number.isFinite(takeReview.loopB);
    if (hasA && hasB) {
      const x1 = pads.left + Math.min(takeReview.loopA, takeReview.loopB) * plotW;
      const x2 = pads.left + Math.max(takeReview.loopA, takeReview.loopB) * plotW;
      ctx.save();
      if (takeReview.loopEnabled) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
        ctx.fillRect(pads.left, pads.top, Math.max(0, x1 - pads.left), plotH);
        ctx.fillRect(x2, pads.top, Math.max(0, pads.left + plotW - x2), plotH);
      }
      ctx.fillStyle = takeReview.loopEnabled ? hexWithAlpha(palette.accent, 0.14) : hexWithAlpha(palette.accent, 0.06);
      ctx.fillRect(x1, pads.top, Math.max(2, x2 - x1), plotH);
      ctx.restore();
    }

    const drawMarker = (ratio, tag) => {
      const mx = pads.left + Math.max(0, Math.min(1, ratio)) * plotW;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.5;
      ctx.moveTo(mx, pads.top);
      ctx.lineTo(mx, pads.top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      traceRoundedRect(ctx, mx - 10, pads.top + 2, 20, 18, 9);
      ctx.fillStyle = palette.accent;
      ctx.fill();
      ctx.font = "800 10px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle = "#12100e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, mx, pads.top + 11);
      ctx.restore();
    };
    if (hasA) drawMarker(takeReview.loopA, "A");
    if (hasB) drawMarker(takeReview.loopB, "B");

    const ratio = Math.max(0, Math.min(1, Number(takeReview.playheadRatio) || 0));
    const px = pads.left + ratio * plotW;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.moveTo(px, pads.top);
    ctx.lineTo(px, pads.top + plotH);
    ctx.stroke();
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.moveTo(px - 6, pads.top);
    ctx.lineTo(px + 6, pads.top);
    ctx.lineTo(px, pads.top + 8);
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
      const sy = centsToY(best.continuousCentsFromRoot, pads);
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

  function drawMicroscopeOverlay(pads, plotW, plotH, startTs, endTs) {
    if (lensMode !== "MICRO") return;
    const rightAxisX = pads.left + plotW + 0.5;
    const spanMs = Math.max(400, endTs - startTs);
    const attackPx = Math.max(14, Math.min(84, (150 / spanMs) * plotW));
    const ax = pads.left + plotW - attackPx;

    ctx.save();
    // Sub-ticks finos de 5¢ na régua Vernier direita
    const first5 = Math.ceil(viewMinCents / 5) * 5;
    ctx.strokeStyle = hexWithAlpha(palette.accent, 0.28);
    ctx.lineWidth = 0.8;
    for (let c = first5; c <= viewMaxCents; c += 5) {
      if (Math.abs(c % 10) < 0.01) continue;
      const ty = centsToY(c, pads);
      if (ty < pads.top || ty > pads.top + plotH) continue;
      ctx.beginPath();
      ctx.moveTo(rightAxisX, ty);
      ctx.lineTo(rightAxisX + 2.5, ty);
      ctx.stroke();
    }

    // Moldura da janela crítica de ataque (0–150 ms)
    ctx.fillStyle = hexWithAlpha(palette.accent, palette.scheme === "light" ? 0.06 : 0.055);
    ctx.fillRect(ax, pads.top, attackPx, plotH);
    ctx.strokeStyle = hexWithAlpha(palette.accent, 0.35);
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(ax, pads.top);
    ctx.lineTo(ax, pads.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "700 8.5px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = hexWithAlpha(palette.accent, 0.78);
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText("ATAQUE 150ms", pads.left + plotW - 6, pads.top + 6);
    ctx.restore();
  }

  function drawFrame(nowTs) {
    if (!frozen && !takeReview) stepCameraSmoothing();
    const pads = getLayoutPads();
    const plotW = Math.max(100, width - pads.left - pads.right);
    const plotH = Math.max(100, height - pads.top - pads.bottom);
    const { visible, startTs, endTs } = getVisibleSlice(nowTs);

    ctx.clearRect(0, 0, width, height);
    drawSmokeAndMirrorsStage(pads, plotW, plotH, nowTs);

    if (lensMode === "POLAR") {
      leftKeyHits = [];
      const scrubSample = frozen ? findSampleAtScrub(visible, startTs, endTs) : null;
      polarNodeHits = drawPolarAstrolabe(ctx, {
        width, height, pads, palette,
        shape: getActiveShape(),
        grid, ghostTrack, showGhostTrack, showCompareGrid, showHistogram, histogramData,
        visible, startTs, endTs, nowTs, frozen, takeReview, scrubSample,
        toleranceCents, hoveredModQ, excitedStrings, callLockOverlay,
        activeSayrStepIndex, comparisonHighlight, vibratoTelemetry,
        beatTelemetry, intervalPair: intervalPairHighlight, smoothEnergy
      });
      return;
    }
    polarNodeHits = [];
    drawTimeGrid(pads, plotW, plotH, startTs, endTs);
    drawResonantStringsAndOptics(pads, plotW, plotH, nowTs);
    drawPitchDensityHistogram(pads, plotW, plotH);
    drawMicroscopeOverlay(pads, plotW, plotH, startTs, endTs);
    drawCalligraphicSayrTrack(pads, plotW, plotH, nowTs);
    drawReferenceTakeGhost(pads, plotW, plotH);
    drawLiquidPitchCurve(visible, startTs, endTs, pads, plotW, plotH);
    drawComparisonHighlight(pads, plotW, plotH);
    drawVibratoBadge(pads, plotW);
    drawCallLockBadge(pads, plotW, plotH);
    drawFreezeCursor(visible, startTs, endTs, pads, plotW, plotH);
    if (showLoupe && lensMode === "FLOW" && !callLockOverlay?.blindMode) {
      const loupeSample = (!frozen && !takeReview && visible.length && (endTs - visible[visible.length - 1].ts < 320))
        ? visible[visible.length - 1]
        : (frozen && !takeReview ? findSampleAtScrub(visible, startTs, endTs) : null);
      if (loupeSample) {
        drawJewelerLoupe(ctx, {
          sample: loupeSample, visible, startTs, endTs, pads, plotW, plotH,
          centsToY: (c) => centsToY(c, pads),
          palette, shape: getActiveShape(), grid, toleranceCents, showCompareGrid,
          beatTelemetry, frozen, scrubRatio
        });
      }
    }
    drawTakeReviewOverlay(visible, startTs, endTs, pads, plotW, plotH);
  }

  function loop() {
    if (!frozen && !takeReview) {
      drawFrame(Date.now());
    }
    rafId = window.requestAnimationFrame(loop);
  }

  function hitTestLeftKey(clientX, clientY) {
    const pads = getLayoutPads();
    const rect = canvasEl.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (lensMode === "POLAR") {
      let bestOrb = null;
      let bestDist2 = 24 * 24;
      for (const item of polarNodeHits) {
        const dx = item.x - x;
        const dy = item.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist2) { bestDist2 = d2; bestOrb = item.deg; }
      }
      return bestOrb;
    }
    if (x < 0 || x > pads.left) return null;
    let best = null;
    let bestDist = 15;
    for (const item of leftKeyHits) {
      const d = Math.abs(item.y - y);
      if (d < bestDist) { bestDist = d; best = item.deg; }
    }
    return best;
  }

  function handlePointerScrub(clientX) {
    if (!frozen && !takeReview) return;
    const pads = getLayoutPads();
    const rect = canvasEl.getBoundingClientRect();
    const plotW = Math.max(1, rect.width - pads.left - pads.right);
    const nextRatio = Math.max(0, Math.min(1, (clientX - rect.left - pads.left) / plotW));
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
    const hitDeg = hitTestLeftKey(ev.clientX, ev.clientY);
    if (hitDeg) {
      exciteDegree(hitDeg.modQ, 1.15);
      options.onDegreeClick?.(hitDeg, { shiftKey: Boolean(ev.shiftKey) });
      if (frozen || takeReview) drawFrame(takeReview ? takeReview.endTs : frozenAtTs);
      return;
    }
    if (!frozen && !takeReview) return;
    isPointerScrubbing = true;
    handlePointerScrub(ev.clientX);
  };

  const onPointerMove = (ev) => {
    const hitDeg = hitTestLeftKey(ev.clientX, ev.clientY);
    const nextHover = hitDeg ? hitDeg.modQ : null;
    if (nextHover !== hoveredModQ) {
      hoveredModQ = nextHover;
      canvasEl.style.cursor = nextHover !== null ? "pointer" : ((frozen || takeReview) ? "ew-resize" : "default");
      if (frozen || takeReview) drawFrame(takeReview ? takeReview.endTs : frozenAtTs);
    }
    if ((!frozen && !takeReview) || !isPointerScrubbing) return;
    handlePointerScrub(ev.clientX);
  };

  const onPointerUp = () => { isPointerScrubbing = false; };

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
    exciteDegree,
    setAmbientEnergy: (lvl) => {
      ambientEnergy = Math.max(0, Math.min(1, Number(lvl) || 0));
    },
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
    setShowLoupe: (visible) => {
      showLoupe = Boolean(visible);
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    isLoupeEnabled: () => showLoupe,
    setShowHistogram: (visible) => {
      showHistogram = Boolean(visible);
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setHistogramData: (data) => { histogramData = data || null; },
    setVibratoTelemetry: (vib) => { vibratoTelemetry = vib || null; },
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
        targetMinCents = minCents; targetMaxCents = maxCents;
        viewMinCents = minCents; viewMaxCents = maxCents;
        drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
      }
    },
    setComparisonHighlight: (hl) => {
      comparisonHighlight = hl || null;
      if (hl && Number.isFinite(hl.modQ)) exciteDegree(hl.modQ, 0.9);
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    /** @param {"FLOW" | "POLAR" | "MICRO"} nextLens */
    setLensMode: (nextLens) => {
      if (nextLens !== "FLOW" && nextLens !== "POLAR" && nextLens !== "MICRO") return;
      if (lensMode === "FLOW" && viewMode !== "MICRO_ZOOM") {
        savedFlowViewMode = viewMode;
      }
      lensMode = nextLens;
      if (nextLens === "MICRO") {
        viewMode = "MICRO_ZOOM";
        const last = buffer.length ? buffer[buffer.length - 1] : null;
        if (last?.degree) {
          const octIdx = Math.floor((last.continuousCentsFromRoot - last.degree.primaryModCents + 600) / 1200);
          const center = octIdx * 1200 + last.degree.primaryModCents;
          targetMinCents = center - 105;
          targetMaxCents = center + 105;
        } else {
          applyTargetCameraForMode(false);
        }
      } else if (nextLens === "FLOW") {
        viewMode = savedFlowViewMode;
        applyTargetCameraForMode(false);
      }
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    getLensMode: () => lensMode,
    setBeatTelemetry: (beat) => {
      beatTelemetry = beat || null;
    },
    setIntervalPairHighlight: (pair) => {
      intervalPairHighlight = pair || null;
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    setSayrStepProgress: (stepIndex) => {
      activeSayrStepIndex = Number.isInteger(stepIndex) ? stepIndex : -1;
      drawFrame(takeReview ? takeReview.endTs : (frozen ? frozenAtTs : Date.now()));
    },
    togglePinCurrentTakeAsReference: () => {
      if (referenceGhostTake) {
        referenceGhostTake = null;
        drawFrame(takeReview ? takeReview.endTs : Date.now());
        return false;
      }
      if (takeReview && takeReview.samples?.length) {
        referenceGhostTake = {
          samples: takeReview.samples.map((s) => ({ ...s })),
          startTs: takeReview.startTs,
          endTs: takeReview.endTs
        };
        drawFrame(takeReview.endTs);
        return true;
      }
      return false;
    },
    setReferenceTakeGhost: (refObj) => {
      referenceGhostTake = refObj && refObj.samples?.length ? refObj : null;
      drawFrame(takeReview ? takeReview.endTs : Date.now());
    },
    hasReferenceTakeGhost: () => Boolean(referenceGhostTake),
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
      if (sample.status === "IN_TUNE" && sample.degree && !excitedStrings.has(sample.degree.modQ)) {
        exciteDegree(sample.degree.modQ, 0.55);
      }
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
      excitedStrings.clear();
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
