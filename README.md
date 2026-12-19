# DisnatIA

DisnatIA est un tableau de bord web pour analyser un portefeuille d'actions Disnat. La V1 est mono-utilisateur et vise un usage local concret: importer un CSV, visualiser les positions, suivre les imports et poser des questions à un chat IA branché sur les données du portefeuille.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS
- Composants UI sobres inspirés shadcn/ui
- Recharts pour les graphiques
- Papa Parse pour le CSV
- Zod et React Hook Form pour validation/formulaires
- Prisma (ORM / migrations) vers **PostgreSQL** — utilisable avec Postgres **local**, **Docker** ou **Supabase** (URL du dashboard dans `DATABASE_URL` ; avec Supabase prévoir souvent aussi `DIRECT_URL` pour les migrations).
- Vercel AI SDK avec OpenAI

## Lancer localement

1. Installer les dépendances:

```bash
pnpm install
```

2. Copier les variables d'environnement locales:

```bash
cp .env.example .env.local
```

3. Lancer PostgreSQL local:

```bash
docker compose up -d
```

4. Générer Prisma et appliquer les migrations:

```bash
pnpm prisma:generate
pnpm prisma:migrate
```

5. Démarrer l'app:

```bash
pnpm dev
```

L'app sera disponible sur `http://localhost:3001`.

## Vérifier le code

Installer les dépendances avant les vérifications :

```bash
pnpm install
```

Le lint et les tests sont deux contrôles distincts :

```bash
pnpm lint
pnpm test
```

Pour exécuter uniquement les tests de performance :

```bash
pnpm run test:performance
```

- La CI GitHub (`.github/workflows/ci.yml`) enchaîne `pnpm lint`, `pnpm exec tsc --noEmit` et `pnpm test` à chaque push sur `main` et sur les pull requests ; les suites qui exigent Postgres sont ignorées automatiquement sans `DATABASE_URL`.
- `pnpm lint` utilise ESLint pour vérifier le style, les règles statiques et certains problèmes de code.
- `pnpm test` utilise `tsx --test` et les tests natifs `node:test` pour vérifier le comportement.
- ESLint est maintenu en version 9 : `eslint-plugin-react@7.37.5`, chargé par `eslint-config-next`, n'offre pas encore de support officiel ESLint 10. Une compatibilité ESLint 10 est en préparation chez les auteurs, mais les overrides publiés restent temporaires.

## Variables d'environnement

**`.env.local`** est **gitignoré** : secrets et URLs Postgres sur ta machine. En mono-base Supabase, l’important est que **la prod Vercel et le dev utilisent les mêmes valeurs**.

Modèle : [.env.example](.env.example) (copier en `.env.local`).

### Prod comme le dev — une seule base Supabase

L’objet : **`DATABASE_URL`** (et **`DIRECT_URL`** si tu passes par le pooler Supabase pour l’une et la connexion session pour les migrations) est **la même chaîne partout**.

1. Dans le **dashboard Supabase** (Settings → Database), récupère les URLs que tu utilisées déjà en dev dans **`.env.local`**.
2. Dans **Vercel → Ton projet → Environment Variables → Production** (et Preview si besoin), mets **exactement** ces mêmes `DATABASE_URL` / `Direct URL` (**copie depuis `.env.local` ou depuis Supabase** — ça doit matcher bit à bit celles où tu vois tes données).
3. **Redéploie** le projet après toute modification d’ENV.
4. Si la première fois sur cette DB : **`pnpm prisma migrate deploy`** une fois contre cette URL (localement avec la même `DATABASE_URL` ou via ta CI), pour avoir le même schéma qu’en dev.

Référence la base **Supabase**, pas « ce qui est déjà dans Vercel » si tes données viennent surtout du dev : c’est bien **la prod qui doit rejoindre le dev**.

Alternative pratique : mettre dans Vercel exactement les mêmes lignes que ton `.env.local` fonctionnel (copier/coller).

⚠️ `vercel env pull` **inverse** la direction (réplique depuis Vercel vers disque) : utile seulement si Vercel est déjà la source de vérité.

⚠️ Tout ce que tu fais en local (import CSV, migration) contre cette URL **touche la même BD** pour dev et prod.

