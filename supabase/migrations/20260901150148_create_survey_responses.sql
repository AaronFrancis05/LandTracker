-- Survey responses for the Uganda land research study.
-- One row per completed questionnaire. Answers stored as JSONB keyed by question id.
create table if not exists public.survey_responses (
  id           uuid primary key default gen_random_uuid(),
  track        text not null check (track in ('native','surveyor','realtor','official')),
  answers      jsonb not null,
  submitted_at timestamptz not null default now(),
  -- lightweight metadata, no PII
  user_agent   text,
  created_at   timestamptz not null default now()
);

create index if not exists survey_responses_track_idx on public.survey_responses (track);
create index if not exists survey_responses_submitted_idx on public.survey_responses (submitted_at desc);

comment on table public.survey_responses is 'Anonymous survey submissions for the Uganda land research platform. No PII collected.';
