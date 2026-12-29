// Preflight checks for the sync script. Each failure prints a step-by-step
// guide instead of a stack trace, so anyone on the team can get set up.

import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { homedir, platform } from "node:os";
import { join } from "node:path";

const ENV_FILE = ".env.local";

export class PrereqError extends Error {}

function guide(title, steps) {
  return new PrereqError(
    `${title}\n\n` + steps.map((s, i) => `  ${i + 1}. ${s}`).join("\n") + "\n",
  );
}

function adcPath() {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) return process.env.GOOGLE_APPLICATION_CREDENTIALS;
  return platform() === "win32"
    ? join(process.env.APPDATA || "", "gcloud", "application_default_credentials.json")
    : join(homedir(), ".config", "gcloud", "application_default_credentials.json");
}

function hasGcloud() {
  try {
    execFileSync("gcloud", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function installGcloudSteps() {
  if (platform() === "darwin") {
    return ["Instal·la Google Cloud CLI:  brew install --cask google-cloud-sdk", "Obre un terminal nou perquè `gcloud` sigui al PATH"];
  }
  return ["Instal·la Google Cloud CLI: https://cloud.google.com/sdk/docs/install", "Obre un terminal nou perquè `gcloud` sigui al PATH"];
}

// firebase-admin is a devDependency added with this script: after a `git pull`
// people often haven't run `npm install` yet.
export async function checkDependencies() {
  try {
    const app = await import("firebase-admin/app");
    const firestore = await import("firebase-admin/firestore");
    return { ...app, getFirestore: firestore.getFirestore };
  } catch (err) {
    if (err?.code !== "ERR_MODULE_NOT_FOUND") throw err;
    throw guide("Falten dependències del projecte (firebase-admin no està instal·lat).", [
      "A l'arrel del repo executa:  npm install",
      "Torna a executar:  npm run db:sync-dev",
    ]);
  }
}

// Load SYNC_ANON_SECRET (and anything else) from .env.local if present.
export function loadEnv() {
  if (!existsSync(ENV_FILE)) return;
  if (typeof process.loadEnvFile !== "function") {
    throw guide(`La teva versió de Node (${process.version}) no pot llegir ${ENV_FILE}.`, [
      "Actualitza Node a la v20.12 o superior (recomanat v22):  brew install node@22",
      "Torna a executar:  npm run db:sync-dev",
    ]);
  }
  process.loadEnvFile(ENV_FILE);
}

export function checkSecret() {
  const s = process.env.SYNC_ANON_SECRET;
  if (s && s.length >= 16) return;
  throw guide("Falta SYNC_ANON_SECRET (clau per anonimitzar, mínim 16 caràcters).", [
    "Demana la clau a l'equip (convé que tothom faci servir la mateixa perquè els IDs falsos de dev siguin estables)",
    `Afegeix-la a ${ENV_FILE} (ja està al .gitignore):  SYNC_ANON_SECRET=la-clau`,
    `Si encara no n'hi ha cap, genera'n una:  echo "SYNC_ANON_SECRET=$(openssl rand -hex 24)" >> ${ENV_FILE}`,
  ]);
}

// Only needed when no service-account JSON is given.
export function checkGoogleLogin() {
  if (process.env.SOURCE_CREDENTIALS && process.env.TARGET_CREDENTIALS) return;
  if (existsSync(adcPath())) return;

  const steps = hasGcloud() ? [] : installGcloudSteps();
  steps.push(
    "Inicia sessió amb el teu compte de Google (el que té accés a Firebase):  gcloud auth application-default login",
    "Torna a executar:  npm run db:sync-dev",
  );
  throw guide("No hi ha cap sessió de Google per accedir a Firestore.", steps);
}

// Turn Firestore auth/permission errors into actionable messages.
export function explainFirestoreError(err, projectId) {
  const msg = String(err?.message || err);
  if (err?.code === 7 || /PERMISSION_DENIED/i.test(msg)) {
    return guide(`El teu compte no té permís al projecte "${projectId}".`, [
      `Demana a l'owner del projecte que t'afegeixi a https://console.firebase.google.com/project/${projectId}/settings/iam`,
      projectId === "matossers-web"
        ? "Per a prod n'hi ha prou amb lectura (rol Viewer o \"Cloud Datastore Viewer\")"
        : "Per a dev cal escriptura (rol Editor o \"Cloud Datastore User\")",
      "Si acabes de rebre l'accés, espera un minut i torna-ho a provar",
    ]);
  }
  if (err?.code === 16 || /invalid_grant|reauth|UNAUTHENTICATED|Could not load the default credentials/i.test(msg)) {
    return guide("La sessió de Google ha caducat o no és vàlida.", [
      "Torna a iniciar sessió:  gcloud auth application-default login",
      "Torna a executar:  npm run db:sync-dev",
    ]);
  }
  return null;
}
