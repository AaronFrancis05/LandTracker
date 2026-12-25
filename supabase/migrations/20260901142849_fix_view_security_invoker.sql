alter view public.metrics_track_totals set (security_invoker = on);
alter view public.metrics_option_counts set (security_invoker = on);
alter view public.metrics_scale_averages set (security_invoker = on);
alter view public.metrics_daily_submissions set (security_invoker = on);

grant select on public.metrics_track_totals to anon;
grant select on public.metrics_option_counts to anon;
grant select on public.metrics_scale_averages to anon;
grant select on public.metrics_daily_submissions to anon;
