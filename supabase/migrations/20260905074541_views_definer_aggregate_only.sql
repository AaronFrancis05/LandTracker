-- Aggregate-only views intentionally run as SECURITY DEFINER so the public can read
-- COUNTS without any SELECT access to raw response rows or free-text answers.
-- They expose no row-level data, only grouped tallies.
alter view public.metrics_option_counts set (security_invoker = off);
alter view public.metrics_track_totals  set (security_invoker = off);
grant select on public.metrics_option_counts to anon, authenticated;
grant select on public.metrics_track_totals  to anon, authenticated;
