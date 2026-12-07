# ZCENE

Joue. Découvre. Sors. L’app des musiciens et de leur scène, dans une seule page web.

- **Studio** : accordeur au micro (guitare 6/7 cordes, basse 4/5 cordes, accordages Drop et perso), clavier (piano, guitare, son doux) avec enregistreur, dictaphone voix avec détection de tonalité, métronome.
- **Théorie** : gammes, modes, positions de la penta, degrés et accords, cercle des quintes, conseil du jour.
- **Map** : 134 styles musicaux en carte généalogique, en arbre et en liste, chacun avec sa présentation.
- **Biblio** : catalogue de 335 artistes pré-remplis et « Ma biblio » perso, fiches façon wiki (albums, accordages, tonalités, matos), songbook avec détection de tonalité et transposition, base du matos.
- **Sorties** : agenda et carte des concerts (OpenStreetMap) publiés par les comptes pro (salles, bars, festivals, assos, organisateurs), filtres (ce soir, ce week-end, gratuit, près de moi, style), recommandations « Pour toi » selon tes groupes suivis, ton portrait et tes styles, « J’y vais » et ajout au calendrier. Espace pro : demande de compte, page du lieu, agenda avec dates récurrentes ; validation et signalements par un administrateur.
- **Moi** : profil de musicien (instruments, styles, groupes favoris, lien de profil à partager), portrait musical (test en 32 affirmations : 4 familles, 16 portraits, groupes et styles proches), progression (niveau, XP et badges, coach d'entraînement avec exercices au clic, gammes en shred à tempo progressif et jams par style générés dans le navigateur, objectifs par étapes, journal de pratique, jeux d'oreille) et portfolio.

Sans compte, les données restent dans le navigateur. Avec un compte (voir `SETUP.md`), elles sont synchronisées sur tous les appareils, et les fiches générées par Claude alimentent un catalogue commun.

## Structure

- `index.html` : l'application complète.
- `config.js` : clés publiques Supabase (vides = mode sans compte).
- `supabase/schema.sql` : tables et règles d'accès.
- `supabase/sorties.sql` : comptes pro, lieux, concerts et signalements (à lancer après `schema.sql`).
- `supabase/functions/generate/index.ts` : fonction serveur de génération des fiches (Claude), avec cache et quota.
- `confidentialite.html` : politique de confidentialité (deux champs à compléter).
- `SETUP.md` : guide de mise en route des comptes.

Les discographies du catalogue sont collectées chaque jour sur MusicBrainz par une GitHub Action (`tools/disco.mjs` → `disco.json`), comme les logos et photos (`tools/media.mjs` → `media.json`).

Sources en ligne utilisées par la version hébergée : Wikipédia (présentations), MusicBrainz (discographies, titres) et Cover Art Archive (pochettes).
