-- Selling in steps, people who must agree, how many people looked, and "Tell me about new land".

-- ---------------------------------------------------------------- what the seller says

alter table public.listings
    add column measured text check (measured in ('plan', 'surveyor', 'not_yet')),
    add column lives_there text check (lives_there in ('nobody', 'tenant', 'family'));

-- Only on a draft, so what the reviewer saw is what buyers see.
create function public.save_listing_answers(p_listing_id uuid, p_measured text default null, p_lives_there text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform private.require_marketplace();
    update public.listings set measured = coalesce(p_measured, measured), lives_there = coalesce(p_lives_there, lives_there)
    where id = p_listing_id and seller_id = auth.uid() and status = 'draft';
    if not found then raise exception 'Only a listing that was not sent yet can be changed' using errcode = '23514'; end if;
end $$;

-- ---------------------------------------------------------------- people who must agree

-- Each person gets a link of their own and answers for themselves. Only a hash of the link is kept, and no phone number.
create table public.must_agree (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    name text not null check (char_length(btrim(name)) between 2 and 80),
    relation text not null check (relation in ('spouse', 'child', 'family', 'co_owner', 'clan', 'other')),
    token_hash text unique,
    asked_at timestamptz,
    expires_at timestamptz,
    answer text check (answer in ('yes', 'no')),
    answered_at timestamptz,
    -- A reviewer still sees who was taken off the list.
    removed_at timestamptz,
    created_at timestamptz not null default now()
);
create index must_agree_listing_idx on public.must_agree (listing_id);

create function private.my_must_agree(p_id uuid) returns public.must_agree
language plpgsql stable security definer set search_path = '' as $$
declare person public.must_agree;
begin
    select m.* into person from public.must_agree m join public.listings l on l.id = m.listing_id
    where m.id = p_id and m.removed_at is null and l.seller_id = auth.uid();
    if not found then raise exception 'Person not found' using errcode = 'P0002'; end if;
    return person;
end $$;

create function private.people_who_agree(p_listing uuid, p_all boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'relation', m.relation, 'asked_at', m.asked_at,
        'answer', m.answer, 'answered_at', m.answered_at, 'removed', m.removed_at is not null) order by m.created_at, m.id), '[]')
    from public.must_agree m where m.listing_id = p_listing and (p_all or m.removed_at is null)
$$;

