import { safeParseUntrustedJson, sanitizeSclText } from "./securityGuard.js";
// @ts-check
import { safeJsonParse, sanitizeTextField } from "./uiRuntime.js";
import { parseScalaScl } from "./scalaTuning.js";

/**
 * sayrPack.js — Container Portátil .sayrpack (schema sayrpack/v1)
 * Transporta sessão, temperamento, calibração regional por grau e arquivo .scl customizado.
 */

import { SAYRPACK_SCHEMA as CORE_SAYRPACK_SCHEMA, LEGACY_OUDPACK_SCHEMA } from "./sayrpackCodec.js";
export const SAYRPACK_SCHEMA = CORE_SAYRPACK_SCHEMA;
const MAX_PACK_BYTES = 128 * 1024;

/**
 * Monta objeto portátil sayrpack/v1 a partir da sessão atual.
 * @param {any} state
 * @param {Record<number, number>} degreeOffsets
 * @param {any} customScl
 */
export function buildSayrPack(state, degreeOffsets = {}, customScl = null) {
  /** @type {Record<string, number>} */
  const cleanOffsets = {};
  Object.entries(degreeOffsets || {}).forEach(([k, v]) => {
    const q = Math.trunc(Number(k));
    const c = Number(v);
    if (Number.isFinite(q) && q >= 0 && q < 24 && Number.isFinite(c) && Math.abs(c) <= 35) {
      cleanOffsets[String(q)] = Math.round(c * 10) / 10;
    }
  });

  return {
    schema: SAYRPACK_SCHEMA,
    app: "sayr-melograph",
    exportedAt: new Date().toISOString(),
    title: sanitizeTextField(String(state?.entityId || "session"), 64),
    session: {
      mode: state?.mode === "JINS" || state?.mode === "SCALE" ? state.mode : "MAQAM",
      entityId: sanitizeTextField(String(state?.entityId || "rast"), 48),
      rootQ: ((Math.trunc(Number(state?.rootQ) || 0) % 24) + 24) % 24,
      jinsFilter: state?.jinsFilter === "LOWER" || state?.jinsFilter === "UPPER" ? state.jinsFilter : "ALL",
      temperamentId: sanitizeTextField(String(state?.temperamentId || "arabic_24tet"), 32),
      compareTemperamentId: state?.compareTemperamentId ? sanitizeTextField(String(state.compareTemperamentId), 32) : null,
      a4Hz: Math.max(415, Math.min(446, Math.round(Number(state?.a4Hz) || 440))),
      instrumentProfileId: sanitizeTextField(String(state?.instrumentProfileId || "oud"), 32),
      toleranceCents: Math.max(5, Math.min(12, Math.round(Number(state?.toleranceCents) || 8)))
    },
    degreeOffsets: cleanOffsets,
    customSclRaw: customScl?.rawText ? String(customScl.rawText).slice(0, 4000) : null
  };
}

/**
 * Valida e decodifica texto JSON de um arquivo .sayrpack (retrocompatível com metadados básicos).
 * @param {string} rawText
 */
