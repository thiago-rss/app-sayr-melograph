// @ts-check
import { formatSignedNumber } from "../core/tuningComparator.js";
import { rgba, traceThemedNode } from "./themeMotifs.js";

/**
 * polarAstrolabeRenderer.js — Lente Polar: Astrolábio Microtonal 360° (Sayr Audio Labs v3.0.0)
 * - Mapeia 0¢..1200¢ em 360° (Qarar no zênite 12h, sentido horário)
 * - Anel comparativo concêntrico (24-TET vs 53-TET / Zalzal / .scl) com arcos caliper de delta
 * - Constelação viva do Sayr (cordas curvas internas + passo ativo + partícula viajante)
 * - Espiral de pitch em mercúrio líquido (histórico recolhe para o centro; AGORA no anel principal)
 * - Coração acústico central pulsando na taxa de batimento (Hz) e travando em esmeralda
 */

/**
 * Converte cents (mod 1200) para ângulo em radianos (0¢ no topo = -π/2, sentido horário).
 * @param {number} cents
 * @returns {number}
 */
export function centsToPolarAngle(cents) {
  const mod = ((Number(cents) % 1200) + 1200) % 1200;
  return -Math.PI / 2 + (mod / 1200) * Math.PI * 2;
}

/**
 * Formata rótulo limpo de nota com acidentes musicais.
 * @param {string} rawLabel
 */
function cleanNoteLabel(rawLabel) {
  return String(rawLabel || "")
    .replace(/bb/g, "𝄫")
    .replace(/-/g, "♭½")
    .replace(/b/g, "♭")
    .replace(/#/g, "♯")
    .replace(/\+/g, "♯½");
}

/**
 * Calcula posições orbitais canônicas dos graus da grade para renderização e hit-testing.
 * @param {any} grid
 * @param {number} cx
 * @param {number} cy
 * @param {number} rMain
 */
export function computePolarNodes(grid, cx, cy, rMain) {
  if (!grid?.degrees?.length) return [];
  const unique = grid.degrees.filter((d) => d.offsetQ < 24);
  const rCompare = rMain * 1.11;

  return unique.map((deg) => {
    const angle = centsToPolarAngle(deg.primaryModCents);
    const x = cx + Math.cos(angle) * rMain;
    const y = cy + Math.sin(angle) * rMain;

    const hasCompare = deg.compareModCents !== null && Math.abs(deg.deltaCompareCents || 0) >= 2.0;
    const compareAngle = hasCompare ? centsToPolarAngle(deg.compareModCents) : null;
    const cxCmp = compareAngle !== null ? cx + Math.cos(compareAngle) * rCompare : null;
    const cyCmp = compareAngle !== null ? cy + Math.sin(compareAngle) * rCompare : null;

    return {
      deg,
      angle,
      x,
      y,
      hasCompare,
      compareAngle,
      cxCmp,
      cyCmp,
      deltaCents: hasCompare ? -(deg.deltaCompareCents || 0) : 0
    };
  });
}

function traceFacetedRing(ctx, cx, cy, r, sides) {
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) {
    const a = -Math.PI / 2 + (i / sides) * Math.PI * 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Renderiza a lente completa Astrolábio Microtonal 360° e retorna os alvos clicáveis dos nós orbitais.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   width: number,
 *   height: number,
 *   pads: { left: number, right: number, top: number, bottom: number },
 *   palette: any,
 *   shape: string,
 *   grid: any,
 *   ghostTrack: any,
 *   showGhostTrack: boolean,
 *   showCompareGrid: boolean,
 *   showHistogram: boolean,
 *   histogramData: any,
 *   visible: any[],
 *   startTs: number,
 *   endTs: number,
 *   nowTs: number,
 *   frozen: boolean,
 *   takeReview: any,
 *   scrubSample: any | null,
 *   toleranceCents: number,
 *   hoveredModQ: number | null,
 *   excitedStrings: Map<number, { startTs: number, strength: number }>,
 *   callLockOverlay: any,
 *   activeSayrStepIndex: number,
 *   comparisonHighlight: any,
 *   vibratoTelemetry: any,
 *   beatTelemetry: any,
 *   intervalPair: any,
 *   smoothEnergy: number
 * }} state
 * @returns {Array<{ x: number, y: number, deg: any }>}
 */
