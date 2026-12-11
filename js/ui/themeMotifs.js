// @ts-check
/**
 * themeMotifs.js v4.0 — Motor Escultórico Pós-Esqueumórfico do Monocórdio Óptico (Sayr Melograph)
 * - Fundo 100% limpo de galeria (sem marcas d'água centrais, sem textura de ruído e sem moldura externa)
 * - 16 arquiteturas abertas de Cabeçote/Ponte Modal (esquerda) + Corpo Ressonador Translúcido (direita)
 * - Joalheria em 3 camadas nos graus (Qarar octogonal, microtom Sadaf, Ghammaz duplo anel)
 */

/** @param {string} hex @param {number} alpha */
export function rgba(hex, alpha) {
  const clean = String(hex || "").trim();
  if (!clean.startsWith("#")) return clean;
  const h = clean.slice(1);
  if (h.length !== 6) return clean;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
}

function normalizeShape(shape) {
  if (shape === "fluid" || shape === "pill_liquid") return "pill_liquid";
  if (shape === "faceted" || shape === "chamfer_architectural") return "chamfer_architectural";
  if (shape === "editorial" || shape === "arch_editorial") return "arch_editorial";
  if (shape === "monolith" || shape === "monolith_swiss") return "monolith_swiss";
  return "pill_liquid";
}

/**
 * Traça a silhueta sutil da tag de grau conforme a arquitetura do tema.
 */
export function traceThemedKeyPath(ctx, shape, x, y, w, h) {
  const s = normalizeShape(shape);
  ctx.beginPath();
  if (s === "chamfer_architectural") {
    const c = Math.min(5, h * 0.28);
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
    return;
  }
  if (s === "monolith_swiss") {
    ctx.rect(x, y, w, h);
    return;
  }
  if (s === "arch_editorial") {
    const rL = Math.min(10, h * 0.45);
    const rR = 3;
    ctx.moveTo(x + rL, y);
    ctx.lineTo(x + w - rR, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rR);
    ctx.lineTo(x + w, y + h - rR);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rR, y + h);
    ctx.lineTo(x + rL, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h / 2);
    ctx.quadraticCurveTo(x, y, x + rL, y);
    ctx.closePath();
    return;
  }
  const r = h / 2;
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Traça um nó geométrico coerente com a arquitetura do tema.
 */
