-- LandTracker core: land files, checks, documents, people, history, reports, consents.
-- Adds tables only. The research survey tables already in this project are not touched.

create extension if not exists postgis with schema extensions;

-- Helpers live outside the API. Nothing in this schema can be called over HTTP.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- ---------------------------------------------------------------- tables

create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    display_name text check (char_length(display_name) <= 80),
    language text not null default 'en' check (language in ('en', 'lg')),
    role text not null default 'user' check (role in ('user', 'reviewer')),
    created_at timestamptz not null default now()
);
comment on column public.profiles.role is 'Set by hand in the dashboard. Users cannot change it.';

-- Mirrors content/checks. __tests__/content.test.ts keeps the two the same.
create table public.check_rules (
    id text primary key,
    groups text[] not null check (groups <@ array['all', 'title', 'lease', 'kibanja', 'customary']),
    critical boolean not null,
    seller boolean not null,
    version integer not null default 1
);

create table public.land_files (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    title text not null check (char_length(btrim(title)) between 1 and 120),
    tenure text not null default 'unsure'
        check (tenure in ('mailo', 'freehold', 'leasehold', 'customary', 'unsure')),
    interest text not null default 'unsure'
        check (interest in ('title', 'kibanja', 'lease', 'customary', 'unsure')),
    district text check (char_length(district) <= 80),
    county text check (char_length(county) <= 80),
    subcounty text check (char_length(subcounty) <= 80),
    parish text check (char_length(parish) <= 80),
    village text check (char_length(village) <= 80),
    block text check (char_length(block) <= 40),
    plot text check (char_length(plot) <= 40),
    volume text check (char_length(volume) <= 40),
    folio text check (char_length(folio) <= 40),
    size_m2 numeric(14, 2) check (size_m2 > 0),
    latitude double precision check (latitude between -90 and 90),
    longitude double precision check (longitude between -180 and 180),
    location extensions.geography (point, 4326) generated always as (
        case when latitude is not null and longitude is not null
            then extensions.st_setsrid(extensions.st_makepoint(longitude, latitude), 4326)::extensions.geography
        end
    ) stored,
    content_version integer not null default 1,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    archived_at timestamptz,
    check ((latitude is null) = (longitude is null))
);
create index land_files_owner_idx on public.land_files (owner_id);
create index land_files_location_idx on public.land_files using gist (location);

create table public.check_results (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null references public.land_files (id) on delete cascade,
    check_id text not null references public.check_rules (id),
    status text not null default 'todo' check (status in ('todo', 'ok', 'problem', 'not_applicable')),
    note text check (char_length(note) <= 2000),
    reason text check (char_length(reason) <= 500),
    checked_by_name text check (char_length(checked_by_name) <= 80),
    checked_on date,
    rule_version integer not null default 1,
    version integer not null default 1,
    updated_at timestamptz not null default now(),
    unique (land_file_id, check_id),
    constraint not_applicable_needs_reason
        check (status <> 'not_applicable' or char_length(btrim(coalesce(reason, ''))) > 0)
);

create table public.documents (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null references public.land_files (id) on delete cascade,
    check_id text references public.check_rules (id),
    kind text not null check (kind in ('photo', 'pdf', 'search_letter', 'site_photo')),
    storage_path text not null unique,
    sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
    mime_type text not null,
    issued_on date,
    captured_in_app boolean not null default false,
    captured_latitude double precision,
    captured_longitude double precision,
    uploaded_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
    created_at timestamptz not null default now()
);
create index documents_file_idx on public.documents (land_file_id);
create index documents_uploader_idx on public.documents (uploaded_by);

create table public.people (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null references public.land_files (id) on delete cascade,
    name text not null check (char_length(btrim(name)) between 1 and 80),
    relation text not null check (
        relation in ('seller', 'spouse', 'landlord', 'occupant', 'neighbour', 'lc1', 'witness', 'other')
    ),
    phone text check (char_length(phone) <= 30),
    note text check (char_length(note) <= 500),
    created_at timestamptz not null default now()
);
create index people_file_idx on public.people (land_file_id);

create table public.events (
    id bigint generated always as identity primary key,
    land_file_id uuid not null references public.land_files (id) on delete cascade,
    actor_id uuid,
    action text not null,
    detail jsonb not null default '{}',
    created_at timestamptz not null default now()
);
create index events_file_idx on public.events (land_file_id, id desc);
comment on table public.events is 'History. Written by triggers only; users can read their own but never write, edit or delete.';

create table public.reports (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null references public.land_files (id) on delete cascade,
    snapshot jsonb not null,
    token_hash text not null unique,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null,
    revoked_at timestamptz
);
create index reports_file_idx on public.reports (land_file_id);

create table public.consents (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    text_version text not null,
    given_at timestamptz not null default now(),
    withdrawn_at timestamptz
);
create index consents_user_idx on public.consents (user_id);

