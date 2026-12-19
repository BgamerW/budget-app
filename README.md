# Budget App

Application statique de gestion d'achat. Elle peut être publiée directement sur GitHub Pages.

## Publication

1. Créez un dépôt GitHub contenant le contenu de ce dossier.
2. Poussez la branche `main`.
3. Dans GitHub, ouvrez **Settings > Pages**.
4. Sélectionnez **GitHub Actions** comme source.
5. Le workflow `.github/workflows/pages.yml` publiera automatiquement l'application.

## Supabase

1. Créez un projet Supabase.
2. Exécutez `supabase.sql` dans SQL Editor.
3. Ouvrez **Compte** dans l'application.
4. Saisissez l'URL `https://xxxx.supabase.co` et la clé anonyme.
5. Cliquez sur **Activer Supabase**, puis créez ou connectez un compte.

Dans Supabase Authentication, ajoutez l'URL GitHub Pages dans les Redirect URLs.

## Recherche live Amazon et occasion

1. Créez une clé API SerpApi.
2. Installez Supabase CLI.
3. Déployez la fonction :
   `supabase functions deploy search-prices`
4. Ajoutez le secret :
   `supabase secrets set SERPAPI_API_KEY=votre_cle`
5. Connectez-vous à l'application Supabase, puis utilisez Recherche.

## Recherche de prix

La recherche ouvre les résultats officiels de Amazon, Google Shopping, Fnac, Rakuten, Cdiscount, Leboncoin et Vinted.
Les prix Amazon et occasion ne sont pas simulés ni récupérés par scraping. Ils peuvent être copiés dans une offre pour conserver l'historique.

## Fonctionnalités incluses

- Dashboard, projets actifs et projets archivés
- CRUD complet des projets et des produits
- Recherche de produits par neuf ou occasion
- Amazon, Fnac, Rakuten, Cdiscount, Leboncoin et Vinted
- Calcul automatique des sous-totaux, quantités, livraison, réductions et frais
- Offres multiples avec identification de la meilleure offre
- Historique graphique des prix
- Favoris, alertes, classement alphabétique/prix/date/personnalisé
- Glisser-déposer pour définir l'ordre personnalisé
- Import/export JSON et export CSV
- Thèmes clair/sombre
- Interface responsive
- Application installable (PWA) avec cache hors-ligne
- Synchronisation Supabase avec révisions locales et file d'attente hors-ligne
- Authentification e-mail/mot de passe et réinitialisation
- Stockage privé des images
- RLS pour les données utilisateur
- Tests navigateur des fonctions principales

## Supabase : installation complète

1. Créez un projet Supabase.
2. Dans SQL Editor, exécutez `supabase.sql`.
3. Activez Email dans Authentication > Providers.
4. Ajoutez les URL locales et GitHub Pages dans Authentication > URL Configuration > Redirect URLs.
5. Déployez la fonction de recherche :

```bash
supabase functions deploy search-prices
supabase secrets set SERPAPI_API_KEY=votre_cle
```

Pour les relances automatiques quotidiennes, déployez aussi :

```bash
supabase functions deploy refresh-prices
supabase secrets set SERPAPI_API_KEY=votre_cle
```

Créez ensuite une tâche planifiée dans Supabase Dashboard > Integrations > Cron avec l'appel HTTP suivant une fois par jour :

```text
https://VOTRE-PROJET.supabase.co/functions/v1/refresh-prices
```

Ajoutez les headers `Authorization: Bearer VOTRE_SERVICE_ROLE_KEY` et `Content-Type: application/json`.
Ne placez jamais la service role key dans le dépôt, dans `index.html` ou dans la clé anonyme frontend.

## Schéma Supabase

`supabase.sql` crée :

- `app_state` : sauvegarde cloud JSON avec révision
- `profiles` : profils liés à Auth
- `projects` : projets relationnels
- `products` : produits relationnels
- `offers` : offres de vendeurs
- `price_history` : historique des prix
- `price_watch` : produits suivis pour les alertes
- `sync_log` : journal de synchronisation et d'alertes
- `budget-images` : bucket privé d'images

La table JSON reste utilisée par l'application V1. Les tables relationnelles sont préparées pour une migration progressive ou une automatisation backend.

## Résolution des conflits

Chaque sauvegarde locale reçoit une révision et un horodatage.

- Une modification locale plus récente est conservée.
- Lorsqu'une connexion revient, les modifications sont enregistrées automatiquement.
- La révision cloud la plus récente remplace une révision locale plus ancienne.
- Une sauvegarde JSON reste disponible comme secours.

Il est recommandé d'exporter régulièrement une sauvegarde JSON avant une migration ou une restauration.

## GitHub Pages

Le workflow `.github/workflows/pages.yml` déploie automatiquement la branche `main`.

Après publication :

1. Ouvrez l'URL GitHub Pages.
2. Ouvrez **Compte**.
3. Cliquez sur **Copier l'URL de retour**.
4. Ajoutez cette URL dans Supabase Redirect URLs.
5. Saisissez l'URL du projet et la clé anonyme.
6. Cliquez sur **Activer Supabase**.

## Tests

Ouvrez `tests/test.html` avec l'application lancée depuis un serveur HTTP.

Les tests vérifient :

- Sous-total et total
- Livraison, réduction et frais
- Identification de la meilleure offre
- Déclenchement des alertes
- Présence d'Amazon et des sources occasion

## Sécurité

- Aucune clé bancaire n'est demandée.
- Aucun mot de passe n'est stocké en clair.
- Les projets restent privés grâce aux règles RLS.
- La clé anonyme est destinée au frontend.
- La clé service role doit rester uniquement dans les secrets Supabase.
- Les actions sensibles doivent rester protégées côté Supabase.
