do $$ begin
  create type respondent_track as enum ('native','surveyor','realtor','official');
exception when duplicate_object then null; end $$;

create table if not exists public.survey_responses (
  id            uuid primary key default gen_random_uuid(),
  track         respondent_track not null,
  answers       jsonb not null,
  region        text,
  user_agent    text,
  created_at    timestamptz not null default now()
);

create table if not exists public.survey_answers (
  id            bigint generated always as identity primary key,
  response_id   uuid not null references public.survey_responses(id) on delete cascade,
  track         respondent_track not null,
  question_id   text not null,
  answer_value  text not null,
  created_at    timestamptz not null default now()
);
