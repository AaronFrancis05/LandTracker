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

-- The newest answer counts.
create function private.seller_check_ok(p_user uuid, p_organisation uuid, p_type text) returns boolean
language sql stable security definer set search_path = '' as $$
    select coalesce((select s.result = 'ok' from public.seller_checks s
        where s.check_type = p_type and (s.user_id = p_user or s.organisation_id = p_organisation)
        order by s.created_at desc limit 1), false)
$$;
create function private.organisation_ok(p_organisation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select private.seller_check_ok(null, p_organisation, 'registration')
        and private.seller_check_ok(null, p_organisation, 'contact_authority')
        and private.seller_check_ok(null, p_organisation, 'owns_or_authorised')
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
            and not private.seller_check_ok(l.seller_id, null, 'identity')
        union all select 'agreement' from l where p_final and l.agreed_at is null
        union all select 'duplicate' where p_final and private.duplicate_listing(p_listing)
        union all select 'identity_not_seen' from l where p_final and not private.seller_check_ok(l.seller_id, null, 'identity')
        union all select 'organisation' from l where p_final and l.organisation_id is not null and not private.organisation_ok(l.organisation_id)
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
