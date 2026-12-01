# Synchronisation automatique des blocs (Premium)

Un bloc **Événements** peut se remplir tout seul depuis un agenda (lien iCal)
ou depuis HelloAsso. Un bloc **Horaires** peut suivre la fiche Google
(Google Business Profile) : horaires habituels et fermetures exceptionnelles.

Pour le client, tout se fait depuis l'éditeur du bloc : coller un lien, ou
cliquer sur « Connecter ma fiche Google ». Les blocs synchronisés sont relus
toutes les 6 heures (tâche de fond lancée au démarrage du serveur), et le
bouton « Mettre à jour maintenant » force une relecture. Si un service ne
répond pas, la page garde les dernières données.

Un service sans identifiants configurés n'affiche simplement pas son bouton.

## 1. Agenda (iCal) — rien à configurer

Fonctionne avec tout agenda public : Google Agenda (« Adresse publique au
format iCal »), Apple (lien webcal://), Outlook, Infomaniak, Nextcloud,
Bandsintown, Songkick… Les URL sont vérifiées contre les adresses privées
(SSRF), à chaque redirection.

## 2. HelloAsso

1. Sur https://www.helloasso.com, avec le compte de l'association ou de la
   société : *Mon compte › Intégrations et API*, créer un client API.
2. Renseigner dans Dokploy :
   ```
   HELLOASSO_CLIENT_ID=...
   HELLOASSO_CLIENT_SECRET=...
   ```
3. Pour tester sans risque : créer un compte sur le bac à sable
   https://www.helloasso-sandbox.com, y créer un faux événement public, et
   mettre `HELLOASSO_ENV="sandbox"` sur l'environnement de dev.

Le client colle seulement le lien de sa page HelloAsso
(`helloasso.com/associations/<nom>`). Seuls les événements publics sont lus
(privilège « AccessPublicData »), l'association n'a rien à autoriser.

## 3. Google Business Profile

À faire une seule fois pour toute l'application :

1. https://console.cloud.google.com › créer un projet « Liens.app ».
2. *APIs & Services › Library* : activer **My Business Account Management
   API** et **My Business Business Information API**.
3. *OAuth consent screen* : type « External », nom « Liens.app », logo,
   liens vers la politique de confidentialité et les CGU, scope
   `https://www.googleapis.com/auth/business.manage`. Publier l'application
   (« In production »). Google demandera une vérification de l'app
   (scope sensible) : vidéo de démonstration du parcours « Connecter ma
   fiche Google ». En attendant, ajouter des comptes de test.
4. *Credentials › Create credentials › OAuth client ID* (type « Web
   application »), avec comme URI de redirection autorisée :
   - `https://liens.app/api/sync/google/callback`
   - `https://dev-liens.victorprouff.fr/api/sync/google/callback` (dev)
5. **Demander l'accès à l'API Business Profile** : formulaire
   https://developers.google.com/my-business/content/prereqs (« Request
   access to the API »), avec le numéro du projet. Tant que Google n'a pas
   validé, les appels renvoient une erreur de quota (0 requête/minute) : le
   client voit « Google n'autorise pas encore cette connexion ».
6. Renseigner dans Dokploy :
   ```
   GOOGLE_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=...
   ```

Les jetons Google sont stockés chiffrés (AES-256-GCM, clé dérivée
d'`AUTH_SECRET`). Changer `AUTH_SECRET` oblige les clients à reconnecter
leur fiche. L'accès est en lecture seule : Liens.app ne modifie jamais la
fiche Google.

## Tests

`npm test` lance les tests des connecteurs (Node test runner), avec des
réponses d'API simulées d'après la documentation officielle. Ils tournent
aussi dans la CI.
