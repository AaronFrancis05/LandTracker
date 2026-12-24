-- Marketplace: listings, enquiries, messages, visits, reports, deals and commission.
-- Everything is switched off in app_settings until Aaron turns it on.
-- The rules are enforced here, so they hold even when somebody calls the database directly.

create table public.app_settings (
    id boolean primary key default true check (id),
    marketplace_enabled boolean not null default false,
    commission_enabled boolean not null default false,
    growth_enabled boolean not null default false,
    commission_rate numeric(5, 4) not null default 0.02 check (commission_rate between 0 and 0.1)
);
comment on table public.app_settings is 'One row. Changed by hand in the dashboard, only after the legal steps in HANDOVER.md.';
insert into public.app_settings default values;

create table public.organisations (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(btrim(name)) between 2 and 120),
    registration_no text not null check (char_length(btrim(registration_no)) between 2 and 60),
    contact_user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    reviewed_by uuid references auth.users (id) on delete set null,
    reviewed_at timestamptz,
    created_at timestamptz not null default now()
);
create index organisations_contact_idx on public.organisations (contact_user_id);
create index organisations_reviewer_idx on public.organisations (reviewed_by);

-- What a reviewer saw. The document itself stays in the seller-id bucket.
create table public.seller_checks (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users (id) on delete cascade,
    organisation_id uuid references public.organisations (id) on delete cascade,
    check_type text not null check (check_type in ('identity', 'registration', 'contact_authority', 'owns_or_authorised')),
    result text not null check (result in ('ok', 'problem')),
    seen_on date not null default current_date,
    seen_by uuid references auth.users (id) on delete set null,
    check (num_nonnulls(user_id, organisation_id) = 1)
);
create index seller_checks_user_idx on public.seller_checks (user_id);
create index seller_checks_organisation_idx on public.seller_checks (organisation_id);
create index seller_checks_seen_by_idx on public.seller_checks (seen_by);

create table public.listings (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null unique references public.land_files (id) on delete cascade,
    seller_id uuid not null references auth.users (id) on delete cascade,
    organisation_id uuid references public.organisations (id),
    price_ugx bigint not null check (price_ugx between 1 and 10000000000000),
    size_m2 numeric(14, 2) not null check (size_m2 > 0),
    purpose text not null check (purpose in ('home', 'farm', 'business', 'industry')),
    area_name text not null check (char_length(btrim(area_name)) between 2 and 80),
    description text check (char_length(description) <= 1000),
    -- About 1 km squares. Never the real place.
    approx_latitude numeric(5, 2),
    approx_longitude numeric(5, 2),
    status text not null default 'draft'
        check (status in ('draft', 'in_review', 'live', 'paused', 'under_offer', 'sold', 'expired', 'removed')),
    status_reason text check (char_length(status_reason) <= 500),
    agreement_version text,
    -- What the seller agreed to. Null when commission was off, so nothing can be owed later.
    commission_rate numeric(5, 4),
    agreed_at timestamptz,
    submitted_at timestamptz,
    reviewed_by uuid references auth.users (id) on delete set null,
    reviewer_name text,
    reviewed_at timestamptz,
    expires_at timestamptz,
    created_at timestamptz not null default now()
);
create index listings_seller_idx on public.listings (seller_id);
create index listings_organisation_idx on public.listings (organisation_id);
create index listings_reviewer_idx on public.listings (reviewed_by);
create index listings_public_idx on public.listings (reviewed_at desc) where status in ('live', 'under_offer');

create table public.listing_photos (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    -- The photo taken in the app, at the land. The public copy has its hidden location data removed.
    document_id uuid not null references public.documents (id) on delete cascade,
    storage_path text not null unique,
    created_at timestamptz not null default now(),
    unique (listing_id, document_id)
);
create index listing_photos_document_idx on public.listing_photos (document_id);

-- The search letter LandTracker buys itself. The seller's letter is never relied on.
create table public.platform_searches (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    issued_on date not null check (issued_on <= current_date),
    matches boolean not null,
    note text check (char_length(note) <= 500),
    recorded_by uuid references auth.users (id) on delete set null,
    created_at timestamptz not null default now()
);
create index platform_searches_listing_idx on public.platform_searches (listing_id, created_at desc);
create index platform_searches_recorded_by_idx on public.platform_searches (recorded_by);

create table public.plot_requests (
    id bigint generated always as identity primary key,
    listing_id uuid not null references public.listings (id) on delete cascade,
    user_id uuid not null references auth.users (id) on delete cascade,
    created_at timestamptz not null default now()
);
create index plot_requests_listing_idx on public.plot_requests (listing_id);
create index plot_requests_user_idx on public.plot_requests (user_id);

create table public.enquiries (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    buyer_id uuid not null references auth.users (id) on delete cascade,
    status text not null default 'open' check (status in ('open', 'closed')),
    buyer_file_id uuid references public.land_files (id) on delete set null,
    buyer_phone text check (char_length(buyer_phone) <= 30),
    seller_phone text check (char_length(seller_phone) <= 30),
    created_at timestamptz not null default now(),
    unique (listing_id, buyer_id)
);
create index enquiries_buyer_idx on public.enquiries (buyer_id);
create index enquiries_buyer_file_idx on public.enquiries (buyer_file_id);

create table public.messages (
    id uuid primary key default gen_random_uuid(),
    enquiry_id uuid not null references public.enquiries (id) on delete cascade,
    sender_id uuid not null references auth.users (id) on delete cascade,
    body text not null check (char_length(btrim(body)) between 1 and 2000),
    created_at timestamptz not null default now()
);
create index messages_enquiry_idx on public.messages (enquiry_id, created_at);
create index messages_sender_idx on public.messages (sender_id);

create table public.visits (
    id uuid primary key default gen_random_uuid(),
    enquiry_id uuid not null references public.enquiries (id) on delete cascade,
    proposed_by uuid not null references auth.users (id) on delete cascade,
    visit_at timestamptz not null,
    status text not null default 'proposed' check (status in ('proposed', 'accepted', 'declined', 'cancelled')),
    created_at timestamptz not null default now()
);
create index visits_enquiry_idx on public.visits (enquiry_id);
create index visits_proposed_by_idx on public.visits (proposed_by);