export function parseSayrPack(rawText) {
  if (typeof rawText === "string") {
    const cleanObj = safeParseUntrustedJson(rawText);
    if (!cleanObj) return null;
    if (typeof cleanObj.customSclText === "string" && cleanObj.customSclText.length > 0) {
      const safeSclCheck = sanitizeSclText(cleanObj.customSclText);
      const safeScl = safeSclCheck.ok ? safeSclCheck.text : null;
      if (!safeScl) return null;
      cleanObj.customSclText = safeScl;
    }
    rawText = JSON.stringify(cleanObj);
  }
  if (!rawText || typeof rawText !== "string" || rawText.length > MAX_PACK_BYTES) return null;
  const parsed = safeJsonParse(rawText, { maxBytes: MAX_PACK_BYTES, fallback: null });
  if (!parsed || typeof parsed !== "object") return null;
  if (parsed.schema !== SAYRPACK_SCHEMA && parsed.schema !== LEGACY_OUDPACK_SCHEMA) return null;

  const s = parsed.session && typeof parsed.session === "object" ? parsed.session : {};
  const modeRaw = String(s.mode || "MAQAM").toUpperCase();
  const mode = modeRaw === "JINS" || modeRaw === "SCALE" ? modeRaw : "MAQAM";
  const jinsRaw = String(s.jinsFilter || "ALL").toUpperCase();
  const jinsFilter = jinsRaw === "LOWER" || jinsRaw === "UPPER" ? jinsRaw : "ALL";

  /** @type {Record<number, number>} */
  const degreeOffsets = {};
  if (parsed.degreeOffsets && typeof parsed.degreeOffsets === "object") {
    Object.entries(parsed.degreeOffsets).forEach(([k, v]) => {
      const q = Math.trunc(Number(k));
      const c = Number(v);
      if (Number.isFinite(q) && q >= 0 && q < 24 && Number.isFinite(c) && Math.abs(c) <= 35) {
        degreeOffsets[q] = Math.round(c * 10) / 10;
      }
    });
  }

  let validatedScl = null;
  if (typeof parsed.customSclRaw === "string" && parsed.customSclRaw.trim()) {
    validatedScl = parseScalaScl(parsed.customSclRaw);
  }

  return {
    schema: parsed.schema,
    title: sanitizeTextField(String(parsed.title || s.entityId || "Sayr Pack"), 64),
    session: {
      mode,
      entityId: sanitizeTextField(String(s.entityId || s.scaleId || "").replace(/^maqam_/, ""), 48) || null,
      rootQ: Number.isFinite(Number(s.rootQ)) ? ((Math.trunc(Number(s.rootQ)) % 24) + 24) % 24 : null,
      jinsFilter,
      temperamentId: sanitizeTextField(String(s.temperamentId || ""), 32) || null,
      compareTemperamentId: s.compareTemperamentId !== undefined
        ? (sanitizeTextField(String(s.compareTemperamentId || ""), 32) || null)
        : undefined,
      a4Hz: Number.isFinite(Number(s.a4Hz)) ? Math.max(415, Math.min(446, Math.round(Number(s.a4Hz)))) : null,
      instrumentProfileId: sanitizeTextField(String(s.instrumentProfileId || ""), 32) || null,
      toleranceCents: Number.isFinite(Number(s.toleranceCents)) ? Math.max(5, Math.min(12, Math.round(Number(s.toleranceCents)))) : null
    },
    degreeOffsets,
    customSclRaw: validatedScl ? parsed.customSclRaw : null,
    customSclMeta: validatedScl,
    kind: sanitizeTextField(String(parsed.kind || ""), 32) || null,
    assignment: sanitizeMeloAssignment(parsed.assignment),
    studentReport: sanitizeMeloStudentReport(parsed.studentReport)
  };
}

/**
 * Sanitiza tarefa pedagógica (Professor -> Aluno) no Melograph.
 * @param {any} raw
 */
export function sanitizeMeloAssignment(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = sanitizeTextField(String(raw.title || ""), 80);
  if (!title) return null;
  const checklist = Array.isArray(raw.checklist)
    ? raw.checklist.map((item) => sanitizeTextField(String(item), 96)).filter(Boolean).slice(0, 6)
    : [];
  return {
    id: sanitizeTextField(String(raw.id || ("asg_" + Date.now().toString(36))), 40),
    title,
    teacher: sanitizeTextField(String(raw.teacher || ""), 60),
    instructions: sanitizeTextField(String(raw.instructions || ""), 360),
    targetMinutes: Math.max(3, Math.min(120, Math.round(Number(raw.targetMinutes) || 15))),
    toleranceCents: Math.max(5, Math.min(12, Math.round(Number(raw.toleranceCents) || 8))),
    entityId: sanitizeTextField(String(raw.entityId || raw.scaleId || "rast").replace(/^maqam_/, ""), 48),
    rootQ: Number.isFinite(Number(raw.rootQ)) ? (((Math.trunc(Number(raw.rootQ)) % 24) + 24) % 24) : 0,
    temperamentId: sanitizeTextField(String(raw.temperamentId || "arabic_24tet"), 32),
    checklist: checklist.length ? checklist : ["Sustentar a tônica dentro da tolerância", "Afinação dos graus microtonais (Sikah / Hijaz)", "Executar a frase de resolução (Qafla)"],
    createdAt: sanitizeTextField(String(raw.createdAt || new Date().toISOString()), 40)
  };
}

