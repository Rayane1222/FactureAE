# FactureAE

Générateur de factures **hors ligne** pour auto-entrepreneur (Maroc). Application de bureau Windows, sans serveur, sans internet. Toutes les données sont stockées localement.

## Aperçu rapide (sans rien installer)
Ouvrez **`preview-sample.html`** dans n'importe quel navigateur : c'est un rendu statique d'une facture d'exemple, identique à ce que l'application produit. Sert à valider la mise en page.
Ouvrez **`dashboard-sample.html`** pour un aperçu du tableau de bord (graphique de revenu mensuel + meilleurs clients).

## Lancer l'application (développement)
Prérequis : [Node.js](https://nodejs.org) (LTS) installé.

```bash
cd FactureAE
npm install        # télécharge Electron (une seule fois)
npm start          # lance l'application
```

## Construire le .exe Windows
```bash
npm run dist
```
Le programme d'installation est créé dans `dist/` (ex. `FactureAE Setup 0.1.0.exe`). Il s'agit d'un installeur unique qui crée un raccourci et installe l'application. Aucune connexion internet n'est requise à l'usage.

> Astuce : `npm run dist` doit être exécuté sur Windows (ou avec les outils de build Windows) pour produire un `.exe`.

## Où sont mes données ?
Tout est enregistré dans le dossier utilisateur de l'application :
`%APPDATA%\FactureAE\`
- `facturae.json` — profil, clients, factures (sauvegarde unique, facile à copier)
- `images\` — logos / signatures importés
- `backups\` — copies horodatées automatiques (20 dernières), créées avant chaque enregistrement

Pour sauvegarder : copiez simplement `facturae.json` (et `images\`) ailleurs.

## Fonctionnalités (MVP)
- Éditeur complet : **tout est modifiable** — logo, date, numéro, client, lignes, prix, mentions, note de bas de page, signature, pied de page.
- **Aperçu en direct** A4 pendant la saisie.
- Calcul automatique des totaux (quantité × prix unitaire, somme).
- **Montant en lettres** généré automatiquement en français (et entièrement modifiable).
- Numérotation séquentielle automatique, avec possibilité de saisie manuelle.
- Mise en forme française des nombres : `79 000,00`.
- **Profil par défaut** réutilisé sur chaque facture.
- **Répertoire clients** (enregistrer / réutiliser).
- **Historique** : ouvrir, dupliquer, supprimer les factures passées.
- **Export PDF A4** propre (sortie principale), avec gestion des **factures sur plusieurs pages** (l'en-tête du tableau se répète, le total / la signature / le pied de page ne sont jamais coupés).
- **Choix de la devise** (MAD, CAD, USD, EUR ou personnalisé) : met à jour automatiquement le libellé en lettres ; tout reste modifiable.
- **Sauvegarde des données** en un clic (onglet « Mon profil » → « Sauvegarder mes données… »).
- **Police embarquée** (Liberation Sans, compatible Arial) : le PDF a un rendu identique sur n'importe quelle machine, sans dépendre des polices installées.
- **Interface bilingue FR / EN** : bouton de bascule en haut à droite (le document facture reste en français).
- **Suivi payé / impayé** : badge et bouton « Marquer payée / impayée » dans l'historique, avec récapitulatif (nombre et montant impayés / payés).
- **Export CSV (comptable)** : export de l'historique des factures au format CSV compatible Excel FR (séparateur `;`, décimale `,`, accents préservés).
- **Tableau de bord** : revenu mensuel (graphique), totaux facturé / encaissé / en attente, et meilleurs clients — filtrables par année et par devise. Graphiques en SVG pur, sans dépendance ni internet.
- **Modèles de facture** : enregistrez un client + lignes + mentions comme modèle nommé, puis créez une nouvelle facture en un clic (idéal pour un client récurrent). Le numéro et la date restent automatiques.
- Multi-lignes dans la désignation ; **`**gras**`** pour mettre un texte en gras ; retours à la ligne pour les détails.

## Désignation : mise en forme
Dans une cellule « Désignation » :
- Retour à la ligne = nouvelle ligne dans la facture.
- Entourez un texte de `**` pour le mettre en gras, ex. `**Jours consultant fonctionnel**`.

## Structure du projet
```
FactureAE/
  package.json          # config + scripts + build electron-builder
  main.js               # processus principal : fenêtre, IPC, export PDF
  preload.js            # pont sécurisé IPC
  store.js              # persistance JSON locale (+ sauvegardes)
  src/
    index.html          # interface (éditeur + aperçu + onglets)
    app.css             # styles de l'interface
    invoice.css         # styles du document A4 (aperçu ET PDF)
    fonts.css           # police embarquée (base64)
    invoice.js          # générateur HTML de la facture
    renderer.js         # logique UI, aperçu live, sauvegarde
    i18n.js             # dictionnaire FR / EN de l'interface
    format.js           # formats FR (nombres, dates, numéro)
    numberToWords.js    # conversion nombre → lettres (français)
  preview-sample.html   # aperçu statique d'exemple
```

## Notes
- Le profil par défaut est pré-rempli avec les informations de la facture d'exemple ; modifiez-les dans l'onglet **Mon profil**.
- Le PDF est généré via le moteur d'impression de Chromium (`printToPDF`), garantissant un A4 fidèle à l'aperçu.
- Le montant en lettres par défaut suit la forme marocaine (« dirhams ») ; pour une autre devise, modifiez simplement le champ.
- Les mentions légales (« Hors champ de la TVA », « Art 89… ») sont **modifiables** : vérifiez leur exactitude avec votre comptable.