create table public.blocks (
    blocker_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    blocked_id uuid not null references auth.users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

create table public.listing_reports (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    reporter_id uuid references auth.users (id) on delete set null,
    reason text not null check (reason in ('not_owner', 'disputed', 'scam', 'already_sold', 'wrong_details', 'other')),
    detail text check (char_length(detail) <= 1000),
    serious boolean generated always as (reason in ('not_owner', 'disputed', 'scam')) stored,
    status text not null default 'open' check (status in ('open', 'upheld', 'dismissed')),
    seller_reply text check (char_length(seller_reply) <= 1000),
    decided_by uuid references auth.users (id) on delete set null,
    decided_at timestamptz,
    created_at timestamptz not null default now()
);
create unique index listing_reports_one_open on public.listing_reports (listing_id, reporter_id) where status = 'open';
create index listing_reports_reporter_idx on public.listing_reports (reporter_id);
create index listing_reports_decided_by_idx on public.listing_reports (decided_by);

create table public.deals (
    id uuid primary key default gen_random_uuid(),
    enquiry_id uuid not null unique references public.enquiries (id) on delete cascade,
    stage text not null default 'talking'
        check (stage in ('talking', 'visiting', 'checking', 'agreed', 'completed', 'cancelled')),
    sale_price_ugx bigint check (sale_price_ugx between 1 and 10000000000000),
    -- Not a foreign key: it is looked up when it matters, so a removed proof stops counting.
    completion_proof_id uuid,
    completed_at timestamptz,
    check (stage <> 'completed' or sale_price_ugx is not null)
);

-- Written only by the settle-deal function, from lib/commission.
create table public.commissions (
    id uuid primary key default gen_random_uuid(),
    -- Kept for audit when an account is deleted. The snapshot holds no names.
    deal_id uuid unique references public.deals (id) on delete set null,
    rate numeric(5, 4) not null,
    amount_ugx bigint not null check (amount_ugx >= 0),
    status text not null default 'not_due'
        check (status in ('not_due', 'due', 'invoiced', 'paid', 'refunded', 'sent_to_fund')),
    reason text not null,
    checks_snapshot jsonb,
    decided_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- helpers

create function private.marketplace_on() returns boolean
language sql stable security definer set search_path = '' as $$
    select marketplace_enabled from public.app_settings
$$;

create function private.require_marketplace() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
    if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
    if not private.marketplace_on() then raise exception 'The marketplace is not open' using errcode = '42501'; end if;
end $$;

create function private.require_reviewer() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
    if not private.is_reviewer() then raise exception 'Only a reviewer can do this' using errcode = '42501'; end if;
end $$;

create function private.is_public(l public.listings) returns boolean
language sql stable security definer set search_path = '' as $$
    select l.status in ('live', 'under_offer') and l.expires_at > now() and private.marketplace_on()
$$;

create function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.blocks x
                   where (x.blocker_id, x.blocked_id) in ((a, b), (b, a)))
$$;

-- Phone numbers stay hidden until both sides have agreed to share them.
create function private.hide_phones(p_text text) returns text
language sql immutable set search_path = '' as $$
    select regexp_replace(p_text, '(\+?256|\m0)[\s.\-()]*[1-9]([\s.\-()]*[0-9]){8}', '[phone number hidden]', 'g')
$$;

-- Another listing for the same plot. Block numbers repeat between counties, so two named counties must match.
create function private.duplicate_listing(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1
        from public.listings mine
        join public.land_files f on f.id = mine.land_file_id
        join public.listings other on other.id <> mine.id
            and ((other.status = 'paused' and other.expires_at is not null) or (other.status in ('live', 'under_offer') and other.expires_at > now()))
        join public.land_files g on g.id = other.land_file_id
        where mine.id = p_listing and (
            (lower(btrim(f.block)) = lower(btrim(g.block)) and lower(btrim(f.plot)) = lower(btrim(g.plot))
                and btrim(f.block) <> '' and btrim(f.plot) <> ''
                and (coalesce(btrim(f.county), '') = '' or coalesce(btrim(g.county), '') = ''
                     or lower(btrim(f.county)) = lower(btrim(g.county))))
            or extensions.st_dwithin(f.location, g.location, 10)
        )
    )
$$;

-- Everything still in the way. An empty list means the listing may go live.
-- p_final adds what only a reviewer can supply.
create function private.listing_missing(p_listing uuid, p_final boolean) returns text[]
language sql stable security definer set search_path = '' as $$
    with l as (select * from public.listings where id = p_listing),
    f as (select lf.* from public.land_files lf join l on l.land_file_id = lf.id),
    rules as (
        select r.* from public.check_rules r, f where r.groups && private.check_groups(f.tenure, f.interest)
    ),
    answers as (
        select r.id, r.critical, r.seller, c.status,
            exists (select 1 from public.documents d, f where d.land_file_id = f.id and d.check_id = r.id) as has_proof
        from rules r left join f on true
        left join public.check_results c on c.land_file_id = f.id and c.check_id = r.id
    )
    select coalesce(array_agg(code order by code), '{}') from (
        select 'type' as code from f where not private.is_settled(f.tenure, f.interest)
        union all select 'place' from f where f.latitude is null
        union all select 'problem:' || id from answers where critical and status = 'problem'
        union all select 'check:' || id from answers
            where seller and id <> 'seller_identity'
                and not coalesce(status = 'not_applicable' or (status = 'ok' and has_proof), false)
                and coalesce(status, 'todo') <> 'problem'
        union all select 'photos' where not exists (
            select 1 from public.listing_photos p join public.documents d on d.id = p.document_id
            where p.listing_id = p_listing and d.captured_in_app)
        union all select 'identity' from l where not exists (
            select 1 from storage.objects o
            where o.bucket_id = 'seller-id' and starts_with(o.name, l.seller_id::text || '/'))
            and not exists (select 1 from public.seller_checks s
                            where s.user_id = l.seller_id and s.check_type = 'identity' and s.result = 'ok')
        union all select 'agreement' from l where p_final and l.agreed_at is null
        union all select 'duplicate' where p_final and private.duplicate_listing(p_listing)
        union all select 'identity_not_seen' from l where p_final and coalesce((
            select s.result from public.seller_checks s where s.user_id = l.seller_id and s.check_type = 'identity'
            order by s.seen_on desc, s.id desc limit 1), 'problem') <> 'ok'
        union all select 'organisation' from l where p_final and l.organisation_id is not null and not (
            exists (select 1 from public.organisations o where o.id = l.organisation_id and o.status = 'approved')
            and 3 = (select count(distinct s.check_type) from public.seller_checks s
                     where s.organisation_id = l.organisation_id and s.result = 'ok'
                        and s.check_type in ('registration', 'contact_authority', 'owns_or_authorised')))
        union all select 'platform_search' from l
            where p_final and exists (select 1 from rules where id = 'registry_search')
                and not coalesce((select s.matches from public.platform_searches s
                                  where s.listing_id = p_listing order by s.created_at desc limit 1), false)
        union all select 'open_report' where p_final and exists (
            select 1 from public.listing_reports r where r.listing_id = p_listing and r.serious and r.status = 'open')
    ) reasons
$$;

-- ---------------------------------------------------------------- rules that always hold

create function private.guard_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
    pin public.land_files;
    missing text[];
begin
    select * into pin from public.land_files where id = new.land_file_id;
    new.seller_id := pin.owner_id;
    new.approx_latitude := round(pin.latitude::numeric, 2);
    new.approx_longitude := round(pin.longitude::numeric, 2);
    if tg_op = 'INSERT' then
        if new.status <> 'draft' then
            raise exception 'A listing starts as a draft' using errcode = '23514';
        end if;
        return new;
    end if;
    new.land_file_id := old.land_file_id;

    if new.status in ('live', 'under_offer') and old.status not in ('live', 'under_offer') then
        -- One at a time, so two listings for one plot cannot both pass.
        perform pg_advisory_xact_lock(hashtext('landtracker publish'));
        if not private.marketplace_on() then
            raise exception 'The marketplace is not open' using errcode = '42501';
        end if;
        if new.reviewed_by is null or new.reviewed_by = new.seller_id or not exists (
            select 1 from public.profiles p
            where p.id = new.reviewed_by and p.role = 'reviewer' and btrim(coalesce(p.display_name, '')) <> ''
        ) then
            raise exception 'A named reviewer must approve this listing' using errcode = '23514';
        end if;
        missing := private.listing_missing(new.id, true);
        if cardinality(missing) > 0 then
            raise exception 'Not ready to publish: %', array_to_string(missing, ', ') using errcode = '23514';
        end if;
    end if;
    return new;
end $$;
create trigger guard_listing before insert or update on public.listings
    for each row execute function private.guard_listing();

create function private.pause_listings(p_file uuid, p_reason text) returns void
language sql security definer set search_path = '' as $$
    update public.listings set status = 'paused', status_reason = p_reason
    where land_file_id = p_file and status in ('live', 'under_offer', 'in_review')
$$;

-- A new problem, or proof that is taken away, pauses the listing in the same moment.
create function private.recheck_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
    file_id uuid := coalesce(new.land_file_id, old.land_file_id);
    listing public.listings;
    missing text[];
begin
    select * into listing from public.listings where land_file_id = file_id and status in ('live', 'under_offer', 'in_review');
    if found then
        missing := private.listing_missing(listing.id, false);
        if exists (select 1 from unnest(missing) m where starts_with(m, 'problem:')) then
            perform private.pause_listings(file_id, 'problem');
        elsif cardinality(missing) > 0 then
            perform private.pause_listings(file_id, 'checks_changed');
        end if;
    end if;
    return null;
end $$;
create trigger recheck_listing after insert or update or delete on public.check_results
    for each row execute function private.recheck_listing();
create trigger recheck_listing after update or delete on public.documents
    for each row execute function private.recheck_listing();

-- Changing which land it is needs a new review.
create function private.recheck_land() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if (new.tenure, new.interest, new.county, new.block, new.plot, new.volume, new.folio, new.latitude, new.longitude, new.size_m2)
        is distinct from
       (old.tenure, old.interest, old.county, old.block, old.plot, old.volume, old.folio, old.latitude, old.longitude, old.size_m2)
    then
        perform private.pause_listings(new.id, 'land_changed');
    end if;
    return null;
end $$;
create trigger recheck_land after update on public.land_files for each row execute function private.recheck_land();

create function private.pause_on_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    -- A person whose earlier report was dismissed cannot pause the same listing again by themselves.
    if new.serious and new.status = 'open' and not exists (
        select 1 from public.listing_reports r
        where r.listing_id = new.listing_id and r.reporter_id = new.reporter_id and r.status = 'dismissed'
    ) then
        update public.listings set status = 'paused', status_reason = 'report'
        where id = new.listing_id and status in ('live', 'under_offer', 'in_review');
    end if;
    return null;
end $$;
create trigger pause_on_report after insert on public.listing_reports
    for each row execute function private.pause_on_report();

-- With commission off, nothing can become due or be invoiced, whoever asks.
create function private.guard_commission() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if new.status in ('due', 'invoiced', 'paid', 'sent_to_fund')
        and not (select commission_enabled from public.app_settings) then
        raise exception 'Commission is switched off' using errcode = '42501';
    end if;
    if new.status = 'due' and new.checks_snapshot is null then
        raise exception 'A frozen copy of the checks is needed' using errcode = '23514';
    end if;
    return new;
end $$;
create trigger guard_commission before insert or update on public.commissions
    for each row execute function private.guard_commission();

-- ---------------------------------------------------------------- sellers

create function public.save_listing(
    p_land_file_id uuid, p_price_ugx bigint, p_size_m2 numeric, p_purpose text, p_area_name text,
    p_description text default null, p_organisation_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    listing_id uuid;
    old_status text;
begin
    perform private.require_marketplace();
    if not private.owns_file(p_land_file_id) then raise exception 'Land file not found' using errcode = 'P0002'; end if;
    if p_organisation_id is not null and not exists (
        select 1 from public.organisations o where o.id = p_organisation_id and o.contact_user_id = auth.uid()
    ) then raise exception 'Organisation not found' using errcode = 'P0002'; end if;
    select id, status into listing_id, old_status from public.listings where land_file_id = p_land_file_id for update;
    if old_status in ('removed', 'sold') then raise exception 'This listing is closed' using errcode = '23514'; end if;

    insert into public.listings as l (land_file_id, seller_id, organisation_id, price_ugx, size_m2, purpose, area_name, description)
    values (p_land_file_id, auth.uid(), p_organisation_id, p_price_ugx, p_size_m2, p_purpose,
            private.hide_phones(btrim(p_area_name)), private.hide_phones(nullif(btrim(p_description), '')))
    -- Any change goes back to the start, so what the reviewer saw is what buyers see.
    on conflict (land_file_id) do update set
        organisation_id = excluded.organisation_id, price_ugx = excluded.price_ugx, size_m2 = excluded.size_m2,
        purpose = excluded.purpose, area_name = excluded.area_name, description = excluded.description,
        status = 'draft', status_reason = null, reviewed_by = null, reviewer_name = null, reviewed_at = null, expires_at = null,
        agreement_version = null, agreed_at = null, commission_rate = null
    returning l.id into listing_id;
    return listing_id;
end $$;

create function public.listing_todo(p_listing_id uuid) returns text[]
language plpgsql stable security definer set search_path = '' as $$
begin
    if not exists (select 1 from public.listings where id = p_listing_id and seller_id = auth.uid()) then
        raise exception 'Listing not found' using errcode = 'P0002';
    end if;
    return private.listing_missing(p_listing_id, false);
end $$;

create function public.submit_listing(p_listing_id uuid, p_agreement_version text) returns void
language plpgsql security definer set search_path = '' as $$
declare missing text[];
begin
    perform private.require_marketplace();
    if btrim(coalesce(p_agreement_version, '')) = '' then raise exception 'Agree to the terms first' using errcode = '23514'; end if;
    missing := public.listing_todo(p_listing_id);
    if cardinality(missing) > 0 then
        raise exception 'Not ready: %', array_to_string(missing, ', ') using errcode = '23514';
    end if;
    update public.listings
    set status = 'in_review', status_reason = null, submitted_at = now(), agreement_version = p_agreement_version, agreed_at = now(),
        commission_rate = (select case when a.commission_enabled then a.commission_rate end from public.app_settings a)
    where id = p_listing_id and status in ('draft', 'paused', 'expired')
        and not exists (select 1 from public.listing_reports r where r.listing_id = p_listing_id and r.serious and r.status = 'open');
    if not found then raise exception 'This listing cannot be sent for review now' using errcode = '23514'; end if;
end $$;

-- What the seller may do alone: take it down, make it available again, or confirm it for another 60 days.
create function public.change_listing(p_listing_id uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform private.require_marketplace();
    update public.listings set
        status = case p_action when 'withdraw' then 'draft' else 'live' end,
        expires_at = case p_action when 'renew' then now() + interval '60 days' else expires_at end
    where id = p_listing_id and seller_id = auth.uid() and case p_action
        when 'withdraw' then status in ('in_review', 'live', 'under_offer', 'paused') and status_reason is distinct from 'report'
        when 'available' then status = 'under_offer'
        when 'renew' then status = 'live' and expires_at < now() + interval '14 days' and expires_at > now() - interval '30 days'
            and cardinality(private.listing_missing(id, true)) = 0
        else false end;
    if not found then raise exception 'This cannot be done now' using errcode = '23514'; end if;
end $$;

create function public.reply_to_report(p_report_id uuid, p_reply text) returns void
language plpgsql security definer set search_path = '' as $$
begin
    update public.listing_reports r set seller_reply = btrim(p_reply)
    from public.listings l
    where r.id = p_report_id and r.status = 'open' and l.id = r.listing_id and l.seller_id = auth.uid();
    if not found then raise exception 'Report not found' using errcode = 'P0002'; end if;
end $$;

-- Tells the seller why, but not who reported.
create function public.my_listing_reports(p_listing_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason, 'detail', r.detail, 'status', r.status,
        'seller_reply', r.seller_reply, 'created_at', r.created_at) order by r.created_at desc), '[]')
    from public.listing_reports r join public.listings l on l.id = r.listing_id
    where l.id = p_listing_id and l.seller_id = auth.uid()
$$;

-- ---------------------------------------------------------------- the public

create function private.listing_card(l public.listings) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'id', l.id, 'area_name', l.area_name, 'price_ugx', l.price_ugx, 'size_m2', l.size_m2, 'purpose', l.purpose,
        'tenure', f.tenure, 'interest', f.interest, 'status', l.status,
        'approx_latitude', l.approx_latitude, 'approx_longitude', l.approx_longitude, 'reviewed_at', l.reviewed_at,
        'photo', (select p.storage_path from public.listing_photos p where p.listing_id = l.id order by p.created_at, p.id limit 1))
    from public.land_files f where f.id = l.land_file_id
