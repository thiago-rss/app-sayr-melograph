// @ts-check
import { formatSignedNumber } from "../core/tuningComparator.js";
import { findNearestJustRatio } from "../core/acousticBeatEngine.js";
import { rgba } from "./themeMotifs.js";

/**
 * acousticOpticsRenderer.js — Óptica Acústica Viva (Sayr Audio Labs v3.1.0)
 * 1. Campo de Atração Modal (Jazb): cordas tensionadas que envergam sutilmente em direção à nota viva
 * 2. Fita Acústica com Corpo & Batimento: largura guiada por dinâmica RMS + micro-ondulação de batimento Hz
 * 3. Lupa Óptica de Joalheiro (±55¢): visor amplificado acoplado ao cabeçote mostrando 24-TET, 53-TET e razões justas
 */

export const JAZB_CAPTURE_CENTS = 26;
export const LOUPE_HALF_SPAN_CENTS = 55;

function cleanNoteLabel(rawLabel) {
  return String(rawLabel || "")
    .replace(/bb/g, "𝄫")
    .replace(/-/g, "♭½")
    .replace(/b/g, "♭")
    .replace(/#/g, "♯")
    .replace(/\+/g, "♯½");
}

/**
 * Calcula a intensidade do Campo de Atração Modal (Jazb) entre a altura viva e uma corda do grau.
 * @param {number} liveCents
 * @param {number} stringCents
 * @param {number} [toleranceCents=8]
 */
export function computeJazbDeflection(liveCents, stringCents, toleranceCents = 8) {
  if (!Number.isFinite(liveCents) || !Number.isFinite(stringCents)) {
    return { active: false, proximity: 0, pullFactor: 0, locked: false, shimmerAmp: 0, deltaCents: 0 };
  }
  const deltaCents = liveCents - stringCents;
  const absDelta = Math.abs(deltaCents);
  if (absDelta > JAZB_CAPTURE_CENTS) {
    return { active: false, proximity: 0, pullFactor: 0, locked: false, shimmerAmp: 0, deltaCents };
  }
  const proximity = 1 - absDelta / JAZB_CAPTURE_CENTS;
  const pullFactor = Number((0.46 * proximity * proximity).toFixed(4));
  const locked = absDelta <= Math.max(3, Number(toleranceCents) || 8);
  const shimmerAmp = locked ? Number((1.15 + (1 - absDelta / Math.max(3, toleranceCents)) * 1.25).toFixed(3)) : 0;

  return {
    active: true,
    proximity: Number(proximity.toFixed(4)),
    pullFactor,
    locked,
    shimmerAmp,
    deltaCents: Number(deltaCents.toFixed(2))
  };
}

/**
 * Traça uma corda horizontal tensionada sob atração gravitacional modal (Jazb)
 * mantendo o pino esquerdo fixo à tecla e envergando suavemente próximo ao cabeçote direito ("AGORA").
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} plotLeft
 * @param {number} plotRight
 * @param {number} yBase
 * @param {number} pullPx
 * @param {number} shimmerAmp
 * @param {number} nowTs
 */
export function traceJazbString(ctx, plotLeft, plotRight, yBase, pullPx, shimmerAmp, nowTs) {
  const segs = 40;
  const plotW = Math.max(1, plotRight - plotLeft);
  const phase = nowTs * 0.032;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = plotLeft + u * plotW;
    // Envelope assimétrico: fixo em u=0 (tecla esquerda), máxima atração próximo ao cabeçote (u≈0.93)
    const bell = Math.pow(Math.sin(Math.pow(u, 1.55) * Math.PI * 0.56), 1.8) * (1 - Math.max(0, u - 0.96) * 8);
    const shimmer = shimmerAmp > 0
      ? Math.sin(phase + u * Math.PI * 6) * Math.sin(u * Math.PI) * shimmerAmp
      : 0;
    const y = yBase + pullPx * bell + shimmer;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

/**
 * Calcula perfil físico da Fita Acústica (largura do corpo translúcido, espessura caligráfica e ondulação de batimento).
 * @param {any} sample
 * @param {any} prevSample
 * @param {any} beatTelemetry
 * @param {number} smoothEnergy
 * @param {number} baseW
 */
export function computeAcousticRibbonProfile(sample, prevSample, beatTelemetry, smoothEnergy = 0, baseW = 3.0) {
  const rmsVal = Number.isFinite(sample?.rms) && sample.rms > 0 ? sample.rms : (smoothEnergy * 0.16);
  const energy01 = Math.max(0, Math.min(1, rmsVal / 0.18));

  const dtMs = prevSample ? Math.max(12, sample.ts - prevSample.ts) : 33;
  const glideRate = prevSample
    ? Math.abs(sample.continuousCentsFromRoot - prevSample.continuousCentsFromRoot) / dtMs
    : 0;

  // Corpo translúcido responde ao sopro/dinâmica (mínimo elegante 3.2px, máximo 12.5px)
  const isLocked = sample?.status === "IN_TUNE" && (!beatTelemetry || beatTelemetry.consonance === "PURE");
  const bodyHalfW = Number(Math.max(2.6, Math.min(12.5, (3.0 + energy01 * 7.8) * (isLocked ? 0.86 : 1.0))).toFixed(2));
  const coreWidth = Number(Math.max(2.0, Math.min(baseW * 1.85, baseW * (0.85 + glideRate * 0.40 + energy01 * 0.20))).toFixed(2));

  // Ondulação física de batimento acústico: cristaliza em 0 quando PURO (<= 0.35 Hz)
  let beatHz = 0;
  if (beatTelemetry && Number.isFinite(beatTelemetry.beatHz)) {
    beatHz = beatTelemetry.beatHz;
  } else if (Number.isFinite(sample?.freqHz) && Number.isFinite(sample?.targetHz)) {
    beatHz = Math.abs(sample.freqHz - sample.targetHz);
  }
  const rippleActive = beatHz > 0.35;
  const rippleAmp = rippleActive
    ? Number(Math.min(3.8, 0.75 + Math.log1p(beatHz) * 1.05).toFixed(2))
    : 0;

  return {
    energy01: Number(energy01.toFixed(3)),
    bodyHalfW,
    coreWidth,
    beatHz: Number(Math.min(20, beatHz).toFixed(2)),
    rippleActive,
    rippleAmp
  };
}

/**
 * Desenha a Fita Acústica Viva (corpo translúcido com dinâmica RMS + borda de batimento Hz + núcleo caligráfico + filamento 1px).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   visible: any[],
 *   startTs: number,
 *   endTs: number,
 *   pads: { left: number, right: number, top: number, bottom: number },
 *   plotW: number,
 *   plotH: number,
 *   centsToY: (cents: number) => number,
 *   palette: any,
 *   viewMode: string,
 *   frozen: boolean,
 *   takeReview: any,
 *   beatTelemetry: any,
 *   smoothEnergy: number
 * }} opts
 */
export function drawAcousticRibbonCurve(ctx, opts) {
  const {
    visible,
    startTs,
    endTs,
    pads,
    plotW,
    plotH,
    centsToY,
    palette,
    viewMode,
    frozen,
    takeReview,
    beatTelemetry,
    smoothEnergy
  } = opts;

  if (visible.length < 2) return;
  const spanMs = Math.max(1, endTs - startTs);
  const baseW = viewMode === "MICRO_ZOOM" ? 3.6 : 2.8;
  const isLight = palette.scheme === "light";

  // Agrupa em trechos contínuos (quebra em silêncios > 260ms ou saltos > 450¢)
  /** @type {any[][]} */
  const runs = [];
  let curRun = [visible[0]];
  for (let i = 1; i < visible.length; i++) {
    const prev = visible[i - 1];
    const curr = visible[i];
    if (curr.ts - prev.ts > 260 || Math.abs(curr.continuousCentsFromRoot - prev.continuousCentsFromRoot) > 450) {
      if (curRun.length >= 2) runs.push(curRun);
      curRun = [curr];
    } else {
      curRun.push(curr);
    }
  }
  if (curRun.length >= 2) runs.push(curRun);

  ctx.save();
  ctx.beginPath();
  ctx.rect(pads.left, pads.top - 10, plotW, plotH + 20);
  ctx.clip();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const run of runs) {
    const pts = run.map((s, idx) => {
      const prev = idx > 0 ? run[idx - 1] : null;
      const x = pads.left + ((s.ts - startTs) / spanMs) * plotW;
      const y = centsToY(s.continuousCentsFromRoot);
      const prof = computeAcousticRibbonProfile(s, prev, idx >= run.length - 40 ? beatTelemetry : null, smoothEnergy, baseW);
      const ageSec = (endTs - s.ts) / 1000;
      const beatWave = prof.rippleActive && ageSec < 3.2
        ? Math.sin((s.ts / 1000) * Math.PI * 2 * Math.min(12, prof.beatHz)) * prof.rippleAmp * Math.max(0.25, 1 - ageSec / 3.2)
        : 0;
      const hw = Math.max(2.0, prof.bodyHalfW + beatWave);
      const col = s.status === "IN_TUNE" ? palette.ok : (s.status === "CLOSE" ? palette.warn : palette.danger);
      return { x, y, hw, coreWidth: prof.coreWidth, col, s };
    });

    // CAMADA 1: Véu etéreo de aurora harmônica (cortina translúcida descendente sob a melodia)
    const lastCol = pts[pts.length - 1].col;
    const veilDepth = Math.min(48, plotH * 0.14);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
      ctx.lineTo(pts[i].x, pts[i].y + veilDepth);
    }
    ctx.closePath();
    const minY = pts.reduce((acc, p) => Math.min(acc, p.y), pts[0].y);
    const maxY = pts.reduce((acc, p) => Math.max(acc, p.y), pts[0].y);
    const auroraGrad = ctx.createLinearGradient(0, minY, 0, maxY + veilDepth);
    auroraGrad.addColorStop(0, rgba(lastCol, isLight ? 0.16 : 0.20));
    auroraGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = auroraGrad;
    ctx.fill();

    // CAMADA 2: Corpo luminoso de seda (caligrafia de luz — Qalam)
    for (let i = 1; i < pts.length; i++) {
      const p1 = pts[i - 1];
      const p2 = pts[i];
      ctx.beginPath();
      if (i >= 2) {
        const p0 = pts[i - 2];
        ctx.moveTo((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
        ctx.quadraticCurveTo(p1.x, p1.y, (p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5);
      } else {
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      // Halo etéreo sutil
      ctx.strokeStyle = rgba(p2.col, isLight ? 0.22 : 0.28);
      ctx.lineWidth = Math.max(5.5, p2.coreWidth * 2.1);
      ctx.stroke();

      // Fio caligráfico principal
      ctx.strokeStyle = p2.col;
      ctx.lineWidth = Math.max(2.2, Math.min(3.8, p2.coreWidth));
      ctx.stroke();

      // Filamento incandescente de seda no eixo central
      ctx.strokeStyle = isLight ? "rgba(255, 252, 245, 0.82)" : "rgba(255, 250, 238, 0.74)";
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }
  }

  // Cabeçote Retículo Solar Sagrado (astrolábio em rotação no ponto vivo)
  if (!frozen && !takeReview && visible.length) {
    const last = visible[visible.length - 1];
    if (endTs - last.ts < 300) {
      const lx = pads.left + ((last.ts - startTs) / spanMs) * plotW;
      const ly = centsToY(last.continuousCentsFromRoot);
      const headCol = last.status === "IN_TUNE" ? palette.ok : (last.status === "CLOSE" ? palette.warn : palette.danger);
      const tNow = (typeof performance !== "undefined" ? performance.now() : Date.now()) * 0.001;

      // Raio meridiano etéreo vertical que desvanece nas pontas
      const beamGrad = ctx.createLinearGradient(0, pads.top, 0, pads.top + plotH);
      beamGrad.addColorStop(0, "rgba(0,0,0,0)");
      beamGrad.addColorStop(Math.max(0.05, Math.min(0.95, (ly - pads.top) / Math.max(1, plotH))), rgba(headCol, 0.42));
      beamGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, pads.top);
      ctx.lineTo(lx, pads.top + plotH);
      ctx.stroke();

      // Onda harmônica concêntrica quando afinado (IN_TUNE)
      if (last.status === "IN_TUNE") {
        const pulse = (tNow * 0.85) % 1;
        ctx.strokeStyle = rgba(headCol, (1 - pulse) * 0.42);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(lx, ly, 7 + pulse * 16, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Anel filigrana giratório com 4 pontos cardeais
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(tNow * 0.9);
      ctx.strokeStyle = rgba(headCol, 0.72);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6.0, Math.sin(a) * 6.0);
        ctx.lineTo(Math.cos(a) * 11.5, Math.sin(a) * 11.5);
        ctx.stroke();
      }
      ctx.restore();

      // Núcleo perolado incandescente
      ctx.fillStyle = headCol;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fffdf7";
      ctx.beginPath();
      ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Calcula marcadores amplificados (±55¢) para o interior da Lupa Óptica de Joalheiro.
 * @param {any} sample
 * @param {any} grid
 * @param {boolean} showCompareGrid
 */
export function computeLoupeMarkers(sample, grid, showCompareGrid = true) {
  if (!sample || !sample.degree) return null;
  const deg = sample.degree;
  const octIdx = Math.floor((sample.continuousCentsFromRoot - deg.primaryModCents + 600) / 1200);
  const centerCents = octIdx * 1200 + deg.primaryModCents;
  const liveOffsetCents = sample.continuousCentsFromRoot - centerCents;

  /** @type {Array<{ kind: "PRIMARY" | "COMPARE" | "JUST", offsetCents: number, label: string }>} */
  const markers = [
    {
      kind: "PRIMARY",
      offsetCents: 0,
      label: grid?.primaryProfileId === "ottoman_53tet" ? "53-TET" : (grid?.primaryProfileId === "pythagorean_just" ? "Zalzal" : "24-TET")
    }
  ];

  if (showCompareGrid && deg.compareModCents !== null && Math.abs(deg.deltaCompareCents || 0) >= 1.5) {
    const cmpOffset = -(deg.deltaCompareCents || 0);
    if (Math.abs(cmpOffset) <= LOUPE_HALF_SPAN_CENTS) {
      const cmpTag = grid?.compareProfileId === "ottoman_53tet"
        ? "53-TET"
        : (grid?.compareProfileId === "pythagorean_just" ? "Zalzal" : "24-TET");
      markers.push({
        kind: "COMPARE",
        offsetCents: Number(cmpOffset.toFixed(1)),
        label: cmpTag + " " + formatSignedNumber(cmpOffset, 0) + "¢"
      });
    }
  }

  const nearest = findNearestJustRatio(deg.primaryModCents);
  if (nearest && nearest.absErrorCents <= LOUPE_HALF_SPAN_CENTS) {
    const justOffset = -(nearest.errorCents);
    if (Math.abs(justOffset) <= LOUPE_HALF_SPAN_CENTS) {
      markers.push({
        kind: "JUST",
        offsetCents: Number(justOffset.toFixed(1)),
        label: nearest.ratio.label
      });
    }
  }

  return {
    centerCents,
    liveOffsetCents: Number(liveOffsetCents.toFixed(1)),
    markers
  };
}

function traceLoupeBezel(ctx, cx, cy, r, shape) {
  ctx.beginPath();
  if (shape === "chamfer_architectural") {
    const sides = 12;
    for (let i = 0; i <= sides; i++) {
      const a = -Math.PI / 2 + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
}

/**
 * Renderiza a Lupa Óptica de Joalheiro (±55¢ amplificados) acoplada ao cabeçote vivo.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   sample: any,
 *   visible: any[],
 *   startTs: number,
 *   endTs: number,
 *   pads: { left: number, right: number, top: number, bottom: number },
 *   plotW: number,
 *   plotH: number,
 *   centsToY: (cents: number) => number,
 *   palette: any,
 *   shape: string,
 *   grid: any,
 *   toleranceCents: number,
 *   showCompareGrid: boolean,
 *   beatTelemetry: any,
 *   frozen: boolean,
 *   scrubRatio: number
 * }} opts
 */
export function drawJewelerLoupe(ctx, opts) {
  const {
    sample,
    visible,
    startTs,
    endTs,
    pads,
    plotW,
    plotH,
    centsToY,
    palette,
    shape,
    grid,
    toleranceCents,
    showCompareGrid,
    beatTelemetry,
    frozen,
    scrubRatio
  } = opts;

  if (plotW < 340 || plotH < 180) return;
  const data = computeLoupeMarkers(sample, grid, showCompareGrid);
  if (!data) return;

  const isLight = palette.scheme === "light";
  const r = 54;
  const spanMs = Math.max(1, endTs - startTs);
  const headX = frozen
    ? (pads.left + Math.max(0, Math.min(1, scrubRatio)) * plotW)
    : (pads.left + ((sample.ts - startTs) / spanMs) * plotW);
  const headY = centsToY(sample.continuousCentsFromRoot);

  // Posiciona a lupa à esquerda do cabeçote (ou à direita se o scrub estiver no início)
  let cx = headX - r - 38;
  if (cx < pads.left + r + 14) cx = headX + r + 38;
  const cy = Math.max(pads.top + r + 10, Math.min(pads.top + plotH - r - 10, headY));

  const offsetToLoupeY = (offCents) => cy - (offCents / LOUPE_HALF_SPAN_CENTS) * (r * 0.80);
  const statusCol = sample.status === "IN_TUNE" ? palette.ok : (sample.status === "CLOSE" ? palette.warn : palette.danger);

  ctx.save();

  // Fio óptico ligando a borda da lupa ao cabeçote exato
  const dirSign = headX >= cx ? 1 : -1;
  ctx.strokeStyle = rgba(statusCol, 0.55);
  ctx.lineWidth = 1.1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(cx + dirSign * r, cy);
  ctx.lineTo(headX, headY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Fundo de vidro fosco da lupa
  traceLoupeBezel(ctx, cx, cy, r, shape);
  ctx.fillStyle = isLight ? "rgba(252, 249, 244, 0.90)" : "rgba(15, 13, 11, 0.88)";
  ctx.fill();

  // Clip interno da lente
  ctx.save();
  traceLoupeBezel(ctx, cx, cy, r - 2, shape);
  ctx.clip();

  // Faixa de tolerância amplificada
  const tolTop = offsetToLoupeY(toleranceCents);
  const tolBot = offsetToLoupeY(-toleranceCents);
  ctx.fillStyle = rgba(palette.ok, isLight ? 0.14 : 0.16);
  ctx.fillRect(cx - r, tolTop, r * 2, tolBot - tolTop);

  // Ticks vernier finos de 10¢ na lateral esquerda interna
  ctx.strokeStyle = rgba(palette.muted, 0.34);
  ctx.lineWidth = 0.8;
  for (let c = -50; c <= 50; c += 10) {
    const ty = offsetToLoupeY(c);
    const len = c === 0 ? 10 : (Math.abs(c) === 20 || Math.abs(c) === 40 ? 6 : 3.5);
    ctx.beginPath();
    ctx.moveTo(cx - r + 4, ty);
    ctx.lineTo(cx - r + 4 + len, ty);
    ctx.stroke();
  }

  // Marcadores: Primário (0¢), Comparativo (53-TET/Zalzal) e Razão Justa (11/9, 5/4, 3/2...)
  for (const mk of data.markers) {
    const my = offsetToLoupeY(mk.offsetCents);
    if (mk.kind === "PRIMARY") {
      ctx.strokeStyle = rgba(palette.accent, 0.82);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx - r, my);
      ctx.lineTo(cx + r, my);
      ctx.stroke();
    } else if (mk.kind === "COMPARE") {
      ctx.strokeStyle = rgba(palette.compare, 0.82);
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx - r, my);
      ctx.lineTo(cx + r, my);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "700 8px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle = palette.compare;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(mk.label, cx + r - 9, my - 2);
    } else if (mk.kind === "JUST") {
      // Pino losango discreto para a razão justa mais próxima
      ctx.fillStyle = palette.micro;
      ctx.beginPath();
      ctx.moveTo(cx + r - 12, my - 3);
      ctx.lineTo(cx + r - 9, my);
      ctx.lineTo(cx + r - 12, my + 3);
      ctx.lineTo(cx + r - 15, my);
      ctx.closePath();
      ctx.fill();
      ctx.font = "700 8px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle = palette.micro;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(mk.label, cx - r + 15, my);
    }
  }

  // Reprojeção amplificada (±55¢) dos últimos 650ms da curva dentro da lupa!
  const recentWindowMs = 650;
  const recentPts = [];
  for (let i = visible.length - 1; i >= 0; i--) {
    const s = visible[i];
    if (sample.ts - s.ts > recentWindowMs) break;
    if (s.ts > sample.ts) continue;
    const off = s.continuousCentsFromRoot - data.centerCents;
    if (Math.abs(off) > LOUPE_HALF_SPAN_CENTS * 1.35) break;
    const u = 1 - (sample.ts - s.ts) / recentWindowMs;
    const px = cx - r * 0.72 + u * (r * 1.15);
    const py = offsetToLoupeY(off);
    recentPts.push({ x: px, y: py });
  }
  recentPts.reverse();

  if (recentPts.length >= 2) {
    ctx.strokeStyle = rgba(statusCol, 0.28);
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    recentPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = statusCol;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    recentPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }

  // Ponto vivo amplificado na mira da lupa
  const liveY = offsetToLoupeY(Math.max(-LOUPE_HALF_SPAN_CENTS, Math.min(LOUPE_HALF_SPAN_CENTS, data.liveOffsetCents)));
  const liveX = cx + r * 0.43;
  ctx.fillStyle = statusCol;
  ctx.beginPath();
  ctx.arc(liveX, liveY, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Cabeçalho e leitura fina na borda interna da lupa
  ctx.font = "700 9px ui-monospace, SFMono-Regular, monospace";
  ctx.fillStyle = palette.accent;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(cleanNoteLabel(sample.label) + " · ±55¢", cx, cy - r + 7);

  ctx.font = "700 10px ui-monospace, SFMono-Regular, monospace";
  ctx.fillStyle = statusCol;
  ctx.textBaseline = "bottom";
  const bTag = beatTelemetry && beatTelemetry.consonance === "PURE"
    ? "PURO"
    : formatSignedNumber(data.liveOffsetCents, 1) + "¢";
  ctx.fillText(bTag, cx, cy + r - 7);

  // Reflexo especular de vidro na parte superior
  ctx.strokeStyle = isLight ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.20)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, -Math.PI * 0.78, -Math.PI * 0.34);
  ctx.stroke();
  ctx.restore();

  // Aro externo da lupa
  traceLoupeBezel(ctx, cx, cy, r, shape);
  ctx.strokeStyle = rgba(statusCol, 0.78);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (shape === "arch_editorial") {
    traceLoupeBezel(ctx, cx, cy, r + 3.5, shape);
    ctx.strokeStyle = rgba(palette.accent, 0.36);
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }

  ctx.restore();
}
