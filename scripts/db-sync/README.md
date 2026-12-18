# Sync prod → dev (anonimitzat)

Copia Firestore de **prod (`matossers-web`)** a **dev (`matossers`)** anonimitzant dades personals. Prod només es llegeix.

## Què fa

| Col·lecció | Tractament |
|---|---|
| `actuacions`, `dada`, `juntes`, `musics`, `socis`, `socisquefarem`, `socisqueoferim` | Còpia tal qual (contingut públic) |
| `castellers`, `socis_list` | Anonimitzat: DNI (també ID del doc), nom, cognom, malnom, email, telèfon, adreça, tutor, professió, centre, missatge. Data naixement: es manté l'any. Es mantenen `genere`, `poblacio`, `cp`, `actiu`, `alta`, `tipus`, `gdpr` (estadístiques) |
| `usuaris` | No es toca per defecte (dev manté els seus usuaris de login). `--include-users` per anonimitzar-la i copiar-la |
| Col·lecció nova desconeguda | **S'omet** amb avís. Classifica-la a `anonymize.mjs` |
| Camp nou desconegut en col·lecció personal | **S'elimina** amb avís. Afegeix-lo a `KEEP` o `ANON` |

- Pseudonimització determinista (HMAC): mateix DNI de prod → mateix DNI fals sempre. Les relacions (`sociReferenciaId`) es mantenen i els IDs de dev són estables entre execucions. DNI fals amb lletra vàlida.
- Per defecte esborra a dev els docs que ja no existeixen a prod (`--no-prune` per evitar-ho).
- Storage (imatges) i subcol·leccions **no** es sincronitzen.

## Ús

```bash
export SYNC_ANON_SECRET='...'                          # >=16 caràcters, sempre el mateix, no el commitegis
export SOURCE_CREDENTIALS=~/keys/matossers-web-ro.json # SA de prod amb rol "Cloud Datastore Viewer"
export TARGET_CREDENTIALS=~/keys/matossers-dev.json    # SA de dev amb rol "Cloud Datastore User"

npm run db:sync-dev              # dry run: mostra què faria
npm run db:sync-dev -- --apply   # escriu a dev
npm run test:db-sync             # tests de l'anonimitzador
```

Sense `*_CREDENTIALS` usa Application Default Credentials (`gcloud auth application-default login`) amb un compte que tingui accés als dos projectes.

Guarda les claus fora del repo.