$$;

-- Newest first for everyone. There is no way to pay for a better place.
create function public.search_listings(
    p_area text default null, p_min_price bigint default null, p_max_price bigint default null,
    p_min_size numeric default null, p_max_size numeric default null,
    p_tenure text default null, p_purpose text default null, p_offset integer default 0
) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(private.listing_card(x.l) order by (x.l).reviewed_at desc, (x.l).id), '[]') from (
        select l from public.listings l join public.land_files f on f.id = l.land_file_id
        where private.is_public(l)
            and (coalesce(btrim(p_area), '') = '' or strpos(lower(concat_ws(' ', l.area_name, f.district)), lower(btrim(p_area))) > 0)
            and (p_min_price is null or l.price_ugx >= p_min_price) and (p_max_price is null or l.price_ugx <= p_max_price)
            and (p_min_size is null or l.size_m2 >= p_min_size) and (p_max_size is null or l.size_m2 <= p_max_size)
            and (p_tenure is null or f.tenure = p_tenure) and (p_purpose is null or l.purpose = p_purpose)
        order by l.reviewed_at desc, l.id
        offset greatest(coalesce(p_offset, 0), 0) limit 20
    ) x
$$;

-- Facts only: what was checked, by whom and when, and what is still unchecked.
create function public.get_listing(p_listing_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select private.listing_card(l) || jsonb_build_object(
        'description', l.description, 'reviewer_name', l.reviewer_name, 'expires_at', l.expires_at,
        'is_mine', l.seller_id is not distinct from auth.uid(),
        'seller_kind', case when l.organisation_id is null then 'person' else 'organisation' end,
        'organisation_name', (select o.name from public.organisations o where o.id = l.organisation_id),
        'photos', coalesce((select jsonb_agg(p.storage_path order by p.created_at, p.id) from public.listing_photos p where p.listing_id = l.id), '[]'),
        'identity_seen_on', (select max(s.seen_on) from public.seller_checks s
                             where s.user_id = l.seller_id and s.check_type = 'identity' and s.result = 'ok'),
        'platform_search_on', (select s.issued_on from public.platform_searches s
                               where s.listing_id = l.id and s.matches order by s.created_at desc limit 1),
        'checks', coalesce((
            select jsonb_agg(jsonb_build_object('check_id', r.id, 'status', coalesce(c.status, 'todo'), 'checked_on', c.checked_on,
                'has_proof', exists (select 1 from public.documents d where d.land_file_id = f.id and d.check_id = r.id)) order by r.id)
            from public.check_rules r left join public.check_results c on c.land_file_id = f.id and c.check_id = r.id
            where r.groups && private.check_groups(f.tenure, f.interest)), '[]'),
        'commission_rate', l.commission_rate)
    from public.listings l join public.land_files f on f.id = l.land_file_id
    where l.id = p_listing_id and (private.is_public(l) or l.seller_id = auth.uid())
$$;

create function public.report_listing(p_listing_id uuid, p_reason text, p_detail text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform private.require_marketplace();
    if not exists (select 1 from public.listings l where l.id = p_listing_id and l.status <> 'draft') then
        raise exception 'Listing not found' using errcode = 'P0002';
    end if;
    insert into public.listing_reports (listing_id, reporter_id, reason, detail)
    values (p_listing_id, auth.uid(), p_reason, nullif(btrim(p_detail), ''))
    on conflict do nothing;
end $$;

-- ---------------------------------------------------------------- buyers and sellers talking

create function private.my_enquiry(p_enquiry uuid) returns table (enquiry public.enquiries, listing public.listings, other_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
    return query
        select e, l, case when auth.uid() = e.buyer_id then l.seller_id else e.buyer_id end
        from public.enquiries e join public.listings l on l.id = e.listing_id
        where e.id = p_enquiry and auth.uid() in (e.buyer_id, l.seller_id);
    if not found then raise exception 'Enquiry not found' using errcode = 'P0002'; end if;
end $$;

create function private.is_party(p_enquiry uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.enquiries e join public.listings l on l.id = e.listing_id
                   where e.id = p_enquiry and (select auth.uid()) in (e.buyer_id, l.seller_id))
$$;

create function private.visit_accepted(p_enquiry uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.visits v where v.enquiry_id = p_enquiry and v.status = 'accepted')
$$;

create function private.move_deal(p_enquiry uuid, p_stage text) returns void
language sql security definer set search_path = '' as $$
    update public.deals set stage = p_stage
    where enquiry_id = p_enquiry
        and array_position(array['talking', 'visiting', 'checking', 'agreed'], stage)
          < array_position(array['talking', 'visiting', 'checking', 'agreed'], p_stage)
$$;

create function public.start_enquiry(p_listing_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    listing public.listings;
    enquiry_id uuid;
begin
    perform private.require_marketplace();
    select * into listing from public.listings l where l.id = p_listing_id and private.is_public(l);
    if not found or listing.seller_id = auth.uid() or private.is_blocked(listing.seller_id, auth.uid()) then
        raise exception 'Listing not found' using errcode = 'P0002';
    end if;
    insert into public.enquiries (listing_id, buyer_id) values (p_listing_id, auth.uid())
    on conflict (listing_id, buyer_id) do update set status = 'open' returning id into enquiry_id;
    insert into public.deals (enquiry_id) values (enquiry_id) on conflict do nothing;
    return enquiry_id;
end $$;

create function public.send_message(p_enquiry_id uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    mine record;
    text_to_save text := btrim(p_body);
    saved public.messages;
begin
    perform private.require_marketplace();
    select * into mine from private.my_enquiry(p_enquiry_id);
    if private.is_blocked(auth.uid(), mine.other_id) then
        raise exception 'You cannot message this person' using errcode = '42501';
    end if;
    if (mine.enquiry).buyer_phone is null or (mine.enquiry).seller_phone is null then
        text_to_save := private.hide_phones(text_to_save);
    end if;
    insert into public.messages (enquiry_id, sender_id, body) values (p_enquiry_id, auth.uid(), text_to_save) returning * into saved;
    return to_jsonb(saved);
end $$;

create function public.share_phone(p_enquiry_id uuid, p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
declare mine record;
begin
    perform private.require_marketplace();
    select * into mine from private.my_enquiry(p_enquiry_id);
    update public.enquiries set
        buyer_phone = case when auth.uid() = buyer_id then nullif(btrim(p_phone), '') else buyer_phone end,
        seller_phone = case when auth.uid() <> buyer_id then nullif(btrim(p_phone), '') else seller_phone end
    where id = p_enquiry_id;
end $$;

create function public.propose_visit(p_enquiry_id uuid, p_visit_at timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    mine record;
    visit_id uuid;
begin
    perform private.require_marketplace();
    select * into mine from private.my_enquiry(p_enquiry_id);
    if private.is_blocked(auth.uid(), mine.other_id) then raise exception 'You cannot contact this person' using errcode = '42501'; end if;
    if p_visit_at <= now() then raise exception 'Choose a time in the future' using errcode = '22023'; end if;
    update public.visits set status = 'cancelled' where enquiry_id = p_enquiry_id and status = 'proposed';
    insert into public.visits (enquiry_id, proposed_by, visit_at) values (p_enquiry_id, auth.uid(), p_visit_at) returning id into visit_id;
    return visit_id;
end $$;

create function public.answer_visit(p_visit_id uuid, p_answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare
    visit public.visits;
    allowed boolean;
begin
    perform private.require_marketplace();
    if p_answer not in ('accepted', 'declined', 'cancelled') then raise exception 'Unknown answer' using errcode = '22023'; end if;
    select * into visit from public.visits where id = p_visit_id and private.is_party(enquiry_id) for update;
    -- You cannot accept your own proposal, so the exact place is never shown without the seller's agreement.
    allowed := case p_answer
        when 'cancelled' then visit.status in ('proposed', 'accepted')
        else visit.status = 'proposed' and visit.proposed_by <> auth.uid() end;
    if allowed is not true then raise exception 'This visit cannot be changed' using errcode = '23514'; end if;
    update public.visits set status = p_answer where id = p_visit_id;
    if p_answer = 'accepted' then perform private.move_deal(visit.enquiry_id, 'visiting'); end if;
end $$;

-- Block and plot numbers go to signed-in people who ask, and each request is recorded.
create function public.request_plot_numbers(p_listing_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare numbers jsonb;
begin
    perform private.require_marketplace();
    select jsonb_build_object('county', f.county, 'block', f.block, 'plot', f.plot, 'volume', f.volume, 'folio', f.folio) into numbers
    from public.listings l join public.land_files f on f.id = l.land_file_id where l.id = p_listing_id and private.is_public(l);
    if numbers is null then raise exception 'Listing not found' using errcode = 'P0002'; end if;
    insert into public.plot_requests (listing_id, user_id) values (p_listing_id, auth.uid());
    return numbers;
end $$;

create function public.my_enquiries() returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'listing_id', l.id, 'area_name', l.area_name, 'i_am', case when e.buyer_id = auth.uid() then 'buyer' else 'seller' end,
        'stage', d.stage, 'last_message', m.body, 'last_at', coalesce(m.created_at, e.created_at)) order by coalesce(m.created_at, e.created_at) desc), '[]')
    from public.enquiries e
    join public.listings l on l.id = e.listing_id
    left join public.deals d on d.enquiry_id = e.id
    left join lateral (select x.body, x.created_at from public.messages x where x.enquiry_id = e.id order by x.created_at desc limit 1) m on true
    where auth.uid() in (e.buyer_id, l.seller_id) and private.marketplace_on()
$$;

create function public.get_enquiry(p_enquiry_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    mine record;
    land public.land_files;
    accepted boolean := private.visit_accepted(p_enquiry_id);
    is_buyer boolean;
    phones_shared boolean;
begin
    perform private.require_marketplace();
    select * into mine from private.my_enquiry(p_enquiry_id);
    select * into land from public.land_files where id = (mine.listing).land_file_id;
    is_buyer := (mine.enquiry).buyer_id = auth.uid();
    phones_shared := (mine.enquiry).buyer_phone is not null and (mine.enquiry).seller_phone is not null;
    return jsonb_build_object(
        'id', p_enquiry_id, 'listing_id', (mine.listing).id, 'area_name', (mine.listing).area_name,
        'listing_status', (mine.listing).status, 'price_ugx', (mine.listing).price_ugx,
        'i_am', case when is_buyer then 'buyer' else 'seller' end,
        'blocked', private.is_blocked(auth.uid(), mine.other_id),
        'blocked_by_me', exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = mine.other_id),
        'my_phone', case when is_buyer then (mine.enquiry).buyer_phone else (mine.enquiry).seller_phone end,
        'other_phone', case when phones_shared then case when is_buyer then (mine.enquiry).seller_phone else (mine.enquiry).buyer_phone end end,
        'place', case when accepted or not is_buyer then jsonb_build_object('latitude', land.latitude, 'longitude', land.longitude) end,
        'buyer_file_id', case when is_buyer then (mine.enquiry).buyer_file_id end,
        'stage', (select d.stage from public.deals d where d.enquiry_id = p_enquiry_id));
end $$;

-- The buyer's own land file. Every check starts at "not checked yet".
create function public.make_buyer_file(p_enquiry_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    mine record;
    land public.land_files;
    accepted boolean := private.visit_accepted(p_enquiry_id);
    file_id uuid;
begin
    perform private.require_marketplace();
    select * into mine from private.my_enquiry(p_enquiry_id);
    if (mine.enquiry).buyer_id <> auth.uid() then raise exception 'Only the buyer can do this' using errcode = '42501'; end if;
    if (mine.enquiry).buyer_file_id is not null then return (mine.enquiry).buyer_file_id; end if;
    select * into land from public.land_files where id = (mine.listing).land_file_id;
    insert into public.land_files (owner_id, title, tenure, interest, district, county, block, plot, volume, folio, size_m2, latitude, longitude)
    values (auth.uid(), (mine.listing).area_name, land.tenure, land.interest, land.district, land.county, land.block, land.plot,
            land.volume, land.folio, (mine.listing).size_m2,
            case when accepted then land.latitude end, case when accepted then land.longitude end)
    returning id into file_id;
    insert into public.plot_requests (listing_id, user_id) values ((mine.listing).id, auth.uid());
    update public.enquiries set buyer_file_id = file_id where id = p_enquiry_id;
    perform private.move_deal(p_enquiry_id, 'checking');
    return file_id;
end $$;

-- What the seller has shown, for the buyer's file. It is only ever labelled "From the seller".
create function public.seller_proof(p_land_file_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('check_id', c.check_id, 'status', c.status, 'checked_on', c.checked_on,
        'has_proof', exists (select 1 from public.documents d where d.land_file_id = l.land_file_id and d.check_id = c.check_id),
        'documents', case when private.visit_accepted(e.id) then coalesce((
            select jsonb_agg(jsonb_build_object('path', d.storage_path, 'mime_type', d.mime_type, 'issued_on', d.issued_on) order by d.created_at)
            from public.documents d where d.land_file_id = l.land_file_id and d.check_id = c.check_id and c.check_id <> 'seller_identity'), '[]')
            else '[]' end) order by c.check_id), '[]')
    from public.enquiries e
    join public.listings l on l.id = e.listing_id
    join public.check_results c on c.land_file_id = l.land_file_id
    where e.buyer_file_id = p_land_file_id and e.buyer_id = auth.uid() and private.marketplace_on()
$$;

-- The seller agrees with one buyer. Other people then see "Under offer".
create function public.agree_deal(p_enquiry_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare mine record;
begin
    perform private.require_marketplace();
    select * into mine from private.my_enquiry(p_enquiry_id);
    update public.listings set status = 'under_offer'
    where id = (mine.listing).id and seller_id = auth.uid() and status = 'live' and expires_at > now();
    if not found then raise exception 'This cannot be done now' using errcode = '23514'; end if;
    perform private.move_deal(p_enquiry_id, 'agreed');
end $$;

-- The seller says the sale is finished. Payment happened outside the app.
create function public.complete_deal(p_enquiry_id uuid, p_sale_price_ugx bigint, p_proof_document_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    mine record;
    deal_id uuid;
begin
    perform private.require_marketplace();
    select * into mine from private.my_enquiry(p_enquiry_id);
    if (mine.listing).seller_id <> auth.uid() then raise exception 'Only the seller can do this' using errcode = '42501'; end if;
    if p_proof_document_id is not null and not exists (
        select 1 from public.documents d where d.id = p_proof_document_id and d.land_file_id = (mine.listing).land_file_id
    ) then raise exception 'Proof not found' using errcode = 'P0002'; end if;
    update public.deals set stage = 'completed', sale_price_ugx = p_sale_price_ugx, completion_proof_id = p_proof_document_id, completed_at = now()
    where enquiry_id = p_enquiry_id and stage not in ('completed', 'cancelled') returning id into deal_id;
    if deal_id is null then raise exception 'This sale is already closed' using errcode = '23514'; end if;
    update public.listings set status = 'sold' where id = (mine.listing).id;
    return deal_id;
end $$;

-- ---------------------------------------------------------------- reviewers. Never the price or the commission.

create function public.review_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
    perform private.require_reviewer();
    return coalesce((
        select jsonb_agg(jsonb_build_object('id', l.id, 'area_name', l.area_name, 'status', l.status, 'status_reason', l.status_reason,
            'submitted_at', l.submitted_at, 'missing', private.listing_missing(l.id, true),
            'open_reports', (select count(*) from public.listing_reports r where r.listing_id = l.id and r.status = 'open')) order by l.submitted_at)
        from public.listings l
        where l.status = 'in_review' or exists (select 1 from public.listing_reports r where r.listing_id = l.id and r.status = 'open')), '[]');
end $$;

create function public.review_listing(p_listing_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
    perform private.require_reviewer();
    select jsonb_build_object(
        'id', l.id, 'status', l.status, 'status_reason', l.status_reason, 'area_name', l.area_name, 'purpose', l.purpose,
        'size_m2', l.size_m2, 'description', l.description, 'seller_id', l.seller_id, 'missing', private.listing_missing(l.id, true),
        'file', to_jsonb(f) - 'owner_id' - 'location',
        'checks', coalesce((select jsonb_agg(to_jsonb(c) - 'id' - 'land_file_id' order by c.check_id) from public.check_results c where c.land_file_id = f.id), '[]'),
        'documents', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'check_id', d.check_id, 'kind', d.kind, 'path', d.storage_path,
            'mime_type', d.mime_type, 'issued_on', d.issued_on, 'captured_in_app', d.captured_in_app,
            'metres_from_pin', case when d.captured_latitude is not null then round(extensions.st_distance(f.location,
                extensions.st_setsrid(extensions.st_makepoint(d.captured_longitude, d.captured_latitude), 4326)::extensions.geography)) end) order by d.created_at)
            from public.documents d where d.land_file_id = f.id), '[]'),
        'people', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'relation', p.relation) order by p.created_at) from public.people p where p.land_file_id = f.id), '[]'),
        'organisation', (select to_jsonb(o) - 'reviewed_by' from public.organisations o where o.id = l.organisation_id),
        'photos', coalesce((select jsonb_agg(p.storage_path order by p.created_at, p.id) from public.listing_photos p where p.listing_id = l.id), '[]'),
        'seller_checks', coalesce((select jsonb_agg(jsonb_build_object('check_type', s.check_type, 'result', s.result, 'seen_on', s.seen_on) order by s.seen_on)
            from public.seller_checks s where s.user_id = l.seller_id or s.organisation_id = l.organisation_id), '[]'),
        'id_files', coalesce((select jsonb_agg(o.name order by o.created_at) from storage.objects o
            where o.bucket_id = 'seller-id' and starts_with(o.name, l.seller_id::text || '/')), '[]'),
        'searches', coalesce((select jsonb_agg(jsonb_build_object('issued_on', s.issued_on, 'matches', s.matches, 'note', s.note) order by s.created_at desc)
            from public.platform_searches s where s.listing_id = l.id), '[]'),
        'reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason, 'detail', r.detail, 'serious', r.serious,
            'status', r.status, 'seller_reply', r.seller_reply, 'created_at', r.created_at) order by r.created_at desc)
            from public.listing_reports r where r.listing_id = l.id), '[]'))
    into result from public.listings l join public.land_files f on f.id = l.land_file_id
    where l.id = p_listing_id and l.status <> 'draft';
    if result is null then raise exception 'Listing not found' using errcode = 'P0002'; end if;
    return result;
