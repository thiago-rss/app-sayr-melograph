// @ts-check
/**
 * themeMotifs.js v2.5 — Superfícies Matéricas Sóbrias & 4 Arquiteturas Estruturais de Forma
 * Zero manchas brilhantes neon: a identidade nasce da arquitetura do palco, da geometria das teclas,
 * das terminações das cordas, da gravura central limpa e da textura material tátil.
 */

/** @type {Map<string, CanvasPattern | null>} */
const patternCache = new Map();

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

function getMaterialPattern(ctx, material, scheme) {
  if (typeof document === "undefined") return null;
  const key = material + ":" + scheme;
  if (patternCache.has(key)) return patternCache.get(key) || null;

  const tile = document.createElement("canvas");
  tile.width = 128;
  tile.height = 128;
  const g = tile.getContext("2d");
  if (!g) return null;

  const isLight = scheme === "light";
  const ink = isLight ? "rgba(28, 22, 16," : "rgba(255, 248, 236,";
  const darkInk = isLight ? "rgba(255, 255, 255," : "rgba(0, 0, 0,";

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (material === "wood") {
    for (let y = 0; y < 128; y += 2) {
      g.strokeStyle = ink + (0.011 + rand() * 0.019).toFixed(3) + ")";
      g.lineWidth = 0.7 + rand() * 0.6;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(42, y + (rand() - 0.5) * 1.8, 86, y + (rand() - 0.5) * 1.8, 128, y);
      g.stroke();
    }
  } else if (material === "ceramic") {
    g.strokeStyle = ink + (isLight ? "0.028)" : "0.022)");
    g.lineWidth = 0.6;
    for (let i = 0; i <= 128; i += 32) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i, 128);
      g.moveTo(0, i); g.lineTo(128, i);
      g.stroke();
    }
  } else if (material === "vellum" || material === "linen") {
    for (let i = 0; i < 220; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const len = 4 + rand() * 11;
      const ang = material === "linen" ? (i % 2 === 0 ? 0 : Math.PI / 2) : rand() * Math.PI;
      g.strokeStyle = ink + (0.015 + rand() * 0.020).toFixed(3) + ")";
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }
  } else if (material === "stone") {
    for (let i = 0; i < 320; i++) {
      g.fillStyle = (i % 3 === 0 ? darkInk : ink) + (0.014 + rand() * 0.024).toFixed(3) + ")";
      g.fillRect(rand() * 128, rand() * 128, 1, 1);
    }
  } else {
    for (let i = 0; i < 160; i++) {
      g.fillStyle = ink + (0.010 + rand() * 0.015).toFixed(3) + ")";
      g.fillRect(rand() * 128, rand() * 128, 1, 1);
    }
  }

  const pat = ctx.createPattern(tile, "repeat");
  patternCache.set(key, pat);
  return pat;
}

