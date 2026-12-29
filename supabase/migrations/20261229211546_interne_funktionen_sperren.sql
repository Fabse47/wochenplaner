-- Nur für die Datenbank selbst, nicht für die App aufrufbar
revoke execute on function public.items_guard(), public.link_my_items() from public, anon, authenticated;