end $$;

create function private.require_other_listing(p_listing uuid) returns public.listings
language plpgsql stable security definer set search_path = '' as $$
declare listing public.listings;
begin
    perform private.require_reviewer();
    select * into listing from public.listings where id = p_listing and seller_id <> auth.uid() and status <> 'draft';
    if not found then raise exception 'Listing not found' using errcode = 'P0002'; end if;
    return listing;
end $$;

create function public.record_seller_check(p_listing_id uuid, p_check_type text, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare listing public.listings := private.require_other_listing(p_listing_id);
begin
    insert into public.seller_checks (user_id, organisation_id, check_type, result, seen_by)
    values (case when p_check_type = 'identity' then listing.seller_id end,
            case when p_check_type <> 'identity' then listing.organisation_id end,
            p_check_type, case when p_ok then 'ok' else 'problem' end, auth.uid());
    if p_check_type <> 'identity' then
        update public.organisations o set reviewed_by = auth.uid(), reviewed_at = now(), status = case
            when not p_ok then 'rejected'
            when 3 = (select count(distinct s.check_type) from public.seller_checks s where s.organisation_id = o.id and s.result = 'ok') then 'approved'
            else o.status end
        where o.id = listing.organisation_id;
    end if;
    if not p_ok then
        update public.listings set status = 'paused', status_reason = 'seller_check'
        where seller_id = listing.seller_id and status in ('live', 'under_offer', 'in_review')
            and (p_check_type = 'identity' or organisation_id = listing.organisation_id);
    end if;
end $$;

create function public.record_platform_search(p_listing_id uuid, p_issued_on date, p_matches boolean, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare listing public.listings := private.require_other_listing(p_listing_id);
begin
    insert into public.platform_searches (listing_id, issued_on, matches, note, recorded_by)
    values (listing.id, p_issued_on, p_matches, nullif(btrim(p_note), ''), auth.uid());
    if not p_matches then
        update public.listings set status = 'paused', status_reason = 'search_differs' where id = listing.id and status in ('live', 'under_offer', 'in_review');
    end if;
end $$;

create function public.decide_listing(p_listing_id uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare listing public.listings := private.require_other_listing(p_listing_id);
begin
    if not p_approve and btrim(coalesce(p_reason, '')) = '' then raise exception 'Give the seller a reason' using errcode = '23514'; end if;
    update public.listings set
        status = case when p_approve then 'live' else 'draft' end,
        status_reason = case when p_approve then null else btrim(p_reason) end,
        reviewed_by = auth.uid(), reviewed_at = now(), expires_at = case when p_approve then now() + interval '60 days' end,
        reviewer_name = (select p.display_name from public.profiles p where p.id = auth.uid())
    where id = listing.id and status = 'in_review';
    if not found then raise exception 'This listing is not waiting for review' using errcode = '23514'; end if;
end $$;

create function public.decide_report(p_report_id uuid, p_uphold boolean, p_message text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
    report public.listing_reports;
    listing public.listings;
begin
    select * into report from public.listing_reports where id = p_report_id and status = 'open' for update;
    if not found then
        perform private.require_reviewer();
        raise exception 'Report not found' using errcode = 'P0002';
    end if;
    listing := private.require_other_listing(report.listing_id);
    update public.listing_reports set status = case when p_uphold then 'upheld' else 'dismissed' end, decided_by = auth.uid(), decided_at = now()
    where id = p_report_id;
    if p_uphold and report.serious then
        update public.listings set status = 'removed', status_reason = coalesce(nullif(btrim(p_message), ''), report.reason) where id = listing.id and status <> 'sold';
    elsif not p_uphold and listing.status = 'paused' and listing.status_reason = 'report'
        and cardinality(private.listing_missing(listing.id, true)) = 0 then
        update public.listings set status = 'live', status_reason = null, reviewed_by = auth.uid(),
            reviewer_name = (select p.display_name from public.profiles p where p.id = auth.uid())
        where id = listing.id and reviewed_at is not null;
    end if;
end $$;

-- ---------------------------------------------------------------- access

do $$
declare t text;
begin
    foreach t in array array['app_settings', 'organisations', 'seller_checks', 'listings', 'listing_photos', 'platform_searches',
        'plot_requests', 'enquiries', 'messages', 'visits', 'blocks', 'listing_reports', 'deals', 'commissions'] loop
        execute format('alter table public.%I enable row level security', t);
        execute format('revoke all on public.%I from anon, authenticated', t);
    end loop;
end $$;

grant select on public.app_settings to anon, authenticated;
create policy "settings are public" on public.app_settings for select to anon, authenticated using (true);

grant select, insert (id, name, registration_no, contact_user_id), delete on public.organisations to authenticated;
create policy "own organisations" on public.organisations for select to authenticated using (contact_user_id = (select auth.uid()));
create policy "add own organisation" on public.organisations for insert to authenticated with check (contact_user_id = (select auth.uid()));
create policy "remove own organisation" on public.organisations for delete to authenticated using (contact_user_id = (select auth.uid()));

grant select (id, user_id, organisation_id, check_type, result, seen_on) on public.seller_checks to authenticated;
create policy "own seller checks" on public.seller_checks for select to authenticated
    using (user_id = (select auth.uid()) or organisation_id in (select o.id from public.organisations o where o.contact_user_id = (select auth.uid())));

grant select on public.listings to authenticated;
create policy "own listings" on public.listings for select to authenticated using (seller_id = (select auth.uid()));

grant select, insert, delete on public.listing_photos to authenticated;
create policy "photos of own listings" on public.listing_photos for select to authenticated
    using (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid())));
create policy "add photos to own draft" on public.listing_photos for insert to authenticated with check (
    storage_path = listing_id::text || '/' || id::text || '.jpg'
    and exists (select 1 from public.listings l join public.documents d on d.land_file_id = l.land_file_id
                where l.id = listing_id and l.seller_id = (select auth.uid()) and l.status = 'draft'
                    and d.id = document_id and d.kind = 'site_photo' and d.captured_in_app));
create policy "remove photos from own draft" on public.listing_photos for delete to authenticated
    using (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid()) and l.status = 'draft'));

