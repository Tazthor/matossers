#!/usr/bin/env node
// Refresh the DEV Firestore (matossers) with an anonymized copy of PROD
// (matossers-web). PROD is only ever read.
//
// Usage:
//   node scripts/db-sync/sync-prod-to-dev.mjs            # dry run, writes nothing
//   node scripts/db-sync/sync-prod-to-dev.mjs --apply    # write to dev
//
// Options:
//   --apply               actually write to dev (default is a dry run)
//   --include-users       also sync `usuaris` (off by default: dev keeps its own
//                         login users, prod UIDs don't exist in dev Auth anyway)
//   --no-prune            don't delete dev docs that no longer exist in prod
//   --only=a,b            restrict to these collections
//
// Env:
//   (read from .env.local if present)
//   SYNC_ANON_SECRET      required, >=16 chars. Keep it stable between runs so
//                         fake IDs stay the same. Never commit it.
//   By default uses your own Google login (gcloud auth application-default login).
//   The script checks this and prints setup steps if something is missing.
//   SOURCE_CREDENTIALS    optional: PROD service-account JSON instead (e.g. CI)
//   TARGET_CREDENTIALS    optional: DEV service-account JSON instead

import { readFileSync } from "node:fs";
import { createAnonymizer, PII_COLLECTIONS, PUBLIC_COLLECTIONS } from "./anonymize.mjs";
import {
  loadEnv, checkDependencies, checkSecret, checkGoogleLogin, explainFirestoreError, PrereqError,
} from "./prereqs.mjs";

// firebase-admin is loaded in main() via checkDependencies(), so a missing
// `npm install` gives a clear message instead of ERR_MODULE_NOT_FOUND.
let initializeApp, cert, applicationDefault, getFirestore;

const SOURCE_PROJECT = "matossers-web"; // prod
const TARGET_PROJECT = "matossers"; // dev

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const INCLUDE_USERS = args.includes("--include-users");
const PRUNE = !args.includes("--no-prune");
const ONLY = args.find((a) => a.startsWith("--only="))?.slice(7).split(",").filter(Boolean);

function fail(msg) {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
}

function makeDb(name, projectId, credPath) {
  let credential = applicationDefault();
  if (credPath) {
    const json = JSON.parse(readFileSync(credPath, "utf8"));
    if (json.project_id && json.project_id !== projectId) {
      fail(`${name} credentials belong to "${json.project_id}", expected "${projectId}"`);
    }
    credential = cert(json);
  }
  const app = initializeApp({ credential, projectId }, name);
  return getFirestore(app);
}

async function main() {
  if (SOURCE_PROJECT === TARGET_PROJECT) fail("Source and target are the same project");
  if (TARGET_PROJECT === "matossers-web") fail("Refusing to write to PROD");

  ({ initializeApp, cert, applicationDefault, getFirestore } = await checkDependencies());
  loadEnv();
  checkSecret();
  checkGoogleLogin();

  const anon = createAnonymizer(process.env.SYNC_ANON_SECRET);
  const source = makeDb("source", SOURCE_PROJECT, process.env.SOURCE_CREDENTIALS);
  const target = makeDb("target", TARGET_PROJECT, process.env.TARGET_CREDENTIALS);

  console.log(`${APPLY ? "APPLY" : "DRY RUN"}: ${SOURCE_PROJECT} (prod) -> ${TARGET_PROJECT} (dev)\n`);

  // Probe access to each project separately so errors name the right one.
  const probe = async (db, projectId) => {
    try {
      return await db.listCollections();
    } catch (err) {
      throw explainFirestoreError(err, projectId) || err;
    }
  };
  const prodCollections = (await probe(source, SOURCE_PROJECT)).map((c) => c.id).sort();
  await probe(target, TARGET_PROJECT);
  const plan = [];
  for (const name of prodCollections) {
    if (ONLY && !ONLY.includes(name)) continue;
    if (name === "usuaris" && !INCLUDE_USERS) {
      console.log(`- ${name}: skipped (use --include-users)`);
    } else if (PII_COLLECTIONS[name]) {
      plan.push({ name, pii: true });
    } else if (PUBLIC_COLLECTIONS.has(name)) {
      plan.push({ name, pii: false });
    } else {
      console.warn(`⚠ ${name}: UNKNOWN collection, skipped. Classify it in anonymize.mjs.`);
    }
  }

  const droppedFields = new Map(); // collection -> Set(field)
  const writer = APPLY ? target.bulkWriter() : null;
  writer?.onWriteError((err) => {
    console.error(`  write failed ${err.documentRef.path}: ${err.message}`);
    return false;
  });

  for (const { name, pii } of plan) {
    const snap = await source.collection(name).get();
    const keepIds = new Set();
    let subcollectionWarned = false;

    for (const doc of snap.docs) {
      let id = doc.id;
      let data = doc.data();
      if (pii) {
        const res = anon.anonymizeDoc(name, doc.id, data);
        ({ id, data } = res);
        if (res.dropped.length) {
          if (!droppedFields.has(name)) droppedFields.set(name, new Set());
          res.dropped.forEach((f) => droppedFields.get(name).add(f));
        }
      }
      keepIds.add(id);
      writer?.set(target.collection(name).doc(id), data);

      if (!subcollectionWarned && (await doc.ref.listCollections()).length) {
        console.warn(`⚠ ${name}/${doc.id} has subcollections: they are NOT synced`);
        subcollectionWarned = true;
      }
    }

    let pruned = 0;
    if (PRUNE) {
      const existing = await target.collection(name).listDocuments();
      for (const ref of existing) {
        if (!keepIds.has(ref.id)) {
          pruned++;
          writer?.delete(ref);
        }
      }
    }

    console.log(
      `- ${name}: ${snap.size} docs ${pii ? "(anonymized)" : "(copied)"}` +
        (PRUNE ? `, ${pruned} stale dev docs ${APPLY ? "deleted" : "to delete"}` : ""),
    );
  }

  if (droppedFields.size) {
    console.warn("\n⚠ Fields not in the KEEP/ANON policy were DROPPED (not copied to dev):");
    for (const [col, fields] of droppedFields) console.warn(`  ${col}: ${[...fields].join(", ")}`);
    console.warn("  Add them to KEEP or ANON in scripts/db-sync/anonymize.mjs if dev needs them.");
  }

  if (writer) await writer.close();
  console.log(APPLY ? "\n✔ Dev updated." : "\nDry run done. Re-run with --apply to write.");
}

main().catch((err) => fail(err instanceof PrereqError ? err.message : err.stack || err.message));