-- ---------------------------------------------------------------- helpers

create function private.owns_file(p_file uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.land_files f where f.id = p_file and f.owner_id = (select auth.uid()))
$$;

create function private.is_reviewer() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'reviewer')
$$;

-- Skips files that are being deleted, because their history goes with them.
create function private.add_event(p_file uuid, p_action text, p_detail jsonb) returns void
language sql security definer set search_path = '' as $$
    insert into public.events (land_file_id, actor_id, action, detail)
    select p_file, auth.uid(), p_action, p_detail
    where exists (select 1 from public.land_files f where f.id = p_file)
$$;
revoke execute on function private.add_event(uuid, text, jsonb) from public;

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    insert into public.profiles (id) values (new.id) on conflict do nothing;
    return new;
end $$;
create trigger landtracker_create_profile after insert on auth.users
    for each row execute function private.create_profile();

-- Same rule as groupsFor() in lib/checks. supabase/tests/check_matrix.json tests both.
create function private.check_groups(p_tenure text, p_interest text) returns text[]
language sql immutable set search_path = '' as $$
    select case
        when p_interest = 'title' and p_tenure = 'leasehold' then array['all', 'title', 'lease']
        when p_interest in ('title', 'lease', 'kibanja', 'customary') then array['all', p_interest]
        else array['all']
    end
$$;

create function private.is_settled(p_tenure text, p_interest text) returns boolean
language sql immutable set search_path = '' as $$
    select case p_interest
        when 'customary' then p_tenure = 'customary'
        when 'unsure' then false
        else p_tenure in ('mailo', 'freehold', 'leasehold')
    end
$$;

-- ---------------------------------------------------------------- triggers

create function private.before_land_file() returns trigger
language plpgsql set search_path = '' as $$
begin
    new.updated_at := now();
    if tg_op = 'UPDATE' then
        new.owner_id := old.owner_id;
        new.created_at := old.created_at;
    end if;
    return new;
end $$;
create trigger before_land_file before insert or update on public.land_files
    for each row execute function private.before_land_file();

create function private.before_check_result() returns trigger
language plpgsql set search_path = '' as $$
begin
    new.updated_at := now();
    if tg_op = 'INSERT' then
        new.version := 1;
    else
        new.version := old.version + 1;
        new.land_file_id := old.land_file_id;
        new.check_id := old.check_id;
    end if;
    return new;
end $$;
create trigger before_check_result before insert or update on public.check_results
    for each row execute function private.before_check_result();

create function private.log_land_file() returns trigger
language plpgsql security definer set search_path = '' as $$
declare changed jsonb;
begin
    if tg_op = 'INSERT' then
        perform private.add_event(new.id, 'file_created', jsonb_build_object('tenure', new.tenure, 'interest', new.interest));
        return null;
    end if;
    select jsonb_object_agg(n.key, jsonb_build_object('from', o.value, 'to', n.value)) into changed
    from jsonb_each(to_jsonb(new) - 'updated_at' - 'location') n
    join jsonb_each(to_jsonb(old)) o on o.key = n.key and o.value is distinct from n.value;
    if changed is not null then
        perform private.add_event(new.id, 'file_changed', changed);
    end if;
    return null;
end $$;
create trigger log_land_file after insert or update on public.land_files
    for each row execute function private.log_land_file();

create function private.log_check_result() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    perform private.add_event(
        coalesce(new.land_file_id, old.land_file_id),
        case tg_op when 'DELETE' then 'check_removed' else 'check_saved' end,
        jsonb_build_object(
            'check_id', coalesce(new.check_id, old.check_id),
            'from', case when tg_op <> 'INSERT' then
                jsonb_build_object('status', old.status, 'note', old.note, 'reason', old.reason) end,
            'to', case when tg_op <> 'DELETE' then
                jsonb_build_object('status', new.status, 'note', new.note, 'reason', new.reason) end
        )
    );
    return null;
end $$;
create trigger log_check_result after insert or update or delete on public.check_results
    for each row execute function private.log_check_result();

create function private.log_document() returns trigger
language plpgsql security definer set search_path = '' as $$
declare doc public.documents := coalesce(new, old);
begin
    perform private.add_event(
        doc.land_file_id,
        case tg_op when 'INSERT' then 'document_added' when 'UPDATE' then 'document_changed' else 'document_removed' end,
        jsonb_build_object('document_id', doc.id, 'check_id', doc.check_id, 'kind', doc.kind,
                           'sha256', doc.sha256, 'issued_on', doc.issued_on)
    );
    return null;
end $$;
create trigger log_document after insert or update or delete on public.documents
    for each row execute function private.log_document();