grant select on public.plot_requests to authenticated;
create policy "own plot requests" on public.plot_requests for select to authenticated using (user_id = (select auth.uid()));

grant select on public.messages to authenticated;
create policy "messages of own enquiries" on public.messages for select to authenticated using (private.is_party(enquiry_id));
grant select on public.visits to authenticated;
create policy "visits of own enquiries" on public.visits for select to authenticated using (private.is_party(enquiry_id));

create function public.set_block(p_enquiry_id uuid, p_block boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare mine record;
begin
    select * into mine from private.my_enquiry(p_enquiry_id);
    if p_block then
        insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), mine.other_id) on conflict do nothing;
    else
        delete from public.blocks where blocker_id = auth.uid() and blocked_id = mine.other_id;
    end if;
end $$;

-- Signed-in people only, except looking at listings.
do $$
declare f regprocedure;
begin
    for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
        'save_listing', 'listing_todo', 'submit_listing', 'change_listing', 'reply_to_report', 'my_listing_reports', 'search_listings',
        'get_listing', 'report_listing', 'start_enquiry', 'send_message', 'share_phone', 'propose_visit', 'answer_visit', 'request_plot_numbers',
        'my_enquiries', 'get_enquiry', 'make_buyer_file', 'seller_proof', 'agree_deal', 'complete_deal', 'review_queue', 'review_listing',
        'record_seller_check', 'record_platform_search', 'decide_listing', 'decide_report', 'set_block')
    loop
        execute format('revoke execute on function %s from public, anon', f);
        execute format('grant execute on function %s to authenticated', f);
    end loop;
