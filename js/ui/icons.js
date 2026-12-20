// @ts-check
/**
 * icons.js — Sistema de ícones SVG autorais do Oud Visualizer (v4.8.0)
 * Traço fino monocromático (currentColor) herdando automaticamente as 7 paletas.
 */

const ICON_PATHS = Object.freeze({
  guitar: '<path d="M19.5 4.5 14 10"/><path d="M17.5 3.5 20.5 6.5"/><path d="M11 10.5c-2-1-4.8-.2-6.2 1.8-1.6 2.3-1 5.6 1.2 7.2 2.2 1.6 5.4 1.2 7.1-1.1 1.4-1.9 1.3-4.4.1-6.1"/><circle cx="9.2" cy="15.2" r="1.4"/>',
  oud: '<ellipse cx="9.5" cy="14.5" rx="5.5" ry="6.2"/><circle cx="9.5" cy="14" r="1.7"/><path d="M13.5 10.2 20 3.7"/><path d="M18.2 3.2 21 5.9"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16.5H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M8 7h8"/><path d="M8 11h6"/>',
  books: '<path d="M4 4h4v16H4z"/><path d="M10 4h4v16h-4z"/><path d="M16 5l4 1-2.5 14-4-1z"/>',
  backspace: '<path d="M21 6H9l-6 6 6 6h12V6Z"/><path d="m12 10 4 4"/><path d="m16 10-4 4"/>',
  bell: '<path d="M6 16h12l-1.5-2.5V10a4.5 4.5 0 1 0-9 0v3.5L6 16Z"/><path d="M10 18.5a2 2 0 0 0 4 0"/>',
  bolt: '<path d="M13 2 4.5 13H12l-1 9 8.5-11H12l1-9Z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M8 3v4M16 3v4M3.5 9.5h17"/>',
  camera: '<path d="M4 8.5h3l1.5-2.5h7L17 8.5h3v10H4v-10Z"/><circle cx="12" cy="13.5" r="3"/>',
  clipboard: '<rect x="5" y="4.5" width="14" height="16" rx="2"/><path d="M9 3h6v3H9z"/><path d="M8.5 11h7M8.5 15h5"/>',
  command: '<path d="M7 7a2 2 0 1 1 2 2H7V7Zm10 0a2 2 0 1 0-2 2h2V7ZM7 17a2 2 0 1 0 2-2H7v2Zm10 0a2 2 0 1 1-2-2h2v2ZM9 9h6v6H9V9Z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z"/>',
  crown: '<path d="M3.5 17.5 5 8l4.5 4L12 6.5 14.5 12 19 8l1.5 9.5h-17Z"/>',
  diagnostics: '<path d="M3.5 12h4l2.2-5.5 3.6 11L15.8 12h4.7"/>',
  download: '<path d="M12 4v11"/><path d="m8 11 4 4 4-4"/><path d="M4.5 19h15"/>',
  eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  file: '<path d="M6 3.5h8l4 4v13H6v-17Z"/><path d="M14 3.5v4h4"/>',
  flame: '<path d="M12.2 3c2.8 3.1 5.3 6 5.3 9.7a5.5 5.5 0 1 1-11 0c0-2.5 1.3-4.6 2.8-6.4.2 1.8 1.2 2.9 2.4 2.9 1.1 0 1.4-1.2.5-6.2Z"/>',
  folder: '<path d="M3.5 6.5h6l2 2h9v10.5h-17v-12.5Z"/>',
  globe: '<circle cx="12" cy="12" r="8.8"/><ellipse cx="12" cy="12" rx="4.2" ry="8.8"/><path d="M3.5 12h17"/>',
  hand: '<path d="M7.5 12V6.5a1.2 1.2 0 0 1 2.4 0V11m0-5.5a1.2 1.2 0 0 1 2.4 0V11m0-4.5a1.2 1.2 0 0 1 2.4 0V12m0-3.5a1.2 1.2 0 0 1 2.4 0V15a5 5 0 0 1-5 5h-1.2a5 5 0 0 1-4.8-3.6L5 12.5a1.3 1.3 0 0 1 2.5-.5Z"/>',
  headphones: '<path d="M4.5 13a7.5 7.5 0 0 1 15 0"/><rect x="3.5" y="13" width="3.5" height="6.5" rx="1.5"/><rect x="17" y="13" width="3.5" height="6.5" rx="1.5"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.4"/><path d="m4.5 17 4.5-4.5 3.5 3.5 2.5-2.5 4.5 3.5"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6.5 10h1.5M10.5 10h1.5M14.5 10h1.5M6.5 14h11"/>',
  lightbulb: '<path d="M9 18h6M10 21h4M8.5 14.5c-1.5-1.2-2.3-2.9-2.3-4.7a5.8 5.8 0 1 1 11.6 0c0 1.8-.8 3.5-2.3 4.7-.6.5-1 1.2-1 2h-5c0-.8-.4-1.5-1-2Z"/>',
  link: '<path d="M9.5 14.5 14.5 9.5"/><path d="M10.5 6.5 12 5a4 4 0 0 1 5.7 5.7L16.2 12"/><path d="M13.5 17.5 12 19a4 4 0 0 1-5.7-5.7L7.8 12"/>',
  loop: '<path d="M17 6H8a4 4 0 0 0-4 4v1"/><path d="m14.5 3.5 2.5 2.5-2.5 2.5"/><path d="M7 18h9a4 4 0 0 0 4-4v-1"/><path d="m9.5 15.5-2.5 2.5 2.5 2.5"/>',
  luthierie: '<path d="M12 3.5c4.5 3.8 6.5 7.4 6.5 10.7A6.5 6.5 0 0 1 5.5 14.2c0-3.3 2-6.9 6.5-10.7Z"/><circle cx="12" cy="14" r="2.1"/>',
  moon: '<path d="M18.5 14.5A7.2 7.2 0 0 1 9.5 5.5a7.5 7.5 0 1 0 9 9Z"/>',
  note: '<path d="M10 17.5V6l9-2v11.5"/><circle cx="7.8" cy="17.5" r="2.2"/><circle cx="16.8" cy="15.5" r="2.2"/>',
  orientation: '<path d="M4 9h16M16.5 5.5 20 9l-3.5 3.5"/><path d="M20 15H4M7.5 11.5 4 15l3.5 3.5"/>',
  packageBox: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  pencil: '<path d="m4 20 4.2-1 9.8-9.8-3.2-3.2L5 15.8 4 20Z"/><path d="m13.2 7.6 3.2 3.2"/>',
  printer: '<path d="M7 8V4h10v4"/><rect x="4" y="8" width="16" height="8" rx="1.5"/><path d="M7 14h10v6H7z"/>',
  record: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/>',
  refresh: '<path d="M19.5 12A7.5 7.5 0 1 1 17 6.5"/><path d="M19.5 4.5v4h-4"/>',
  regions: '<path d="M3.5 18 9 8.5l4.2 6 2.8-4 4.5 7.5h-17Z"/>',
  risha: '<path d="M5 19c2-7.5 7.5-13 14.5-14.5C18 11.5 12.5 17 5 19Z"/><path d="m8 16 7-7"/>',
  ruler: '<rect x="3" y="8.5" width="18" height="7" rx="1.2"/><path d="M7 8.5v3M10.5 8.5v2M14 8.5v3M17.5 8.5v2"/>',
  save: '<path d="M5 4h11l3 3v13H5V4Z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  scaleBalance: '<path d="M12 4v16M6 7h12M7.5 7 4.5 13h6L7.5 7ZM16.5 7l-3 6h6l-3-6ZM8 20h8"/>',
  seedling: '<path d="M12 20v-8"/><path d="M12 12c0-4.2 3-7 7.5-7 0 4.5-2.8 7-7.5 7Z"/><path d="M12 14c0-3.4-2.4-5.6-6.2-5.6 0 3.8 2.2 5.6 6.2 5.6Z"/>',
  sliders: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="17" r="2"/>',
  sparkle: '<path d="M12 3.5 13.8 9.2 19.5 11l-5.7 1.8L12 18.5l-1.8-5.7L4.5 11l5.7-1.8L12 3.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  themeAndalus: '<path d="M5 20V11a7 7 0 0 1 14 0v9"/><path d="M3.5 20h17M9 20v-6a3 3 0 0 1 6 0v6"/>',
  timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.6 1.8M9.5 3.5h5"/>',
  trash: '<path d="M4.5 6.5h15M9 6.5V4.5h6v2M6.5 6.5l1 13h9l1-13M10 10.5v5.5M14 10.5v5.5"/>',
  undo: '<path d="M9 7H4.5v4.5"/><path d="M4.5 11.5A7.5 7.5 0 1 1 7.2 18"/>',
  upload: '<path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M4.5 19h15"/>',
  volume: '<path d="M4.5 10v4h3.5l4.5 4V6L8 10H4.5Z"/><path d="M15.8 9.2a4 4 0 0 1 0 5.6M18.2 7a7 7 0 0 1 0 10"/>',
  warning: '<path d="M12 4 2.8 19.5h18.4L12 4Z"/><path d="M12 10v4.5M12 17h.01"/>',
  zen: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/>',
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="12.5" cy="8.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.8" cy="10.4" r="1.2" fill="currentColor" stroke="none"/><path d="M13.5 14.5c0-1.1.9-2 2-2h1.3a2.2 2.2 0 0 1 0 4.4h-.8a2.5 2.5 0 0 0-2.5 2.5c0 .7-.4 1.3-1.1 1.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  play: '<path d="M7.5 5.8 18.2 12 7.5 18.2V5.8Z" fill="currentColor" stroke-linejoin="round"/>',
  drone: '<path d="M4 12h2.2l2-4.8 3.1 9.6 2.8-7.4 1.9 2.6H20"/><circle cx="12" cy="12" r="9" opacity="0.28"/>',
  mic: '<rect x="9" y="3.5" width="6" height="10" rx="3"/><path d="M6 10.5a6 6 0 0 0 12 0"/><path d="M12 16.5v4"/><path d="M8.8 20.5h6.4"/>',
  lineIn: '<path d="M9 3v5"/><path d="M15 3v5"/><path d="M7 8h10v3.5a5 5 0 0 1-10 0V8Z"/><path d="M12 16.5V21"/>',
  studio: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/><circle cx="9" cy="7" r="2" fill="var(--bg-surface, currentColor)"/><circle cx="15" cy="12" r="2" fill="var(--bg-surface, currentColor)"/><circle cx="10.5" cy="17" r="2" fill="var(--bg-surface, currentColor)"/>',
  study: '<path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z"/><path d="M6.5 11.4v4.4c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.4"/><path d="M21 9.5v5"/>',
  close: '<path d="M6.5 6.5 17.5 17.5"/><path d="M17.5 6.5 6.5 17.5"/>',
  tuning: '<path d="M8 4v6a4 4 0 0 0 8 0V4"/><path d="M12 14v6.5"/><path d="M9.2 20.5h5.6"/>',
  maqam: '<path d="M16.5 16.5A7.5 7.5 0 0 1 9.8 4.4a7.8 7.8 0 1 0 10.1 10.1 7.4 7.4 0 0 1-3.4 2Z"/>',
  fingerboard: '<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M3.5 10h17"/><path d="M3.5 14h17"/><path d="M9 6v12"/><path d="M15 6v12"/><circle cx="12" cy="10" r="1.4" fill="currentColor" stroke="none"/>',
  rhythm: '<ellipse cx="12" cy="7" rx="7.5" ry="3"/><path d="M4.5 7v5.5c0 2.1 2.2 3.8 4 5.2v2.3h7v-2.3c1.8-1.4 4-3.1 4-5.2V7"/><path d="M8 9.6v3.4"/><path d="M12 10v3.8"/><path d="M16 9.6v3.4"/>',
  staff: '<path d="M3.5 7.5h17"/><path d="M3.5 11.5h17"/><path d="M3.5 15.5h17"/><circle cx="9.5" cy="15.5" r="2.1" fill="currentColor" stroke="none"/><path d="M11.6 15.5V6l5.4-1.2v8.2"/><circle cx="14.9" cy="13" r="2.1" fill="currentColor" stroke="none"/>',
  dulab: '<path d="M9 17.5V6.5l10-2v11"/><circle cx="6.8" cy="17.5" r="2.2"/><circle cx="16.8" cy="15.5" r="2.2"/>',
  chords: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9 5v14"/><path d="M15 5v14"/><rect x="7.4" y="5" width="3.2" height="8" rx="0.8" fill="currentColor" stroke="none"/><rect x="13.4" y="5" width="3.2" height="8" rx="0.8" fill="currentColor" stroke="none"/>',
  lab: '<path d="M9.5 3.5h5"/><path d="M10.5 3.5v5.2L5.6 17a2.4 2.4 0 0 0 2.1 3.5h8.6a2.4 2.4 0 0 0 2.1-3.5l-4.9-8.3V3.5"/><path d="M8 15h8"/>',
  ear: '<path d="M6.5 10.5a5.5 5.5 0 1 1 10.3 2.7c-.8 1.5-2.1 2.2-2.6 3.5-.4 1.1-1.3 1.8-2.4 1.8a2.3 2.3 0 0 1-2.3-2.3"/><path d="M9.5 10.5a2.5 2.5 0 0 1 4.6 1.3"/>',
  melograph: '<path d="M4 19.5h16"/><path d="M4 4.5v15"/><path d="M6 15c2.2-5 4.2-6 6-2s3.8 1.5 6-5.5"/>',
  export: '<path d="M12 15V4.5"/><path d="m8 8.5 4-4 4 4"/><path d="M4.5 14.5v4a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2"/><path d="M12 18.3v2.2"/><path d="M3.5 12h2.2"/><path d="M18.3 12h2.2"/><path d="m6 6 1.6 1.6"/><path d="m16.4 16.4 1.6 1.6"/><path d="m18 6-1.6 1.6"/><path d="m7.6 16.4-1.6 1.6"/>',
  pedal: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><rect x="8" y="6.5" width="8" height="4.5" rx="1"/><circle cx="12" cy="15.5" r="2.2"/><path d="M9.5 19.5h5"/>',
  pause: '<rect x="6.5" y="4.5" width="3.8" height="15" rx="1"/><rect x="13.7" y="4.5" width="3.8" height="15" rx="1"/>'
});

