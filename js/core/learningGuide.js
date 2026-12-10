// @ts-check
/**
 * learningGuide.js — Guia Didático Interativo para Autoestudo,
 * Música Ocidental Microtonal e Música Experimental / Xenharmônica.
 */

export const EXPERIMENTAL_SCL_PRESETS = Object.freeze([
  {
    id: "blues_7limit",
    namePt: "7-Limit Blues & Sétima Harmônica",
    nameEn: "7-Limit Blues & Harmonic 7th",
    descPt: "Terça menor septimal (7/6 = 267¢), terça neutra/maior (5/4 = 386¢) e sétima harmônica pura (7/4 = 969¢) — ideal para Blues, Jazz modal e sopros/cordas.",
    descEn: "Septimal minor 3rd (7/6 = 267¢), pure major 3rd (5/4 = 386¢) and harmonic 7th (7/4 = 969¢) — ideal for Blues, modal Jazz and strings/winds.",
    sclText: [
      "! sayr_7limit_blues.scl",
      "Sayr Lab - 7-Limit Blues & Harmonic 7th",
      " 7",
      "!",
      " 9/8",
      " 7/6",
      " 5/4",
      " 4/3",
      " 3/2",
      " 7/4",
      " 2/1"
    ].join("\n")
  },
  {
    id: "spectral_8_16",
    namePt: "Série Harmônica Espectral (8–16)",
    nameEn: "Spectral Harmonic Series (8–16)",
    descPt: "Oitava acústica natural (11/8 = 551¢, 13/8 = 841¢, 7/4 = 969¢) — porta de entrada para Espectralismo (Grisey/Murail) e música contemporânea.",
    descEn: "Natural acoustic octave (11/8 = 551¢, 13/8 = 841¢, 7/4 = 969¢) — gateway to Spectralism (Grisey/Murail) and contemporary composition.",
    sclText: [
      "! sayr_spectral_8_16.scl",
      "Sayr Lab - Spectral Harmonic Series (8-16)",
      " 8",
      "!",
      " 9/8",
      " 5/4",
      " 11/8",
      " 3/2",
      " 13/8",
      " 7/4",
      " 15/8",
      " 2/1"
    ].join("\n")
  },
  {
    id: "meantone_19tet",
    namePt: "19-TET / Meso-tônico Expressivo",
    nameEn: "19-TET / Expressive Meantone",
    descPt: "Terças maiores doces (378.9¢) e semitons diatônicos mais largos que os cromáticos — excelente ponte entre música antiga, jazz e sintetizadores xenharmônicos.",
    descEn: "Sweet major 3rds (378.9¢) with distinct diatonic/chromatic semitones — bridges early music, jazz and xenharmonic synths.",
    sclText: [
      "! sayr_19tet_diatonic.scl",
      "Sayr Lab - 19-TET Expressive Diatonic",
      " 7",
      "!",
      " 189.47",
      " 378.95",
      " 505.26",
      " 694.74",
      " 884.21",
      " 1073.68",
      " 2/1"
    ].join("\n")
  },
  {
    id: "neutral_symmetric",
    namePt: "Simetria Neutra Experimental (350¢ / 850¢)",
    nameEn: "Experimental Neutral Symmetry (350¢ / 850¢)",
    descPt: "Terça e sexta neutras puras (350¢ e 850¢) sobre quintas perfeitas (3/2) — ambiguidade suspensa entre maior e menor para trilhas e experimentação.",
    descEn: "Pure neutral 3rd & 6th (350¢ & 850¢) over pure 5ths (3/2) — suspended ambiguity between major and minor for experimental scoring.",
    sclText: [
      "! sayr_neutral_symmetric.scl",
      "Sayr Lab - Experimental Neutral Symmetry",
      " 7",
      "!",
      " 203.91",
      " 350.00",
      " 498.04",
      " 701.96",
      " 850.00",
      " 1050.00",
      " 2/1"
    ].join("\n")
  }
]);

