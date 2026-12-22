# Gestion Asso — application Ionic / React

Application mobile et web pour gérer une association : membres, cotisations, événements et trésorerie.

## Fonctionnalités

- **Accueil** : membres actifs, solde, résultat de l'exercice, taux de cotisations à jour, prochains événements, dernières opérations.
- **Membres** : particuliers ou entreprises (raison sociale, SIRET, site, un ou plusieurs représentants avec fonction et coordonnées) ; recherche, filtres (à jour / en retard / inactifs), fiche détaillée (contact, rôle, notes), historique des cotisations et des participations, export CSV.
- **Import bancaire** : relevés CSV (toutes banques, colonnes détectées), OFX/QFX et QIF ; aperçu avant import, catégorie proposée, cotisations reconnues (reçu créé), doublons écartés.
- **Cotisations** : plusieurs tarifs (normal, réduit, famille…) définis dans les réglages, tarif habituel par membre ; enregistrées depuis la fiche membre ; une recette est créée automatiquement en trésorerie (et supprimée avec la cotisation).
- **Reçus de cotisation** : numérotés par année (2026-0001…), montant en toutes lettres, impression / PDF, copie, envoi par e-mail, impression groupée par année.
- **Dons et reçus fiscaux** : dons de particuliers ou d'entreprises (numéraire, en nature, abandon de frais), reçus reprenant les rubriques du Cerfa n° 11580 avec une numérotation dédiée (F2026-0001…). Les reçus restent en « spécimen » tant que l'habilitation et les informations obligatoires ne sont pas renseignées dans les Réglages.
- **Événements** : à venir / passés, lieu, description, nombre de places, inscription des membres.
- **Trésorerie** : recettes et dépenses par catégorie, par exercice, groupées par mois, répartition des dépenses, export CSV.
- **Réglages** : nom de l'association, cotisation par défaut, solde initial, sauvegarde / restauration JSON, données de démo.

Les données sont stockées localement (`localStorage`) sur l'appareil. Pensez à exporter régulièrement une sauvegarde.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # build de production dans dist/
VITE_HASH_ROUTER=1 npm run build   # variante avec routage par # (hébergement statique sans réécriture d'URL)
```

## Déploiement web

L'application est un **site statique** : il n'y a pas de serveur Node à lancer.
On compile avec `npm run build`, puis on publie le contenu du dossier `dist/`.
Ne lancez jamais les fichiers de `src/` avec Node (erreur « Missing initializer in const declaration »).

### Plesk (Windows / IIS) — déploiement avec les sources

La branche **`main`** contient les sources **et** le site compilé dans `dist/`.
À chaque push sur `main`, GitHub Actions (`.github/workflows/deploy-branch.yml`) recompile
l'application et enregistre le résultat dans `dist/` (commit « Site compilé (dist) … »).
Le serveur n'a donc rien à compiler et Node.js n'est pas nécessaire.

Dans Plesk, pour le domaine :
1. **Node.js** : désactivé (sinon iisnode tente d'exécuter les sources et renvoie une erreur 500).
2. **Git** : dépôt `kiff67/gestion-asso`, branche **`main`**, chemin `httpdocs`.
3. **Racine du document** (Hébergement → Paramètres d'hébergement) : `httpdocs\dist` (recommandé).
   Si elle reste sur `httpdocs`, le `web.config` placé à la racine du dépôt envoie toutes les
   requêtes vers `dist/` : les sources et le dossier `.git` ne sont jamais servis.
4. `dist/web.config` (copié depuis `public/`) sert les fichiers en statique et renvoie
   `index.html` pour les adresses de l'application (`/membres/123`…). Il nécessite le module
   IIS URL Rewrite, installé en standard sur Plesk Windows.

Après une modification, attendez la fin de l'action GitHub (1 à 2 min, onglet « Actions »)
avant le `git pull` / « Déployer » dans Plesk, sinon `dist/` n'est pas encore à jour.

La branche `deploy` (site compilé seul) est encore mise à jour pendant la transition.

## Application mobile (Capacitor)

```bash
npm run build
npx cap add android   # ou: npx cap add ios
npx cap sync
npx cap open android
```

## Structure

```
src/
  App.tsx                 routes + barre d'onglets
  data/types.ts           modèle de données
  data/store.tsx          état global + persistance localStorage
  data/utils.ts           formatage, export CSV/JSON
  components/             formulaires (modales), reçus de cotisation et reçus fiscaux
  pages/                  Accueil, Membres, Fiche membre, Événements, Fiche événement, Trésorerie, Dons, Réglages
```
