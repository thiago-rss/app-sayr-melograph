#!/usr/bin/env node
// @ts-check
/**
 * scripts/create-and-push-repo.mjs
 * 1. Roda npm run test:integrity antes de publicar
 * 2. Inicializa Git (branch main) e cria commit inicial limpo
 * 3. Cria repositório no GitHub via `gh repo create` (se autenticado) e faz push
 *    (ou orienta exatamente se o repo já existir / exigir criação no navegador)
 *
 * Uso:
 *   node scripts/create-and-push-repo.mjs
 *   node scripts/create-and-push-repo.mjs sayr-audio-labs
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const OWNER = process.argv[2] || "thiago-rss";
const REPO_NAME = "app-sayr-melograph";
const FULL_REPO = OWNER + "/" + REPO_NAME;

function runCmd(cmd, args, opts = {}) {
  return execFileSync(cmd, args, {
    cwd: ROOT,
    stdio: opts.capture ? "pipe" : "inherit",
    encoding: "utf8",
    ...opts
  });
}

function hasCmd(cmd) {
  try {
    execFileSync("which", [cmd], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

console.log("\n=== 1/4 Auditoria de integridade antes do push ===\n");
runCmd(process.execPath, [path.join(ROOT, "scripts/check.mjs")]);

console.log("\n=== 2/4 Inicializando repositório Git local ===\n");
if (!fs.existsSync(path.join(ROOT, ".git"))) {
  runCmd("git", ["init", "-b", "main"]);
} else {
  const curBranch = String(runCmd("git", ["rev-parse", "--abbrev-ref", "HEAD"], { capture: true })).trim();
  if (curBranch !== "main") {
    runCmd("git", ["branch", "-M", "main"]);
  }
}

// Garante identidade git local mínima se ainda não configurada
try {
  runCmd("git", ["config", "user.name"], { capture: true });
} catch {
  runCmd("git", ["config", "user.name", "Thiago Rosa"]);
}
try {
  runCmd("git", ["config", "user.email"], { capture: true });
} catch {
  runCmd("git", ["config", "user.email", "thiago-rss@users.noreply.github.com"]);
}

console.log("\n=== 3/4 Preparando commit inicial ===\n");
runCmd("git", ["add", "."]);

let hasStaged = true;
try {
  runCmd("git", ["diff", "--cached", "--quiet"], { capture: true });
  hasStaged = false;
} catch {
  hasStaged = true;
}

if (hasStaged) {
  runCmd("git", ["commit", "-m", "feat(release): Sayr Melograph & Intonation Lab v1.5.0"]);
} else {
  console.log("  [INFO] Nenhuma alteração nova pendente para commit.");
}

console.log("\n=== 4/4 Criando repositório e enviando (git push) ===\n");
let hasOrigin = false;
try {
  runCmd("git", ["remote", "get-url", "origin"], { capture: true });
  hasOrigin = true;
} catch {
  hasOrigin = false;
}

if (hasOrigin) {
  runCmd("git", ["push", "-u", "origin", "main"]);
  console.log("\n✅ Push concluído no remote 'origin'!\n");
  process.exit(0);
}

if (hasCmd("gh")) {
  let ghAuthed = false;
  try {
    runCmd("gh", ["auth", "status"], { capture: true });
    ghAuthed = true;
  } catch {
    ghAuthed = false;
  }

  if (ghAuthed) {
    runCmd("gh", [
      "repo", "create", FULL_REPO,
      "--public",
      "--description", "Sayr Audio Labs · Melograph & Intonation Lab (24-TET / 53-TET / Just-Zalzal / Scala .scl)",
      "--source", ".",
      "--remote", "origin",
      "--push"
    ]);
    console.log("\n✅ Repositório " + FULL_REPO + " criado e enviado com sucesso!\n");
    process.exit(0);
  }
}

console.log("Não foi possível criar o remote automaticamente (instale/autentique o `gh` com `gh auth login` ou crie o repo vazio no GitHub).");
console.log("\nPara enviar manualmente após criar https://github.com/" + FULL_REPO + ":\n");
console.log("  git remote add origin https://github.com/" + FULL_REPO + ".git");
console.log("  git push -u origin main\n");
