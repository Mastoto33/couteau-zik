# ZCENE

Joue. Découvre. Sors. L’app des musiciens et de leur scène, dans une seule page web.

L'app est organisée en cinq onglets, dans le même ordre pour tous :

- **Accueil** : court et adapté au profil (séance du jour, reprendre, raccourcis à personnaliser, groupe à découvrir ; concerts et portrait pour les non-musiciens).
- **Joue** : *Outils* (accordeur au micro pour guitare 6/7 cordes et basse 4/5 cordes, accordages Drop et perso, métronome, cordes, clavier avec enregistreur, dictaphone avec détection de tonalité), *Apprendre* (gammes, modes, positions de la penta, degrés et accords, cercle des quintes, conseil du jour), *S'entraîner* (coach avec exercices au clic, gammes en shred à tempo progressif et jams par style, exercices, jeux d'oreille), *Morceaux* (songbook avec détection de tonalité et transposition).
- **Découvre** : *Groupes* (catalogue de plus de 500 artistes et favoris, fiches façon wiki), *Styles* (134 styles en carte généalogique, en arbre et en liste), *Pays* (scènes metal du monde), *Matos*, *Portrait* (test en 32 affirmations : 4 familles, 16 portraits, groupes et styles proches).
- **Sors** : agenda et carte des concerts (OpenStreetMap) publiés par les comptes pro, filtres (ce soir, ce week-end, gratuit, près de moi, style), recommandations « Pour toi », « J’y vais » et ajout au calendrier.
- **Moi** : *Profil* (instruments, styles, groupes favoris, lien à partager), *Progression* (niveau, XP et badges, objectifs, journal de pratique), *Portfolio*, *Espace pro* (demande de compte, page du lieu, agenda avec dates récurrentes ; validation et signalements par un administrateur).

Chaque écran a son adresse (`#joue/outils`, `#decouvre/pays`, `#moi/pro`…) ; les anciennes (`#studio`, `#morceaux`, `#map`…) mènent au bon onglet.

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