/**
 * Traça o contorno geométrico da tecla do eixo esquerdo conforme o sistema de forma do tema.
 * - pill_liquid: cápsula orgânica (pílula)
 * - chamfer_architectural: placa octogonal chanfrada em 45° (hardware boutique)
 * - arch_editorial: cartucho com ponta ogival apontando à direita para a corda
 * - monolith_swiss: retângulo cirúrgico com canto seco de 2px
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} shape
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
export function traceThemedKeyPath(ctx, shape, x, y, w, h) {
  ctx.beginPath();
  if (shape === "chamfer_architectural") {
    const c = Math.min(7, h * 0.32);
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  } else if (shape === "arch_editorial") {
    const tip = 8;
    const r = 4;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - tip, y);
    ctx.quadraticCurveTo(x + w - 2, y + h * 0.25, x + w, y + h / 2);
    ctx.quadraticCurveTo(x + w - 2, y + h * 0.75, x + w - tip, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  } else if (shape === "monolith_swiss") {
    const r = 2;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.lineTo(x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.lineTo(x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.lineTo(x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.closePath();
  } else {
    const rad = h / 2;
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}

/**
 * Desenha o marcador de nó (Sayr / ancoragem de corda) coerente com a forma do tema.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} shape
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
export function traceThemedNode(ctx, shape, x, y, r) {
  ctx.beginPath();
  if (shape === "chamfer_architectural") {
    // Hexágono facetado
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = x + Math.cos(a) * r * 1.1;
      const py = y + Math.sin(a) * r * 1.1;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === "monolith_swiss") {
    // Quadrado técnico rotacionado 0°
    ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  } else if (shape === "arch_editorial") {
    // Pétala / ogiva vertical
    ctx.moveTo(x, y - r * 1.25);
    ctx.quadraticCurveTo(x + r * 0.95, y, x, y + r * 1.25);
    ctx.quadraticCurveTo(x - r * 0.95, y, x, y - r * 1.25);
    ctx.closePath();
  } else {
    // Losango Sadaf
    ctx.moveTo(x, y - r * 1.1);
    ctx.lineTo(x + r * 1.1, y);
    ctx.lineTo(x, y + r * 1.1);
    ctx.lineTo(x - r * 1.1, y);
    ctx.closePath();
  }
}

function traceStar(ctx, points, rOuter, rInner, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = rot + (i * Math.PI) / points;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawCentralEngraving(ctx, motifId, r, rotDrift) {
  switch (motifId) {
    case "cairo_shamsa":
      ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.stroke();
      traceStar(ctx, 16, r * 0.92, r * 0.68, rotDrift); ctx.stroke();
      traceStar(ctx, 16, r * 0.62, r * 0.42, -rotDrift + Math.PI / 16); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.stroke();
      break;
    case "istanbul_tulip":
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.72, r * 1.0, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.22);
        ctx.bezierCurveTo(r * 0.24, -r * 0.48, r * 0.16, -r * 0.78, 0, -r * 0.92);
        ctx.bezierCurveTo(-r * 0.16, -r * 0.78, -r * 0.24, -r * 0.48, 0, -r * 0.22);
        ctx.stroke(); ctx.restore();
      }
      break;
    case "baghdad_astrolabe":
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.arc(r * 0.14, -r * 0.12, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 36; i++) {
        const a = (i * Math.PI * 2) / 36;
        const inner = i % 3 === 0 ? r * 0.88 : r * 0.94;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
      }
      break;
    case "isfahan_girih":
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      traceStar(ctx, 12, r * 0.92, r * 0.62, rotDrift); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 6 + rotDrift * 0.5);
        const s = r * 1.12; ctx.strokeRect(-s / 2, -s / 2, s, s); ctx.restore();
      }
      break;
    case "aleppo_hexagram":
      ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.stroke();
      for (let t = 0; t < 2; t++) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3 + (t * Math.PI) / 3 - Math.PI / 2;
          const x = Math.cos(a) * r * 0.88; const y = Math.sin(a) * r * 0.88;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.stroke();
      }
      break;
    case "chiaroscuro_aperture":
      [1.0, 0.72, 0.36].forEach((f) => { ctx.beginPath(); ctx.arc(0, 0, r * f, 0, Math.PI * 2); ctx.stroke(); });
      ctx.beginPath();
      ctx.moveTo(-r * 1.18, 0); ctx.lineTo(-r * 0.82, 0);
      ctx.moveTo(r * 0.82, 0); ctx.lineTo(r * 1.18, 0);
      ctx.moveTo(0, -r * 1.18); ctx.lineTo(0, -r * 0.82);
      ctx.moveTo(0, r * 0.82); ctx.lineTo(0, r * 1.18);
      ctx.stroke();
      break;
    case "samarqand_mosaic":
      traceStar(ctx, 8, r * 0.96, r * 0.52, rotDrift); ctx.stroke();
      traceStar(ctx, 8, r * 0.78, r * 0.38, Math.PI / 8 + rotDrift); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.stroke();
      break;
    case "fez_zellige":
      ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.stroke();
      traceStar(ctx, 8, r * 0.92, r * 0.42, rotDrift); ctx.stroke();
      traceStar(ctx, 8, r * 0.66, r * 0.54, Math.PI / 8 + rotDrift); ctx.stroke();
      break;
    case "tezhip_shamsa":
      ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, r * 0.15, a - 1.3, a + 1.3); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.stroke();
      break;
    case "kufic_maze":
      [1.0, 0.74, 0.48, 0.22].forEach((f) => { const s = r * 1.44 * f; ctx.strokeRect(-s / 2, -s / 2, s, s); });
      break;
    case "andalus_arch":
      ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.74, Math.PI * 0.82, Math.PI * 2.18); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.88, Math.PI * 0.86, Math.PI * 2.14); ctx.stroke();
      traceStar(ctx, 8, r * 0.44, r * 0.24, rotDrift); ctx.stroke();
      break;
    case "cordoba_ribs":
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a1 = (i * Math.PI) / 4; const a2 = ((i + 3) * Math.PI) / 4;
        ctx.beginPath(); ctx.moveTo(Math.cos(a1) * r * 0.92, Math.sin(a1) * r * 0.92); ctx.lineTo(Math.cos(a2) * r * 0.92, Math.sin(a2) * r * 0.92); ctx.stroke();
      }
      break;
    case "nile_lotus":
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 4 + rotDrift);
        ctx.beginPath(); ctx.moveTo(0, -r * 0.16); ctx.quadraticCurveTo(r * 0.26, -r * 0.52, 0, -r * 0.88); ctx.quadraticCurveTo(-r * 0.26, -r * 0.52, 0, -r * 0.16); ctx.stroke();
        ctx.restore();
      }
      break;
    case "levant_ablaq":
      [0.98, 0.84, 0.70, 0.42].forEach((f, idx) => {
        ctx.save(); if (idx === 1) { ctx.setLineDash([14, 14]); ctx.lineWidth = 2.6; }
        ctx.beginPath(); ctx.arc(0, 0, r * f, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      });
      break;
    case "bosphorus_compass":
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.stroke();
      traceStar(ctx, 4, r * 0.92, r * 0.16, rotDrift); ctx.stroke();
      traceStar(ctx, 4, r * 0.68, r * 0.14, Math.PI / 4 + rotDrift); ctx.stroke();
      break;
    case "sadaf_octagram":
    default:
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.save(); ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      for (let i = 0; i < 2; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 4 + rotDrift);
        const s = r * 1.15; ctx.strokeRect(-s / 2, -s / 2, s, s); ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.stroke();
      break;
  }
}

/**
 * Moldura Arquitetônica Estrutural do Palco — muda radicalmente a geometria do espaço por forma!
 */
