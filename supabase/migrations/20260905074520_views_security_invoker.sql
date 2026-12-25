alter view public.metrics_option_counts set (security_invoker = on);
alter view public.metrics_track_totals  set (security_invoker = on);

-- Ensure anon/authenticated can still read the aggregate views under invoker semantics.
grant select on public.metrics_option_counts to anon, authenticated;
grant select on public.metrics_track_totals  to anon, authenticated;
