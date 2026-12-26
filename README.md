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
- **Bilan annuel** imprimable pour l'assemblée générale (compte de résultat avec comparaison N-1, soldes, membres, cotisations, dons, activités, mot du trésorier, annexe des opérations).
- **Trésorerie** : recettes « Cotisations » rattachables à un membre (cotisation et reçu créés, membre modifiable) ; recettes et dépenses par exercice, groupées par mois ; catégories personnalisables (Réglages ou directement depuis une opération), commentaire sur chaque opération ; filtres par catégorie, recherche (libellé, commentaire, montant), répartition par catégorie, export CSV.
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

### Données sur le serveur (PHP)

Les données sont enregistrées **sur le serveur** par `public/api/data.php` (copié dans `dist/api/`),
avec connexion par mot de passe. Elles sont écrites **hors du site et hors de Git** :

1. dans le dossier `private\gestion-asso` de l'abonnement Plesk (à côté de `httpdocs`) ;
2. à défaut, dans `httpdocs\donnees` (ignoré par Git, jamais servi par le site).

Un `git pull`, `git checkout -f` ou `git clean -fd` ne les touche donc pas
(ne lancez jamais `git clean -x`, qui supprime aussi les fichiers ignorés).

Prérequis dans Plesk : **Hébergement et DNS → Paramètres d'hébergement → Prise en charge de PHP**
(PHP 7.4 ou plus, 8.x conseillé). Au premier accès, l'application demande de créer le compte
et propose d'envoyer sur le serveur les données encore présentes dans le navigateur.

Fichiers du dossier de données : `donnees.json` (les données), `comptes.json` (comptes, mots de passe
chiffrés), `sauvegardes/` (une copie par heure au plus, 200 conservées), `sessions/`.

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
  data/store.tsx          état global (serveur ou localStorage)
  data/server.ts          dialogue avec api/data.php, enregistrement automatique
  public/api/data.php     stockage serveur (PHP) : comptes, données, sauvegardes
  data/utils.ts           formatage, export CSV/JSON
  components/             formulaires (modales), reçus de cotisation et reçus fiscaux
  pages/                  Accueil, Membres, Fiche membre, Événements, Fiche événement, Trésorerie, Dons, Réglages
```
