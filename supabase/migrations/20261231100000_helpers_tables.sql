-- Surveyors, land companies, advocates, family helpers, and buying from abroad.
-- Switched off in app_settings until Aaron turns it on. The rules are enforced here, not on the screens.

alter table public.app_settings add column helpers_enabled boolean not null default false;

-- ---------------------------------------------------------------- people who work with land

create table public.professionals (
    id uuid primary key default gen_random_uuid(),
    -- One account is one professional. What others need for their own records is kept by name in the offers and grants.
    user_id uuid not null unique references auth.users (id) on delete cascade,
    kind text not null check (kind in ('surveyor', 'company', 'advocate')),
    name text not null check (char_length(btrim(name)) between 2 and 80),
    registration_no text not null check (char_length(btrim(registration_no)) between 1 and 60),
    area_name text not null check (char_length(btrim(area_name)) between 2 and 80),
    -- About 1 km squares, only to work out how far away they are.
    latitude numeric(5, 2) check (latitude between -90 and 90),
    longitude numeric(5, 2) check (longitude between -180 and 180),
    works text[] not null default '{}' check (works <@ array['measure', 'corners', 'divide', 'title_help', 'sell', 'visit', 'read_papers', 'agreement', 'attorney']),
    languages text[] not null default '{}' check (cardinality(languages) <= 12),
    by_video boolean not null default false,
    phone text check (char_length(phone) between 7 and 20),
    -- Only when they choose it. Without it the number is shared after both sides agree on a job.
    show_phone boolean not null default false,
    charges_percent numeric(4, 2) check (charges_percent between 0 and 100),
    charges_visit bigint check (charges_visit between 1 and 1000000000),
    status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected', 'stopped')),
    status_reason text check (char_length(status_reason) <= 500),
    reviewed_by uuid references auth.users (id) on delete set null,
    reviewed_at timestamptz,
    submitted_at timestamptz,
    created_at timestamptz not null default now(),
    check ((latitude is null) = (longitude is null))
);
create index professionals_kind_idx on public.professionals (kind) where status = 'approved';
create index professionals_reviewer_idx on public.professionals (reviewed_by);

-- The National ID is not one of these. It goes to the seller-id bucket, which only a reviewer can open.
create table public.professional_papers (
    id uuid primary key default gen_random_uuid(),
    professional_id uuid not null references public.professionals (id) on delete cascade,
    kind text not null check (kind in ('certificate', 'registration', 'authority', 'tax', 'office')),
    -- The year a certificate is for.
    year integer check (year between 2020 and 2100),
    storage_path text not null unique,
    created_at timestamptz not null default now(),
    check ((kind = 'certificate') = (year is not null))
);
create index professional_papers_professional_idx on public.professional_papers (professional_id);

-- What a reviewer saw, and when. The newest answer counts.
create table public.professional_checks (
    id uuid primary key default gen_random_uuid(),
    professional_id uuid not null references public.professionals (id) on delete cascade,
    check_type text not null check (check_type in ('certificate', 'board_list', 'id_match', 'phone_call', 'registration', 'authority', 'tax', 'office_visit')),
    year integer,
    ok boolean not null,
    seen_on date not null default current_date,
    seen_by uuid references auth.users (id) on delete set null,
    created_at timestamptz not null default clock_timestamp(),
    check ((check_type = 'certificate') = (year is not null))
);
create index professional_checks_professional_idx on public.professional_checks (professional_id, check_type, created_at desc);
create index professional_checks_seen_by_idx on public.professional_checks (seen_by);

create table public.professional_reports (
    id uuid primary key default gen_random_uuid(),
    professional_id uuid not null references public.professionals (id) on delete cascade,
    reporter_id uuid references auth.users (id) on delete set null,
    reason text not null check (reason in ('asked_money', 'false_papers', 'did_not_come', 'both_sides', 'other')),
    detail text check (char_length(detail) <= 1000),
    status text not null default 'open' check (status in ('open', 'upheld', 'dismissed')),
    decided_by uuid references auth.users (id) on delete set null,
    decided_at timestamptz,
    created_at timestamptz not null default now()
);
create unique index professional_reports_one_open on public.professional_reports (professional_id, reporter_id) where status = 'open';
create index professional_reports_reporter_idx on public.professional_reports (reporter_id);
create index professional_reports_decided_by_idx on public.professional_reports (decided_by);