end $$;
grant execute on function public.search_listings(text, bigint, bigint, numeric, numeric, text, text, integer) to anon;
grant execute on function public.get_listing(uuid) to anon;

-- ---------------------------------------------------------------- file storage

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
    ('seller-id', 'seller-id', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']),
    ('listing-photos', 'listing-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- listing-photos uses <listing id>/<photo id>.jpg, so a public address never names the seller's account.
-- Not even the seller can open the ID again. Only a reviewer.
create policy "landtracker add own seller id" on storage.objects for insert to authenticated
    with check (bucket_id = 'seller-id' and (storage.foldername(name))[1] = (select auth.uid())::text and private.marketplace_on());
create policy "landtracker reviewer reads seller id" on storage.objects for select to authenticated
    using (bucket_id = 'seller-id' and private.is_reviewer());

create function private.can_see_listing_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.listing_photos p join public.listings l on l.id = p.listing_id
                   where p.storage_path = p_path and (private.is_public(l) or l.seller_id = auth.uid() or private.is_reviewer()))
$$;
create function private.is_own_draft_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.listings l
                   where l.seller_id = auth.uid() and l.status = 'draft' and private.marketplace_on()
                       and starts_with(p_path, l.id::text || '/'))
$$;
create policy "landtracker see listing photos" on storage.objects for select to anon, authenticated
    using (bucket_id = 'listing-photos' and private.can_see_listing_photo(name));
