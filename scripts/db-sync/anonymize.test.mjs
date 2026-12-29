import { test } from "node:test";
import assert from "node:assert/strict";
import { createAnonymizer } from "./anonymize.mjs";

const SECRET = "test-secret-0123456789";
const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

const casteller = {
  nom: "Maria",
  cognom: "Puig Soler",
  malnom: "Mari",
  email: "maria.puig@gmail.com",
  phone: "612345678",
  adreca: "Carrer Major, 12",
  poblacio: "Sant Joan",
  cp: "08250",
  dni: "12345678Z",
  professio: "Infermera",
  centreEducatiu: "",
  dataNaixement: "14/03/1990",
  genere: "dona",
  tutor: "",
  msg: "Tinc una lesió al genoll",
  actiu: true,
  alta: "01/01/2026",
  gdpr: true,
  secretNou: "no hauria de passar",
};

test("no original personal value survives", () => {
  const { anonymizeDoc } = createAnonymizer(SECRET);
  const { id, data, dropped } = anonymizeDoc("castellers", "12345678Z", casteller);
  const blob = JSON.stringify({ id, data });
  for (const v of ["Maria", "Puig", "maria.puig", "612345678", "Major", "12345678Z", "Infermera", "lesió", "14/03"]) {
    assert.ok(!blob.includes(v), `leaked: ${v}`);
  }
  assert.deepEqual(dropped, ["secretNou"]);
  assert.equal(data.secretNou, undefined);
});

test("fake DNI is valid and matches doc id", () => {
  const { anonymizeDoc } = createAnonymizer(SECRET);
  const { id, data } = anonymizeDoc("castellers", "12345678Z", casteller);
  assert.match(id, /^\d{8}[A-Z]$/);
  assert.equal(DNI_LETTERS[parseInt(id.slice(0, 8), 10) % 23], id[8]);
  assert.equal(data.dni, id);
});

test("stats fields kept, birth year kept", () => {
  const { anonymizeDoc } = createAnonymizer(SECRET);
  const { data } = anonymizeDoc("castellers", "12345678Z", casteller);
  assert.equal(data.genere, "dona");
  assert.equal(data.poblacio, "Sant Joan");
  assert.equal(data.actiu, true);
  assert.equal(data.alta, "01/01/2026");
  assert.match(data.dataNaixement, /^\d{2}\/\d{2}\/1990$/);
  assert.equal(data.centreEducatiu, "");
});

test("deterministic across runs and consistent across collections", () => {
  const a = createAnonymizer(SECRET).anonymizeDoc("castellers", "12345678Z", casteller);
  const b = createAnonymizer(SECRET).anonymizeDoc("castellers", "12345678Z", casteller);
  assert.deepEqual(a, b);

  const anon = createAnonymizer(SECRET);
  const c = anon.anonymizeDoc("castellers", "12345678Z", casteller);
  const familiar = anon.anonymizeDoc("socis_list", "87654321X", {
    dni: "87654321X", nom: "Pere", sociReferenciaId: "12345678z", tipus: "familiar",
  });
  assert.equal(familiar.data.sociReferenciaId, c.id);
  const principal = anon.anonymizeDoc("socis_list", "12345678Z", { ...casteller, tipus: "familiar" });
  assert.equal(principal.id, c.id);
  assert.equal(principal.data.email, c.data.email);
});

test("different secret gives different ids", () => {
  const a = createAnonymizer(SECRET).fakeDni("12345678Z");
  const b = createAnonymizer("another-secret-0123456").fakeDni("12345678Z");
  assert.notEqual(a, b);
});

test("NONIF ids lose the surname", () => {
  const { anonymizeDoc } = createAnonymizer(SECRET);
  const orig = "NONIFPUIG123456789012345678901";
  const { id } = anonymizeDoc("castellers", orig, { ...casteller, dni: orig });
  assert.match(id, /^NONIFANON\d{21}$/);
  assert.ok(!id.includes("PUIG"));
});

test("usuaris: uid and personal data replaced, role kept", () => {
  const { anonymizeDoc } = createAnonymizer(SECRET);
  const { id, data } = anonymizeDoc("usuaris", "AbCuid123", {
    name: "Maria Puig", email: "maria@gmail.com", role: "admin", lastLogin: { seconds: 1 },
  });
  assert.ok(id.startsWith("anon") && !id.includes("AbCuid123"));
  assert.equal(data.role, "admin");
  assert.equal(data.lastLogin, null);
  assert.ok(data.email.endsWith("@example.invalid"));
});

test("rejects weak secret", () => {
  assert.throws(() => createAnonymizer("short"));
  assert.throws(() => createAnonymizer(undefined));
});