-- One helper works for one side in one sale. A sale is the seller's land file.
create table public.helper_sides (
    professional_id uuid not null references public.professionals (id) on delete cascade,
    sale_file_id uuid not null references public.land_files (id) on delete cascade,
    side text not null check (side in ('owner', 'buyer')),
    created_at timestamptz not null default now(),
    primary key (professional_id, sale_file_id)
);
create index helper_sides_sale_idx on public.helper_sides (sale_file_id);

-- ---------------------------------------------------------------- work for a surveyor or an advocate

create table public.helper_requests (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null references public.land_files (id) on delete cascade,
    asker_id uuid not null references auth.users (id) on delete cascade,
    kind text not null check (kind in ('surveyor', 'advocate')),
    work text not null check (work in ('measure', 'corners', 'divide', 'title_help', 'read_papers', 'agreement', 'attorney')),
    wanted text not null default 'any' check (wanted in ('this_week', 'next_week', 'this_month', 'any')),
    from_abroad boolean not null default false,
    status text not null default 'open' check (status in ('open', 'booked', 'done', 'cancelled')),
    asker_phone text check (char_length(asker_phone) between 7 and 20),
    -- What an advocate says at the end. A survey has a plan instead.
    outcome text check (outcome in ('no_problem_seen', 'problem')),
    outcome_note text check (char_length(outcome_note) <= 2000),
    done_at timestamptz,
    created_at timestamptz not null default now()
);
create index helper_requests_file_idx on public.helper_requests (land_file_id);
create index helper_requests_asker_idx on public.helper_requests (asker_id);

create table public.helper_offers (
    id uuid primary key default gen_random_uuid(),
    request_id uuid not null references public.helper_requests (id) on delete cascade,
    professional_id uuid references public.professionals (id) on delete set null,
    -- Kept, so the owner still knows who measured the land when an account is gone.
    name text not null,
    status text not null default 'asked' check (status in ('asked', 'offered', 'declined', 'chosen', 'lost')),
    price_ugx bigint check (price_ugx between 1 and 10000000000),
    includes text[] not null default '{}' check (includes <@ array['measuring', 'corner_stones', 'plan', 'title_help', 'reading', 'writing', 'video_call']),
    visit_at timestamptz,
    answered_at timestamptz,
    created_at timestamptz not null default now(),
    unique (request_id, professional_id),
    check (status not in ('offered', 'chosen') or (price_ugx is not null and visit_at is not null))
);
create index helper_offers_professional_idx on public.helper_offers (professional_id);
create unique index helper_offers_one_chosen on public.helper_offers (request_id) where status = 'chosen';

-- Who must be there on the survey day. What the owner writes, not proof.
create table public.survey_guests (
    id uuid primary key default gen_random_uuid(),
    request_id uuid not null references public.helper_requests (id) on delete cascade,
    kind text not null check (kind in ('neighbour', 'lc1', 'other')),
    name text not null check (char_length(btrim(name)) between 2 and 80),
    state text not null default 'invited' check (state in ('invited', 'coming', 'not_coming')),
    created_at timestamptz not null default now()
);
create index survey_guests_request_idx on public.survey_guests (request_id);