create policy "landtracker add listing photos" on storage.objects for insert to authenticated
    with check (bucket_id = 'listing-photos' and private.is_own_draft_photo(name));
create policy "landtracker remove listing photos" on storage.objects for delete to authenticated
    using (bucket_id = 'listing-photos' and private.is_own_draft_photo(name));

-- What the reviewer saw cannot be swapped afterwards.
create function private.is_under_review(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.documents d join public.listings l on l.land_file_id = d.land_file_id
                   where d.storage_path = p_path and l.status in ('in_review', 'live', 'under_offer'))
$$;
create policy "landtracker keep reviewed documents" on storage.objects as restrictive for delete to authenticated
    using (bucket_id <> 'land-documents' or not private.is_under_review(name));

-- Seller papers: a reviewer while the listing is being handled, and a buyer after the seller accepts a visit.
create function private.can_see_document(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from public.documents d join public.listings l on l.land_file_id = d.land_file_id
        where d.storage_path = p_path and (
            (private.is_reviewer() and l.status in ('in_review', 'live', 'under_offer', 'paused'))
            or (private.marketplace_on() and d.check_id is not null and d.check_id <> 'seller_identity' and exists (
                select 1 from public.enquiries e where e.listing_id = l.id and e.buyer_id = auth.uid()
                    and e.buyer_file_id is not null and private.visit_accepted(e.id)))))