function drawArchitecturalStageFrame(ctx, pads, plotW, plotH, theme, smoothEnergy) {
  const isLight = theme.scheme === "light";
  const x0 = pads.left;
  const x1 = pads.left + plotW;
  const y0 = pads.top - 8;
  const y1 = pads.top + plotH + 8;
  const shape = theme.shape || "pill_liquid";
  const strokeCol = rgba(theme.accentGold, (isLight ? 0.26 : 0.24) + smoothEnergy * 0.12);
  const hairline = rgba(theme.textPrimary, isLight ? 0.10 : 0.08);

  ctx.save();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 1.1;

  if (shape === "chamfer_architectural") {
    // Moldura chanfrada em 45° nos 4 cantos + filete duplo técnico + arco graduado de astrolábio à direita
    const ch = 22;
    ctx.beginPath();
    ctx.moveTo(x0 + ch, y0); ctx.lineTo(x1 - ch, y0); ctx.lineTo(x1, y0 + ch);
    ctx.lineTo(x1, y1 - ch); ctx.lineTo(x1 - ch, y1); ctx.lineTo(x0 + ch, y1);
    ctx.lineTo(x0, y1 - ch); ctx.lineTo(x0, y0 + ch); ctx.closePath();
    ctx.stroke();

    // Segundo filete interno fino
    ctx.strokeStyle = hairline;
    ctx.beginPath();
    ctx.moveTo(x0 + ch + 5, y0 + 4); ctx.lineTo(x1 - ch - 5, y0 + 4);
    ctx.moveTo(x0 + ch + 5, y1 - 4); ctx.lineTo(x1 - ch - 5, y1 - 4);
    ctx.stroke();

    // Arco angular orbital discreto na lateral direita (assinatura Bagdá/Isfahan/Samarqand/Fez)
    const arcR = plotH * 0.56;
    ctx.strokeStyle = rgba(theme.accentGold, isLight ? 0.18 : 0.14);
    ctx.beginPath();
    ctx.arc(x1 + arcR * 0.72, (y0 + y1) / 2, arcR, Math.PI * 0.74, Math.PI * 1.26);
    ctx.stroke();
  } else if (shape === "arch_editorial") {
    // Moldura de Manuscrito Iluminado com filete duplo e arcos arquitetônicos sutis nos cantos superiores
    ctx.strokeRect(x0 + 4, y0, plotW - 8, y1 - y0);
    ctx.strokeStyle = hairline;
    ctx.strokeRect(x0 + 9, y0 + 5, plotW - 18, y1 - y0 - 10);

    // Arcos de abóbada suaves ligando os cantos superiores ao topo
    const archSpan = Math.min(110, plotW * 0.12);
    ctx.strokeStyle = strokeCol;
    ctx.beginPath();
    ctx.moveTo(x0 + 4, y0 + archSpan * 0.65);
    ctx.quadraticCurveTo(x0 + 4 + archSpan * 0.25, y0, x0 + 4 + archSpan, y0);
    ctx.moveTo(x1 - 4, y0 + archSpan * 0.65);
    ctx.quadraticCurveTo(x1 - 4 - archSpan * 0.25, y0, x1 - 4 - archSpan, y0);
    ctx.stroke();
  } else if (shape === "monolith_swiss") {
    // Retículo cirúrgico de galeria / osciloscópio suíço: cruzetas de registro  nos 4 vértices
    const c = 8;
    const pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
    ctx.lineWidth = 1.2;
    for (const [px, py] of pts) {
      ctx.beginPath();
      ctx.moveTo(px - c, py); ctx.lineTo(px + c, py);
      ctx.moveTo(px, py - c); ctx.lineTo(px, py + c);
      ctx.stroke();
    }
    // Filete superior e inferior seco
    ctx.strokeStyle = hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + 18, y0); ctx.lineTo(x1 - 18, y0);
    ctx.moveTo(x0 + 18, y1); ctx.lineTo(x1 - 18, y1);
    ctx.stroke();
  } else {
    // Fluido (pill_liquid): cantos arredondados suaves com filete pontilhado Sadaf nas extremidades
    const r = 18;
    ctx.strokeStyle = hairline;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0);
    ctx.quadraticCurveTo(x1, y0, x1, y0 + r);
    ctx.lineTo(x1, y1 - r);
    ctx.quadraticCurveTo(x1, y1, x1 - r, y1);
    ctx.lineTo(x0 + r, y1);
    ctx.quadraticCurveTo(x0, y1, x0, y1 - r);
    ctx.lineTo(x0, y0 + r);
    ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
    ctx.stroke();

    // Pontos de madrepérola Sadaf nos 4 cantos
    ctx.fillStyle = strokeCol;
    [[x0 + 12, y0 + 12], [x1 - 12, y0 + 12], [x0 + 12, y1 - 12], [x1 - 12, y1 - 12]].forEach(([px, py]) => {
      ctx.beginPath(); ctx.arc(px, py, 2, 0, Math.PI * 2); ctx.fill();
    });
  }
  ctx.restore();
}

