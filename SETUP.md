# Mettre en route les comptes de COUTEAU ZIK

Durée : environ 20 minutes. Tant que ces étapes ne sont pas faites, le site fonctionne quand même, sans comptes : les données restent dans le navigateur de chacun.

Ce que ça active :
- des comptes (connexion par lien envoyé par e-mail, sans mot de passe) ;
- la sauvegarde des données de chaque utilisateur, retrouvées sur tous ses appareils ;
- la génération des fiches artistes et albums par Claude depuis le site, avec un catalogue partagé : une fiche générée une fois sert à tout le monde.

---

## 1. Créer le projet Supabase (gratuit)

1. Crée un compte sur https://supabase.com, puis **New project**.
2. Nom : `couteau-zik`. Choisis un mot de passe de base de données solide et garde-le.
3. **Région : une région européenne** (Paris ou Francfort), c'est plus simple pour le RGPD.
4. Attends la fin de la création (une à deux minutes).

## 2. Créer les tables

1. Menu **SQL Editor** › **New query**.
2. Copie tout le contenu du fichier `supabase/schema.sql` de ce dépôt, colle-le, puis clique sur **Run**.
3. Tu dois voir « Success ». Les tables `user_state`, `catalog_artists`, `catalog_albums` et `gen_log` apparaissent dans **Table Editor**.

## 3. Régler la connexion par e-mail

1. Menu **Authentication** › **URL Configuration**.
2. **Site URL** : `https://mastoto33.github.io/couteau-zik/`
3. **Redirect URLs** : ajoute la même adresse.
4. Point d'attention : le service d'e-mail fourni par Supabase est fait pour les tests. Il n'envoie qu'à un petit volume, et parfois seulement aux membres de ton équipe Supabase. Pour ouvrir le site au public, branche un vrai service d'envoi dans **Authentication** › **Emails** › **SMTP Settings** (Brevo ou Resend ont des offres gratuites).

## 4. Récupérer les clés publiques du site

1. Menu **Project Settings** › **API** (ou **API Keys**).
2. Copie le **Project URL** (du type `https://xxxx.supabase.co`).
3. Copie la clé **anon public** (onglet « Legacy API Keys » si plusieurs onglets apparaissent).
4. Envoie-les à Claude dans la conversation, ou colle-les toi-même dans `config.js`.

Ces deux valeurs sont faites pour être publiques : la sécurité repose sur les règles d'accès créées à l'étape 2. **Ne communique jamais la clé `service_role`.**

## 5. Créer la clé API Anthropic (génération des fiches)

1. Va sur https://console.anthropic.com et connecte-toi.
2. **Billing** : ajoute un petit crédit, par exemple 5 €.
3. **Limits** : fixe une limite de dépense mensuelle. C'est ton filet de sécurité.
4. **API Keys** › **Create Key** : nomme-la `couteau-zik` et copie-la. Elle ne s'affichera qu'une fois.

Coût : quelques centimes par fiche générée. Chaque fiche n'est générée qu'une seule fois puis servie à tous depuis le catalogue, et chaque utilisateur est limité à 30 générations par jour.

## 6. Déployer la fonction serveur

1. Dans Supabase, menu **Edge Functions** › **Deploy a new function** › **Via Editor**.
2. Nom de la fonction : `generate` (exactement).
3. Remplace le code proposé par tout le contenu de `supabase/functions/generate/index.ts`, puis **Deploy**.
4. Menu **Edge Functions** › **Secrets** › ajoute le secret :
   - `ANTHROPIC_API_KEY` = la clé de l'étape 5.
   - Optionnel : `DAILY_LIMIT` (30 par défaut) et `ANTHROPIC_MODEL` (`claude-sonnet-5-5` par défaut).

La clé Anthropic reste sur le serveur : elle n'apparaît jamais dans le site.

## 7. Tester

1. Ouvre https://mastoto33.github.io/couteau-zik/ puis **Réglages** › **Compte**.
2. Entre ton e-mail, ouvre le lien reçu **sur le même appareil**.
3. Tu es connecté : tes données se synchronisent toutes seules (« ☁ Synchronisé » dans Parcours).
4. Ouvre une fiche artiste du catalogue › **Remplir automatiquement** : Wikipédia, MusicBrainz et Claude complètent la fiche.

## 8. Activer les comptes pro et les Sorties

1. Menu **SQL Editor** › **New query** : copie tout le contenu de `supabase/sorties.sql`, colle-le, puis **Run**. Les tables `venues` (pages des lieux), `events` (concerts), `reports` (signalements) et `admins` apparaissent.
2. Crée ton propre compte sur le site si ce n'est pas déjà fait.
3. Deviens administrateur : dans une nouvelle requête, lance cette ligne en remplaçant l'adresse par la tienne :
   `insert into public.admins (user_id) select id from auth.users where email = 'ton@email.fr' on conflict do nothing;`
4. Recharge le site : dans **Sorties** › **Espace pro**, une partie **Administration** liste les demandes de compte pro à valider et les signalements.

Comment ça marche :
- Tout compte est un **compte public**. Un lieu ou un organisateur fait une **demande de compte pro** depuis Sorties › Espace pro.
- Tant que tu ne l'as pas validée, sa page reste invisible et il ne peut rien publier. Une fois validée, il ajoute ses concerts (avec un bouton « Dupliquer » pour les dates récurrentes), qui apparaissent dans l'agenda et sur la carte.
- La carte utilise OpenStreetMap (gratuit, sans clé). L'adresse d'un lieu est placée sur la carte grâce au service Nominatim d'OpenStreetMap.

## Si quelque chose bloque

- **Pas d'e-mail reçu** : regarde les spams, puis l'étape 3 (SMTP).
- **« Connecte-toi pour générer des fiches »** : tu n'es pas connecté sur cet appareil.
- **« La base n’a pas encore les tables des sorties »** : lance `supabase/sorties.sql` (étape 8).
- **« Le service de génération ne répond pas »** : vérifie le secret `ANTHROPIC_API_KEY` et le crédit Anthropic. Les journaux de la fonction se trouvent dans **Edge Functions** › `generate` › **Logs**.
