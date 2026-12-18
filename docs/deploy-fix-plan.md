# Deploy fix plan (Option B: one service account per environment)

Status: **waiting for access to `matossers-web`** (prod project owner = colleague).
Prepared branch: `fix/deploy-per-env-secrets` (local, not pushed).

## Background

| Env (GitHub) | Branch | Firebase project | Hosting site | State |
|---|---|---|---|---|
| `dev` | `dev` | `matossers` (named "matossers-dev") | `webmatossers` | ✅ deploys |
| `main` | `main` | `matossers-web` | `matossers-web` | ❌ failing since 2026-11-05 |

- 2026-11-05: old SA key stopped working (403 on both envs).
- 2026-11-06: repo secret `FIREBASE_SERVICE_ACCOUNT_MATOSSERS` replaced with key for
  `github-action-442849416@matossers.iam.gserviceaccount.com` (dev project) → dev OK, prod 403.
- 2026-11-06: `main` env var `FIREBASE_PROJECT_ID` wrongly changed to `matossers` → prod 404
  (`site matossers-web was not found on project matossers`). Also bakes wrong projectId into prod build.

## Step 0 — at colleague's place (needs `matossers-web` owner)

Preferred: colleague adds `pol.amat.valls@gmail.com` as **Owner** (or Editor + Service Account Key Admin)
on `matossers-web`: Firebase console → Project settings → Users and permissions, or
GCP console → IAM → Grant access. Then everything below can be done from this laptop.

Fallback (colleague does it in console): create SA in `matossers-web` with roles below,
create JSON key, add it as GitHub secret `FIREBASE_SERVICE_ACCOUNT` in environment `main`.

Verify access afterwards: `gcloud projects describe matossers-web`

## Step 1 — prod service account (project `matossers-web`)

```sh
P=matossers-web
SA=github-deploy@$P.iam.gserviceaccount.com
gcloud iam service-accounts create github-deploy --project=$P --display-name="GitHub Actions deploy"
for R in roles/firebasehosting.admin roles/serviceusage.serviceUsageConsumer \
         roles/serviceusage.apiKeysViewer roles/run.viewer roles/firebaseauth.admin; do
  gcloud projects add-iam-policy-binding $P --member="serviceAccount:$SA" --role=$R --condition=None
done
KEY=$(mktemp); gcloud iam service-accounts keys create "$KEY" --iam-account=$SA
gh secret set FIREBASE_SERVICE_ACCOUNT -e main < "$KEY"; rm -f "$KEY"
```

## Step 2 — dev service account (project `matossers`, already accessible)

Repo secret values can't be read back, so make a fresh key for the existing dev SA:

```sh
SA=github-action-442849416@matossers.iam.gserviceaccount.com
KEY=$(mktemp); gcloud iam service-accounts keys create "$KEY" --iam-account=$SA
gh secret set FIREBASE_SERVICE_ACCOUNT -e dev < "$KEY"; rm -f "$KEY"
```

## Step 3 — fix GitHub env var

```sh
gh variable set FIREBASE_PROJECT_ID -e main --body matossers-web
```

## Step 4 — ship workflow changes (branch `fix/deploy-per-env-secrets`)

- Workflow reads `secrets.FIREBASE_SERVICE_ACCOUNT` (per environment) instead of shared repo secret.
- checkout v4, setup-node 22 + npm cache, `npm ci`, concurrency, `workflow_dispatch`,
  `.env.local` via heredoc, job guarded to `dev`/`main` only.
- `.firebaserc`: aliases `dev` → `matossers`, `prod` → `matossers-web`.

Push branch → merge into `dev` → check run green → merge into `main` → check run green
and https://matossers-web.web.app updated.

## Step 5 — cleanup (after both envs green)

- Delete repo secret: `gh secret delete FIREBASE_SERVICE_ACCOUNT_MATOSSERS`
- Delete old unused keys on dev SA:
  `gcloud iam service-accounts keys list --iam-account=github-action-442849416@matossers.iam.gserviceaccount.com --managed-by=user`
  then `gcloud iam service-accounts keys delete <KEY_ID> --iam-account=...` (keep the newest one).

## Later / nice to have

- Workload Identity Federation (no JSON keys) via `google-github-actions/auth`.
- Instagram token is `NEXT_PUBLIC_*` → shipped in client bundle; move behind a function.
- Decided: keep two Firebase projects (app uses Auth/Firestore/Storage; single project would share data/users).