-- A survey shows the size and the edges. It is never proof of who owns the land.
create table public.survey_plans (
    request_id uuid primary key references public.helper_requests (id) on delete cascade,
    surveyor_name text not null,
    size_m2 numeric(14, 2) not null check (size_m2 > 0),
    corners integer not null check (corners between 3 and 60),
    -- In metres, one after the other around the land.
    sides numeric(8, 2)[] not null default '{}' check (cardinality(sides) in (0, corners) and 0 < all (sides)),
    plan_path text not null,
    corner_paths text[] not null,
    neighbours_there integer not null check (neighbours_there between 0 and 60),
    neighbours_total integer not null check (neighbours_total between 0 and 60),
    measured_on date not null default current_date,
    -- "I measured this land myself and I put my name to it."
    declared_at timestamptz not null default now(),
    check (neighbours_there <= neighbours_total),
    check (cardinality(corner_paths) >= corners)
);

alter table public.listings add column survey_request_id uuid references public.helper_requests (id) on delete set null;
create index listings_survey_idx on public.listings (survey_request_id);

-- ---------------------------------------------------------------- what somebody may do for the owner

-- A land company, or somebody from the family. Every permission starts off.
create table public.helper_grants (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null references public.land_files (id) on delete cascade,
    owner_id uuid not null references auth.users (id) on delete cascade,
    side text not null check (side in ('owner', 'buyer')),
    kind text not null check (kind in ('company', 'person')),
    professional_id uuid references public.professionals (id) on delete set null,
    name text not null check (char_length(btrim(name)) between 2 and 80),
    relation text check (char_length(relation) <= 40),
    knows_seller text check (knows_seller in ('yes', 'no', 'not_sure')),
    can_visit boolean not null default false,
    can_message boolean not null default false,
    can_photo boolean not null default false,
    can_change_price boolean not null default false,
    can_video boolean not null default false,
    can_see_price boolean not null default false,
    can_read_messages boolean not null default false,
    status text not null check (status in ('asked', 'active', 'declined', 'stopped')),
    ends_on date not null,
    stopped_at timestamptz,
    created_at timestamptz not null default now(),
    check (kind = 'company' or professional_id is null)
);
create index helper_grants_file_idx on public.helper_grants (land_file_id);
create index helper_grants_owner_idx on public.helper_grants (owner_id);
create index helper_grants_professional_idx on public.helper_grants (professional_id);
create unique index helper_grants_one_company on public.helper_grants (land_file_id, professional_id) where status in ('asked', 'active');

-- Everything a helper did. The owner can read it. Nobody can change it or take a line out.
create table public.helper_log (
    id uuid primary key default gen_random_uuid(),
    grant_id uuid not null references public.helper_grants (id) on delete cascade,
    action text not null check (action in ('chosen', 'accepted', 'declined', 'changed', 'stopped', 'message', 'visit_accepted', 'visit_declined', 'visit_proposed',
        'photo', 'price', 'visit_asked', 'visit_cancelled', 'visit_opened', 'visit_sent')),
    detail jsonb not null default '{}',
    created_at timestamptz not null default clock_timestamp()
);
create index helper_log_grant_idx on public.helper_log (grant_id, created_at);

create function private.keep_helper_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    -- It goes only together with what it belongs to, for example when somebody deletes their account.
    if tg_op = 'DELETE' and not exists (select 1 from public.helper_grants g where g.id = old.grant_id) then return old; end if;
    raise exception 'The log cannot be changed' using errcode = '42501';
end $$;
create trigger keep_helper_log before update or delete on public.helper_log for each row execute function private.keep_helper_log();

-- A message that a company wrote for the seller says so.
alter table public.messages add column grant_id uuid references public.helper_grants (id) on delete set null;
alter table public.messages add column helper_name text;
create index messages_grant_idx on public.messages (grant_id);

-- ---------------------------------------------------------------- visits for a buyer who is far away