/**
 * Renderiza o palco matérico sóbrio (zero manchas brilhantes), a moldura arquitetônica da forma ativa
 * e a gravura geométrica discreta no centro.
 */
export function drawThemeArtisticStage(ctx, opts) {
  const { width, height, pads, plotW, plotH, theme, nowTs, smoothEnergy } = opts;
  const isLight = theme.scheme === "light";
  const t = nowTs * 0.0002;

  // 1. Fundo fosco matérico com luz arquitetônica natural (sem manchas brilhantes)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, theme.bgPrimary);
  bgGrad.addColorStop(0.52, isLight ? theme.bgPrimary : theme.ambientA || theme.bgPrimary);
  bgGrad.addColorStop(1, theme.bgPrimary);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Micro-textura material tátil (madeira, cerâmica, pergaminho, linho, pedra, obsidiana)
  const pat = getMaterialPattern(ctx, theme.material || "obsidian", theme.scheme);
  if (pat) {
    ctx.save();
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 3. Vinheta de profundidade muito sutil nas bordas (efeito câmera/estúdio sem brilho artificial)
  const vig = ctx.createRadialGradient(
    width * 0.5, height * 0.5, Math.min(width, height) * 0.25,
    width * 0.5, height * 0.5, Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(1, isLight ? "rgba(24, 18, 12, 0.075)" : "rgba(0, 0, 0, 0.36)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // 4. Gravura geométrica central (linha fina de precisão, nunca chapada nem brilhante)
  const cx = pads.left + plotW * 0.5;
  const cy = pads.top + plotH * 0.5;
  const r = Math.min(plotW, plotH) * (0.30 + smoothEnergy * 0.012);
  if (r > 52) {
    ctx.save();
    ctx.translate(cx, cy);
    const alpha = (isLight ? 0.11 : 0.085) + smoothEnergy * 0.08;
    ctx.strokeStyle = rgba(theme.accentGold, alpha);
    ctx.lineWidth = 1.05;
    const rotDrift = Math.sin(t * 0.35) * 0.025;
    drawCentralEngraving(ctx, theme.motifId || "sadaf_octagram", r, rotDrift);
    ctx.restore();
  }

  // 5. Moldura arquitetônica estrutural própria da família de forma do tema
  drawArchitecturalStageFrame(ctx, pads, plotW, plotH, theme, smoothEnergy);
}

/**
 * Mini-emblema SVG vetorial via DOM API (100% CSP-safe) para a Galeria de 16 Temas.
 */
export function buildMiniMotifSvg(motifId) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 28 28");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "sayr-theme-motif-svg");

  const add = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    svg.appendChild(el);
  };

  if (motifId === "cairo_shamsa" || motifId === "tezhip_shamsa") {
    add("circle", { cx: 14, cy: 14, r: 10 });
    add("polygon", { points: "14,3 16.5,9.5 23,8.5 18.5,14 23,19.5 16.5,18.5 14,25 11.5,18.5 5,19.5 9.5,14 5,8.5 11.5,9.5" });
  } else if (motifId === "istanbul_tulip") {
    add("ellipse", { cx: 14, cy: 14, rx: 8, ry: 11 });
    add("path", { d: "M14 5 C18 10 18 18 14 23 C10 18 10 10 14 5 Z" });
  } else if (motifId === "baghdad_astrolabe") {
    add("circle", { cx: 14, cy: 14, r: 10.5 });
    add("circle", { cx: 15.5, cy: 12.5, r: 6 });
    add("line", { x1: 4, y1: 19, x2: 24, y2: 9 });
  } else if (motifId === "isfahan_girih") {
    add("rect", { x: 6.5, y: 6.5, width: 15, height: 15 });
    add("rect", { x: 6.5, y: 6.5, width: 15, height: 15, transform: "rotate(30 14 14)" });
    add("rect", { x: 6.5, y: 6.5, width: 15, height: 15, transform: "rotate(60 14 14)" });
  } else if (motifId === "aleppo_hexagram") {
    add("polygon", { points: "14,3 23.5,19.5 4.5,19.5" });
    add("polygon", { points: "14,25 4.5,8.5 23.5,8.5" });
  } else if (motifId === "chiaroscuro_aperture") {
    add("circle", { cx: 14, cy: 14, r: 10.5 });
    add("circle", { cx: 14, cy: 14, r: 5.5 });
    add("line", { x1: 2, y1: 14, x2: 7, y2: 14 });
    add("line", { x1: 21, y1: 14, x2: 26, y2: 14 });
  } else if (motifId === "kufic_maze") {
    add("rect", { x: 4, y: 4, width: 20, height: 20 });
    add("rect", { x: 8.5, y: 8.5, width: 11, height: 11 });
    add("rect", { x: 12.5, y: 12.5, width: 3, height: 3 });
  } else if (motifId === "andalus_arch" || motifId === "cordoba_ribs") {
    add("rect", { x: 5, y: 4, width: 18, height: 20 });
    add("path", { d: "M9 24 V14 A5 5 0 1 1 19 14 V24" });
  } else if (motifId === "nile_lotus") {
    add("circle", { cx: 14, cy: 14, r: 10.5 });
    add("path", { d: "M14 4 Q19 14 14 24 Q9 14 14 4 Z" });
    add("path", { d: "M4 14 Q14 9 24 14 Q14 19 4 14 Z" });
  } else if (motifId === "bosphorus_compass") {
    add("circle", { cx: 14, cy: 14, r: 10 });
    add("polygon", { points: "14,3 16.5,11.5 25,14 16.5,16.5 14,25 11.5,16.5 3,14 11.5,11.5" });
  } else {
    add("circle", { cx: 14, cy: 14, r: 10.5 });
    add("rect", { x: 7, y: 7, width: 14, height: 14 });
    add("rect", { x: 7, y: 7, width: 14, height: 14, transform: "rotate(45 14 14)" });
  }
  return svg;
}
