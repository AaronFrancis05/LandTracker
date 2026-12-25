create index if not exists survey_responses_track_idx    on public.survey_responses (track);
create index if not exists survey_responses_submitted_idx on public.survey_responses (submitted_at desc);
create index if not exists survey_responses_answers_gin   on public.survey_responses using gin (answers);
create index if not exists survey_answers_q_idx    on public.survey_answers (track, question_id);
create index if not exists survey_answers_resp_idx on public.survey_answers (response_id);
