// Pure anonymization logic for the prod -> dev Firestore sync.
// No Firestore access here so it can be unit-tested offline.
//
// Pseudonymization is deterministic (HMAC with SYNC_ANON_SECRET): the same
// prod DNI always maps to the same fake DNI, so relations between collections
// (castellers.id <-> socis_list.id <-> socis_list.sociReferenciaId) still match
// and repeated syncs produce stable dev IDs.

import { createHmac } from "node:crypto";

const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

const FAKE_NOMS = [
  "Anna", "Marc", "Laia", "Pau", "Júlia", "Jordi", "Marta", "Oriol", "Núria", "Arnau",
  "Clara", "Pol", "Berta", "Roger", "Aina", "Martí", "Carla", "Biel", "Mireia", "Joan",
];
const FAKE_COGNOMS = [
  "Prova", "Exemple", "Fictici", "Inventat", "Mostra", "Simulat", "Fals", "Ficció",
  "Assaig", "Demo", "Model", "Patró",
];
const FAKE_MALNOMS = ["Pinya", "Folre", "Enxaneta", "Baix", "Crossa", "Mans", "Vent", "Agulla"];

// --- Field policy -----------------------------------------------------------
// Every field of a PII collection must be listed in KEEP or ANON. Anything else
// is DROPPED (and reported), so a new personal field added to prod never leaks
// to dev by accident. Extend these lists when the data model grows.

// Fields copied unchanged. Needed by the intranet stats (gènere, població, edat).
const KEEP = new Set([
  "actiu", "alta", "gdpr", "genere", "poblacio", "cp", "tipus", "majorEdat", "role",
]);

// Fields rewritten with fake values.
const ANON = new Set([
  "id", "dni", "sociReferenciaId", "nom", "cognom", "nomComplet", "malnom", "email",
  "phone", "adreca", "dataNaixement", "professio", "centreEducatiu", "tutor", "msg",
  "name", "lastLogin", "uid",
]);

// Collections that hold personal data and how their document IDs are built.
//   idKind "dni": doc ID is a DNI/NIE or a NONIF... id -> pseudonymized
//   idKind "uid": doc ID is a Firebase Auth UID -> pseudonymized
export const PII_COLLECTIONS = {
  castellers: { idKind: "dni" },
  socis_list: { idKind: "dni" },
  usuaris: { idKind: "uid" },
};

// Public website content: copied as-is. A collection found in prod that is in
// neither list is SKIPPED with a warning (fail closed).
export const PUBLIC_COLLECTIONS = new Set([
  "actuacions", "dada", "juntes", "musics", "recurs", "socis", "socisquefarem", "socisqueoferim",
]);