export function drawPolarAstrolabe(ctx, state) {
  const {
    width,
    height,
    pads,
    palette,
    shape,
    grid,
    ghostTrack,
    showGhostTrack,
    showCompareGrid,
    showHistogram,
    histogramData,
    visible,
    startTs,
    endTs,
    nowTs,
    frozen,
    takeReview,
    scrubSample,
    toleranceCents,
    hoveredModQ,
    excitedStrings,
    callLockOverlay,
    activeSayrStepIndex,
    comparisonHighlight,
    beatTelemetry,
    intervalPair,
    smoothEnergy
  } = state;

  const isLight = palette.scheme === "light";
  const plotW = Math.max(200, width - pads.left * 0.5 - pads.right * 0.5);
  const plotH = Math.max(180, height - pads.top - pads.bottom);
  const cx = width * 0.5;
  const cy = pads.top + plotH * 0.5;
  const maxR = Math.min(plotW * 0.44, plotH * 0.45);
  const rMain = Math.max(82, maxR * 0.80);
  const rInner = rMain * 0.36;
  const rCompare = rMain * 1.11;
  const rOuter = rMain * 1.22;

  // Expira excitações antigas
  for (const [k, ex] of excitedStrings.entries()) {
    if (nowTs - ex.startTs > 1100) excitedStrings.delete(k);
  }

  // 1. ARQUITETURA DO MOSTRADOR (ANÉIS & RÉGUA VERNIER 360°)
  ctx.save();

  // Disco translúcido sutil de profundidade sob o astrolábio
  const diskGrad = ctx.createRadialGradient(cx, cy, rInner * 0.4, cx, cy, rOuter * 1.05);
  diskGrad.addColorStop(0, isLight ? "rgba(255, 255, 255, 0.36)" : "rgba(0, 0, 0, 0.38)");
  diskGrad.addColorStop(0.75, isLight ? "rgba(255, 255, 255, 0.10)" : "rgba(0, 0, 0, 0.16)");
  diskGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = diskGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter * 1.05, 0, Math.PI * 2);
  ctx.fill();

  // Aro externo adaptado à arquitetura de forma ativa
  ctx.strokeStyle = rgba(palette.accent, isLight ? 0.24 : 0.22);
  ctx.lineWidth = 1.05;
  if (shape === "chamfer_architectural") {
    traceFacetedRing(ctx, cx, cy, rOuter, 24);
    ctx.stroke();
    ctx.strokeStyle = rgba(palette.text, isLight ? 0.11 : 0.09);
    traceFacetedRing(ctx, cx, cy, rOuter - 5, 24);
    ctx.stroke();
  } else if (shape === "arch_editorial") {
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(palette.text, isLight ? 0.12 : 0.10);
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter - 5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape === "monolith_swiss") {
    ctx.strokeStyle = rgba(palette.text, isLight ? 0.16 : 0.14);
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.stroke();
    // Eixos cirúrgicos cardeais (+ no centro/bordas)
    ctx.strokeStyle = rgba(palette.text, isLight ? 0.10 : 0.08);
    ctx.beginPath();
    ctx.moveTo(cx - rOuter - 12, cy); ctx.lineTo(cx - rInner - 8, cy);
    ctx.moveTo(cx + rInner + 8, cy); ctx.lineTo(cx + rOuter + 12, cy);
    ctx.moveTo(cx, cy - rOuter - 12); ctx.lineTo(cx, cy - rInner - 8);
    ctx.moveTo(cx, cy + rInner + 8); ctx.lineTo(cx, cy + rOuter + 12);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Anel orbital principal + anel interno
  ctx.strokeStyle = rgba(palette.text, isLight ? 0.20 : 0.18);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, rMain, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = rgba(palette.text, isLight ? 0.12 : 0.11);
  ctx.lineWidth = 0.9;
  ctx.setLineDash([3, 6]);
  ctx.beginPath();
  ctx.arc(cx, cy, rMain * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Anel comparativo secundário (quando comparador ativo)
  if (showCompareGrid && grid?.compareProfileId) {
    ctx.strokeStyle = rgba(palette.compare, isLight ? 0.22 : 0.20);
    ctx.lineWidth = 0.9;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, rCompare, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Régua Vernier circular (53 komas no modo 53-TET, ou 24 quartos de tom no padrão)
  const is53 = grid?.primaryProfileId === "ottoman_53tet";
  const divisions = is53 ? 53 : 24;
  for (let i = 0; i < divisions; i++) {
    const a = -Math.PI / 2 + (i / divisions) * Math.PI * 2;
    const isCardinal = is53 ? (i === 0 || i === 22 || i === 31) : (i % 6 === 0);
    const isWhole = is53 ? (i % 9 === 0) : (i % 2 === 0);
    const tIn = rMain - (isCardinal ? 8 : (isWhole ? 5 : 2.5));
    const tOut = rMain + (isCardinal ? 5 : 2.5);
    ctx.strokeStyle = isCardinal
      ? rgba(palette.accent, 0.55)
      : rgba(palette.muted, isWhole ? 0.36 : 0.20);
    ctx.lineWidth = isCardinal ? 1.35 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * tIn, cy + Math.sin(a) * tIn);
    ctx.lineTo(cx + Math.cos(a) * tOut, cy + Math.sin(a) * tOut);
    ctx.stroke();
  }
  ctx.restore();

  // 2. ROSA DE DENSIDADE POLAR (HISTOGRAMA PRAAT EM 360°)
  if (showHistogram && histogramData && histogramData.totalHits >= 5) {
    const { binCents, binCount, normalized } = histogramData;
    const maxPetal = rMain * 0.22;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= binCount; i++) {
      const idx = i % binCount;
      const c = (idx + 0.5) * binCents;
      const a = centsToPolarAngle(c);
      const rad = rMain - normalized[idx] * maxPetal;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = rgba(palette.accent, isLight ? 0.14 : 0.16);
    ctx.fill();
    ctx.strokeStyle = rgba(palette.accent, 0.52);
    ctx.lineWidth = 1.05;
    ctx.stroke();
    ctx.restore();
  }

  const nodes = computePolarNodes(grid, cx, cy, rMain);
  /** @type {Array<{ x: number, y: number, deg: any }>} */
  const hitTargets = [];

  // 3. CONSTELAÇÃO VIVA DO SAYR (CORDAS CURVAS DENTRO DO CÍRCULO)
  if (showGhostTrack && ghostTrack?.steps?.length && nodes.length) {
    const degByOffset = new Map();
    if (grid?.degrees) grid.degrees.forEach((d) => degByOffset.set(d.offsetQ, d));

    const sayrPts = ghostTrack.steps.map((st) => {
      const d = degByOffset.get(st.offsetQ);
      const modCents = d ? d.primaryModCents : ((st.offsetQ * 50) % 1200);
      const a = centsToPolarAngle(modCents);
      return {
        x: cx + Math.cos(a) * (rMain * 0.94),
        y: cy + Math.sin(a) * (rMain * 0.94),
        angle: a,
        st
      };
    });

    const callTargetOffsetQ = callLockOverlay?.degree ? callLockOverlay.degree.offsetQ : null;
    const resolvedActiveIdx = activeSayrStepIndex >= 0
      ? Math.min(sayrPts.length - 1, activeSayrStepIndex)
      : (callTargetOffsetQ !== null ? sayrPts.findIndex((p) => p.st.offsetQ === callTargetOffsetQ) : -1);

    ctx.save();
    for (let i = 0; i < sayrPts.length - 1; i++) {
      const p0 = sayrPts[i];
      const p1 = sayrPts[i + 1];
      const isDone = resolvedActiveIdx >= 0 && i < resolvedActiveIdx;
      const isCurrentSeg = resolvedActiveIdx >= 0 && i === resolvedActiveIdx;

      // Ponto de controle puxado suavemente em direção ao centro (geometria de astrolábio)
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      const ctrlX = midX + (cx - midX) * 0.42;
      const ctrlY = midY + (cy - midY) * 0.42;

      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, p1.x, p1.y);
      ctx.strokeStyle = isDone
        ? rgba(palette.ok, 0.55)
        : (isCurrentSeg ? rgba(palette.ok, 0.82) : rgba(p1.st.micro ? palette.micro : palette.accent, 0.28));
      ctx.lineWidth = isCurrentSeg ? 2.1 : 1.25;
      ctx.stroke();
    }

    // Partícula viajante na constelação quando em repouso
    if (!frozen && !takeReview && visible.length === 0 && sayrPts.length >= 2) {
      const u = (nowTs * 0.00012) % 1;
      const segF = u * (sayrPts.length - 1);
      const idx = Math.min(sayrPts.length - 2, Math.floor(segF));
      const t = segF - idx;
      const p0 = sayrPts[idx];
      const p1 = sayrPts[idx + 1];
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      const ctrlX = midX + (cx - midX) * 0.42;
      const ctrlY = midY + (cy - midY) * 0.42;
      const mt = 1 - t;
      const sx = mt * mt * p0.x + 2 * mt * t * ctrlX + t * t * p1.x;
      const sy = mt * mt * p0.y + 2 * mt * t * ctrlY + t * t * p1.y;

      const spGrad = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, 12);
      spGrad.addColorStop(0, "rgba(255,255,255,0.92)");
      spGrad.addColorStop(0.4, rgba(palette.accent, 0.55));
      spGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = spGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. CORDA HARMÔNICA DE BICORDE (INSPETOR DE INTERVALOS)
  if (intervalPair && intervalPair.lowDeg && intervalPair.highDeg) {
    const a1 = centsToPolarAngle(intervalPair.lowDeg.primaryModCents);
    const a2 = centsToPolarAngle(intervalPair.highDeg.primaryModCents);
    const x1 = cx + Math.cos(a1) * rMain;
    const y1 = cy + Math.sin(a1) * rMain;
    const x2 = cx + Math.cos(a2) * rMain;
    const y2 = cy + Math.sin(a2) * rMain;

    ctx.save();
    ctx.strokeStyle = rgba(palette.ok, 0.78);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const tag = intervalPair.ratioLabel + " · " + intervalPair.deltaCents + "¢";
    ctx.font = "700 10px ui-monospace, SFMono-Regular, monospace";
    const tw = ctx.measureText(tag).width + 14;
    ctx.fillStyle = isLight ? "rgba(255,255,255,0.92)" : "rgba(14,12,10,0.9)";
    ctx.strokeStyle = palette.ok;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(mx - tw / 2, my - 10, tw, 20, 10) : ctx.rect(mx - tw / 2, my - 10, tw, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.ok;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, mx, my + 0.5);
    ctx.restore();
  }

  // 5. NÓS ORBITAIS DOS GRAUS + ARCOS CALIPER COMPARATIVOS + RÓTULOS RADIAIS
  const tolAngleRad = (toleranceCents / 1200) * Math.PI * 2;
  const labelFont = shape === "arch_editorial"
    ? "Georgia, serif"
    : (shape === "monolith_swiss" ? "ui-monospace, monospace" : "system-ui, sans-serif");

  for (const n of nodes) {
    const { deg, angle, x, y, hasCompare, compareAngle, cxCmp, cyCmp, deltaCents } = n;
    hitTargets.push({ x, y, deg });

    const isQarar = deg.jinsRole === "QARAR";
    const isCallTarget = Boolean(callLockOverlay?.degree && callLockOverlay.degree.modQ === deg.modQ);
    const isHovered = hoveredModQ === deg.modQ;
    const ex = excitedStrings.get(deg.modQ);
    const exAge = ex ? (nowTs - ex.startTs) / 1100 : 1;
    const exEnv = ex ? Math.pow(1 - exAge, 2.0) * ex.strength : 0;

    const baseCol = (isCallTarget || exEnv > 0.18)
      ? palette.ok
      : (isQarar ? palette.accent : (deg.micro ? palette.micro : (isHovered ? palette.accent : palette.text)));

    ctx.save();

    // Arco de tolerância modal (±5 / ±8 / ±12¢) sobre o anel principal
    ctx.beginPath();
    ctx.arc(cx, cy, rMain, angle - tolAngleRad, angle + tolAngleRad);
    ctx.strokeStyle = rgba(baseCol, isCallTarget ? 0.85 : (isQarar || deg.micro ? 0.42 : 0.18));
    ctx.lineWidth = isCallTarget ? 7 : 5;
    ctx.lineCap = "round";
    ctx.stroke();

    // Arco Call & Lock de progresso quando ativo
    if (isCallTarget && callLockOverlay) {
      const prog = Math.max(0, Math.min(1, callLockOverlay.progress01 || 0));
      ctx.beginPath();
      ctx.arc(cx, cy, rMain + 8, angle - tolAngleRad * 1.4, angle - tolAngleRad * 1.4 + tolAngleRad * 2.8 * prog);
      ctx.strokeStyle = palette.ok;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Raio radial discreto para Qarar e Microtons
    if (isQarar || deg.micro || isHovered || exEnv > 0.05) {
      ctx.strokeStyle = rgba(baseCol, 0.14 + exEnv * 0.35);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * (rInner + 6), cy + Math.sin(angle) * (rInner + 6));
      ctx.lineTo(x, y);
      ctx.stroke();
    }

    // Anel comparativo: arco caliper ligando o ângulo primário ao secundário (53-TET / Zalzal)
    if (showCompareGrid && hasCompare && compareAngle !== null && cxCmp !== null && cyCmp !== null) {
      let diff = compareAngle - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      ctx.strokeStyle = rgba(palette.compare, 0.78);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(cx, cy, rCompare, angle, angle + diff, diff < 0);
      ctx.stroke();

      // Pino do sistema comparativo
      ctx.fillStyle = palette.compare;
      ctx.beginPath();
      ctx.arc(cxCmp, cyCmp, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Etiqueta de delta quando relevante (>= 5¢)
      if (Math.abs(deltaCents) >= 5) {
        const midA = angle + diff * 0.5;
        const dx = cx + Math.cos(midA) * (rCompare + 13);
        const dy = cy + Math.sin(midA) * (rCompare + 13);
        ctx.font = "700 8.8px ui-monospace, SFMono-Regular, monospace";
        ctx.fillStyle = palette.compare;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(formatSignedNumber(deltaCents, 0) + "¢", dx, dy);
      }
    }

    // Onda cáustica radial ao tocar/excitar o grau
    if (exEnv > 0.04) {
      ctx.strokeStyle = rgba(baseCol, exEnv * 0.72);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, 8 + exAge * 30, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Nó geométrico coerente com a arquitetura do tema
    const nodeR = (isQarar || deg.micro || isCallTarget || isHovered) ? 6.2 : 4.5;
    traceThemedNode(ctx, shape, x, y, nodeR);
    ctx.fillStyle = (isQarar || deg.micro || isCallTarget || exEnv > 0.1)
      ? baseCol
      : (isLight ? "#ffffff" : palette.bg);
    ctx.fill();
    ctx.strokeStyle = baseCol;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rótulo radial limpo (Grau + Nota + Cents/Komas)
    const rLbl = rOuter + 18;
    const lx = cx + Math.cos(angle) * rLbl;
    const ly = cy + Math.sin(angle) * rLbl;
    const cosA = Math.cos(angle);
    ctx.textAlign = Math.abs(cosA) < 0.22 ? "center" : (cosA > 0 ? "left" : "right");
    ctx.textBaseline = "middle";

    const noteTxt = cleanNoteLabel(deg.label);
    const degTxt = String(deg.degree).replace(/-$/, "") + "º " + noteTxt;
    ctx.font = (isQarar || deg.micro ? "700 12px " : "600 11px ") + labelFont;
    ctx.fillStyle = (isQarar || deg.micro || isCallTarget || isHovered) ? baseCol : palette.text;
    ctx.fillText(degTxt, lx, ly - 5);

    const valTxt = is53 ? (deg.primaryKomas53.toFixed(0) + "H") : (Math.round(deg.primaryModCents) + "¢");
    ctx.font = "500 9px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = rgba(palette.muted, 0.78);
    ctx.fillText(valTxt, lx, ly + 7);

    ctx.restore();
  }

  // Realce de comparação A/B no astrolábio
  if (comparisonHighlight && grid?.degrees?.length) {
    const deg = grid.degrees.find((d) => d.modQ === comparisonHighlight.modQ);
    if (deg) {
      const targetCents = comparisonHighlight.phase === "B" && deg.compareModCents !== null
        ? deg.compareModCents
        : deg.primaryModCents;
      const a = centsToPolarAngle(targetCents);
      const col = comparisonHighlight.phase === "B" ? palette.compare : palette.accent;
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
      ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 6. ESPIRAL DE PITCH EM MERCÚRIO LÍQUIDO (HISTÓRICO -> AGORA)
  const isBlind = Boolean(callLockOverlay?.blindMode && !frozen && !takeReview);
  let activeSample = scrubSample || null;

  if (!isBlind && visible.length >= 2) {
    const spanMs = Math.max(1, endTs - startTs);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 1; i < visible.length; i++) {
      const prev = visible[i - 1];
      const curr = visible[i];
      if (curr.ts - prev.ts > 260) continue;
      if (Math.abs(curr.continuousCentsFromRoot - prev.continuousCentsFromRoot) > 450) continue;

      const u1 = Math.max(0, Math.min(1, (prev.ts - startTs) / spanMs));
      const u2 = Math.max(0, Math.min(1, (curr.ts - startTs) / spanMs));
      const a1 = centsToPolarAngle(prev.continuousCentsFromRoot);
      const a2 = centsToPolarAngle(curr.continuousCentsFromRoot);
      const r1 = rInner + 10 + (rMain - rInner - 10) * (0.22 + 0.78 * u1);
      const r2 = rInner + 10 + (rMain - rInner - 10) * (0.22 + 0.78 * u2);

      const x1 = cx + Math.cos(a1) * r1;
      const y1 = cy + Math.sin(a1) * r1;
      const x2 = cx + Math.cos(a2) * r2;
      const y2 = cy + Math.sin(a2) * r2;

      const col = curr.status === "IN_TUNE" ? palette.ok : (curr.status === "CLOSE" ? palette.warn : palette.danger);
      const alpha = 0.14 + 0.86 * Math.pow(u2, 1.3);

      // Vapor suave
      ctx.strokeStyle = rgba(col, alpha * 0.25);
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

      // Corpo cromático
      ctx.strokeStyle = rgba(col, alpha);
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

      // Filamento especular
      ctx.strokeStyle = "rgba(255,255,255," + (alpha * 0.55).toFixed(2) + ")";
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    const last = visible[visible.length - 1];
    if (!frozen && !takeReview && endTs - last.ts < 320) {
      activeSample = last;
    }

    if (activeSample) {
      const a = centsToPolarAngle(activeSample.continuousCentsFromRoot);
      const col = activeSample.status === "IN_TUNE" ? palette.ok : (activeSample.status === "CLOSE" ? palette.warn : palette.danger);
      const hx = cx + Math.cos(a) * rMain;
      const hy = cy + Math.sin(a) * rMain;

      // Agulha astronômica radial do centro até a nota viva
      ctx.strokeStyle = rgba(col, 0.58);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      // Cabeçote cometa vivo
      const glow = ctx.createRadialGradient(hx, hy, 1, hx, hy, 16);
      glow.addColorStop(0, "rgba(255,255,255,0.96)");
      glow.addColorStop(0.35, rgba(col, 0.88));
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(hx, hy, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. CORAÇÃO CENTRAL DO ASTROLÁBIO (BATIMENTO ACÚSTICO & LEITURA CENTRAL)
  ctx.save();
  const isPure = beatTelemetry?.consonance === "PURE";
  const beatHz = beatTelemetry?.beatHz || 0;
  const beatPulse = activeSample
    ? (isPure ? 1 : (0.5 + 0.5 * Math.sin((nowTs / 1000) * Math.PI * 2 * Math.min(12, Math.max(0.5, beatHz)))))
    : (0.5 + 0.5 * Math.sin(nowTs * 0.0018));

  const coreCol = activeSample
    ? (activeSample.status === "IN_TUNE" || isPure ? palette.ok : (activeSample.status === "CLOSE" ? palette.warn : palette.danger))
    : palette.accent;

  // Anel pulsante de batimento ao redor do núcleo
  ctx.beginPath();
  ctx.arc(cx, cy, rInner + (activeSample ? beatPulse * 4.5 : smoothEnergy * 4), 0, Math.PI * 2);
  ctx.strokeStyle = rgba(coreCol, activeSample ? (0.28 + beatPulse * 0.45) : 0.22);
  ctx.lineWidth = isPure ? 2.2 : 1.3;
  ctx.stroke();

  // Disco central fosco
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
  ctx.fillStyle = isLight ? "rgba(252, 249, 244, 0.86)" : "rgba(16, 14, 12, 0.82)";
  ctx.fill();
  ctx.strokeStyle = rgba(coreCol, 0.48);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Modo Cego: anel de progresso de travamento no núcleo
  if (isBlind && callLockOverlay) {
    const prog = Math.max(0, Math.min(1, callLockOverlay.progress01 || 0));
    ctx.beginPath();
    ctx.arc(cx, cy, rInner - 4, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
    ctx.strokeStyle = palette.ok;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (activeSample && !isBlind) {
    ctx.font = "800 22px " + labelFont;
    ctx.fillStyle = coreCol;
    ctx.fillText(cleanNoteLabel(activeSample.label), cx, cy - 11);

    ctx.font = "700 11.5px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = palette.text;
    ctx.fillText(formatSignedNumber(activeSample.cents, 1) + "¢", cx, cy + 9);

    if (beatTelemetry) {
      ctx.font = "600 9.5px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle = isPure ? palette.ok : palette.muted;
      const bTxt = isPure
        ? (beatTelemetry.ratioLabel + " · PURO")
        : (beatTelemetry.ratioLabel + " · " + beatTelemetry.beatHz.toFixed(1) + "Hz");
      ctx.fillText(bTxt, cx, cy + 25);
    }
  } else {
    ctx.font = "700 11px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = palette.accent;
    ctx.fillText(isBlind ? (cleanNoteLabel(callLockOverlay?.degree?.label || "ALVO")) : "360°", cx, cy - 12);

    ctx.font = "600 11.5px " + labelFont;
    ctx.fillStyle = palette.text;
    const entityTxt = String(grid?.entityName || "Astrolábio").slice(0, 18);
    ctx.fillText(entityTxt, cx, cy + 5);

    ctx.font = "500 9px ui-monospace, SFMono-Regular, monospace";
    ctx.fillStyle = palette.muted;
    ctx.fillText(is53 ? "53-TET" : "24-TET", cx, cy + 21);
  }
  ctx.restore();

  return hitTargets;
}