export function traceThemedNode(ctx, shape, x, y, r) {
  const s = normalizeShape(shape);
  ctx.beginPath();
  if (s === "chamfer_architectural") {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    return;
  }
  if (s === "monolith_swiss") {
    ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    return;
  }
  if (s === "arch_editorial") {
    ctx.moveTo(x, y - r * 1.2);
    ctx.lineTo(x + r * 0.9, y);
    ctx.lineTo(x, y + r * 1.2);
    ctx.lineTo(x - r * 0.9, y);
    ctx.closePath();
    return;
  }
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/**
 * Joalheria de grau em 3 camadas (alinhada ao Oud Visualizer e Sayr FretLab):
 * - QARAR: octógono facetado com filete especular e núcleo
 * - MICRO: losango Sadaf alongado
 * - GHAMMAZ: duplo anel de latão aberto
 * - FIXED: pino perolado discreto
 */
export function drawSculpturalDegreeJewel(ctx, kind, shape, x, y, r, color, bgHex, isLight) {
  ctx.save();
  if (kind === "QARAR") {
    // Octógono facetado (assinatura de Tônica do ecossistema Sayr)
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = isLight ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = bgHex;
    ctx.fill();
  } else if (kind === "MICRO") {
    // Losango Sadaf
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x + r * 0.92, y);
    ctx.lineTo(x, y + r * 1.15);
    ctx.lineTo(x - r * 0.92, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = bgHex;
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (kind === "GHAMMAZ") {
    // Duplo anel aberto (Ghammaz / Dominante)
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    traceThemedNode(ctx, shape, x, y, r);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Traça a silhueta escultórica aberta do Cabeçote (lado="left") ou Corpo Ressonador (lado="right")
 * conforme os 16 motivos artísticos — sempre aberta em espaço negativo e com fade suave.
 */
function traceSculpturalWing(ctx, motifId, side, xAnchor, yTop, yBot, depth) {
  const dir = side === "left" ? -1 : 1;
  const h = yBot - yTop;
  const midY = yTop + h * 0.5;
  const xFar = xAnchor + dir * depth;
  const xMid = xAnchor + dir * (depth * 0.58);

  ctx.beginPath();
  switch (motifId) {
    case "cairo_shamsa": // Asa solar em pluma aberta
      ctx.moveTo(xAnchor, yTop - 8);
      ctx.bezierCurveTo(xFar, yTop + h * 0.06, xFar + dir * 10, midY - h * 0.14, xMid, midY);
      ctx.bezierCurveTo(xFar + dir * 10, midY + h * 0.14, xFar, yBot - h * 0.06, xAnchor, yBot + 8);
      break;
    case "istanbul_tulip": // Lâmina Saz / Tulipa otomana alongada
      ctx.moveTo(xAnchor, yTop - 10);
      ctx.bezierCurveTo(xMid, yTop + h * 0.12, xFar + dir * 8, midY - h * 0.20, xFar, midY);
      ctx.bezierCurveTo(xFar + dir * 8, midY + h * 0.20, xMid, yBot - h * 0.12, xAnchor, yBot + 10);
      break;
    case "baghdad_astrolabe": // Terraços concêntricos escalonados
      ctx.moveTo(xAnchor, yTop - 6);
      ctx.lineTo(xMid, yTop - 6);
      ctx.lineTo(xMid, yTop + h * 0.12);
      ctx.lineTo(xFar, yTop + h * 0.18);
      ctx.lineTo(xFar, yBot - h * 0.18);
      ctx.lineTo(xMid, yBot - h * 0.12);
      ctx.lineTo(xMid, yBot + 6);
      ctx.lineTo(xAnchor, yBot + 6);
      break;
    case "isfahan_girih": // Arco ogival safávida apontado
      ctx.moveTo(xAnchor, yTop - 8);
      ctx.quadraticCurveTo(xFar * 0.5 + xAnchor * 0.5, yTop + h * 0.18, xFar + dir * 6, midY);
      ctx.quadraticCurveTo(xFar * 0.5 + xAnchor * 0.5, yBot - h * 0.18, xAnchor, yBot + 8);
      break;
    case "aleppo_hexagram": // Prisma facetado 60°
      ctx.moveTo(xAnchor, yTop - 6);
      ctx.lineTo(xFar, yTop + h * 0.22);
      ctx.lineTo(xFar, yBot - h * 0.22);
      ctx.lineTo(xAnchor, yBot + 6);
      break;
    case "chiaroscuro_aperture": // Lâmina Art Déco escalonada em leque
      ctx.moveTo(xAnchor, yTop - 10);
      ctx.lineTo(xAnchor + dir * depth * 0.35, yTop - 10);
      ctx.lineTo(xAnchor + dir * depth * 0.35, yTop + h * 0.08);
      ctx.lineTo(xAnchor + dir * depth * 0.72, yTop + h * 0.08);
      ctx.lineTo(xAnchor + dir * depth * 0.72, yTop + h * 0.18);
      ctx.lineTo(xFar, yTop + h * 0.18);
      ctx.lineTo(xFar, yBot - h * 0.18);
      ctx.lineTo(xAnchor + dir * depth * 0.72, yBot - h * 0.18);
      ctx.lineTo(xAnchor + dir * depth * 0.72, yBot - h * 0.08);
      ctx.lineTo(xAnchor + dir * depth * 0.35, yBot - h * 0.08);
      ctx.lineTo(xAnchor + dir * depth * 0.35, yBot + 10);
      ctx.lineTo(xAnchor, yBot + 10);
      break;
    case "samarqand_mosaic": // Chevron arquitetônico Registan
      ctx.moveTo(xAnchor, yTop - 8);
      ctx.lineTo(xFar, yTop + h * 0.12);
      ctx.lineTo(xMid, midY);
      ctx.lineTo(xFar, yBot - h * 0.12);
      ctx.lineTo(xAnchor, yBot + 8);
      break;
    case "fez_zellige": // Chanfro geométrico Zellij
      ctx.moveTo(xAnchor, yTop - 6);
      ctx.lineTo(xFar - dir * 10, yTop - 6);
      ctx.lineTo(xFar, yTop + 14);
      ctx.lineTo(xFar, yBot - 14);
      ctx.lineTo(xFar - dir * 10, yBot + 6);
      ctx.lineTo(xAnchor, yBot + 6);
      break;
    case "tezhip_shamsa": // Voluta iluminada em S suave
      ctx.moveTo(xAnchor, yTop - 10);
      ctx.bezierCurveTo(xFar + dir * 6, yTop + h * 0.16, xMid - dir * 8, midY, xFar + dir * 4, yBot - h * 0.16);
      ctx.quadraticCurveTo(xMid, yBot + 4, xAnchor, yBot + 10);
      break;
    case "kufic_maze": // Bloco ortogonal Kufic / Bauhaus
      ctx.moveTo(xAnchor, yTop - 6);
      ctx.lineTo(xFar, yTop - 6);
      ctx.lineTo(xFar, yBot + 6);
      ctx.lineTo(xAnchor, yBot + 6);
      break;
    case "andalus_arch": // Arco mourisco assimétrico
      ctx.moveTo(xAnchor, yTop - 10);
      ctx.bezierCurveTo(xFar + dir * 10, yTop - 2, xFar + dir * 10, yTop + h * 0.42, xMid, midY + h * 0.06);
      ctx.bezierCurveTo(xFar, yBot - h * 0.18, xMid, yBot + 8, xAnchor, yBot + 10);
      break;
    case "cordoba_ribs": // Abóbada em arcos nervurados
      ctx.moveTo(xAnchor, yTop - 8);
      ctx.quadraticCurveTo(xFar, yTop + h * 0.16, xFar - dir * 6, midY);
      ctx.quadraticCurveTo(xFar, yBot - h * 0.16, xAnchor, yBot + 8);
      break;
    case "nile_lotus": // Cálice botânico de lótus
      ctx.moveTo(xAnchor, yTop - 10);
      ctx.bezierCurveTo(xMid, yTop + h * 0.04, xFar + dir * 6, yTop + h * 0.34, xFar, midY);
      ctx.bezierCurveTo(xFar + dir * 6, yBot - h * 0.34, xMid, yBot - h * 0.04, xAnchor, yBot + 10);
      break;
    case "levant_ablaq": // Monolito vertical chanfrado
      ctx.moveTo(xAnchor, yTop - 4);
      ctx.lineTo(xFar, yTop + 10);
      ctx.lineTo(xFar, yBot - 10);
      ctx.lineTo(xAnchor, yBot + 4);
      break;
    case "bosphorus_compass": // Plano diagonal neoconcreto assimétrico
      ctx.moveTo(xAnchor, yTop - 8);
      ctx.lineTo(xFar, yTop + h * 0.08);
      ctx.lineTo(xFar - dir * 14, yBot - h * 0.04);
      ctx.lineTo(xAnchor, yBot + 8);
      break;
    case "sadaf_octagram":
    default: // Arco orbital aberto Damasco
      ctx.moveTo(xAnchor, yTop - 10);
      ctx.bezierCurveTo(xFar, yTop + h * 0.10, xFar, yBot - h * 0.10, xAnchor, yBot + 10);
      break;
  }
}

function drawCrownFinial(ctx, motifId, shape, x, y, color, alpha) {
  ctx.save();
  ctx.strokeStyle = rgba(color, alpha);
  ctx.fillStyle = rgba(color, alpha * 0.85);
  ctx.lineWidth = 1.1;
  traceThemedNode(ctx, shape, x, y, 4.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Renderiza o Palco Escultórico do Monocórdio Óptico:
 * - Fundo 100% limpo de galeria (zero medalhão central, zero textura de ruído, zero caixa externa).
 * - Cabeçote escultórico à esquerda + Corpo Ressonador translúcido à direita (16 formas únicas).
 * - Na lente Astrolábio 360°, mantém apenas o campo cromático limpo.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   width: number,
 *   height: number,
 *   pads: { left: number, right: number, top: number, bottom: number },
 *   plotW: number,
 *   plotH: number,
 *   theme: any,
 *   nowTs: number,
 *   smoothEnergy: number
 * }} opts
 */
export function drawThemeArtisticStage(ctx, opts) {
  const { width, height, pads, plotW, plotH, theme, smoothEnergy } = opts;
  if (!theme) return;
  const isLight = theme.scheme === "light";

  // 1. Campo cromático puro de galeria (idêntico ao Oud Visualizer e Sayr FretLab)
  ctx.fillStyle = theme.bgPrimary;
  ctx.fillRect(0, 0, width, height);

  // Em modo Astrolábio 360°, não desenha as asas lineares laterais
  const isPolarActive = typeof document !== "undefined" &&
    Boolean(document.getElementById("lens-btn-polar")?.classList.contains("is-active"));
  if (isPolarActive || plotW < 140 || plotH < 100) return;

  const motifId = theme.motifId || "sadaf_octagram";
  const shape = theme.shape || "pill_liquid";
  const yTop = pads.top;
  const yBot = pads.top + plotH;
  const leftAnchor = pads.left;
  const rightAnchor = pads.left + plotW;
  const leftDepth = Math.max(36, Math.min(88, pads.left - 14));
  const rightDepth = Math.max(42, Math.min(96, pads.right - 12));

  const accentHex = theme.accentGold || "#dfb86c";
  const secondaryHex = theme.accentMicro || theme.accentCompare || accentHex;
  const surfaceHex = theme.bgElevated || theme.bgPanel || theme.bgPrimary;
  const energyAlpha = (smoothEnergy || 0) * 0.05;

  // 2. Cabeçote / Ponte Modal Escultórica à Esquerda (aberta, sem caixa fechada)
  ctx.save();
  const leftFill = ctx.createLinearGradient(leftAnchor, 0, leftAnchor - leftDepth, 0);
  leftFill.addColorStop(0, rgba(surfaceHex, isLight ? 0.88 : 0.72));
  leftFill.addColorStop(0.68, rgba(surfaceHex, isLight ? 0.42 : 0.34));
  leftFill.addColorStop(1, rgba(surfaceHex, 0));

  traceSculpturalWing(ctx, motifId, "left", leftAnchor, yTop, yBot, leftDepth);
  ctx.lineTo(leftAnchor, yBot + 10);
  ctx.lineTo(leftAnchor, yTop - 10);
  ctx.closePath();
  ctx.fillStyle = leftFill;
  ctx.fill();

  // Contorno escultórico translúcido (purfling de luthieria)
  const edgeGradL = ctx.createLinearGradient(0, yTop - 10, 0, yBot + 10);
  edgeGradL.addColorStop(0, rgba(accentHex, 0));
  edgeGradL.addColorStop(0.18, rgba(accentHex, (isLight ? 0.34 : 0.32) + energyAlpha));
  edgeGradL.addColorStop(0.5, rgba(secondaryHex, (isLight ? 0.24 : 0.22) + energyAlpha));
  edgeGradL.addColorStop(0.82, rgba(accentHex, (isLight ? 0.34 : 0.32) + energyAlpha));
  edgeGradL.addColorStop(1, rgba(accentHex, 0));

  traceSculpturalWing(ctx, motifId, "left", leftAnchor, yTop, yBot, leftDepth);
  ctx.strokeStyle = edgeGradL;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Segundo filete interno sutil (profundidade escultórica aberta)
  traceSculpturalWing(ctx, motifId, "left", leftAnchor, yTop + 14, yBot - 14, leftDepth * 0.76);
  ctx.strokeStyle = rgba(accentHex, isLight ? 0.14 : 0.12);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();

  // 3. Corpo Ressonador Óptico Translúcido à Direita (espelhando o tampo aberto do Oud/FretLab)
  ctx.save();
  const rightFill = ctx.createLinearGradient(rightAnchor, 0, rightAnchor + rightDepth, 0);
  rightFill.addColorStop(0, rgba(surfaceHex, isLight ? 0.84 : 0.68));
  rightFill.addColorStop(0.65, rgba(surfaceHex, isLight ? 0.36 : 0.28));
  rightFill.addColorStop(1, rgba(surfaceHex, 0));

  traceSculpturalWing(ctx, motifId, "right", rightAnchor, yTop, yBot, rightDepth);
  ctx.lineTo(rightAnchor, yBot + 10);
  ctx.lineTo(rightAnchor, yTop - 10);
  ctx.closePath();
  ctx.fillStyle = rightFill;
  ctx.fill();

  const edgeGradR = ctx.createLinearGradient(0, yTop - 10, 0, yBot + 10);
  edgeGradR.addColorStop(0, rgba(accentHex, 0));
  edgeGradR.addColorStop(0.22, rgba(accentHex, (isLight ? 0.30 : 0.28) + energyAlpha));
  edgeGradR.addColorStop(0.5, rgba(theme.accentCompare || accentHex, (isLight ? 0.22 : 0.20) + energyAlpha));
  edgeGradR.addColorStop(0.78, rgba(accentHex, (isLight ? 0.30 : 0.28) + energyAlpha));
  edgeGradR.addColorStop(1, rgba(accentHex, 0));

  traceSculpturalWing(ctx, motifId, "right", rightAnchor, yTop, yBot, rightDepth);
  ctx.strokeStyle = edgeGradR;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Filete acústico interno (abertura de ressonância discreta)
  traceSculpturalWing(ctx, motifId, "right", rightAnchor, yTop + 18, yBot - 18, rightDepth * 0.74);
  ctx.strokeStyle = rgba(accentHex, isLight ? 0.13 : 0.11);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();

  // 4. Finials mínimos de acabamento nas extremidades das duas pontes (sem moldura retangular)
  const finAlpha = isLight ? 0.42 : 0.38;
  drawCrownFinial(ctx, motifId, shape, leftAnchor + 0.5, yTop - 10, accentHex, finAlpha);
  drawCrownFinial(ctx, motifId, shape, leftAnchor + 0.5, yBot + 10, accentHex, finAlpha);
  drawCrownFinial(ctx, motifId, shape, rightAnchor + 0.5, yTop - 10, accentHex, finAlpha);
  drawCrownFinial(ctx, motifId, shape, rightAnchor + 0.5, yBot + 10, accentHex, finAlpha);
}

/**
 * Mini-emblema SVG para o seletor de 16 temas (mantido 100% CSP-safe).
 * @param {string} motifId
 */
export function buildMiniMotifSvg(motifId) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 28 28");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.45");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");

  const add = (tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    svg.appendChild(el);
  };

  switch (motifId) {
    case "cairo_shamsa":
      add("circle", { cx: 14, cy: 14, r: 9 });
      add("polygon", { points: "14,3 16.5,11 25,14 16.5,17 14,25 11.5,17 3,14 11.5,11" });
      break;
    case "istanbul_tulip":
      add("path", { d: "M14 4 C19 10 19 18 14 24 C9 18 9 10 14 4 Z" });
      add("circle", { cx: 14, cy: 14, r: 2.2 });
      break;
    case "baghdad_astrolabe":
      add("circle", { cx: 14, cy: 14, r: 9.5 });
      add("circle", { cx: 15.5, cy: 12.5, r: 5 });
      add("line", { x1: 5, y1: 19, x2: 23, y2: 9 });
      break;
    case "isfahan_girih":
      add("rect", { x: 7, y: 7, width: 14, height: 14 });
      add("rect", { x: 7, y: 7, width: 14, height: 14, transform: "rotate(45 14 14)" });
      break;
    case "aleppo_hexagram":
      add("polygon", { points: "14,4 23,20 5,20" });
      add("polygon", { points: "14,24 5,8 23,8" });
      break;
    case "chiaroscuro_aperture":
      add("circle", { cx: 14, cy: 14, r: 9.5 });
      add("circle", { cx: 14, cy: 14, r: 4 });
      add("line", { x1: 2, y1: 14, x2: 6, y2: 14 });
      add("line", { x1: 22, y1: 14, x2: 26, y2: 14 });
      break;
    case "samarqand_mosaic":
      add("polygon", { points: "14,3 17,11 25,14 17,17 14,25 11,17 3,14 11,11" });
      add("circle", { cx: 14, cy: 14, r: 3 });
      break;
    case "fez_zellige":
      add("rect", { x: 7.5, y: 7.5, width: 13, height: 13 });
      add("rect", { x: 7.5, y: 7.5, width: 13, height: 13, transform: "rotate(45 14 14)" });
      add("circle", { cx: 14, cy: 14, r: 2.5 });
      break;
    case "tezhip_shamsa":
      add("circle", { cx: 14, cy: 14, r: 9 });
      add("circle", { cx: 14, cy: 14, r: 4.5, "stroke-dasharray": "2 2" });
      break;
    case "kufic_maze":
      add("rect", { x: 4, y: 4, width: 20, height: 20 });
      add("rect", { x: 9, y: 9, width: 10, height: 10 });
      break;
    case "andalus_arch":
      add("path", { d: "M7 23 V13 A7 7 0 1 1 21 13 V23" });
      add("circle", { cx: 14, cy: 12, r: 2.2 });
      break;
    case "cordoba_ribs":
      add("circle", { cx: 14, cy: 14, r: 9.5 });
      add("line", { x1: 14, y1: 4.5, x2: 14, y2: 23.5 });
      add("line", { x1: 4.5, y1: 14, x2: 23.5, y2: 14 });
      break;
    case "nile_lotus":
      add("path", { d: "M14 4 Q20 14 14 24 Q8 14 14 4 Z" });
      add("path", { d: "M4 14 Q14 8 24 14 Q14 20 4 14 Z" });
      break;
    case "levant_ablaq":
      add("circle", { cx: 14, cy: 14, r: 9.5 });
      add("polygon", { points: "14,7 21,14 14,21 7,14" });
      break;
    case "bosphorus_compass":
      add("polygon", { points: "14,3 17,11 25,14 17,17 14,25 11,17 3,14 11,11" });
      break;
    case "sadaf_octagram":
    default:
      add("rect", { x: 7.5, y: 7.5, width: 13, height: 13 });
      add("rect", { x: 7.5, y: 7.5, width: 13, height: 13, transform: "rotate(45 14 14)" });
      break;
  }
  return svg;
}

/**
 * Medalhão SVG dinâmico da marca Sayr Audio Labs (16 motivos · CSP-safe via createElementNS).
 * Idêntico geometricamente ao medalhão do Oud Visualizer e do Sayr FretLab.
 * @param {string} motifId
 */
export function buildBrandMedallionSvg(motifId) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 120 120");
  svg.setAttribute("width", "30");
  svg.setAttribute("height", "30");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "var(--accent-gold, currentColor)");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.dataset.motif = motifId || "sadaf_octagram";

  const addTo = (parent, tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    parent.appendChild(el);
    return el;
  };

  addTo(svg, "circle", {
    cx: 60, cy: 60, r: 56,
    fill: "var(--bg-elevated, transparent)",
    stroke: "var(--accent-gold, currentColor)",
    "stroke-opacity": "0.58",
    "stroke-width": "2.4"
  });
  addTo(svg, "circle", {
    cx: 60, cy: 60, r: 49,
    fill: "none",
    stroke: "var(--accent-gold, currentColor)",
    "stroke-opacity": "0.24",
    "stroke-width": "1.2",
    "stroke-dasharray": "2.5 5"
  });

  const g = addTo(svg, "g", {
    transform: "translate(14 14) scale(0.7667)",
    stroke: "var(--accent-gold, currentColor)",
    "stroke-width": "2.4"
  });

  switch (motifId) {
    case "cairo_shamsa":
      addTo(g, "circle", { cx: 60, cy: 60, r: 46 });
      addTo(g, "polygon", { points: "60,10 71,42 104,36 81,60 104,84 71,78 60,110 49,78 16,84 39,60 16,36 49,42" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 14 });
      break;
    case "istanbul_tulip":
      addTo(g, "ellipse", { cx: 60, cy: 60, rx: 34, ry: 48 });
      addTo(g, "path", { d: "M60 18 C78 40 78 80 60 102 C42 80 42 40 60 18 Z" });
      addTo(g, "polygon", { points: "60,38 78,60 60,82 42,60" });
      break;
    case "baghdad_astrolabe":
      addTo(g, "circle", { cx: 60, cy: 60, r: 48 });
      addTo(g, "circle", { cx: 60, cy: 60, r: 38, "stroke-dasharray": "4 4" });
      addTo(g, "circle", { cx: 66, cy: 54, r: 24 });
      addTo(g, "line", { x1: 16, y1: 84, x2: 104, y2: 36 });
      break;
    case "isfahan_girih":
      addTo(g, "circle", { cx: 60, cy: 60, r: 48 });
      addTo(g, "rect", { x: 28, y: 28, width: 64, height: 64 });
      addTo(g, "rect", { x: 28, y: 28, width: 64, height: 64, transform: "rotate(30 60 60)" });
      addTo(g, "rect", { x: 28, y: 28, width: 64, height: 64, transform: "rotate(60 60 60)" });
      break;
    case "aleppo_hexagram":
      addTo(g, "polygon", { points: "60,12 102,84 18,84" });
      addTo(g, "polygon", { points: "60,108 18,36 102,36" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 20 });
      break;
    case "chiaroscuro_aperture":
      addTo(g, "circle", { cx: 60, cy: 60, r: 48 });
      addTo(g, "circle", { cx: 60, cy: 60, r: 32, "stroke-dasharray": "10 8" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 10 });
      addTo(g, "line", { x1: 8, y1: 60, x2: 22, y2: 60 });
      addTo(g, "line", { x1: 98, y1: 60, x2: 112, y2: 60 });
      break;
    case "samarqand_mosaic":
      addTo(g, "polygon", { points: "60,8 73,47 112,60 73,73 60,112 47,73 8,60 47,47" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 22 });
      addTo(g, "circle", { cx: 60, cy: 60, r: 9 });
      break;
    case "fez_zellige":
      addTo(g, "circle", { cx: 60, cy: 60, r: 48 });
      addTo(g, "rect", { x: 30, y: 30, width: 60, height: 60 });
      addTo(g, "rect", { x: 30, y: 30, width: 60, height: 60, transform: "rotate(45 60 60)" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 14 });
      break;
    case "tezhip_shamsa":
      addTo(g, "circle", { cx: 60, cy: 60, r: 44 });
      addTo(g, "polygon", { points: "60,14 70,44 100,40 78,60 100,80 70,76 60,106 50,76 20,80 42,60 20,40 50,44" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 18, "stroke-dasharray": "3 4" });
      break;
    case "kufic_maze":
      addTo(g, "rect", { x: 16, y: 16, width: 88, height: 88 });
      addTo(g, "rect", { x: 30, y: 30, width: 60, height: 60 });
      addTo(g, "rect", { x: 44, y: 44, width: 32, height: 32 });
      addTo(g, "line", { x1: 60, y1: 16, x2: 60, y2: 30 });
      addTo(g, "line", { x1: 60, y1: 90, x2: 60, y2: 104 });
      break;
    case "andalus_arch":
      addTo(g, "rect", { x: 20, y: 16, width: 80, height: 88, rx: 4 });
      addTo(g, "path", { d: "M36 104 V62 A24 24 0 1 1 84 62 V104" });
      addTo(g, "circle", { cx: 60, cy: 54, r: 10 });
      break;
    case "cordoba_ribs":
      addTo(g, "circle", { cx: 60, cy: 60, r: 46 });
      addTo(g, "line", { x1: 27, y1: 27, x2: 93, y2: 93 });
      addTo(g, "line", { x1: 93, y1: 27, x2: 27, y2: 93 });
      addTo(g, "line", { x1: 60, y1: 14, x2: 60, y2: 106 });
      addTo(g, "line", { x1: 14, y1: 60, x2: 106, y2: 60 });
      addTo(g, "circle", { cx: 60, cy: 60, r: 18 });
      break;
    case "nile_lotus":
      addTo(g, "circle", { cx: 60, cy: 60, r: 46 });
      addTo(g, "path", { d: "M60 16 Q82 60 60 104 Q38 60 60 16 Z" });
      addTo(g, "path", { d: "M16 60 Q60 38 104 60 Q60 82 16 60 Z" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 10 });
      break;
    case "levant_ablaq":
      addTo(g, "circle", { cx: 60, cy: 60, r: 48 });
      addTo(g, "circle", { cx: 60, cy: 60, r: 36, "stroke-width": "2.4", "stroke-dasharray": "12 10" });
      addTo(g, "polygon", { points: "60,28 92,60 60,92 28,60" });
      break;
    case "bosphorus_compass":
      addTo(g, "circle", { cx: 60, cy: 60, r: 46 });
      addTo(g, "polygon", { points: "60,12 71,49 108,60 71,71 60,108 49,71 12,60 49,49" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 12 });
      break;
    case "sadaf_octagram":
    default:
      addTo(g, "circle", { cx: 60, cy: 60, r: 47, "stroke-dasharray": "2.5 5.5" });
      addTo(g, "rect", { x: 31, y: 31, width: 58, height: 58 });
      addTo(g, "rect", { x: 31, y: 31, width: 58, height: 58, transform: "rotate(45 60 60)" });
      addTo(g, "circle", { cx: 60, cy: 60, r: 12 });
      break;
  }
  return svg;
}
