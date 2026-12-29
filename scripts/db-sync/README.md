# Sync prod → dev (anonimitzat)

Copia Firestore de **prod (`matossers-web`)** a **dev (`matossers`)** anonimitzant dades personals. Prod només es llegeix.

## Què fa

| Col·lecció | Tractament |
|---|---|
| `actuacions`, `dada`, `juntes`, `musics`, `recurs`, `socis`, `socisquefarem`, `socisqueoferim` | Còpia tal qual (contingut públic) |
| `castellers`, `socis_list` | Anonimitzat: DNI (també ID del doc), nom, cognom, malnom, email, telèfon, adreça, tutor, professió, centre, missatge. Data naixement: es manté l'any. Es mantenen `genere`, `poblacio`, `cp`, `actiu`, `alta`, `tipus`, `gdpr` (estadístiques) |
| `usuaris` | No es toca per defecte (dev manté els seus usuaris de login). `--include-users` per anonimitzar-la i copiar-la |
| Col·lecció nova desconeguda | **S'omet** amb avís. Classifica-la a `anonymize.mjs` |
| Camp nou desconegut en col·lecció personal | **S'elimina** amb avís. Afegeix-lo a `KEEP` o `ANON` |

- Pseudonimització determinista (HMAC): mateix DNI de prod → mateix DNI fals sempre. Les relacions (`sociReferenciaId`) es mantenen i els IDs de dev són estables entre execucions. DNI fals amb lletra vàlida.
- Per defecte esborra a dev els docs que ja no existeixen a prod (`--no-prune` per evitar-ho).
- Storage (imatges) i subcol·leccions **no** es sincronitzen.

## Ús

Fa servir **el teu compte de Google**, el mateix amb què entres a Firebase. No cal crear comptes de servei.

```bash
npm run db:sync-dev              # simulació: mostra què faria, no escriu res
npm run db:sync-dev -- --apply   # escriu a dev
npm run test:db-sync             # tests de l'anonimitzador
```

Abans de començar, l'script comprova els requisits i, si en falta algun, explica com resoldre'l:

0. **`npm install`** després de fer `git pull` (cal `firebase-admin`). Node ≥ 20.12.
1. **Google Cloud CLI** instal·lat (`brew install --cask google-cloud-sdk` a macOS).
2. **Sessió iniciada**: `gcloud auth application-default login`.
3. **`SYNC_ANON_SECRET`** a `.env.local`. Demana-la a l'equip: si tothom fa servir la mateixa, els IDs falsos de dev no canvien entre execucions.
4. **Permisos**: lectura a `matossers-web` (prod) i escriptura a `matossers` (dev).

Per a CI o automatitzacions es pot fer servir un compte de servei amb `SOURCE_CREDENTIALS` / `TARGET_CREDENTIALS` (camí al JSON). Guarda aquestes claus fora del repo.
