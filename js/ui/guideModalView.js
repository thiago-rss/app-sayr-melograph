// @ts-check
import { getGuideChapters } from "../core/learningGuide.js";

/**
 * guideModalView.js — Modal Editorial & Interativo do Guia Didático (Sayr Melograph)
 * Busca instantânea, navegação por capítulos e botões "Experimentar no Palco".
 */

/**
 * @param {{
 *   backdropEl: HTMLElement,
 *   searchInputEl: HTMLInputElement,
 *   navEl: HTMLElement,
 *   bodyEl: HTMLElement,
 *   closeBtnEl: HTMLButtonElement,
 *   getLang: () => string,
 *   onAction: (actionId: string) => void
 * }} deps
 */
export function createGuideModalView(deps) {
  const { backdropEl, searchInputEl, navEl, bodyEl, closeBtnEl, getLang, onAction } = deps;
  let open = false;
  let activeChapterId = "start";

  function norm(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function render() {
    const chapters = getGuideChapters(getLang());
    const q = norm(searchInputEl.value.trim());
    const filtered = !q
      ? chapters
      : chapters.filter((ch) => {
          const hay = norm(
            ch.badge + " " + ch.title + " " + ch.summary + " " +
            ch.sections.map((s) => s.heading + " " + s.body).join(" ") + " " +
            (ch.actions || []).map((a) => a.label).join(" ")
          );
          return hay.includes(q);
        });

    if (filtered.length && !filtered.some((c) => c.id === activeChapterId)) {
      activeChapterId = filtered[0].id;
    }

    navEl.replaceChildren();
    filtered.forEach((ch) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sayr-guide-nav-btn" + (ch.id === activeChapterId ? " is-active" : "");
      const bdg = document.createElement("small");
      bdg.textContent = ch.badge;
      const ttl = document.createElement("span");
      ttl.textContent = ch.title;
      btn.append(bdg, ttl);
      btn.addEventListener("click", () => {
        activeChapterId = ch.id;
        render();
      });
      navEl.appendChild(btn);
    });

    bodyEl.replaceChildren();
    const current = filtered.find((c) => c.id === activeChapterId) || filtered[0];
    if (!current) {
      const empty = document.createElement("p");
      empty.className = "sayr-hint";
      empty.textContent = "Nenhum tópico encontrado para esta busca.";
      bodyEl.appendChild(empty);
      return;
    }

    const badgeEl = document.createElement("span");
    badgeEl.className = "sayr-badge sayr-guide-badge";
    badgeEl.textContent = current.badge;

    const h3 = document.createElement("h3");
    h3.className = "sayr-guide-title";
    h3.textContent = current.title;

    const lead = document.createElement("p");
    lead.className = "sayr-guide-lead";
    lead.textContent = current.summary;

    bodyEl.append(badgeEl, h3, lead);

    current.sections.forEach((sec) => {
      const box = document.createElement("div");
      box.className = "sayr-guide-section";
      const sh = document.createElement("h4");
      sh.textContent = sec.heading;
      const sp = document.createElement("p");
      sp.textContent = sec.body;
      box.append(sh, sp);
      bodyEl.appendChild(box);
    });

    if (Array.isArray(current.actions) && current.actions.length) {
      const actWrap = document.createElement("div");
      actWrap.className = "sayr-guide-actions";
      current.actions.forEach((act) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sayr-btn sayr-btn-primary";
        btn.dataset.guideAction = act.id;
        btn.textContent = act.label;
        btn.addEventListener("click", () => {
          closeModal();
          onAction(act.id);
        });
        actWrap.appendChild(btn);
      });
      bodyEl.appendChild(actWrap);
    }
  }

  function openModal(chapterId) {
    if (chapterId) activeChapterId = chapterId;
    open = true;
    backdropEl.hidden = false;
    searchInputEl.value = "";
    render();
    window.setTimeout(() => searchInputEl.focus(), 15);
  }

  function closeModal() {
    if (!open) return;
    open = false;
    backdropEl.hidden = true;
  }

  searchInputEl.addEventListener("input", render);
  closeBtnEl.addEventListener("click", closeModal);
  backdropEl.addEventListener("click", (ev) => {
    if (ev.target === backdropEl) closeModal();
  });
  window.addEventListener("keydown", (ev) => {
    if (open && ev.key === "Escape") {
      ev.preventDefault();
      closeModal();
    }
  });

  return {
    open: openModal,
    close: closeModal,
    isOpen: () => open,
    refresh: () => { if (open) render(); }
  };
}