$$;
create policy "landtracker read shared documents" on storage.objects for select to authenticated
    using (bucket_id = 'land-documents' and private.can_see_document(name));

-- ---------------------------------------------------------------- facts for lib/commission (server only)

create function private.file_result(p_file uuid) returns text
language sql stable security definer set search_path = '' as $$
    select case
        when bool_or(r.critical and c.status = 'problem') then 'stop'
        when not private.is_settled(f.tenure, f.interest)
            or bool_or(r.critical and coalesce(c.status, 'todo') = 'todo') then 'not_ready'
        else 'complete' end
    from public.land_files f
    join public.check_rules r on r.groups && private.check_groups(f.tenure, f.interest)
    left join public.check_results c on c.land_file_id = f.id and c.check_id = r.id
    where f.id = p_file group by f.id
$$;

create function public.deal_facts(p_enquiry_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'deal_id', d.id, 'buyer_id', e.buyer_id, 'seller_id', l.seller_id,
        'enabled', (select a.commission_enabled from public.app_settings a),
        'rate', l.commission_rate, 'stage', d.stage, 'sale_price_ugx', d.sale_price_ugx,
        'has_completion_proof', exists (select 1 from public.documents x where x.id = d.completion_proof_id and x.land_file_id = l.land_file_id),
        'listing_reviewed', l.reviewed_by is not null and l.agreed_at is not null,
        'open_serious_report', exists (select 1 from public.listing_reports r where r.listing_id = l.id and r.serious and r.status = 'open'),
        'seller_had_no_right', exists (select 1 from public.listing_reports r where r.listing_id = l.id and r.reason = 'not_owner' and r.status = 'upheld'),
        'buyer_result', coalesce(private.file_result(e.buyer_file_id), 'not_ready'),
        'checks', coalesce((select jsonb_agg(jsonb_build_object('check_id', c.check_id, 'status', c.status, 'checked_on', c.checked_on,
            'rule_version', c.rule_version) order by c.check_id) from public.check_results c where c.land_file_id = e.buyer_file_id), '[]'),
        'current_status', (select c.status from public.commissions c where c.deal_id = d.id))
    from public.deals d join public.enquiries e on e.id = d.enquiry_id join public.listings l on l.id = e.listing_id
    where e.id = p_enquiry_id
$$;
revoke execute on function public.deal_facts(uuid) from public, anon, authenticated;