export function getExperimentalSclById(id) {
  return EXPERIMENTAL_SCL_PRESETS.find((p) => p.id === id) || EXPERIMENTAL_SCL_PRESETS[0];
}

/**
 * Retorna os 6 capítulos do Guia Didático (PT ou EN).
 * @param {string} lang
 */
export function getGuideChapters(lang = "pt") {
  const isPt = String(lang || "pt").toLowerCase().startsWith("pt");
  if (!isPt) {
    return [
      {
        id: "start",
        badge: "01 · Solo Study",
        title: "Reading the Melograph & Setting Up",
        summary: "How to calibrate Microphone or DI Line input, read the ±4¢ Strobe, and turn the pitch curve into an honest self-study mirror.",
        sections: [
          {
            heading: "1. Input & Noise Gate",
            body: "Select your Instrument/Voice profile in Settings so the YIN detector matches your exact frequency range (Oud, Cello, Voice, Violin/Kamancheh, or Ney). In acoustic rooms, raise the Noise Gate slightly until the VU bar stays below the white gate marker during silence. With a pickup or audio interface, switch to DI Line mode to activate the anti-piezo filter."
          },
          {
            heading: "2. Reading the Curve & Tolerance Band",
            body: "Each horizontal line is a scale degree in the active temperament. The translucent band around every line shows your chosen tolerance (±5¢ studio, ±8¢ standard, ±12¢ warm-up). Green segments mean locked intonation, amber means close, and red means outside the modal window. Switch View to Zoom ±115¢ to inspect microtonal nuances up close."
          }
        ],
        actions: [
          { id: "view:MICRO_ZOOM", label: "Try Zoom ±115¢ on Stage" },
          { id: "action:drone", label: "Toggle Reference Drone" }
        ]
      },
      {
        id: "temperaments",
        badge: "02 · Tuning Systems",
        title: "12-TET vs. 24-TET vs. 53-TET vs. Just/Zalzal",
        summary: "Understand cents, Holder komas, and pure harmonic ratios — and hear why a neutral 3rd changes across schools.",
        sections: [
          {
            heading: "What is a Cent?",
            body: "One octave equals 1200 cents. A standard Western piano divides it into 12 equal semitones of 100¢ (12-TET), which slightly detunes pure 5ths (-2¢) and sharpens pure major 3rds (+14¢). Microtonal systems unlock the expressive space between those semitones."
          },
          {
            heading: "Comparing 24-TET, 53-TET & Zalzal on Screen",
            body: "Arabic 24-TET adds quarter-tones (50¢ steps) plus traditional regional shifts. Ottoman 53-TET divides the octave into 53 Holder komas (~22.64¢ each), placing Turkish Segâh higher (~385¢) than Arabic Sikah (~350¢). Just/Zalzal uses pure ratios like 3/2 (702¢), 4/3 (498¢) and Al-Farabi's 11/9 neutral 3rd (347.4¢). Enable the secondary comparator line and press Hear A/B to train your ear directly."
          }
        ],
        actions: [
          { id: "preset:istanbul_53tet", label: "Compare 53-TET vs. 24-TET" },
          { id: "action:ab", label: "Hear A/B Comparison Now" }
        ]
      },
      {
        id: "routine",
        badge: "03 · Practice Plan",
        title: "15-Minute Self-Study Protocol",
        summary: "A structured daily routine for independent musicians studying intonation without a teacher present.",
        sections: [
          {
            heading: "Minutes 1–5 · Ear Calibration (Drone + A/B)",
            body: "Turn on the Drone on the tonic (Qarar). Open the Tuning & A/B tab and click individual degrees to hear their exact target pitch before playing. Sing or play slowly against the drone without chasing the screen."
          },
          {
            heading: "Minutes 6–10 · Muscle Memory (Call & Lock -> Blind Mode)",
            body: "Run Call & Lock in Microtones or Qafla mode. Hold each requested degree inside ±8¢ until it locks. Once comfortable, turn on Blind Mode: the curve hides during your attempt so your ear — not your eyes — learns the exact physical placement."
          },
          {
            heading: "Minutes 11–15 · Take Lab X-Ray (0.5× + Loop A–B)",
            body: "Hit Record Take and improvise for 20 seconds. Stop to enter Take Review, drop speed to 0.5×, mark Loop A–B around an ornament or neutral degree, and check the Attack vs. Sustain card to eliminate flat scooping."
          }
        ],
        actions: [
          { id: "call:MICRO_FOCUS", label: "Start Call & Lock (Microtones)" },
          { id: "action:blind", label: "Toggle Blind Lock Mode" }
        ]
      },
      {
        id: "western",
        badge: "04 · Western Music",
        title: "Applying Alternative Temperaments to Western Music",
        summary: "How Jazz, Blues, Classical Strings, Choirs, and Fretless players use microtonal ratios in everyday repertoire.",
        sections: [
          {
            heading: "Pure Chords & Acoustic Resonance (Strings & Voice)",
            body: "String quartets, choirs, and wind ensembles naturally abandon 12-TET to eliminate beating: they lower major 3rds by ~14¢ (to 5/4 = 386¢) and tune pure 5ths (3/2 = 702¢). Use Just/Zalzal mode with Drone +5th to hear how pure intervals lock acoustically."
          },
          {
            heading: "Blue Notes, 7-Limit Jazz & Fretless Instruments",
            body: "The authentic Blues 3rd lives right between minor (300¢) and major (400¢) — around 347¢–355¢ (the 11/9 neutral 3rd), and the natural dominant 7th sits at 7/4 (969¢, 31¢ flatter than piano Bb). Load the 7-Limit Blues Scala preset below to practice real vocal, trombone, guitar-bend, or fretless phrasing."
          }
        ],
        actions: [
          { id: "scl:blues_7limit", label: "Load 7-Limit Blues (.scl)" },
          { id: "preset:baghdad_zalzal", label: "Load Just / Zalzal (3/2 & 11/9)" }
        ]
      },
      {
        id: "experimental",
        badge: "05 · Experimental & .scl",
        title: "Experimental Music, Spectralism & Scala (.scl) Lab",
        summary: "Design custom tunings, load xenharmonic scales in 1 click, and export .scl files straight to your DAW or hardware synths.",
        sections: [
          {
            heading: "Your Gateway to Xenharmonic & Spectral Workflows",
            body: "Scala (.scl) is the universal standard accepted by Ableton Live Microtuner, Surge XT, Vital, Pianoteq, Kontakt, and MTS-ESP. Use the Per-Degree Calibration sliders (±35¢) to sculpt a custom microtonal scale by ear, practice it live with YIN feedback, and click Export .scl to load the exact same tuning into your synthesizers."
          },
          {
            heading: "Ready-to-Play Experimental Presets (1-Click Load)",
            body: "Try the 4 built-in experimental scales below: 7-Limit Blues (harmonic 7ths), Spectral Harmonic Series 8–16 (inspired by Gérard Grisey & Tristan Murail), 19-TET Expressive Meantone, and Experimental Neutral Symmetry."
          }
        ],
        actions: [
          { id: "scl:spectral_8_16", label: "Load Spectral Series 8–16 (.scl)" },
          { id: "scl:meantone_19tet", label: "Load 19-TET Meantone (.scl)" },
          { id: "scl:neutral_symmetric", label: "Load Neutral Symmetry (.scl)" }
        ]
      },
      {
        id: "acoustics",
        badge: "06 · Acoustic X-Ray",
        title: "Density Histogram, Hazza (Vibrato) & Attack Analysis",
        summary: "Interpret statistical intonation feedback like an acoustic lab (Praat-style density, σ stability, and attack habits).",
        sections: [
          {
            heading: "Systematic Drift vs. Technical Instability (σ)",
            body: "In Live Diagnosis, a high average error (e.g., -14¢) with low standard deviation (σ < 5¢) means your technique is steady — you simply memorized the degree slightly flat. Conversely, a low average with high σ (> 13¢) indicates unstable air, bow pressure, or finger anchoring."
          },
          {
            heading: "Pitch Density Histogram & Hazza Telemetry",
            body: "The gold density profile along the right margin accumulates where your pitch actually settles across an entire improvisation, making it effortless to see whether your ear gravitates toward 24-TET, 53-TET, or Just ratios. Meanwhile, the Hazza meter tracks vibrato speed (Hz) and depth (±¢) without confusing slow glissandos for vibrato."
          }
        ],
        actions: [
          { id: "tab:analysis", label: "Open Analysis Tab" }
        ]
      }
    ];
  }

  return [
    {
      id: "start",
      badge: "01 · Primeiros Passos",
      title: "Como Ler o Melógrafo e Configurar o Palco",
      summary: "Aprenda em 2 minutos a calibrar microfone ou interface DI, ler o Estrobo ±4¢ e transformar a curva de pitch em um espelho fiel para estudar sozinho.",
      sections: [
        {
          heading: "1. Perfil de Instrumento, Entrada e Noise Gate",
          body: "Abra Ajustes na barra superior e escolha seu perfil (Oud, Cello, Voz Grave/Aguda, Violino/Kamancheh ou Ney) para calibrar automaticamente a faixa de frequência do detector YIN. Em ambientes com ruído, ajuste o Noise Gate na aba Estúdio até que a barra VU fique abaixo do traço branco no silêncio. Usando captador piezo ou interface USB, ative Linha DI para ligar o filtro anti-piezo."
        },
        {
          heading: "2. Curva de Pitch, Banda de Tolerância e Zoom",
          body: "Cada linha horizontal representa um grau exato do sistema de afinação ativo. A faixa translúcida em volta marca sua tolerância (±5¢ estúdio, ±8¢ padrão, ±12¢ aquecimento). Curva verde indica nota cravada; âmbar indica proximidade; vermelho indica desvio fora da região modal. Alterne Vista para Zoom ±115¢ quando quiser inspecionar microtons, glissandos e vibrato em escala microscópica."
        }
      ],
      actions: [
        { id: "view:MICRO_ZOOM", label: "Experimentar Zoom ±115¢" },
        { id: "action:drone", label: "Ligar / Desligar Drone" }
      ]
    },
    {
      id: "temperaments",
      badge: "02 · Temperamentos",
      title: "12-TET vs. 24-TET vs. 53-TET vs. Justo/Zalzal",
      summary: "Entenda o que são cents, komas de Holder e razões acústicas puras — e ouça na prática por que a terça neutra muda entre escolas.",
      sections: [
        {
          heading: "Por que ir além do piano de 12 notas (12-TET)?",
          body: "Uma oitava possui 1200 cents. O temperamento igual ocidental (12-TET) divide a oitava em 12 semitons idênticos de 100¢ — um compromisso prático para transpor em qualquer tom, mas que deixa quintas levemente baixas (-2¢) e terças maiores bem altas (+14¢) em relação à física dos harmônicos naturais, além de apagar os intervalos neutros."
        },
        {
          heading: "Comparando sistemas ao vivo na mesma tela",
          body: "O 24-TET Árabe divide a oitava em quartos de tom de 50¢ com desvios regionais tradicionais. O 53-TET Otomano usa 53 komas de Holder (~22,64¢ cada), colocando o grau Segâh turco (~385¢) claramente acima do Sika árabe (~350¢). Já o sistema Justo/Zalzal aplica frações puras como 3/2 (702¢), 4/3 (498¢) e a terça neutra de Al-Farabi/Zalzal (11/9 = 347,4¢). Ative a grade secundária comparativa e clique em Ouvir A/B para treinar seu ouvido diretamente."
        }
      ],
      actions: [
        { id: "preset:istanbul_53tet", label: "Comparar 53-TET vs. 24-TET" },
        { id: "action:ab", label: "Ouvir Comparação A/B Agora" }
      ]
    },
    {
      id: "routine",
      badge: "03 · Estudo Solo",
      title: "Roteiro Guiado para Quem Estuda Sozinho (15 min/dia)",
      summary: "Um protocolo prático em 3 blocos para construir ouvido microtonal e memória muscular sem depender da correção constante de um professor.",
      sections: [
        {
          heading: "Minutos 1–5 · Calibração Auditiva (Drone + A/B)",
          body: "Ligue o Drone na tônica (Qarar). Na aba Afinação & A/B, clique nos botões de cada grau para ouvir o intervalo exato contra o Drone antes de tocar. Cante ou toque lentamente buscando o desaparecimento dos batimentos acústicos."
        },
        {
          heading: "Minutos 6–10 · Memória Muscular (Call & Lock → Modo Cego)",
          body: "Ative Call & Lock no modo Microtons ou Qafla e sustente cada grau pedido dentro de ±8¢ até travar. Quando estiver firme, ligue o Modo Cego: a curva e o estrobo somem durante a tentativa para garantir que seu ouvido — e não seus olhos — esteja guiando o dedo, o sopro ou a voz."
        },
        {
          heading: "Minutos 11–15 · Raio-X com Take Lab (0.5× + Loop A–B)",
          body: "Grave um Take de 20 segundos improvisando livremente. Pare a gravação, reduza a velocidade para 0.5× (sem alterar a altura), marque um Loop A–B nos trechos difíceis e confira no cartão Expressão & Ataque se você está atacando a nota por baixo e corrigindo depois."
        }
      ],
      actions: [
        { id: "call:MICRO_FOCUS", label: "Iniciar Call & Lock (Microtons)" },
        { id: "action:blind", label: "Ativar Modo Cego" }
      ]
    },
    {
      id: "western",
      badge: "04 · Música Ocidental",
      title: "Aplicando Temperamentos na Música Ocidental (Blues, Jazz, Cordas & Voz)",
      summary: "Como músicos de repertório ocidental usam entonação justa e intervalos neutros para ganhar ressonância, expressividade e brilho harmônico.",
      sections: [
        {
          heading: "Acordes sem batimentos em Cordas, Sopros e Corais",
          body: "Quartetos de cordas, cantores a cappella e metais naturalmente abandonam o 12-TET para alcançar ressonância pura: rebaixam a terça maior em ~14¢ (razão 5/4 = 386¢) e afinam quintas puras (3/2 = 702¢). Ative o sistema Justo/Zalzal com Drone +5ª para sentir a fusão acústica real."
        },
        {
          heading: "Blue Notes, Jazz Modal e Instrumentos Fretless",
          body: "A autêntica blue note do Blues e do Jazz mora exatamente no território neutro entre a terça menor (300¢) e a maior (400¢) — perto de 11/9 (347¢) — e a sétima dominante natural soa em 7/4 (969¢, 31¢ mais baixa que o piano). Carregue abaixo o preset 7-Limit Blues (.scl) para treinar bends de guitarra, canto, trombone, violino ou baixo fretless."
        }
      ],
      actions: [
        { id: "scl:blues_7limit", label: "Carregar 7-Limit Blues (.scl)" },
        { id: "preset:baghdad_zalzal", label: "Carregar Justo / Zalzal (3/2 & 11/9)" }
      ]
    },
    {
      id: "experimental",
      badge: "05 · Experimental & .scl",
      title: "Música Experimental, Espectralismo & Fluxo Scala (.scl)",
      summary: "Crie suas próprias micro-afinações, experimente escalas xenharmônicas em 1 clique e exporte arquivos .scl direto para DAWs e sintetizadores.",
      sections: [
        {
          heading: "Da Exploração Acústica direto para a DAW",
          body: "O formato Scala (.scl) é o padrão mundial lido por Ableton Live Microtuner, Surge XT, Vital, Pianoteq, Kontakt e MTS-ESP. Use os sliders de Calibração por Grau (±35¢) na aba Afinação & A/B para esculpir sua própria escala microtonal de ouvido, pratique ao vivo no Melógrafo e clique em Exportar .scl para tocar a mesma afinação nos seus sintetizadores."
        },
        {
          heading: "Laboratório Xenharmônico em 1 Clique",
          body: "Carregue imediatamente qualquer uma das escalas experimentais abaixo no palco: Série Harmônica Espectral 8–16 (porta de entrada para o Espectralismo de Grisey e Murail), 19-TET Meso-tônico Expressivo (terças doces e semitons distintos) ou Simetria Neutra Experimental (350¢ / 850¢ sobre quintas puras)."
        }
      ],
      actions: [
        { id: "scl:spectral_8_16", label: "Carregar Série Espectral 8–16 (.scl)" },
        { id: "scl:meantone_19tet", label: "Carregar 19-TET Meso-tônico (.scl)" },
        { id: "scl:neutral_symmetric", label: "Carregar Simetria Neutra (.scl)" }
      ]
    },
    {
      id: "acoustics",
      badge: "06 · Raio-X Acústico",
      title: "Lendo o Histograma de Densidade, Hazza e Ataque",
      summary: "Como interpretar os indicadores estatísticos do laboratório para diagnosticar precisão real vs. instabilidade técnica.",
      sections: [
        {
          heading: "Desvio Sistemático vs. Instabilidade Motora (σ)",
          body: "No Diagnóstico ao Vivo, um erro médio constante (ex.: -14¢) com desvio padrão baixo (σ < 5¢) é ótima notícia: sua técnica está firme, basta deslocar ligeiramente o ponto de referência do ouvido. Já uma média perto de 0¢ com σ alto (> 13¢) revela oscilação de arco, coluna de ar ou apoio do dedo."
        },
        {
          heading: "Histograma (estilo Praat), Vibrato Hazza e Ataque (0–150ms)",
          body: "O perfil dourado na borda direita do palco mostra onde seu pitch realmente se concentrou ao longo do improviso — revelando visualmente se seu ouvido tende ao 24-TET, ao 53-TET ou ao Justo. O medidor Hazza calcula taxa (Hz) e profundidade (±¢) do vibrato isolando glissandos, enquanto o bloco Ataque vs. Sustentação aponta vícios de entrada baixa (scoop) ou alta (overshoot)."
        }
      ],
      actions: [
        { id: "tab:analysis", label: "Ver Aba Análise" }
      ]
    }
  ];
}

