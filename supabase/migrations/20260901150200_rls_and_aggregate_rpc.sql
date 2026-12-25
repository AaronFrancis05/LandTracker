-- Lock down the table: public may INSERT only, never SELECT individual rows.
alter table public.survey_responses enable row level security;

drop policy if exists "public can insert responses" on public.survey_responses;
create policy "public can insert responses"
  on public.survey_responses
  for insert
  to anon, authenticated
  with check (
    track in ('native','surveyor','realtor','official')
    and answers is not null
    and length(answers::text) < 20000   -- basic size guard
  );

-- No select/update/delete policies => anon cannot read raw rows.

-- Aggregated results exposed through a SECURITY DEFINER function so the
-- dashboard can show pooled counts without ever returning individual rows.
create or replace function public.get_survey_aggregates()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(track, payload), '{}'::jsonb)
  from (
    select
      track,
      jsonb_build_object(
        'count', count(*),
        'answers', (
          select jsonb_object_agg(qid, vals)
          from (
            select
              a.key as qid,
              jsonb_agg(a.value) as vals
            from public.survey_responses r2
            cross join lateral jsonb_each(r2.answers) a
            where r2.track = t.track
            group by a.key
          ) per_q
        )
      ) as payload
    from public.survey_responses t
    group by track
  ) grouped;
$$;

-- Allow the public roles to call the aggregate function.
grant execute on function public.get_survey_aggregates() to anon, authenticated;

-- Simple total counter as well.
create or replace function public.get_response_total()
returns bigint
language sql
security definer
set search_path = public
as $$
  select count(*) from public.survey_responses;
$$;
grant execute on function public.get_response_total() to anon, authenticated;