/**
 * Sanitiza relatório de prática do aluno (Aluno -> Professor) no Melograph.
 * @param {any} raw
 */
export function sanitizeMeloStudentReport(raw) {
  if (!raw || typeof raw !== "object") return null;
  const totalSteps = Math.max(0, Math.min(20, Math.trunc(Number(raw.totalSteps) || 0)));
  const completedSteps = Math.max(0, Math.min(totalSteps || 20, Math.trunc(Number(raw.completedSteps) || 0)));
  const fallbackPct = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;
  const scorePct = Math.max(0, Math.min(100, Math.round(Number.isFinite(Number(raw.scorePct)) ? Number(raw.scorePct) : fallbackPct)));
  return {
    assignmentId: sanitizeTextField(String(raw.assignmentId || ""), 48),
    assignmentTitle: sanitizeTextField(String(raw.assignmentTitle || "Tarefa"), 80),
    studentName: sanitizeTextField(String(raw.studentName || "Aluno"), 60),
    teacher: sanitizeTextField(String(raw.teacher || ""), 60),
    completedSteps,
    totalSteps,
    checkedItems: Array.isArray(raw.checkedItems)
      ? raw.checkedItems.map((x) => sanitizeTextField(String(x), 96)).filter(Boolean).slice(0, 12)
      : [],
    scorePct,
    practicedMinutes: Math.max(0, Math.min(360, Math.round(Number(raw.practicedMinutes) || 0))),
    toleranceCents: Math.max(5, Math.min(12, Math.round(Number(raw.toleranceCents) || 8))),
    notes: sanitizeTextField(String(raw.notes || ""), 360),
    submittedAt: sanitizeTextField(String(raw.submittedAt || new Date().toISOString()), 40)
  };
}

/**
 * Monta pacote .sayrpack de Tarefa do Professor (sayrpack/v1).
 */
export function buildAssignmentSayrPack(state, degreeOffsets = {}, customScl = null, formMeta = {}) {
  const base = buildSayrPack(state, degreeOffsets, customScl);
  const assignment = sanitizeMeloAssignment({
    ...formMeta,
    title: formMeta.title || ("Afinação · " + (state?.entityId || "rast")),
    entityId: state?.entityId || "rast",
    rootQ: state?.rootQ || 0,
    temperamentId: state?.temperamentId || "arabic_24tet",
    toleranceCents: state?.toleranceCents || 8
  });
  return {
    ...base,
    kind: "teacher-assignment",
    title: assignment?.title || base.title,
    assignment
  };
}

/**
 * Monta pacote .sayrpack de Relatório do Aluno (sayrpack/v1).
 */
export function buildStudentReportSayrPack(state, degreeOffsets = {}, customScl = null, assignment = null, reportMeta = {}) {
  const base = buildSayrPack(state, degreeOffsets, customScl);
  const cleanAsg = sanitizeMeloAssignment(assignment);
  const checklist = cleanAsg?.checklist || [];
  const checkedIndices = Array.isArray(reportMeta.checkedIndices) ? reportMeta.checkedIndices : [];
  const checkedItems = checkedIndices
    .map((idx) => checklist[idx])
    .filter((s) => typeof s === "string" && s.trim());
  const studentReport = sanitizeMeloStudentReport({
    assignmentId: cleanAsg?.id || "",
    assignmentTitle: cleanAsg?.title || reportMeta.assignmentTitle || base.title,
    studentName: reportMeta.studentName || "Aluno",
    teacher: cleanAsg?.teacher || "",
    completedSteps: checkedItems.length,
    totalSteps: checklist.length,
    checkedItems,
    scorePct: checklist.length ? Math.round((checkedItems.length / checklist.length) * 100) : 100,
    practicedMinutes: reportMeta.practicedMinutes ?? cleanAsg?.targetMinutes ?? 15,
    toleranceCents: state?.toleranceCents || cleanAsg?.toleranceCents || 8,
    notes: reportMeta.notes || "",
    submittedAt: new Date().toISOString()
  });
  return {
    ...base,
    kind: "student-report",
    title: "Relatório · " + (studentReport?.studentName || "Aluno"),
    assignment: cleanAsg,
    studentReport
  };
}
