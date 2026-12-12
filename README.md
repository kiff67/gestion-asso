# Gestion Asso — application Ionic / React

Application mobile et web pour gérer une association : membres, cotisations, événements et trésorerie.

## Fonctionnalités

- **Accueil** : membres actifs, solde, résultat de l'exercice, taux de cotisations à jour, prochains événements, dernières opérations.
- **Membres** : recherche, filtres (à jour / en retard / inactifs), fiche détaillée (contact, rôle, notes), historique des cotisations et des participations, export CSV.
- **Cotisations** : enregistrées depuis la fiche membre ; une recette est créée automatiquement en trésorerie (et supprimée avec la cotisation).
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

### Azure App Service (Windows / IIS)

- `public/web.config` est copié dans `dist/` à la compilation : IIS sert les fichiers directement
  (sans iisnode) et renvoie `index.html` pour les adresses comme `/membres/123`.
- `.deployment` + `deploy.cmd` : lors d'un déploiement depuis GitHub par le service de build
  d'App Service (Kudu), ils installent les dépendances, compilent et publient uniquement `dist/` dans `wwwroot`.
- Réglages de l'App Service : version de Node 20 ou plus récente
  (paramètre d'application `WEBSITE_NODE_DEFAULT_VERSION` = `~20`), et pas de commande de démarrage.

Azure Static Web Apps convient aussi très bien : dossier de l'application `/`, dossier de sortie `dist`.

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
