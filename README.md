# Site de mariage — Victor & Agathe

Galerie publique de mariage avec téléchargements gratuits, administration protégée et stockage des photos dans Cloudflare R2.

## Fonctionnalités
- Consultation publique des photos.
- Téléchargement gratuit de chaque photo en qualité d'origine.
- Téléchargement de toutes les photos affichées (les fichiers sont téléchargés individuellement).
- Recherche par nom de fichier.
- Administration protégée par mot de passe pour ajouter des photos.
- Hébergement du site sur Cloudflare Workers et stockage sur R2.

## Déploiement Cloudflare
Prérequis : un compte Cloudflare et Node.js installé.

1. Ouvrir un terminal dans ce dossier.
2. Installer les dépendances : `npm install`
3. Se connecter : `npx wrangler login`
4. Créer le stockage : `npx wrangler r2 bucket create victor-agathe-photos`
5. Définir le mot de passe administrateur : `npx wrangler secret put ADMIN_PASSWORD`
6. Tester localement : `npm run dev`
7. Publier : `npm run deploy`

Cloudflare affichera une adresse publique en `workers.dev`. Partager cette adresse avec les invités.

## Administration
Sur le site publié, cliquer sur le petit engrenage en bas à droite, saisir le mot de passe défini à l'étape 5, sélectionner les photos puis cliquer sur « Mettre en ligne ».

## À savoir
- Tous les téléchargements sont gratuits : aucun paiement ni compte CinetPay n'est nécessaire.
- L'accès à la galerie est public : toute personne ayant le lien peut consulter et télécharger les photos.
- Le bouton de téléchargement global lance les téléchargements individuellement. Selon le navigateur, l'invité peut devoir autoriser plusieurs téléchargements.
- Ne jamais inscrire le mot de passe administrateur dans le code du site.
- Le quota gratuit R2 est limité. Surveiller l'utilisation dans le tableau de bord Cloudflare.
- Conserver une copie de sauvegarde des photos originales sur un disque dur.
