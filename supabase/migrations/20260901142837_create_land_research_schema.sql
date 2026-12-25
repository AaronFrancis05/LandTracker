create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  track text not null check (track in ('native','surveyor','realtor','official')),
  answers jsonb not null,
  submitted_at timestamptz not null default now(),
  user_agent text,
  ref_code text generated always as (upper(right(id::text, 6))) stored
);

create index if not exists survey_responses_track_idx on public.survey_responses (track);
create index if not exists survey_responses_submitted_at_idx on public.survey_responses (submitted_at desc);
create index if not exists survey_responses_answers_gin_idx on public.survey_responses using gin (answers);

alter table public.survey_responses enable row level security;

create policy "public can insert responses"
  on public.survey_responses for insert
  to anon
  with check (true);

create policy "public can read responses"
  on public.survey_responses for select
  to anon
  using (true);

create or replace view public.metrics_track_totals as
select
  track,
  count(*) as total_responses,
  max(submitted_at) as last_submitted_at
from public.survey_responses
group by track;

create or replace view public.metrics_option_counts as
select track, question_id, option_value, count(*) as option_count
from (
  select r.track, kv.key as question_id, arr.value as option_value
  from public.survey_responses r
  cross join lateral jsonb_each(r.answers) as kv(key, value)
  cross join lateral jsonb_array_elements_text(kv.value) as arr(value)
  where jsonb_typeof(kv.value) = 'array'

  union all

  select r.track, kv.key as question_id, kv.value #>> '{}' as option_value
  from public.survey_responses r
  cross join lateral jsonb_each(r.answers) as kv(key, value)
  where jsonb_typeof(kv.value) = 'string'
) opts
where option_value is not null and option_value <> ''
group by track, question_id, option_value;

create or replace view public.metrics_scale_averages as
select
  track,
  kv.key as question_id,
  round(avg((kv.value #>> '{}')::numeric), 2) as avg_score,
  count(*) as response_count
from public.survey_responses r
cross join lateral jsonb_each(r.answers) as kv(key, value)
where jsonb_typeof(kv.value) = 'number'
group by track, kv.key;

create or replace view public.metrics_daily_submissions as
select
  track,
  date_trunc('day', submitted_at) as day,
  count(*) as responses
from public.survey_responses
group by track, date_trunc('day', submitted_at)
order by day;