/**
 * Dica didática curta e contextual exibida no painel conforme o sistema de afinação ativo.
 * @param {string} temperamentId
 * @param {string} lang
 */
export function getContextualTip(temperamentId, lang = "pt") {
  const isPt = String(lang || "pt").toLowerCase().startsWith("pt");
  if (!isPt) {
    if (temperamentId === "ottoman_53tet") {
      return "53-TET Active: 1 koma (H) = 22.64¢. Watch the H readout on the strobe to explore Turkish Makam nuances.";
    }
    if (temperamentId === "pythagorean_just") {
      return "Just / Zalzal Active: Pure 3/2 (702¢), 4/3 (498¢) and neutral 11/9 (347.4¢) — ideal for beatless resonance.";
    }
    if (temperamentId === "custom_scl") {
      return "Custom Scala (.scl) Active: Practice xenharmonic, spectral or blues tunings and export .scl to your DAW.";
    }
    return "24-TET Active: Quarter-tones at 50¢ steps. Turn on Compare + Zoom ±115¢ to see how schools diverge.";
  }
  if (temperamentId === "ottoman_53tet") {
    return "53-TET Ativo: 1 koma (H) = 22,64¢. Acompanhe a leitura em H no estrobo e compare o Segâh (17H) com o 24-TET.";
  }
  if (temperamentId === "pythagorean_just") {
    return "Justo / Zalzal Ativo: Quintas 3/2 (702¢), quartas 4/3 (498¢) e terça neutra 11/9 (347,4¢) — zero batimentos com o Drone.";
  }
  if (temperamentId === "custom_scl") {
    return "Scala (.scl) Customizado Ativo: Explore escalas experimentais, espectrais ou Blues 7-Limit e exporte para sua DAW.";
  }
  return "24-TET Ativo: Quartos de tom em 50¢. Ative a grade comparativa e Zoom ±115¢ para visualizar a diferença entre escolas.";
}