export function createAnonymizer(secret) {
  if (!secret || secret.length < 16) {
    throw new Error("SYNC_ANON_SECRET must be at least 16 characters");
  }

  const hmac = (kind, value) =>
    createHmac("sha256", secret).update(`${kind}:${value}`).digest("hex");

  // Integer in [0, mod) derived from the hash.
  const pick = (kind, value, mod) => parseInt(hmac(kind, value).slice(0, 12), 16) % mod;

  const dniMap = new Map(); // original (normalized) -> fake
  const usedDnis = new Set();

  const normalizeDni = (v) => String(v).trim().toUpperCase();

  function fakeDni(original) {
    const key = normalizeDni(original);
    if (!key) return key;
    if (dniMap.has(key)) return dniMap.get(key);

    let fake;
    for (let attempt = 0; ; attempt++) {
      const seed = attempt ? `${key}#${attempt}` : key;
      if (key.startsWith("NONIF")) {
        // Same shape as FormAlta.randomId but without the surname.
        const digits = BigInt("0x" + hmac("nonif", seed).slice(0, 24)).toString().padStart(21, "0").slice(-21);
        fake = `NONIFANON${digits}`;
      } else {
        const num = pick("dni", seed, 1e8);
        fake = String(num).padStart(8, "0") + DNI_LETTERS[num % 23];
      }
      if (!usedDnis.has(fake)) break;
    }
    usedDnis.add(fake);
    dniMap.set(key, fake);
    return fake;
  }

  const fakeUid = (uid) => "anon" + hmac("uid", uid).slice(0, 24);

  const nonEmpty = (v) => v !== undefined && v !== null && v !== "";

  // "dd/mm/yyyy" -> same year, fake day/month. Keeps age stats roughly right.
  function fakeDate(value, seed) {
    if (typeof value !== "string") return value === undefined ? undefined : null;
    const m = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return "";
    const day = 1 + pick("day", seed, 28);
    const month = 1 + pick("month", seed, 12);
    return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${m[3]}`;
  }

  // Person identity derived from the record's original id, so nom/cognom/email
  // stay coherent between castellers and socis_list for the same person.
  function fakePerson(seed) {
    const nom = FAKE_NOMS[pick("nom", seed, FAKE_NOMS.length)];
    const cognom = FAKE_COGNOMS[pick("cognom", seed, FAKE_COGNOMS.length)];
    const tag = hmac("email", seed).slice(0, 8);
    return {
      nom,
      cognom,
      email: `${nom.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()}.${tag}@example.invalid`,
      phone: "6" + String(pick("phone", seed, 1e8)).padStart(8, "0"),
      adreca: `Carrer de Prova, ${1 + pick("adreca", seed, 200)}`,
    };
  }

  /**
   * Anonymize one document of a PII collection.
   * @returns {{ id: string, data: object, dropped: string[] }}
   */
  function anonymizeDoc(collection, id, data) {
    const policy = PII_COLLECTIONS[collection];
    if (!policy) throw new Error(`Not a PII collection: ${collection}`);

    const newId = policy.idKind === "uid" ? fakeUid(id) : fakeDni(id);
    const seed = policy.idKind === "uid" ? `uid:${id}` : `dni:${normalizeDni(data.dni ?? id)}`;
    const person = fakePerson(seed);

    const out = {};
    const dropped = [];

    for (const [field, value] of Object.entries(data)) {
      if (KEEP.has(field)) {
        out[field] = value;
        continue;
      }
      if (!ANON.has(field)) {
        dropped.push(field);
        continue;
      }
      switch (field) {
        case "id":
        case "dni":
        case "sociReferenciaId":
          out[field] = nonEmpty(value) ? fakeDni(value) : value;
          break;
        case "uid":
          out[field] = nonEmpty(value) ? fakeUid(value) : value;
          break;
        case "nom":
          out[field] = person.nom;
          break;
        case "cognom":
          out[field] = person.cognom;
          break;
        case "name":
        case "nomComplet":
          out[field] = `${person.nom} ${person.cognom}`;
          break;
        case "email":
        case "phone":
        case "adreca":
          out[field] = nonEmpty(value) ? person[field] : value;
          break;
        case "dataNaixement":
          out[field] = fakeDate(value, seed);
          break;
        case "malnom":
          out[field] = nonEmpty(value) ? FAKE_MALNOMS[pick("malnom", seed, FAKE_MALNOMS.length)] : value;
          break;
        case "tutor": {
          const t = fakePerson(`tutor:${seed}`);
          out[field] = nonEmpty(value) ? `${t.nom} ${t.cognom}` : value;
          break;
        }
        case "professio":
        case "centreEducatiu":
        case "msg":
          out[field] = nonEmpty(value) ? "Anonimitzat" : value;
          break;
        case "lastLogin":
          out[field] = null;
          break;
        default:
          // Listed in ANON but no rule: fail loudly rather than copy it.
          throw new Error(`No anonymization rule for field "${field}"`);
      }
    }

    return { id: newId, data: out, dropped };
  }

  return { anonymizeDoc, fakeDni, fakeUid };
}