Next.js charge `.env.local` en local. La configuration Prisma charge aussi `.env.local`, puis `.env` en repli pour les commandes CLI.

Si tu modifies le schéma Prisma après avoir lancé `pnpm dev`, relance ensuite `pnpm prisma:generate`, arrête puis redémarre le serveur de dev. Sinon le singleton Prisma en mémoire peut rester sur une ancienne version du client et provoquer des erreurs comme `Unknown argument importType` ou `_count.select.transactions` inconnu après une migration.

- **`OPENAI_API_KEY`** : pour `/insights`.
- **`SITE_ACCESS_PASSWORD`** : optionnel ; si défini → page `/site-lock` (même mot de passe dans Vercel et `.env.local` si tu veux le même flux partout).
- **Données** : pas de seed automatique ; après alignement des URLs, import CSV sur `/imports`.
- **Rapport EOD par courriel** : voir section [Rapport fin de journée par courriel](#rapport-fin-de-journée-par-courriel) (variables `RESEND_*`, `EOD_*`, `CRON_SECRET`).

## Rapport fin de journée par courriel

Envoi automatique d’un courriel HTML après chaque **jour ouvré** (lun–ven, heure Toronto), **planifié par GitHub Actions** (`0 21 * * 1-5`, ≈ 17 h Toronto) — hors week-end, sans calendrier de jours fériés. Le serveur n’a plus de fenêtre horaire : l’unicité repose sur la date de séance.

### Checklist (dans l’ordre)

1. **Resend** — compte sur [resend.com](https://resend.com), clé API, **domaine expéditeur vérifié** ([Domains](https://resend.com/domains)). L’adresse dans `EOD_REPORT_FROM` doit utiliser ce domaine (ex. `DisnatIA <rapports@tondomaine.com>`).
2. **Variables** — dans `.env.local` **et** Vercel → Production (puis redéploiement) :

   | Variable | Rôle |
   |----------|------|
   | `RESEND_API_KEY` | Clé API Resend (`re_...`) |
   | `EOD_REPORT_FROM` | Expéditeur (domaine vérifié Resend) |
   | `EOD_REPORT_TO` | Destinataire (ton courriel) |
   | `CRON_SECRET` | Secret fort ; même valeur dans **Vercel** (vérif API) et **GitHub Actions** (appel cron) |
   | `NEXT_PUBLIC_APP_URL` | Optionnel — lien vers l’app dans le courriel |

3. **Base de données** — une fois les variables en place, appliquer la migration (table `eod_report_deliveries`, idempotence) :

   ```bash
   pnpm prisma migrate deploy
   ```

4. **GitHub Actions** (pas de Vercel Cron — limite plan Hobby) — **Settings → Secrets and variables → Actions** :

   | Emplacement | Nom | Valeur |
   |-------------|-----|--------|
   | **Secrets** | `CRON_SECRET` | Identique à celui sur Vercel |
   | **Variables** | `EOD_REPORT_APP_URL` | URL prod sans slash final, ex. `https://disnatia.vercel.app` |

   Workflow : [`.github/workflows/eod-report-cron.yml`](.github/workflows/eod-report-cron.yml) — lun–ven 22 h 30 UTC, plus **Run workflow** manuel (`workflow_dispatch`). Redéployer Vercel après les variables ; le workflow s’active au prochain push sur la branche par défaut.

5. **Vérification** — en prod, le premier envoi part seul dans la fenêtre horaire. Pour tester tout de suite en local :

   ```bash
   pnpm dev
   ```

   ```bash
   curl -X POST "http://localhost:3001/api/cron/eod-report?force=1" ^
     -H "Authorization: Bearer VOTRE_CRON_SECRET"
   ```

   (`?force=1` ignore seulement l’idempotence « déjà envoyé » — utile pour un test manuel ; exige `CRON_SECRET` dans tous les environnements.)

### Comportement

- **Contenu** : valeur totale CAD, P&L jour et dernière séance, tableau par compte, liste des positions, qualité des cotations (aligné dashboard).
- **Analyse Pinocchio (IA)** : si `OPENAI_API_KEY` est définie, une section « Analyse Pinocchio — tendances et signaux » (GPT-4.1 + mêmes outils que le chat `/insights`) est générée en tête de courriel : tendances qui s'installent et changements à envisager; toute recommandation prescriptive est suivie d'une note « à contre-vérifier ». Sujets exclus : aucun conseil sur la répartition Canada/États-Unis ni sur le fort poids du S&P 500 détenus via titres d'index (constat permis, conseil interdit). Tout conseil s'appuie sur des experts reconnus (ex. analystes du journal *Les Affaires*) cités via `searchWebSources`. En cas d'échec ou d'absence de clé, le rapport part sans cette section.
- **Données** : rafraîchit les cours live + clôtures de séance avant génération du rapport.
- **Doublon** : un seul envoi par date de séance (`referenceTradingSessionDay`, Toronto) ; second appel → `{ "skipped": true, "reason": "already_sent" }`.
- **Route cron** : `/api/cron/` est exclue du verrou `SITE_ACCESS_PASSWORD` ; la sécurité repose sur `CRON_SECRET` (comparaison en temps constant ; 503 si le secret manque sur le serveur).

### Fichiers utiles

- Route : [`src/app/api/cron/eod-report/route.ts`](src/app/api/cron/eod-report/route.ts)
- Logique envoi : [`src/features/reports/send-eod-report.ts`](src/features/reports/send-eod-report.ts)
- Analyse IA : [`src/features/reports/eod-pinocchio-analysis.ts`](src/features/reports/eod-pinocchio-analysis.ts) (outils partagés : [`src/features/chat/pinocchio-tools.ts`](src/features/chat/pinocchio-tools.ts))
- Template courriel : [`src/emails/eod-report-email.tsx`](src/emails/eod-report-email.tsx)
- Séance / fenêtre horaire : [`src/lib/market/equity-session.ts`](src/lib/market/equity-session.ts) (`shouldSendEodReport`)

## Importer un CSV Disnat

Deux chemins dans `/imports` :

1. **Session guidée** (onglet par défaut) — le déroulé recommandé pour une mise à jour périodique :
   1. **Comptes** : liste des comptes avec dernier import, dernière opération, dernière attestation et statut (`À jour` / `À confirmer`). Pour un compte dormant, le bouton `Attester « rien n'a changé »` enregistre la date de confirmation sans réimporter : c'est cette date qui prouve que la donnée a été validée (table `portfolio_account_confirmations`, montants attestés conservés en copie). Les montants de `PortfolioAccountState` ne sont jamais modifiés par une attestation.
   2. **Fichiers** : dépôt **multi-fichiers** (CSV/XLSX). Chaque export « Historique des transactions » ne contient **aucun numéro de compte** : l'attribution est proposée par score (numéro de compte dans le fichier ou le nom, règle mémorisée, type/propriétaire dans le nom, titres en commun dont titres exclusifs au compte, devise). Score ambigu → choix manuel obligatoire.
   3. **Récap & import** : attributions à confirmer, puis import séquentiel qui réutilise `POST /api/imports` (dédup par empreinte compte + opération).
   4. **Rapport** : transactions ajoutées / doublons ignorés par fichier. Les attributions validées sont mémorisées (`portfolio_import_attribution_rules`) pour les sessions suivantes.

   Endpoints : `GET /api/portfolio/import-session`, `POST /api/portfolio/import-session/confirmations`, `POST /api/portfolio/import-session/attribution`. Logique : [`account-coverage.ts`](src/features/portfolio/account-coverage.ts), [`account-attribution.ts`](src/lib/csv/account-attribution.ts), [`import-session-queries.ts`](src/features/portfolio/import-session-queries.ts).

   **Onglet « Page Disnat (coller) »** — pour les exports qui n'ont pas de colonne compte. Dans Disnat : *Détail du compte → Vue d'ensemble → Historique*, choisir la période, puis `Ctrl+S` → « Page web, HTML seul ». On dépose (ou colle) le fichier dans l'onglet : chaque bloc de la page porte son compte (`REER (5KFZEU3)`), donc l'attribution est **exacte** sans export par compte. Les lignes de la grille sont converties en CSV par compte puis envoyées au même pipeline `POST /api/imports` (dédup et projection inchangées). Logique : [`disnat-html.ts`](src/lib/csv/disnat-html.ts), UI [`disnat-html-panel.tsx`](src/features/imports/disnat-html-panel.tsx).

   URL utile (niveau client, tous les comptes) : `https://tmw.secure.vmd.ca/s9web/secure/portfolio/account?clientId=5KFZE` — retirer un éventuel `&accountId=…`. Repli si le lien ne répond pas : *Mes comptes → Vue d'ensemble → Vue d'ensemble* (`…?clientId=ALL&accountId=ALL`, onglet « Vue d'ensemble » déjà sélectionné).

2. **Fichier Disnat** (onglet historique) — dépôt d'un seul fichier, preview, validation, puis `Valider et sauvegarder l'import`.

Le parseur cherche des colonnes courantes comme:

- compte / account
- symbole / ticker
- nom / description
- devise / currency
- quantite / quantity
- cout moyen / average cost
- prix / market price
- valeur marchande / market value
- encaisse / cash

## Hypothèses CSV V1

Le format Disnat peut varier selon le type d'export. La V1 sépare les lignes de positions des lignes d'encaisse si une ligne a une valeur d'encaisse sans ticker. Les montants sont traités comme déjà exprimés dans leur devise de ligne. La simulation de rééquilibrage du chat est simplifiée en CAD et ne tient pas compte des frais, taxes, conversions de devises ou mouvements de prix.

## Pages

- `/overview`: KPI, exposition par devise, top positions, variation vs import précédent, fil « Nouvelles qui touchent vos positions ». Les widgets (blocs de la page et sections Allocation / Performance / Marché / Contrôle) se réordonnent via le bouton **« Réorganiser les widgets »** : mode édition explicite, déplacement par boutons ↑ ↓, rien n'est enregistré avant « Enregistrer » (ordre stocké dans le navigateur, clé `disnatia.overview.layout.v1`)
- `/imports`: upload CSV, preview, validation, sauvegarde, historique
- `/positions`: table triable et recherchable du dernier import
- `/nouvelles`: fil de nouvelles d'investissement (RSS) scoré contre le portefeuille
- `/insights`: chat IA avec outils serveur portefeuille

## Actifs non-boursiers (patrimoine)

Disnatia supporte aussi des actifs non-boursiers (ex. maison) via snapshots manuels.

- Saisie: onglet `Actifs non-boursiers` dans `/imports`
- Données: valeur marchande + hypothèque, équité nette = `valeur - hypothèque`
- Agrégation: l’équité nette est incluse dans le patrimoine total (`/overview` et `/comptes`)
- Performance: ces actifs sont exclus des calculs de rendement portefeuille (TWR/Dietz)

Objectif: séparer clairement la lecture “patrimoine retraite” de la lecture “performance des placements”.

## Fil de nouvelles d'investissement

Flux RSS/Atom ingérés en base, **rattachés aux titres réellement détenus** puis scorés : ce n'est pas un lecteur RSS générique.

- **Ingestion** (`src/features/news/`): parseur RSS 2.0 / Atom / RDF sans dépendance (`rss-parser.ts`), normalisation d'URL + empreinte anti-doublon (`normalize.ts`), rattachement ticker / nom de société / alias (`ticker-matcher.ts`), score 0–100 (`relevance.ts`).
- **Score** : 45 % exposition du titre dans le portefeuille Disnat · 25 % fraîcheur (demi-vie 48 h) · 20 % confiance du rattachement · 5 % poids du flux · 5 % catégorie. Le badge « Touche X % · Y $ » vient de cette exposition.
- **Pages** : `/nouvelles` (onglets Mes titres / Tout / Sauvegardées, recherche, curseur) et un widget sur `/overview`. Chaque article ouvre la source d'origine dans un nouvel onglet (titre + extrait ≤ 400 caractères, **aucune reproduction de contenu payant**).
- **Administration** : `/imports?tab=news` — état de santé par flux (dernier passage, erreur, volume 7 j), activation, poids de pertinence, test de flux sans écriture, ajout d'un flux manuel, ingestion immédiate.
- **Pinocchio** : outil `getPortfolioNews` (fil ingéré rattaché au portefeuille), préféré à la recherche web pour l'actualité des positions.
- **API** : `GET /api/news`, `PATCH /api/news/[id]/state`, `GET|POST /api/news/sources`, `PATCH|DELETE /api/news/sources/[id]`, `POST /api/news/sources/[id]/test`, `POST /api/news/refresh` (admin), `POST /api/cron/refresh-news` (`CRON_SECRET`).
- **Cron** : `.github/workflows/news-refresh-cron.yml` (toutes les 30 min, 11 h–23 h UTC, lun–ven) → `POST /api/cron/refresh-news`. Variables déjà utilisées par le rapport EOD : `secrets.CRON_SECRET` + `vars.EOD_REPORT_APP_URL`.
- **Local** : `pnpm news:refresh` (même tâche), après `pnpm prisma:migrate`.

Les flux du registre (`news-sources.ts`) sont recréés au seed s'ils manquent : on les **désactive** plutôt que de les supprimer. Les flux ajoutés à la main sont supprimables.

## Réconciliation Disnat (états et rendements)

- **Vue d'ensemble** : carte « Écart vs Disnat » — valeur live reconstruite (titres + encaisse) comparée au total du dernier fichier Disnat, avec les comptes qui divergent le plus.
- **Administration → Rendement vs Disnat** : on colle le tableau *Rendement de portefeuille → Rendement par client* (`5KFZE;1,47;1,19;19,99;25,97;15,84;22,80`) avec sa date de référence. L'app recalcule ses TWR **à cette date** et affiche l'écart en points par période (≤ 0,5 pt = OK, ≤ 2 pt = avertissement).
- Table : `disnat_performance_references` (`clientCode` = préfixe du numéro de compte, ex. `5KFZE`). API : `GET|POST|DELETE /api/performance/references`.

## Conciliation Disnat

Deux contrôles de cohérence, sans ressaisie de montants :

- **Valeur** — carte « Écart vs Disnat » sur `/overview` : valeur recalculée (positions projetées × cours + encaisse) comparée au dernier export portefeuille (`portfolio_account_states`), global et par compte. Seuils : vert ≤ 0,5 %, ambre ≤ 2 %, rouge au-delà. L'import d'un fichier portefeuille (ou la page `portefeuille-ALL-ALL.csv`) remet la référence à jour.
- **Rendement** — onglet `/imports?tab=returns` : on colle le tableau *Rendement de portefeuille → Rendement par client* (une ligne par client + 6 périodes). Les codes clients sont déduits du préfixe des comptes (`5KFZE`, `5L3AP`). La comparaison recale le TWR de l'app sur la date de référence Disnat, affiche l'écart en points et supprime chaque valeur individuellement. Table `disnat_performance_references`, API `GET|POST|DELETE /api/performance/references`.

## Rétention des fichiers source

Les octets bruts des fichiers importés (relevés Disnat, colonne `portfolio_imports.source_file_content`) sont **purgés après 90 jours** : `source_file_content = NULL`, `source_file_kept = false`. Les données structurées (comptes, positions, transactions) ne sont pas touchées.

- Purge quotidienne : le cron `.github/workflows/market-history-cron.yml` → `POST /api/cron/backfill-market-history` renvoie le compteur `importSourceFilesPruned`.
- Purge manuelle : `pnpm retention:imports` (surcharge de la durée : `IMPORT_SOURCE_RETENTION_DAYS=30 pnpm retention:imports`).
- Logique : [`src/features/portfolio/import-source-retention.ts`](src/features/portfolio/import-source-retention.ts).

## Limites connues V1

- Pas de comptes utilisateurs multi-tenant ; verrouillage site optionnel via `SITE_ACCESS_PASSWORD` uniquement.
- Pas de taux de change CAD/USD dynamique.
- Le mapping CSV devra probablement être ajusté avec un vrai export Disnat.
- Pas de conseils financiers personnalisés; les réponses IA sont analytiques.
- Les migrations Prisma nécessitent une base PostgreSQL disponible.
