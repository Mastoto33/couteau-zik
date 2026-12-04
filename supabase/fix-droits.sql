-- COUTEAU ZIK — correctif « Échec de synchro » : donne au site le droit d'utiliser les tables.
-- Les règles de sécurité (RLS) restent actives : chacun ne voit que ses propres données.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.user_state to authenticated;
grant select on public.catalog_artists, public.catalog_albums to anon, authenticated;