/** @typedef {keyof typeof ICON_PATHS} UiIconName */

export const UI_ICON_NAMES = Object.freeze(Object.keys(ICON_PATHS));

/**
 * Gera markup SVG limpo para um ícone autoral do sistema.
 * @param {string} name
 * @param {{ size?: number, className?: string }} [options]
 * @returns {string}
 */
export function uiIcon(name, options = {}) {
  const body = ICON_PATHS[/** @type {UiIconName} */ (name)];
  if (!body) return "";
  const size = Math.max(12, Math.min(32, Math.trunc(Number(options.size) || 16)));
  const cls = options.className ? `ui-svg-icon ${options.className}` : "ui-svg-icon";
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

/**
 * Hidrata placeholders estáticos `[data-ui-icon]` dentro de um contêiner DOM.
 * @param {ParentNode | null} [rootNode]
 */

/**
 * Monta HTML seguro com ícone SVG + rótulo escapado.
 * @param {string} iconName
 * @param {string} label
 * @param {number} [size=15]
 * @returns {string}
 */
export function iconLabelHtml(iconName, label, size = 15) {
  const svg = uiIcon(iconName, { size });
  const safeText = String(label ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  return svg ? `${svg}<span>${safeText}</span>` : safeText;
}

/**
 * Cria um nó SVG seguro via DOMParser sem usar innerHTML.
 * @param {string} iconName
 * @param {{ size?: number, className?: string }} [options]
 * @returns {SVGElement | null}
 */
export function createUiIconNode(iconName, options = {}) {
  const markup = uiIcon(iconName, options);
  if (!markup || typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
  const svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== "svg") return null;
  return typeof document !== "undefined" ? /** @type {SVGElement} */ (document.importNode(svg, true)) : /** @type {SVGElement} */ (svg);
}

/**
 * Atualiza um elemento HTML com ícone SVG + texto seguro (sem innerHTML).
 * @param {Element | null | undefined} el
 * @param {string} iconName
 * @param {string} label
 * @param {number} [size=15]
 */
export function setIconButtonContent(el, iconName, label, size = 15) {
  if (!el || typeof document === "undefined") return;
  const nodes = [];
  const svgNode = createUiIconNode(iconName, { size });
  if (svgNode) nodes.push(svgNode);
  const span = document.createElement("span");
  span.textContent = String(label ?? "");
  nodes.push(span);
  el.replaceChildren(...nodes);
}

export function hydrateStaticIcons(rootNode = typeof document !== "undefined" ? document : null) {
  if (!rootNode || typeof rootNode.querySelectorAll !== "function") return 0;
  let count = 0;
  rootNode.querySelectorAll("[data-ui-icon]").forEach((el) => {
    const iconName = el.getAttribute("data-ui-icon") || "";
    const rawSize = Number(el.getAttribute("data-ui-icon-size")) || 16;
    const svgNode = createUiIconNode(iconName, { size: rawSize });
    if (svgNode) {
      const isDedicatedSlot = el.classList.contains("ui-ico-slot") || el.classList.contains("ui-icon-slot") || (el.childNodes.length === 0);
      if (isDedicatedSlot) {
        el.replaceChildren(svgNode);
      } else {
        let slot = el.querySelector(":scope > .ui-ico-slot");
        if (!slot) {
          slot = document.createElement("span");
          slot.className = "ui-ico-slot";
          slot.setAttribute("aria-hidden", "true");
          el.prepend(slot);
        }
        slot.replaceChildren(svgNode);
      }
      count += 1;
    }
  });
  return count;
}
