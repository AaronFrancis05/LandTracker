drop view if exists public.metrics_option_counts;
drop view if exists public.metrics_track_totals;

create view public.metrics_option_counts as
  select track::text as track, question_id, answer_value, count(*)::int as responses
  from public.survey_answers
  group by track, question_id, answer_value;

create view public.metrics_track_totals as
  select track::text as track, count(*)::int as total_responses
  from public.survey_responses
  group by track;

alter table public.survey_responses enable row level security;
alter table public.survey_answers   enable row level security;

drop policy if exists "anon insert responses" on public.survey_responses;
create policy "anon insert responses"
  on public.survey_responses for insert to anon, authenticated
  with check (true);

drop policy if exists "anon insert answers" on public.survey_answers;
create policy "anon insert answers"
  on public.survey_answers for insert to anon, authenticated
  with check (true);

grant select on public.metrics_option_counts to anon, authenticated;
grant select on public.metrics_track_totals  to anon, authenticated;