-- One task for one person. The link ends, and can be cancelled. Only a hash of it is kept.
create table public.visit_tasks (
    id uuid primary key default gen_random_uuid(),
    grant_id uuid not null references public.helper_grants (id) on delete cascade,
    visit_at timestamptz not null,
    asks text[] not null check (cardinality(asks) > 0 and asks <@ array['corners', 'road', 'lives', 'neighbours', 'lc1']),
    extra text check (char_length(extra) <= 300),
    -- Photos go into this folder. Its name cannot be guessed.
    folder uuid not null unique default gen_random_uuid(),
    token_hash text unique,
    expires_at timestamptz not null,
    cancelled_at timestamptz,
    opened_at timestamptz,
    sent_at timestamptz,
    lives_there text check (lives_there in ('nobody', 'tenant', 'family', 'other', 'not_sure')),
    road text check (road in ('car', 'motorcycle', 'foot', 'none')),
    size_m2 numeric(14, 2) check (size_m2 > 0),
    seller_is text check (seller_is in ('owner', 'relative', 'agent', 'other', 'not_sure')),
    neighbours jsonb not null default '[]' check (jsonb_typeof(neighbours) = 'array' and jsonb_array_length(neighbours) <= 12),
    other_buyer boolean,
    lc1_met boolean,
    lc1_words text check (char_length(lc1_words) <= 500),
    extra_answer text check (char_length(extra_answer) <= 500),
    created_at timestamptz not null default now()
);
create index visit_tasks_grant_idx on public.visit_tasks (grant_id);

create table public.visit_photos (
    id uuid primary key default gen_random_uuid(),
    task_id uuid not null references public.visit_tasks (id) on delete cascade,
    kind text not null check (kind in ('corner', 'road', 'next_door', 'building', 'other')),
    storage_path text not null unique,
    latitude double precision check (latitude between -90 and 90),
    longitude double precision check (longitude between -180 and 180),
    taken_at timestamptz not null default now()
);
create index visit_photos_task_idx on public.visit_photos (task_id, taken_at);

-- ---------------------------------------------------------------- stars

-- Only after real work, and once for each job.
create table public.helper_ratings (
    id uuid primary key default gen_random_uuid(),
    professional_id uuid not null references public.professionals (id) on delete cascade,
    rater_id uuid references auth.users (id) on delete set null,
    request_id uuid unique references public.helper_requests (id) on delete set null,
    grant_id uuid unique references public.helper_grants (id) on delete set null,
    stars integer not null check (stars between 1 and 5),
    on_day text check (on_day in ('yes', 'no', 'not_sure')),
    with_neighbours text check (with_neighbours in ('yes', 'no', 'not_sure')),
    asked_more text check (asked_more in ('yes', 'no', 'not_sure')),
    words text check (char_length(words) <= 400),
    -- Where the land is, for example "Nansana". Never who wrote it.
    area_name text,
    side text check (side in ('owner', 'buyer')),
    created_at timestamptz not null default now()
);
create index helper_ratings_professional_idx on public.helper_ratings (professional_id, created_at desc);
create index helper_ratings_rater_idx on public.helper_ratings (rater_id);

-- ---------------------------------------------------------------- after the money

create table public.purchase_steps (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null references public.land_files (id) on delete cascade,
    step text not null check (step in ('agreement', 'receipt', 'stamp_duty', 'land_office', 'title', 'search')),
    done_on date not null check (done_on <= current_date + 1),
    created_at timestamptz not null default now(),
    unique (land_file_id, step)
);

-- Each time a reviewer opens an ID photo.
create table public.id_openings (
    id bigint generated always as identity primary key,
    storage_path text not null,
    reviewer_id uuid references auth.users (id) on delete set null,
    opened_at timestamptz not null default now()
);
create index id_openings_path_idx on public.id_openings (storage_path, reviewer_id, opened_at desc);
create index id_openings_reviewer_idx on public.id_openings (reviewer_id);

-- Locked from the first moment. Access is given back in helpers_access.
do $$
declare t text;
begin
    foreach t in array array['professionals', 'professional_papers', 'professional_checks', 'professional_reports', 'helper_sides', 'helper_requests', 'helper_offers',
        'survey_guests', 'survey_plans', 'helper_grants', 'helper_log', 'visit_tasks', 'visit_photos', 'helper_ratings', 'purchase_steps', 'id_openings'] loop
        execute format('alter table public.%I enable row level security', t);
        execute format('revoke all on public.%I from anon, authenticated', t);
    end loop;
end $$;
