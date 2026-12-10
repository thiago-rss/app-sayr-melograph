# Sayr Audio Labs · Melograph & Intonation Lab (v1.5.0)

**Laboratório microtonal em tempo real (24-TET / 53-TET Otomano / Justo-Zalzal / Scala `.scl`)** desenvolvido pela **Sayr Audio Labs** — construído em HTML, CSS e ES Modules puros sem bundler, com **PWA 100% offline**, **16 temas WCAG AA/AAA** e **6 idiomas (incluindo Árabe RTL)**.

Projetado com uma dupla vocação:
1. **Guia completo para quem estuda sozinho** (canto, Oud, Violino, Kamancheh, Cello, Ney e instrumentos *fretless*), com diagnóstico estatístico real, *Call & Lock* (incluindo Modo Cego) e *Take Lab* em câmera lenta.
2. **Porta de entrada prática para temperamentos diferenciados na música ocidental e experimental** (Blues *7-Limit*, Jazz modal, entonação justa para cordas/vozes, Espectralismo, 19-TET e fluxo completo de exportação/importação Scala `.scl` para DAWs e sintetizadores).

---

## Pilares do Laboratório

| Área | Recursos Principais |
| :--- | :--- |
| **Detecção YIN & Estrobo (±4¢)** | Detector em tempo real para Microfone e Modo Linha DI (filtro anti-piezo, seleção de canal e medidor VU/Clip), 6 perfis acústicos (*Oud, Cello, Voz Grave/Aguda, Violino/Kamancheh, Ney*) e diapasão **A4 415–446 Hz**. |
| **Grade Comparativa & Escolas** | **24-TET Árabe**, **53-TET Otomano (komas H)**, **Justo/Zalzal (11/9 & 3/2)** e **Scala `.scl`** com grade dupla simultânea, Comparador Auditivo **A/B**, 6 escolas regionais e sliders de calibração por grau (±35¢). |
| **Palco Full-Canvas & Raio-X Expressivo** | Modos **1 Oitava Auto**, **2 Oitavas** e **Zoom Microscópico (±115¢)**, Trilho Fantasma do *Sayr*, **Histograma de Densidade de Pitch (estilo Praat)**, telemetria de vibrato (**Hazza**) e análise **Ataque (0–150 ms) vs. Sustentação**. |
| **Take Lab & Treino Guiado** | Gravação de áudio sincronizada ao pitch, replay com preservação de altura (**0.5× / 0.75× / 1.0×**), **Loop A–B** direto na curva, **Call & Lock** (*Sayr, Microtons, Qafla, Escala*) com **Modo Cego (*Blind Lock*)**. |
| **Guia Didático & Experimental** | Manual interativo em 6 capítulos com busca instantânea, rotina de autoestudo de 15 min/dia e **4 presets `.scl` experimentais** carregáveis em 1 clique (*7-Limit Blues*, *Série Harmônica Espectral 8–16*, *19-TET Meso-tônico*, *Simetria Neutra*). |
| **Ecossistema Sayr Audio Labs** | **16 Temas WCAG AA/AAA** (8 escuros + 8 claros), **6 Idiomas (PT/EN/ES/FR/AR-RTL/TR)** com blindagem LTR nos instrumentos, Paleta **⌘K**, **Wake Lock** mobile, pacotes **`.sayrpack`**, links **`#s=...`** e ponte direta para o **Oud Visualizer**. |

---

## Execução Local & Auditoria

Zero dependências em runtime e zero etapa de build:

```bash
# 1. Auditoria integral (13 seções: sintaxe, imports, CSP, DOM, WCAG 16 temas, 6 idiomas, PWA e testes unitários)
npm run test:integrity

# 2. Smoke Test E2E real no Chrome Headless (Desktop, Mobile, RTL, 16 Temas, ⌘K, Guia e Deep-Link #s=...)
npm run test:smoke

# 3. Bateria completa pré-commit
npm run test:all

# 4. Servidor local (localhost libera captura de áudio automaticamente)
python3 -m http.server 8000
# Acesse http://localhost:8000
```

---

## Licença

MIT — Copyright (c) 2026 Thiago Rosa / Sayr Audio Labs.
