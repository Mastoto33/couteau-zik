# COUTEAU ZIK

Le couteau suisse du musicien, dans une seule page web.

- **Studio** : accordeur au micro (guitare 6/7 cordes, basse 4/5 cordes, accordages Drop et perso), clavier (piano, guitare, son doux) avec enregistreur, dictaphone voix avec détection de tonalité, métronome.
- **Théorie** : gammes, modes, positions de la penta, degrés et accords, cercle des quintes, conseil du jour.
- **Map** : 134 styles musicaux en carte généalogique, en arbre et en liste, chacun avec sa présentation.
- **Biblio** : catalogue de 335 artistes pré-remplis et « Ma biblio » perso, fiches façon wiki (albums, accordages, tonalités, matos), songbook avec détection de tonalité et transposition, base du matos.
- **Parcours** : profil de musicien, portrait musical (test en 32 affirmations : 4 familles, 16 portraits, groupes et styles proches), niveaux et XP, badges, objectifs par étapes, journal de pratique, jeux d'oreille, portfolio.

Sans compte, les données restent dans le navigateur. Avec un compte (voir `SETUP.md`), elles sont synchronisées sur tous les appareils, et les fiches générées par Claude alimentent un catalogue commun.

## Structure

- `index.html` : l'application complète.
- `config.js` : clés publiques Supabase (vides = mode sans compte).
- `supabase/schema.sql` : tables et règles d'accès.
- `supabase/functions/generate/index.ts` : fonction serveur de génération des fiches (Claude), avec cache et quota.
- `confidentialite.html` : politique de confidentialité (deux champs à compléter).
- `SETUP.md` : guide de mise en route des comptes.

Sources en ligne utilisées par la version hébergée : Wikipédia (présentations), MusicBrainz (discographies, titres) et Cover Art Archive (pochettes).
