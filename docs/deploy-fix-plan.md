# Deploy fix (December 2026)

## Setup

| GitHub environment | Branch | Firebase project | Hosting site | Deploy service account |
|---|---|---|---|---|
| `dev` | `dev` | `matossers` (display name "matossers-dev") | `webmatossers` | `github-action-442849416@matossers.iam.gserviceaccount.com` |
| `main` | `main` | `matossers-web` | `matossers-web` | `github-action-matossers-web@matossers-web.iam.gserviceaccount.com` |

Each environment has its own secret `FIREBASE_SERVICE_ACCOUNT` (JSON key of that environment's service account)
and its own variables (`FIREBASE_PROJECT_ID`, `FIREBASE_DEPLOYMENT_TARGET`, Firebase web config, …).

## What broke (2026-11-05 → 2026-12-18)

- Around 2026-11-05 the Firebase CLI started checking that the Hosting API is enabled before deploying.
  That needs the **Service Usage Consumer** role (`roles/serviceusage.serviceUsageConsumer`), which neither
  deploy service account had → both deploys failed with 403.
- 2026-11-06: the dev service account got the role (plus Editor) and a new key, stored in the shared repo
  secret `FIREBASE_SERVICE_ACCOUNT_MATOSSERS`. Dev recovered; prod kept using that dev key → 403 on `matossers-web`.
- 2026-11-06: `main` variable `FIREBASE_PROJECT_ID` was changed to `matossers` → prod 404
  (`site matossers-web was not found on project matossers`).

## Fix applied

1. Prod service account: added Service Usage Consumer.
2. New key per service account, stored as `FIREBASE_SERVICE_ACCOUNT` in each GitHub environment.
3. `main` variable `FIREBASE_PROJECT_ID` set back to `matossers-web`.
4. Workflow reads the per-environment secret (this branch); also checkout v4, Node 22 + npm cache, `npm ci`,
   concurrency, manual "Run workflow" button, `.firebaserc` aliases `dev` / `prod`.

## Cleanup after both deploys are green

- Delete repo secret `FIREBASE_SERVICE_ACCOUNT_MATOSSERS`.
- Delete the 2023 key of the prod service account (only today's key is in use).
- Remove the Editor role from the dev service account (more than a deploy needs).

## Later / nice to have

- Workload Identity Federation instead of JSON keys.
- `NEXT_PUBLIC_INSTAGRAM_KEY` ends up in the public bundle; move that call behind a server function.
