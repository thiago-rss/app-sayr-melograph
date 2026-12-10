// @ts-check
import { formatSignedNumber } from "../core/tuningComparator.js";

/**
 * melographCanvas.js — Palco Canvas Full-Screen (Frentes 2 e 3)
 * - Grade multi-oitava contínua (primária + comparativa secundária)
 * - Modos de câmera: 1 Oitava Auto-Follow | 2 Oitavas | Zoom Microscópico (±115¢)
 * - Histograma de Densidade de Pitch no eixo Y (estilo Praat)
 * - Badge ao vivo de Vibrato (Hazza: Hz e ±¢)
 * - Trilho fantasma do Sayr, Call & Lock, Freeze & Scrub (60s) e exportação PNG
 */

const MAX_BUFFER_AGE_MS = 60_000;
const MAX_BUFFER_SAMPLES = 3600;
const MICRO_ZOOM_HALF_SPAN = 115;

/** @typedef {"OCTAVE_AUTO" | "TWO_OCTAVES" | "MICRO_ZOOM"} CanvasViewMode */

function readThemePalette() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      bg: "#12100e",
      surface: "#1a1714",
      text: "#efe6d8",
      muted: "rgba(239, 230, 216, 0.56)",
      accent: "#e2b963",
      micro: "#c49be0",
      ok: "#5cd69a",
      warn: "#f0a94d",
      danger: "#e86a6a",
      compare: "#64b5f6",
      gridLine: "rgba(239, 230, 216, 0.14)"
    };
  }
  const cs = window.getComputedStyle(document.documentElement);
  const pick = (varNames, fallback) => {
    for (const v of varNames) {
      const val = cs.getPropertyValue(v).trim();
      if (val) return val;
    }
    return fallback;
  };
  return {
    bg: pick(["--bg-stage", "--bg-panel", "--bg-primary", "--bg"], "#12100e"),
    surface: pick(["--bg-elevated", "--bg-card"], "#1a1714"),
    text: pick(["--text-primary", "--text", "--ink"], "#efe6d8"),
    muted: pick(["--text-muted", "--muted"], "rgba(239, 230, 216, 0.58)"),
    accent: pick(["--accent", "--accent-gold", "--brand-gold"], "#e2b963"),
    micro: pick(["--accent-micro", "--micro-color"], "#c49be0"),
    ok: pick(["--status-ok", "--in-tune-color"], "#5cd69a"),
    warn: pick(["--status-warn"], "#f0a94d"),
    danger: pick(["--status-danger"], "#e86a6a"),
    compare: pick(["--accent-compare", "--accent-info"], "#64b5f6"),
    gridLine: pick(["--border-subtle", "--grid-line"], "rgba(239, 230, 216, 0.15)")
  };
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

  const PAD_LEFT = 82;
  const PAD_RIGHT = 72;
  const PAD_TOP = 24;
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
    drawFrame(frozen ? frozenAtTs : Date.now());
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

  function drawGridLines(plotW) {
    if (!grid?.degrees?.length) return;
    const plotLeft = PAD_LEFT;
    const plotRight = PAD_LEFT + plotW;
    const tolPx = Math.max(2, Math.abs(centsToY(0) - centsToY(toleranceCents)));

    const minOct = Math.floor(viewMinCents / 1200) - 1;
    const maxOct = Math.ceil(viewMaxCents / 1200);
    const uniqueBaseDegrees = grid.degrees.filter((d) => d.offsetQ < 24);

    for (let oct = minOct; oct <= maxOct; oct++) {
      const octShift = oct * 1200;
      const octSuffix = oct === 0 ? "" : (oct > 0 ? "+" + oct : String(oct));

      for (const deg of uniqueBaseDegrees) {
        const lineCents = octShift + deg.primaryModCents;
        const y = centsToY(lineCents);
        if (y < PAD_TOP - 10 || y > height - PAD_BOTTOM + 10) continue;

        const isCallTarget = Boolean(callLockOverlay?.degree && callLockOverlay.degree.modQ === deg.modQ);

        ctx.fillStyle = isCallTarget
          ? "rgba(92, 214, 154, 0.22)"
          : (deg.micro ? "rgba(196, 155, 224, 0.09)" : "rgba(92, 214, 154, 0.06)");
        ctx.fillRect(plotLeft, y - tolPx, plotW, tolPx * 2);

        ctx.save();
        ctx.beginPath();
        if (deg.jinsRole === "GHAMMAZ") ctx.setLineDash([6, 4]);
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
        ctx.restore();

        ctx.save();
        ctx.font = deg.jinsRole === "QARAR" || deg.micro ? "700 11px system-ui, sans-serif" : "600 10.5px system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillStyle = deg.jinsRole === "QARAR"
          ? palette.accent
          : (deg.micro ? palette.micro : palette.text);
        const degText = oct === 1 && deg.modQ === 0 ? "8º" : (deg.degree + "º");
        ctx.fillText(degText + " " + deg.label + octSuffix, plotLeft - 8, y);
        ctx.restore();

        ctx.save();
        ctx.font = "500 9.5px ui-monospace, SFMono-Regular, monospace";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = palette.muted;
        const rightLabel = grid.primaryProfileId === "ottoman_53tet"
          ? (deg.primaryKomas53.toFixed(0) + "H")
          : (Math.round(deg.primaryModCents) + "¢");
        ctx.fillText(rightLabel, plotRight + 8, y);
        ctx.restore();

        if (showCompareGrid && deg.compareModCents !== null && Math.abs(deg.deltaCompareCents || 0) >= 1.5) {
          const cy = centsToY(octShift + deg.compareModCents);
          if (cy >= PAD_TOP - 8 && cy <= height - PAD_BOTTOM + 8) {
            ctx.save();
            ctx.beginPath();
            ctx.setLineDash([3, 4]);
            ctx.lineWidth = viewMode === "MICRO_ZOOM" ? 1.8 : 1.25;
            ctx.strokeStyle = palette.compare;
            ctx.globalAlpha = 0.84;
            ctx.moveTo(plotLeft, cy);
            ctx.lineTo(plotRight, cy);
            ctx.stroke();

            ctx.font = "600 9px ui-monospace, SFMono-Regular, monospace";
            ctx.fillStyle = palette.compare;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            const deltaTxt = formatSignedNumber(-(deg.deltaCompareCents || 0), 0) + "¢";
            ctx.fillText(deltaTxt, plotRight + 38, cy);
            ctx.restore();
          }
        }
      }
    }

    if (viewMode === "MICRO_ZOOM") {
      const startTick = Math.ceil(viewMinCents / 25) * 25;
      ctx.save();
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

  function drawPitchDensityHistogram(plotW) {
    if (!showHistogram || !histogramData || histogramData.totalHits < 5) return;
    const { binCents, binCount, normalized } = histogramData;
    const plotRight = PAD_LEFT + plotW;
    const maxBarW = Math.min(68, plotW * 0.12);

    const minOct = Math.floor(viewMinCents / 1200) - 1;
    const maxOct = Math.ceil(viewMaxCents / 1200);

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_LEFT, PAD_TOP, plotW, height - PAD_TOP - PAD_BOTTOM);
    ctx.clip();

    for (let oct = minOct; oct <= maxOct; oct++) {
      const octShift = oct * 1200;
      ctx.beginPath();
      let started = false;

      for (let i = 0; i < binCount; i++) {
        const v = normalized[i];
        const c = octShift + (i + 0.5) * binCents;
        const y = centsToY(c);
        if (y < PAD_TOP - 16 || y > height - PAD_BOTTOM + 16) continue;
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
        ctx.fillStyle = "rgba(226, 185, 99, 0.20)";
        ctx.fill();
        ctx.strokeStyle = "rgba(226, 185, 99, 0.55)";
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawGhostTrackOverlay(plotW) {
    if (!showGhostTrack || viewMode === "MICRO_ZOOM" || !ghostTrack?.steps?.length || !grid?.degrees?.length) return;
    const steps = ghostTrack.steps;
    const degByOffset = new Map();
    grid.degrees.forEach((d) => degByOffset.set(d.offsetQ, d));
    const octBaseShift = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;

    const pts = steps.map((st, idx) => {
      const deg = degByOffset.get(st.offsetQ);
      const absCents = octBaseShift + (deg ? deg.primaryAbsCents : (st.offsetQ * 50 + (st.idealCentsDev || 0)));
      const x = PAD_LEFT + (idx / Math.max(1, steps.length - 1)) * plotW;
      const y = centsToY(absCents);
      return { x, y, st };
    });

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_LEFT, PAD_TOP, plotW, height - PAD_TOP - PAD_BOTTOM);
    ctx.clip();

    ctx.beginPath();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = palette.micro;
    ctx.globalAlpha = 0.42;
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    ctx.setLineDash([]);
    pts.forEach((p) => {
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = p.st.micro ? palette.micro : palette.accent;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.st.micro ? 3.8 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawPitchCurve(visible, startTs, endTs, plotW) {
    if (callLockOverlay?.blindMode && !frozen && !takeReview) {
      ctx.save();
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillStyle = palette.muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("MODO CEGO ATIVO — Confie no ouvido para travar a nota alvo", PAD_LEFT + plotW / 2, PAD_TOP + (height - PAD_TOP - PAD_BOTTOM) / 2);
      ctx.restore();
      return;
    }
    if (visible.length < 2) return;
    const spanMs = Math.max(1, endTs - startTs);

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_LEFT, PAD_TOP, plotW, height - PAD_TOP - PAD_BOTTOM);
    ctx.clip();

    ctx.lineWidth = viewMode === "MICRO_ZOOM" ? 3.0 : 2.5;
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

      ctx.strokeStyle = curr.status === "IN_TUNE"
        ? palette.ok
        : (curr.status === "CLOSE" ? palette.warn : palette.danger);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    if (!frozen && !takeReview && visible.length) {
      const last = visible[visible.length - 1];
      if (endTs - last.ts < 280) {
        const lx = PAD_LEFT + ((last.ts - startTs) / spanMs) * plotW;
        const ly = centsToY(last.continuousCentsFromRoot);
        ctx.fillStyle = last.status === "IN_TUNE" ? palette.ok : palette.accent;
        ctx.beginPath();
        ctx.arc(lx, ly, 4.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawComparisonHighlight(plotW) {
    if (!comparisonHighlight || !grid?.degrees?.length) return;
    const deg = grid.degrees.find((d) => d.modQ === comparisonHighlight.modQ);
    if (!deg) return;
    const octBase = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;
    const targetCents = comparisonHighlight.phase === "B" && deg.compareModCents !== null
      ? (octBase + deg.compareModCents)
      : (octBase + deg.primaryModCents);
    const y = centsToY(targetCents);
    if (y < PAD_TOP - 8 || y > height - PAD_BOTTOM + 8) return;

    const col = comparisonHighlight.phase === "B" ? palette.compare : palette.accent;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(PAD_LEFT, y);
    ctx.lineTo(PAD_LEFT + plotW, y);
    ctx.stroke();

    const badge = comparisonHighlight.phase + ": " + comparisonHighlight.label;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, monospace";
    const tw = ctx.measureText(badge).width + 16;
    const bx = PAD_LEFT + 12;
    const by = Math.max(PAD_TOP + 6, y - 24);
    ctx.fillStyle = "rgba(18, 16, 14, 0.9)";
    ctx.fillRect(bx, by, tw, 20);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx, by, tw, 20);
    ctx.fillStyle = col;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(badge, bx + 8, by + 10);
    ctx.restore();
  }

  function drawVibratoBadge(plotW) {
    if (!vibratoTelemetry?.active) return;
    const text = "Hazza " + vibratoTelemetry.rateHz.toFixed(1) + " Hz · ±" + vibratoTelemetry.depthCents.toFixed(0) + "¢";
    ctx.save();
    ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
    const tw = ctx.measureText(text).width + 18;
    const x = PAD_LEFT + plotW - tw - 10;
    const y = PAD_TOP + 8;

    ctx.fillStyle = "rgba(18, 16, 14, 0.84)";
    ctx.fillRect(x, y, tw, 22);
    ctx.strokeStyle = palette.micro;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, tw, 22);

    ctx.fillStyle = palette.micro;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 9, y + 11);
    ctx.restore();
  }

  function drawCallLockBadge(plotW) {
    if (!callLockOverlay?.degree) return;
    const deg = callLockOverlay.degree;
    const octBase = viewMode === "OCTAVE_AUTO" ? autoOctaveShift * 1200 : 0;
    const y = centsToY(octBase + deg.primaryModCents);
    const barW = Math.min(180, plotW * 0.28);
    const x = PAD_LEFT + plotW - barW - 12;
    const clampedY = Math.max(PAD_TOP + 36, Math.min(height - PAD_BOTTOM - 22, y - 10));

    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
    ctx.fillRect(x, clampedY, barW, 20);
    ctx.fillStyle = palette.ok;
    ctx.fillRect(x, clampedY, barW * Math.max(0, Math.min(1, callLockOverlay.progress01 || 0)), 20);
    ctx.strokeStyle = palette.ok;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, clampedY, barW, 20);

    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TARGET: " + deg.label + " (" + deg.degree + "º)", x + barW / 2, clampedY + 10);
    ctx.restore();
  }

  function drawFreezeCursor(visible, startTs, endTs, plotW) {
    if (!frozen) return;
    const x = PAD_LEFT + Math.max(0, Math.min(1, scrubRatio)) * plotW;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.moveTo(x, PAD_TOP);
    ctx.lineTo(x, height - PAD_BOTTOM);
    ctx.stroke();

    const sample = findSampleAtScrub(visible, startTs, endTs);
    if (sample) {
      const sy = centsToY(sample.continuousCentsFromRoot);
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(x, sy, 5, 0, Math.PI * 2);
      ctx.fill();

      const tooltip = sample.label + " · " + sample.freqHz.toFixed(1) + "Hz · " + formatSignedNumber(sample.cents, 1) + "¢";
      ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
      const tw = ctx.measureText(tooltip).width + 16;
      const tx = Math.min(PAD_LEFT + plotW - tw - 4, Math.max(PAD_LEFT + 4, x - tw / 2));
      const ty = Math.max(PAD_TOP + 6, sy - 28);

      ctx.fillStyle = "rgba(18, 16, 14, 0.88)";
      ctx.fillRect(tx, ty, tw, 20);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(tx, ty, tw, 20);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(tooltip, tx + 8, ty + 10);
    }
    ctx.restore();
  }

  function drawTakeReviewOverlay(visible, startTs, endTs, plotW) {
    if (!takeReview) return;
    const plotH = height - PAD_TOP - PAD_BOTTOM;

    // Região e marcadores de Loop A-B
    const hasA = typeof takeReview.loopA === "number" && Number.isFinite(takeReview.loopA);
    const hasB = typeof takeReview.loopB === "number" && Number.isFinite(takeReview.loopB);
    if (hasA && hasB) {
      const x1 = PAD_LEFT + Math.min(takeReview.loopA, takeReview.loopB) * plotW;
      const x2 = PAD_LEFT + Math.max(takeReview.loopA, takeReview.loopB) * plotW;
      ctx.save();
      ctx.fillStyle = takeReview.loopEnabled ? "rgba(226, 185, 99, 0.16)" : "rgba(226, 185, 99, 0.07)";
      ctx.fillRect(x1, PAD_TOP, Math.max(2, x2 - x1), plotH);
      ctx.restore();
    }

    const drawMarker = (ratio, tag) => {
      const mx = PAD_LEFT + Math.max(0, Math.min(1, ratio)) * plotW;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.4;
      ctx.moveTo(mx, PAD_TOP);
      ctx.lineTo(mx, height - PAD_BOTTOM);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(mx - 8, PAD_TOP, 16, 15);
      ctx.font = "700 10px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle = "#12100e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, mx, PAD_TOP + 8);
      ctx.restore();
    };
    if (hasA) drawMarker(takeReview.loopA, "A");
    if (hasB) drawMarker(takeReview.loopB, "B");

    // Agulha sincronizada (Playhead)
    const ratio = Math.max(0, Math.min(1, Number(takeReview.playheadRatio) || 0));
    const px = PAD_LEFT + ratio * plotW;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = "#f6d57a";
    ctx.lineWidth = 2;
    ctx.moveTo(px, PAD_TOP);
    ctx.lineTo(px, height - PAD_BOTTOM);
    ctx.stroke();

    const targetTs = startTs + ratio * (endTs - startTs);
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < visible.length; i++) {
      const d = Math.abs(visible[i].ts - targetTs);
      if (d < bestDist) { bestDist = d; best = visible[i]; }
    }
    if (best && bestDist <= 380) {
      const sy = centsToY(best.continuousCentsFromRoot);
      ctx.fillStyle = "#f6d57a";
      ctx.beginPath();
      ctx.arc(px, sy, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#12100e";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFrame(nowTs) {
    if (!frozen) stepCameraSmoothing();
    const plotW = Math.max(100, width - PAD_LEFT - PAD_RIGHT);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = palette.gridLine;
    ctx.lineWidth = 1;
    ctx.strokeRect(PAD_LEFT, PAD_TOP, plotW, height - PAD_TOP - PAD_BOTTOM);

    drawGridLines(plotW);
    drawPitchDensityHistogram(plotW);
    drawGhostTrackOverlay(plotW);

    const { visible, startTs, endTs } = getVisibleSlice(nowTs);
    drawPitchCurve(visible, startTs, endTs, plotW);
    drawComparisonHighlight(plotW);
    drawVibratoBadge(plotW);
    drawCallLockBadge(plotW);
    drawFreezeCursor(visible, startTs, endTs, plotW);
    drawTakeReviewOverlay(visible, startTs, endTs, plotW);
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
      drawFrame(frozen ? frozenAtTs : Date.now());
    },
    setGrid: (nextGrid) => {
      grid = nextGrid;
      drawFrame(frozen ? frozenAtTs : Date.now());
    },
    setGhostTrack: (nextGhost, visible = showGhostTrack) => {
      ghostTrack = nextGhost;
      showGhostTrack = Boolean(visible);
      drawFrame(frozen ? frozenAtTs : Date.now());
    },
    setShowCompareGrid: (visible) => {
      showCompareGrid = Boolean(visible);
      drawFrame(frozen ? frozenAtTs : Date.now());
    },
    setShowHistogram: (visible) => {
      showHistogram = Boolean(visible);
      drawFrame(frozen ? frozenAtTs : Date.now());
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
      drawFrame(frozen ? frozenAtTs : Date.now());
    },
    setToleranceCents: (tol) => {
      if (Number.isFinite(tol) && tol >= 2 && tol <= 25) {
        toleranceCents = tol;
        drawFrame(frozen ? frozenAtTs : Date.now());
      }
    },
    setWindowSeconds: (sec) => {
      if (Number.isFinite(sec) && sec >= 4 && sec <= 30) {
        windowMs = sec * 1000;
        drawFrame(frozen ? frozenAtTs : Date.now());
      }
    },
    setVerticalRange: (minCents, maxCents) => {
      if (Number.isFinite(minCents) && Number.isFinite(maxCents) && maxCents - minCents >= 160) {
        targetMinCents = minCents;
        targetMaxCents = maxCents;
        viewMinCents = minCents;
        viewMaxCents = maxCents;
        drawFrame(frozen ? frozenAtTs : Date.now());
      }
    },
    setComparisonHighlight: (hl) => {
      comparisonHighlight = hl || null;
      drawFrame(frozen ? frozenAtTs : Date.now());
    },
    setCallLockOverlay: (overlay) => {
      callLockOverlay = overlay || null;
      drawFrame(frozen ? frozenAtTs : Date.now());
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