-- Records who was added or removed, but not phone numbers.
create function private.log_person() returns trigger
language plpgsql security definer set search_path = '' as $$
declare person public.people := coalesce(new, old);
begin
    perform private.add_event(
        person.land_file_id,
        case tg_op when 'INSERT' then 'person_added' when 'UPDATE' then 'person_changed' else 'person_removed' end,
        jsonb_build_object('person_id', person.id, 'relation', person.relation)
    );
    return null;
end $$;
create trigger log_person after insert or update or delete on public.people
    for each row execute function private.log_person();

-- ---------------------------------------------------------------- API functions

-- Saves a check only if the device had seen the latest version. If not, both answers
-- stay in the history and the app asks the user which one to keep.
create function public.save_check(
    p_land_file_id uuid, p_check_id text, p_status text, p_note text, p_reason text,
    p_checked_by_name text, p_checked_on date, p_rule_version integer, p_base_version integer
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
    current_row public.check_results;
begin
    select * into current_row from public.check_results
    where land_file_id = p_land_file_id and check_id = p_check_id for update;

    if found
        and (current_row.status, coalesce(current_row.note, ''), coalesce(current_row.reason, ''),
             coalesce(current_row.checked_by_name, ''), current_row.checked_on)
            is not distinct from
            (p_status, coalesce(p_note, ''), coalesce(p_reason, ''), coalesce(p_checked_by_name, ''), p_checked_on)
    then
        return jsonb_build_object('conflict', false, 'row', to_jsonb(current_row));
    end if;

    if found and current_row.version <> p_base_version then
        perform private.log_conflict(p_land_file_id, jsonb_build_object(
            'check_id', p_check_id, 'status', p_status, 'note', p_note, 'reason', p_reason,
            'checked_by_name', p_checked_by_name, 'checked_on', p_checked_on));
        return jsonb_build_object('conflict', true, 'row', to_jsonb(current_row));
    end if;

    insert into public.check_results as c
        (land_file_id, check_id, status, note, reason, checked_by_name, checked_on, rule_version)
    values (p_land_file_id, p_check_id, p_status, p_note, p_reason, p_checked_by_name, p_checked_on, p_rule_version)
    on conflict (land_file_id, check_id) do update set
        status = excluded.status, note = excluded.note, reason = excluded.reason,
        checked_by_name = excluded.checked_by_name, checked_on = excluded.checked_on,
        rule_version = excluded.rule_version
    returning c.* into current_row;
    return jsonb_build_object('conflict', false, 'row', to_jsonb(current_row));
end $$;

create function private.log_conflict(p_file uuid, p_attempt jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if private.owns_file(p_file) then
        perform private.add_event(p_file, 'check_conflict', p_attempt);
    end if;
end $$;

-- The server builds the frozen copy, so a report cannot be forged by editing the app.
create function public.create_report(
    p_land_file_id uuid, p_days integer default 7,
    p_include_pin boolean default false, p_include_phones boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    new_token text := encode(extensions.gen_random_bytes(24), 'hex');
    new_report public.reports;
    frozen jsonb;
begin
    if not private.owns_file(p_land_file_id) then
        raise exception 'Land file not found' using errcode = 'P0002';
    end if;
    if p_days is null or p_days not between 1 and 90 then
        raise exception 'A report can last 1 to 90 days' using errcode = '22023';
    end if;

    select jsonb_build_object(
        'file', to_jsonb(f) - 'owner_id' - 'location' - 'archived_at' - 'updated_at'
            - case when p_include_pin then '{}'::text[] else array['latitude', 'longitude'] end,
        'checks', coalesce((
            select jsonb_agg(to_jsonb(c) - 'id' - 'land_file_id' order by c.check_id)
            from public.check_results c where c.land_file_id = f.id), '[]'),
        'documents', coalesce((
            select jsonb_agg(jsonb_build_object('check_id', d.check_id, 'kind', d.kind, 'sha256', d.sha256,
                'issued_on', d.issued_on, 'created_at', d.created_at) order by d.created_at)
            from public.documents d where d.land_file_id = f.id), '[]'),
        'people', coalesce((
            select jsonb_agg(jsonb_build_object('name', p.name, 'relation', p.relation)
                || case when p_include_phones then jsonb_build_object('phone', p.phone) else '{}' end order by p.created_at)
            from public.people p where p.land_file_id = f.id), '[]')
    ) into frozen
    from public.land_files f where f.id = p_land_file_id;

    insert into public.reports (land_file_id, snapshot, token_hash, expires_at)
    values (p_land_file_id, frozen, encode(extensions.digest(new_token, 'sha256'), 'hex'), now() + make_interval(days => p_days))
    returning * into new_report;
    perform private.add_event(p_land_file_id, 'report_shared',
        jsonb_build_object('report_id', new_report.id, 'expires_at', new_report.expires_at));

    return jsonb_build_object('id', new_report.id, 'token', new_token, 'expires_at', new_report.expires_at,
                              'created_at', new_report.created_at, 'snapshot', frozen);
end $$;

create function public.revoke_report(p_report_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare file_id uuid;
begin
    update public.reports r set revoked_at = now()
    where r.id = p_report_id and r.revoked_at is null and private.owns_file(r.land_file_id)
    returning r.land_file_id into file_id;
    if file_id is not null then
        perform private.add_event(file_id, 'report_cancelled', jsonb_build_object('report_id', p_report_id));
    end if;
end $$;

-- Wrong, expired and cancelled links all give the same empty answer.
create function public.get_shared_report(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('snapshot', r.snapshot, 'created_at', r.created_at, 'expires_at', r.expires_at)
    from public.reports r
    where r.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
        and r.revoked_at is null and r.expires_at > now()
$$;

-- ---------------------------------------------------------------- access

alter table public.profiles enable row level security;
alter table public.check_rules enable row level security;
alter table public.land_files enable row level security;
alter table public.check_results enable row level security;
alter table public.documents enable row level security;
alter table public.people enable row level security;
alter table public.events enable row level security;
alter table public.reports enable row level security;
alter table public.consents enable row level security;

revoke all on public.profiles, public.check_rules, public.land_files, public.check_results, public.documents,
    public.people, public.events, public.reports, public.consents from anon, authenticated;

grant select, update (display_name, language) on public.profiles to authenticated;
grant select on public.check_rules to anon, authenticated;
grant select, insert, update, delete on public.land_files to authenticated;
grant select, insert, update, delete on public.check_results to authenticated;
grant select, insert, delete, update (issued_on) on public.documents to authenticated;
grant select, insert, update, delete on public.people to authenticated;
grant select on public.events to authenticated;
grant select (id, land_file_id, snapshot, created_at, expires_at, revoked_at) on public.reports to authenticated;
grant select, insert (user_id, text_version), update (withdrawn_at) on public.consents to authenticated;

create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "edit own profile" on public.profiles for update to authenticated
    using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "rules are public" on public.check_rules for select to anon, authenticated using (true);
create policy "own land files" on public.land_files for all to authenticated
    using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "checks of own files" on public.check_results for all to authenticated
    using (private.owns_file(land_file_id)) with check (private.owns_file(land_file_id));
create policy "people of own files" on public.people for all to authenticated
    using (private.owns_file(land_file_id)) with check (private.owns_file(land_file_id));
create policy "read documents of own files" on public.documents for select to authenticated
    using (private.owns_file(land_file_id));
create policy "add documents to own files" on public.documents for insert to authenticated
    with check (
        private.owns_file(land_file_id) and uploaded_by = (select auth.uid())
        and starts_with(storage_path, (select auth.uid())::text || '/' || land_file_id::text || '/')
    );
create policy "date documents of own files" on public.documents for update to authenticated
    using (private.owns_file(land_file_id)) with check (private.owns_file(land_file_id));
create policy "remove documents of own files" on public.documents for delete to authenticated
    using (private.owns_file(land_file_id));
create policy "history of own files" on public.events for select to authenticated using (private.owns_file(land_file_id));
create policy "reports of own files" on public.reports for select to authenticated using (private.owns_file(land_file_id));
create policy "own consents" on public.consents for select to authenticated using (user_id = (select auth.uid()));
create policy "give consent" on public.consents for insert to authenticated with check (user_id = (select auth.uid()));
create policy "withdraw consent" on public.consents for update to authenticated
    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke execute on function public.save_check(uuid, text, text, text, text, text, date, integer, integer) from public, anon;
revoke execute on function public.create_report(uuid, integer, boolean, boolean) from public, anon;
revoke execute on function public.revoke_report(uuid) from public, anon;
revoke execute on function public.get_shared_report(text) from public;
grant execute on function public.save_check(uuid, text, text, text, text, text, date, integer, integer) to authenticated;
grant execute on function public.create_report(uuid, integer, boolean, boolean) to authenticated;
grant execute on function public.revoke_report(uuid) to authenticated;
grant execute on function public.get_shared_report(text) to anon, authenticated;

-- ---------------------------------------------------------------- file storage

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('land-documents', 'land-documents', false, 15728640,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;

-- Path: <owner id>/<land file id>/<document id>.<extension>
create policy "landtracker read own documents" on storage.objects for select to authenticated
    using (bucket_id = 'land-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "landtracker add own documents" on storage.objects for insert to authenticated
    with check (
        bucket_id = 'land-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
        and exists (select 1 from public.land_files f
                    where f.id::text = (storage.foldername(name))[2] and f.owner_id = (select auth.uid()))
    );
create policy "landtracker remove own documents" on storage.objects for delete to authenticated
    using (bucket_id = 'land-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