create function public.listing_people(p_listing_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select private.people_who_agree(l.id, false) from public.listings l where l.id = p_listing_id and l.seller_id = auth.uid()
$$;

create function public.add_must_agree(p_listing_id uuid, p_name text, p_relation text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare person_id uuid;
begin
    perform private.require_marketplace();
    if not exists (select 1 from public.listings where id = p_listing_id and seller_id = auth.uid() and status = 'draft') then
        raise exception 'Only a listing that was not sent yet can be changed' using errcode = '23514';
    end if;
    if (select count(*) from public.must_agree where listing_id = p_listing_id) >= 30 then
        raise exception 'There are too many people on this list' using errcode = '23514';
    end if;
    insert into public.must_agree (listing_id, name, relation) values (p_listing_id, private.hide_phones(btrim(p_name)), p_relation) returning id into person_id;
    return person_id;
end $$;

-- A new link stops the old one. The answer starts again, so nobody answers twice in two ways.
create function public.ask_must_agree(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
    person public.must_agree := private.my_must_agree(p_id);
    new_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
    perform private.require_marketplace();
    if person.answer = 'yes' then raise exception 'This person has already agreed' using errcode = '23514'; end if;
    update public.must_agree set token_hash = encode(extensions.digest(new_token, 'sha256'), 'hex'), asked_at = now(), expires_at = now() + interval '30 days'
    where id = person.id;
    return new_token;
end $$;

-- Somebody who said no cannot be taken off the list by the seller.
create function public.remove_must_agree(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare person public.must_agree := private.my_must_agree(p_id);
begin
    if person.answer = 'no' then raise exception 'This person said no. Talk to them, then send a new link.' using errcode = '23514'; end if;
    if not exists (select 1 from public.listings where id = person.listing_id and status = 'draft') then
        raise exception 'Only a listing that was not sent yet can be changed' using errcode = '23514';
    end if;
    update public.must_agree set removed_at = now(), token_hash = null where id = person.id;
end $$;

create function private.agree_link(p_token text) returns public.must_agree
language sql stable security definer set search_path = '' as $$
    select m.* from public.must_agree m
    where m.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and m.removed_at is null and m.expires_at > now() and private.marketplace_on()
$$;

-- For the person with the link, who needs no account. Wrong, old and cancelled links all give the same empty answer.
create function public.open_agree(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('name', m.name, 'relation', m.relation, 'answer', m.answer, 'area_name', l.area_name, 'size_m2', l.size_m2,
        'seller_name', (select nullif(btrim(p.display_name), '') from public.profiles p where p.id = l.seller_id))
    from private.agree_link(p_token) m join public.listings l on l.id = m.listing_id
$$;

create function public.answer_agree(p_token text, p_answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare person public.must_agree := private.agree_link(p_token);
begin
    if person.id is null then raise exception 'This link does not work any more' using errcode = 'P0002'; end if;
    if p_answer is null or p_answer not in ('yes', 'no') then raise exception 'Answer yes or no' using errcode = '22023'; end if;
    update public.must_agree set answer = p_answer, answered_at = now() where id = person.id;
    -- They may change their mind. A no takes the land out of the search at once.
    if p_answer = 'no' then
        update public.listings set status = 'paused', status_reason = 'person_said_no'
        where id = person.listing_id and status in ('live', 'under_offer', 'in_review');
    end if;
end $$;

-- What is still in the way, as before, and now also the people who must agree.
alter function private.listing_missing(uuid, boolean) rename to listing_missing_checks;
create function private.listing_missing(p_listing uuid, p_final boolean) returns text[]
language sql stable security definer set search_path = '' as $$
    select private.listing_missing_checks(p_listing, p_final)
        || array(select 'person_said_no' where exists (select 1 from public.must_agree m where m.listing_id = p_listing and m.removed_at is null and m.answer = 'no'))
        || array(select 'person_not_answered' where p_final and exists (select 1 from public.must_agree m where m.listing_id = p_listing and m.removed_at is null and m.answer is null))
$$;

-- ---------------------------------------------------------------- how many people looked

-- One row for each person, so opening it twice counts once. Nobody can read who it was, not even the seller.
create table public.listing_views (
    listing_id uuid not null references public.listings (id) on delete cascade,
    viewer_id uuid not null references auth.users (id) on delete cascade,
    seen_at timestamptz not null default now(),
    primary key (listing_id, viewer_id)
);
create index listing_views_viewer_idx on public.listing_views (viewer_id);

create function public.note_view(p_listing_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform private.require_marketplace();
    insert into public.listing_views (listing_id, viewer_id)
    select l.id, auth.uid() from public.listings l where l.id = p_listing_id and private.is_public(l) and l.seller_id <> auth.uid()
    on conflict do nothing;
end $$;

create function public.listing_numbers(p_listing_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'looked', (select count(*) from public.listing_views v where v.listing_id = l.id),
        'asked', (select count(*) from public.enquiries e where e.listing_id = l.id))
    from public.listings l where l.id = p_listing_id and l.seller_id = auth.uid()
$$;

-- ---------------------------------------------------------------- "Tell me about new land"

create table public.land_alerts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    area text not null default '' check (char_length(area) <= 80),
    tenure text check (tenure in ('mailo', 'freehold', 'leasehold', 'customary')),
    purpose text check (purpose in ('home', 'farm', 'business', 'industry')),
    min_price bigint check (min_price > 0),
    max_price bigint check (max_price > 0),
    min_size numeric check (min_size > 0),
    max_size numeric check (max_size > 0),
    seen_at timestamptz not null default now(),
    created_at timestamptz not null default now()
);
create index land_alerts_user_idx on public.land_alerts (user_id);

create function private.limit_alerts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if (select count(*) from public.land_alerts where user_id = new.user_id) >= 10 then
        raise exception 'You can keep 10 at the most. Remove one first.' using errcode = '23514';
    end if;
    return new;
end $$;
create trigger limit_alerts before insert on public.land_alerts for each row execute function private.limit_alerts();

-- How much land was listed since they last looked. The same choices as in search_listings.
create function public.my_alerts() returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'area', a.area, 'tenure', a.tenure, 'purpose', a.purpose,
        'min_price', a.min_price, 'max_price', a.max_price, 'min_size', a.min_size, 'max_size', a.max_size, 'seen_at', a.seen_at,
        'fresh', (select count(*) from public.listings l join public.land_files f on f.id = l.land_file_id
            where private.is_public(l) and l.reviewed_at > a.seen_at and l.seller_id <> a.user_id
                and (btrim(a.area) = '' or strpos(lower(concat_ws(' ', l.area_name, f.district)), lower(btrim(a.area))) > 0)
                and (a.min_price is null or l.price_ugx >= a.min_price) and (a.max_price is null or l.price_ugx <= a.max_price)
                and (a.min_size is null or l.size_m2 >= a.min_size) and (a.max_size is null or l.size_m2 <= a.max_size)
                and (a.tenure is null or f.tenure = a.tenure) and (a.purpose is null or l.purpose = a.purpose))
        ) order by a.created_at desc), '[]')
    from public.land_alerts a where a.user_id = auth.uid()
$$;

-- ---------------------------------------------------------------- what buyers and reviewers see now

-- The old answers stay as they were. More facts are added to them.
alter function public.get_listing(uuid) set schema private;
alter function private.get_listing(uuid) rename to listing_facts;
create function private.more_facts(l public.listings) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('measured', l.measured, 'lives_there', l.lives_there)
$$;
create function public.get_listing(p_listing_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select private.listing_facts(l.id) || private.more_facts(l) from public.listings l where l.id = p_listing_id
$$;

alter function public.review_listing(uuid) set schema private;
alter function private.review_listing(uuid) rename to review_facts;
create function public.review_listing(p_listing_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select private.review_facts(p_listing_id) || private.more_facts(l) || jsonb_build_object('must_agree', private.people_who_agree(l.id, true))
    from public.listings l where l.id = p_listing_id
$$;

-- ---------------------------------------------------------------- access

do $$
declare t text;
begin
    foreach t in array array['must_agree', 'listing_views', 'land_alerts'] loop
        execute format('alter table public.%I enable row level security', t);
        execute format('revoke all on public.%I from anon, authenticated', t);
    end loop;
end $$;
-- must_agree and listing_views have no policy at all: they are only read through the functions above.
grant select, insert (id, area, tenure, purpose, min_price, max_price, min_size, max_size), update (seen_at), delete on public.land_alerts to authenticated;
create policy "own land alerts" on public.land_alerts for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

do $$
declare f regprocedure;
begin
    for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
        'save_listing_answers', 'listing_people', 'add_must_agree', 'ask_must_agree', 'remove_must_agree', 'open_agree', 'answer_agree',
        'note_view', 'listing_numbers', 'my_alerts', 'get_listing', 'review_listing')
    loop
        execute format('revoke execute on function %s from public, anon', f);
        execute format('grant execute on function %s to authenticated', f);
    end loop;
end $$;
grant execute on function public.get_listing(uuid), public.open_agree(text), public.answer_agree(text, text) to anon;
