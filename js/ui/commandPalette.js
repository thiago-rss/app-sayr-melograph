// @ts-check
/**
 * commandPalette.js — Paleta de Comandos Rápidos (⌘K / Ctrl+K)
 * Zero dependências, acessível por teclado (ArrowUp / ArrowDown / Enter / Escape).
 */

/**
 * @typedef {{
 *   id: string,
 *   group: string,
 *   label: string,
 *   keywords?: string,
 *   run: () => void
 * }} PaletteCommand
 */

/**
 * @param {{
 *   backdropEl: HTMLElement,
 *   inputEl: HTMLInputElement,
 *   listEl: HTMLElement,
 *   getCommands: () => PaletteCommand[],
 *   getEmptyText?: () => string
 * }} deps
 */
export function createCommandPalette(deps) {
  const { backdropEl, inputEl, listEl, getCommands, getEmptyText } = deps;
  let open = false;
  let selectedIdx = 0;
  /** @type {PaletteCommand[]} */
  let filtered = [];

  function normalizeText(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function renderList() {
    const query = normalizeText(inputEl.value.trim());
    const all = getCommands() || [];
    filtered = !query
      ? all.slice(0, 36)
      : all.filter((cmd) => {
          const hay = normalizeText(cmd.group + " " + cmd.label + " " + (cmd.keywords || ""));
          return hay.includes(query);
        }).slice(0, 36);

    if (selectedIdx >= filtered.length) selectedIdx = Math.max(0, filtered.length - 1);
    listEl.replaceChildren();

    if (!filtered.length) {
      const li = document.createElement("li");
      li.className = "sayr-cmd-empty";
      li.textContent = getEmptyText?.() || "Nenhum comando encontrado.";
      listEl.appendChild(li);
      return;
    }

    filtered.forEach((cmd, idx) => {
      const li = document.createElement("li");
      li.className = "sayr-cmd-item" + (idx === selectedIdx ? " is-selected" : "");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(idx === selectedIdx));

      const grp = document.createElement("span");
      grp.className = "sayr-cmd-group";
      grp.textContent = cmd.group;

      const lbl = document.createElement("span");
      lbl.className = "sayr-cmd-label";
      lbl.textContent = cmd.label;

      li.append(grp, lbl);
      li.addEventListener("mouseenter", () => {
        selectedIdx = idx;
        updateSelectionClasses();
      });
      li.addEventListener("click", () => executeIndex(idx));
      listEl.appendChild(li);
    });
  }

  function updateSelectionClasses() {
    const items = listEl.querySelectorAll(".sayr-cmd-item");
    items.forEach((el, idx) => {
      el.classList.toggle("is-selected", idx === selectedIdx);
      el.setAttribute("aria-selected", String(idx === selectedIdx));
      if (idx === selectedIdx && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ block: "nearest" });
      }
    });
  }

  function executeIndex(idx) {
    const cmd = filtered[idx];
    if (!cmd) return;
    closePalette();
    try { cmd.run(); } catch {}
  }

  function openPalette() {
    open = true;
    selectedIdx = 0;
    backdropEl.hidden = false;
    inputEl.value = "";
    renderList();
    window.setTimeout(() => inputEl.focus(), 10);
  }

  function closePalette() {
    if (!open) return;
    open = false;
    backdropEl.hidden = true;
  }

  function togglePalette() {
    if (open) closePalette();
    else openPalette();
  }

  inputEl.addEventListener("input", () => {
    selectedIdx = 0;
    renderList();
  });

  inputEl.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      closePalette();
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault();
      if (filtered.length) {
        selectedIdx = (selectedIdx + 1) % filtered.length;
        updateSelectionClasses();
      }
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      if (filtered.length) {
        selectedIdx = (selectedIdx - 1 + filtered.length) % filtered.length;
        updateSelectionClasses();
      }
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      executeIndex(selectedIdx);
    }
  });

  backdropEl.addEventListener("click", (ev) => {
    if (ev.target === backdropEl) closePalette();
  });

  return {
    open: openPalette,
    close: closePalette,
    toggle: togglePalette,
    isOpen: () => open
  };
}
