-- ---------------------------------------------------------------- helpers

create function private.helpers_on() returns boolean
language sql stable security definer set search_path = '' as $$
    select helpers_enabled and marketplace_enabled from public.app_settings
$$;

create function private.require_helpers() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
    if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
    if not private.helpers_on() then raise exception 'This part is not open yet' using errcode = '42501'; end if;
end $$;

-- Certificates are for one calendar year in Uganda.
create function private.this_year() returns integer
language sql stable set search_path = '' as $$
    select extract(year from now() at time zone 'Africa/Kampala')::integer
$$;
create function private.today() returns date
language sql stable set search_path = '' as $$
    select (now() at time zone 'Africa/Kampala')::date
$$;

-- When a reviewer saw it, or null when it was not seen, or when the newest answer is no.
create function private.pro_seen(p_professional uuid, p_type text, p_year integer default null) returns date
language sql stable security definer set search_path = '' as $$
    select case when c.ok then c.seen_on end from public.professional_checks c
    where c.professional_id = p_professional and c.check_type = p_type and c.year is not distinct from p_year
    order by c.created_at desc limit 1
$$;

-- Everything still in the way. p_final adds what only a reviewer can supply.
create function private.pro_missing(p_professional uuid, p_final boolean) returns text[]
language sql stable security definer set search_path = '' as $$
    with p as (select * from public.professionals where id = p_professional)
    select coalesce(array_agg(code order by code), '{}') from (
        select 'paper:certificate' as code from p where kind <> 'company' and not exists (
            select 1 from public.professional_papers x where x.professional_id = p.id and x.kind = 'certificate' and x.year = private.this_year())
        union all select 'paper:' || needed from p, unnest(array['registration', 'authority']) needed where kind = 'company' and not exists (
            select 1 from public.professional_papers x where x.professional_id = p.id and x.kind = needed)
        union all select 'paper:id' from p where not exists (
            select 1 from storage.objects o where o.bucket_id = 'seller-id' and starts_with(o.name, p.user_id::text || '/'))
        union all select 'check:certificate' from p where p_final and kind <> 'company' and private.pro_seen(p.id, 'certificate', private.this_year()) is null
        union all select 'check:board_list' from p where p_final and kind <> 'company' and private.pro_seen(p.id, 'board_list') is null
        union all select 'check:' || needed from p, unnest(array['registration', 'authority']) needed where p_final and kind = 'company' and private.pro_seen(p.id, needed) is null
        union all select 'check:' || needed from p, unnest(array['id_match', 'phone_call']) needed where p_final and private.pro_seen(p.id, needed) is null
    ) reasons
$$;

-- A person at Ttaka looked at them, and the certificate for this year was seen. On 1 January everyone waits for the new one.
create function private.pro_shows(p public.professionals) returns boolean
language sql stable security definer set search_path = '' as $$
    select p.status = 'approved' and private.helpers_on() and case p.kind
        when 'company' then private.pro_seen(p.id, 'registration') is not null
        else private.pro_seen(p.id, 'certificate', private.this_year()) is not null end
$$;

create function private.my_professional() returns public.professionals
language plpgsql stable security definer set search_path = '' as $$
declare mine public.professionals;
begin
    select * into mine from public.professionals where user_id = auth.uid();
    if not found then raise exception 'Join first' using errcode = 'P0002'; end if;
    return mine;
end $$;

-- Which sale a land file belongs to, and on which side. A buyer's file that came from a listing belongs to the seller's land.
create function private.sale_of(p_file uuid) returns table (sale_file_id uuid, side text)
language sql stable security definer set search_path = '' as $$
    select coalesce(l.land_file_id, f.id), case when l.id is not null then 'buyer' else 'owner' end
    from public.land_files f
    left join public.enquiries e on e.buyer_file_id = f.id
    left join public.listings l on l.id = e.listing_id
    where f.id = p_file limit 1
$$;

-- True when they already work for the other side, or when the land is their own.
create function private.on_other_side(p_professional uuid, p_file uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from private.sale_of(p_file) s join public.helper_sides h on h.sale_file_id = s.sale_file_id
        where h.professional_id = p_professional and h.side <> s.side
    ) or exists (
        select 1 from private.sale_of(p_file) s join public.land_files f on f.id in (s.sale_file_id, p_file)
        join public.professionals p on p.user_id = f.owner_id where p.id = p_professional
    ) or exists (
        select 1 from private.sale_of(p_file) s join public.listings l on l.land_file_id = s.sale_file_id
        join public.enquiries e on e.listing_id = l.id join public.professionals p on p.user_id = e.buyer_id where p.id = p_professional
    )
$$;

create function private.take_side(p_professional uuid, p_file uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare sale record;
begin
    select * into sale from private.sale_of(p_file);
    if private.on_other_side(p_professional, p_file) then
        raise exception 'This helper already works for the other side in this sale' using errcode = '23514';
    end if;
    insert into public.helper_sides (professional_id, sale_file_id, side) values (p_professional, sale.sale_file_id, sale.side) on conflict do nothing;
    -- Two people can choose the same helper in the same moment. Only one of them wins.
    if not exists (select 1 from public.helper_sides h where h.professional_id = p_professional and h.sale_file_id = sale.sale_file_id and h.side = sale.side) then
        raise exception 'This helper already works for the other side in this sale' using errcode = '23514';
    end if;
end $$;

create function private.area_of(f public.land_files) returns text
language sql immutable set search_path = '' as $$
    select nullif(concat_ws(', ', coalesce(nullif(btrim(f.village), ''), nullif(btrim(f.parish), ''), nullif(btrim(f.subcounty), '')), nullif(btrim(f.district), '')), '')
$$;

create function private.km_to(p public.professionals, f public.land_files) returns integer
language sql stable security definer set search_path = '' as $$
    select case when f.location is not null and p.latitude is not null then greatest(1, round(extensions.st_distance(f.location,
        extensions.st_setsrid(extensions.st_makepoint(p.longitude, p.latitude), 4326)::extensions.geography) / 1000))::integer end
$$;

-- ---------------------------------------------------------------- finding somebody

create function private.pro_card(p public.professionals) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('id', p.id, 'kind', p.kind, 'name', p.name, 'area_name', p.area_name, 'works', p.works, 'by_video', p.by_video,
        'certificate_year', case when p.kind <> 'company' then private.this_year() end,
        'stars', (select round(avg(r.stars), 1) from public.helper_ratings r where r.professional_id = p.id),
        'ratings', (select count(*) from public.helper_ratings r where r.professional_id = p.id),
        'open_reports', (select count(*) from public.professional_reports r where r.professional_id = p.id and r.status = 'open'))
$$;

-- The nearest first when there is a land file, otherwise by name. There is no way to pay for a better place.
create function public.find_helpers(p_kind text, p_area text default null, p_land_file_id uuid default null, p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare land public.land_files;
begin
    perform private.require_helpers();
    select * into land from public.land_files where id = p_land_file_id and owner_id = auth.uid();
    return coalesce((
        select jsonb_agg(x.card order by x.km nulls last, x.name) from (
            select private.pro_card(p) || jsonb_build_object('km', private.km_to(p, land)) as card, private.km_to(p, land) as km, p.name
            from public.professionals p
            where p.kind = p_kind and private.pro_shows(p) and p.user_id <> auth.uid()
                and (coalesce(btrim(p_area), '') = '' or strpos(lower(p.area_name), lower(btrim(p_area))) > 0)
                and (land.id is null or not private.on_other_side(p.id, land.id))
            order by private.km_to(p, land) nulls last, p.name
            offset greatest(coalesce(p_offset, 0), 0) limit 30) x), '[]');
end $$;

create function public.get_helper(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select private.pro_card(p) || jsonb_build_object(
        'languages', p.languages, 'charges_percent', p.charges_percent, 'charges_visit', p.charges_visit,
        'phone', case when p.show_phone then p.phone end, 'is_me', p.user_id = auth.uid(),
        'seen', jsonb_strip_nulls(jsonb_build_object(
            'certificate', case when p.kind <> 'company' then private.pro_seen(p.id, 'certificate', private.this_year()) end,
            'board_list', private.pro_seen(p.id, 'board_list'), 'registration', private.pro_seen(p.id, 'registration'),
            'tax', private.pro_seen(p.id, 'tax'), 'office_visit', private.pro_seen(p.id, 'office_visit'))),
        'jobs', (select count(*) from public.helper_offers o join public.helper_requests r on r.id = o.request_id where o.professional_id = p.id and o.status = 'chosen' and r.status = 'done'),
        'days', (select percentile_cont(0.5) within group (order by greatest(1, r.done_at::date - o.answered_at::date))
                 from public.helper_offers o join public.helper_requests r on r.id = o.request_id where o.professional_id = p.id and o.status = 'chosen' and r.status = 'done'),
        'words', (select jsonb_build_object('text', r.words, 'side', r.side, 'area_name', r.area_name) from public.helper_ratings r
                  where r.professional_id = p.id and r.words is not null order by r.created_at desc limit 1))
    from public.professionals p where p.id = p_id and private.pro_shows(p) and auth.uid() is not null
$$;

create function public.report_helper(p_id uuid, p_reason text, p_detail text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform private.require_helpers();
    if not exists (select 1 from public.professionals p where p.id = p_id and p.status = 'approved' and p.user_id <> auth.uid()) then
        raise exception 'Not found' using errcode = 'P0002';
    end if;
    insert into public.professional_reports (professional_id, reporter_id, reason, detail) values (p_id, auth.uid(), p_reason, nullif(btrim(p_detail), ''))
    on conflict do nothing;
end $$;

-- ---------------------------------------------------------------- joining

create function public.my_pro() returns jsonb
language sql stable security definer set search_path = '' as $$
    select to_jsonb(p) - 'user_id' - 'reviewed_by' || jsonb_build_object('missing', private.pro_missing(p.id, false), 'shows', private.pro_shows(p), 'year', private.this_year(),
        'papers', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'year', x.year,
            'seen_on', private.pro_seen(p.id, case x.kind when 'office' then 'office_visit' else x.kind end, x.year)) order by x.created_at) from public.professional_papers x where x.professional_id = p.id), '[]'))
    from public.professionals p where p.user_id = auth.uid()
$$;

create function public.save_pro(
    p_kind text, p_name text, p_registration_no text, p_area_name text, p_latitude double precision, p_longitude double precision,
    p_works text[], p_languages text[], p_by_video boolean, p_phone text, p_show_phone boolean, p_charges_percent numeric default null, p_charges_visit bigint default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    before public.professionals;
    pro_id uuid;
begin
    perform private.require_helpers();
    select * into before from public.professionals where user_id = auth.uid() for update;
    if before.status = 'stopped' then raise exception 'You cannot change this any more' using errcode = '42501'; end if;
    if before.id is not null and before.kind <> p_kind and before.status <> 'draft' then
        raise exception 'The kind of work cannot be changed after it was sent' using errcode = '23514';
    end if;
    insert into public.professionals as p (user_id, kind, name, registration_no, area_name, latitude, longitude, works, languages, by_video, phone, show_phone, charges_percent, charges_visit)
    values (auth.uid(), p_kind, private.hide_phones(btrim(p_name)), btrim(p_registration_no), private.hide_phones(btrim(p_area_name)), round(p_latitude::numeric, 2), round(p_longitude::numeric, 2),
        coalesce(p_works, '{}'), coalesce(p_languages, '{}'), coalesce(p_by_video, false), nullif(btrim(p_phone), ''), coalesce(p_show_phone, false),
        case when p_kind = 'company' then p_charges_percent end, case when p_kind = 'company' then p_charges_visit end)
    on conflict (user_id) do update set kind = excluded.kind, name = excluded.name, registration_no = excluded.registration_no, area_name = excluded.area_name,
        latitude = excluded.latitude, longitude = excluded.longitude, works = excluded.works, languages = excluded.languages, by_video = excluded.by_video,
        phone = excluded.phone, show_phone = excluded.show_phone, charges_percent = excluded.charges_percent, charges_visit = excluded.charges_visit
    returning p.id into pro_id;
    -- Another name, registration number or phone is not what the reviewer saw and called, so a person must look again.
    if before.id is not null and before.status <> 'draft' and (before.name, before.registration_no, before.phone) is distinct from (btrim(p_name), btrim(p_registration_no), nullif(btrim(p_phone), '')) then
        delete from public.professional_checks where professional_id = pro_id;
        update public.professionals set status = 'draft', status_reason = null where id = pro_id;
    end if;
    return pro_id;
end $$;

-- The file is uploaded first, under the same id.
create function public.add_pro_paper(p_id uuid, p_kind text, p_year integer, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare mine public.professionals := private.my_professional();
begin
    perform private.require_helpers();
    if p_path not like auth.uid()::text || '/' || p_id::text || '.%' then raise exception 'Wrong file' using errcode = '22023'; end if;
    if (select count(*) from public.professional_papers where professional_id = mine.id) >= 30 then raise exception 'Too many papers' using errcode = '23514'; end if;
    insert into public.professional_papers (id, professional_id, kind, year, storage_path) values (p_id, mine.id, p_kind, p_year, p_path);
end $$;

create function public.submit_pro() returns void
language plpgsql security definer set search_path = '' as $$
declare mine public.professionals := private.my_professional();
begin
    perform private.require_helpers();
    if cardinality(private.pro_missing(mine.id, false)) > 0 then
        raise exception 'Still missing: %', array_to_string(private.pro_missing(mine.id, false), ', ') using errcode = '23514';
    end if;
    update public.professionals set status = 'pending', status_reason = null, submitted_at = now() where id = mine.id and status in ('draft', 'rejected');
    if not found then raise exception 'It was already sent' using errcode = '23514'; end if;
end $$;

-- ---------------------------------------------------------------- asking for a price

create function public.ask_helpers(p_land_file_id uuid, p_work text, p_wanted text, p_professional_ids uuid[], p_from_abroad boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    new_id uuid;
    kinds text[];
begin
    perform private.require_helpers();
    if not private.owns_file(p_land_file_id) then raise exception 'Land file not found' using errcode = 'P0002'; end if;
    if cardinality(p_professional_ids) is null or cardinality(p_professional_ids) not between 1 and 5 then raise exception 'Ask one to five people' using errcode = '22023'; end if;
    select array_agg(distinct p.kind) into kinds from public.professionals p
    where p.id = any (p_professional_ids) and private.pro_shows(p) and p.kind in ('surveyor', 'advocate') and not private.on_other_side(p.id, p_land_file_id);
    if cardinality(kinds) is distinct from 1 or (select count(*) from public.professionals p where p.id = any (p_professional_ids)
        and private.pro_shows(p) and not private.on_other_side(p.id, p_land_file_id)) <> (select count(distinct x) from unnest(p_professional_ids) x) then
        raise exception 'One of them cannot be asked now' using errcode = '23514';
    end if;
    if (select count(*) from public.helper_requests r where r.asker_id = auth.uid() and r.status = 'open') >= 10 then
        raise exception 'You already wait for many answers. Cancel one first.' using errcode = '23514';
    end if;
    insert into public.helper_requests (land_file_id, asker_id, kind, work, wanted, from_abroad)
    values (p_land_file_id, auth.uid(), kinds[1], p_work, p_wanted, coalesce(p_from_abroad, false)) returning id into new_id;
    insert into public.helper_offers (request_id, professional_id, name) select new_id, p.id, p.name from public.professionals p where p.id = any (p_professional_ids);
    return new_id;
end $$;

create function private.plan_of(p_request uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('surveyor_name', s.surveyor_name, 'size_m2', s.size_m2, 'corners', s.corners, 'sides', to_jsonb(s.sides),
        'neighbours_there', s.neighbours_there, 'neighbours_total', s.neighbours_total, 'measured_on', s.measured_on)
    from public.survey_plans s where s.request_id = p_request
$$;

create function public.my_requests(p_land_file_id uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'land_file_id', r.land_file_id, 'title', f.title, 'kind', r.kind, 'work', r.work, 'status', r.status, 'created_at', r.created_at,
        'asked', (select count(*) from public.helper_offers o where o.request_id = r.id),
        'answers', (select count(*) from public.helper_offers o where o.request_id = r.id and o.status = 'offered'),
        'chosen_name', c.name, 'professional_id', c.professional_id, 'visit_at', c.visit_at, 'done_at', r.done_at, 'outcome', r.outcome,
        'size_m2', (select s.size_m2 from public.survey_plans s where s.request_id = r.id)) order by r.created_at desc), '[]')
    from public.helper_requests r join public.land_files f on f.id = r.land_file_id
    left join public.helper_offers c on c.request_id = r.id and c.status = 'chosen'
    where r.asker_id = auth.uid() and r.status <> 'cancelled' and (p_land_file_id is null or r.land_file_id = p_land_file_id)
$$;

create function public.get_request(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('id', r.id, 'land_file_id', r.land_file_id, 'title', f.title, 'area_name', private.area_of(f), 'size_m2', f.size_m2,
        'kind', r.kind, 'work', r.work, 'wanted', r.wanted, 'status', r.status, 'outcome', r.outcome, 'outcome_note', r.outcome_note, 'done_at', r.done_at, 'side', s.side,
        'my_phone', r.asker_phone, 'rated', exists (select 1 from public.helper_ratings g where g.request_id = r.id),
        'offers', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'professional_id', o.professional_id, 'name', o.name, 'status', o.status, 'price_ugx', o.price_ugx,
            'includes', o.includes, 'visit_at', o.visit_at,
            -- The number comes when both sides agreed.
            'phone', case when o.status = 'chosen' then (select p.phone from public.professionals p where p.id = o.professional_id) end) order by o.price_ugx nulls last, o.name)
            from public.helper_offers o where o.request_id = r.id), '[]'),
        'guests', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'kind', g.kind, 'name', g.name, 'state', g.state) order by g.created_at) from public.survey_guests g where g.request_id = r.id), '[]'),
        'plan', private.plan_of(r.id) || (select jsonb_build_object('plan_path', x.plan_path, 'corner_paths', to_jsonb(x.corner_paths)) from public.survey_plans x where x.request_id = r.id),
        'on_listing', exists (select 1 from public.listings l where l.survey_request_id = r.id))
    from public.helper_requests r join public.land_files f on f.id = r.land_file_id cross join lateral private.sale_of(f.id) s
    where r.id = p_id and r.asker_id = auth.uid()
$$;

-- Both sides agreed: the helper with a price, the owner by choosing. Now each sees the other's number.
create function public.choose_offer(p_offer_id uuid, p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
declare
    offer public.helper_offers;
    request public.helper_requests;
begin
    perform private.require_helpers();
    select o.* into offer from public.helper_offers o join public.helper_requests r on r.id = o.request_id
    where o.id = p_offer_id and r.asker_id = auth.uid() and o.status = 'offered';
    if not found then raise exception 'This price cannot be chosen' using errcode = '23514'; end if;
    select * into request from public.helper_requests where id = offer.request_id for update;
    if request.status <> 'open' then raise exception 'You already chose somebody' using errcode = '23514'; end if;
    if not exists (select 1 from public.professionals p where p.id = offer.professional_id and private.pro_shows(p)) then
        raise exception 'They cannot take work now' using errcode = '23514';
    end if;
    perform private.take_side(offer.professional_id, request.land_file_id);
    update public.helper_offers set status = case when id = offer.id then 'chosen' else 'lost' end where request_id = request.id and status in ('asked', 'offered');
    update public.helper_requests set status = 'booked', asker_phone = nullif(btrim(p_phone), '') where id = request.id;
end $$;

create function public.cancel_request(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    update public.helper_requests set status = 'cancelled', asker_phone = null where id = p_id and asker_id = auth.uid() and status in ('open', 'booked');
    if not found then raise exception 'This cannot be cancelled' using errcode = '23514'; end if;
end $$;

-- ---------------------------------------------------------------- the helper's side

create function public.my_jobs() returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'status', o.status, 'request_status', r.status, 'work', r.work, 'wanted', r.wanted, 'from_abroad', r.from_abroad, 'side', s.side,
        'area_name', private.area_of(f), 'size_m2', f.size_m2, 'km', private.km_to(p, f), 'visit_at', o.visit_at, 'price_ugx', o.price_ugx, 'created_at', o.created_at) order by o.created_at desc), '[]')
    from public.professionals p join public.helper_offers o on o.professional_id = p.id join public.helper_requests r on r.id = o.request_id
    join public.land_files f on f.id = r.land_file_id cross join lateral private.sale_of(f.id) s
    where p.user_id = auth.uid() and private.helpers_on() and r.status <> 'cancelled' and o.status in ('asked', 'offered', 'chosen')
$$;

-- The exact place, the name, the number and the papers come only when the owner chose them, and only while the work lasts.
create function public.get_job(p_offer_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('id', o.id, 'request_id', r.id, 'status', o.status, 'request_status', r.status, 'kind', r.kind, 'work', r.work, 'wanted', r.wanted, 'from_abroad', r.from_abroad,
        'side', s.side, 'area_name', private.area_of(f), 'size_m2', f.size_m2, 'km', private.km_to(p, f),
        'approx_latitude', round(f.latitude::numeric, 2), 'approx_longitude', round(f.longitude::numeric, 2),
        'others', (select count(*) - 1 from public.helper_offers x where x.request_id = r.id),
        'price_ugx', o.price_ugx, 'includes', o.includes, 'visit_at', o.visit_at, 'outcome', r.outcome, 'outcome_note', r.outcome_note)
        || case when o.status = 'chosen' and r.status = 'booked' then jsonb_build_object(
            'latitude', f.latitude, 'longitude', f.longitude, 'phone', r.asker_phone,
            'asker_name', (select nullif(btrim(x.display_name), '') from public.profiles x where x.id = r.asker_id),
            'guests', coalesce((select jsonb_agg(jsonb_build_object('kind', g.kind, 'name', g.name, 'state', g.state) order by g.created_at) from public.survey_guests g where g.request_id = r.id), '[]'),
            'papers', case when r.kind = 'advocate' then coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'check_id', d.check_id, 'path', d.storage_path, 'mime_type', d.mime_type) order by d.created_at)
                from public.documents d where d.land_file_id = f.id and d.check_id is distinct from 'seller_identity'), '[]') end)
        else '{}'::jsonb end
        || jsonb_build_object('plan', private.plan_of(r.id))
    from public.professionals p join public.helper_offers o on o.professional_id = p.id join public.helper_requests r on r.id = o.request_id
    join public.land_files f on f.id = r.land_file_id cross join lateral private.sale_of(f.id) s
    where o.id = p_offer_id and p.user_id = auth.uid() and private.helpers_on() and r.status <> 'cancelled'
$$;

create function public.answer_job(p_offer_id uuid, p_price_ugx bigint, p_includes text[], p_visit_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare mine public.professionals := private.my_professional();
begin
    perform private.require_helpers();
    if not private.pro_shows(mine) then raise exception 'Send your certificate for this year first' using errcode = '23514'; end if;
    if p_visit_at <= now() then raise exception 'Choose a time in the future' using errcode = '22023'; end if;
    if cardinality(p_includes) is null or cardinality(p_includes) = 0 then raise exception 'Say what they get' using errcode = '22023'; end if;
    update public.helper_offers o set status = 'offered', price_ugx = p_price_ugx, includes = p_includes, visit_at = p_visit_at, answered_at = now()
    from public.helper_requests r where o.id = p_offer_id and o.professional_id = mine.id and r.id = o.request_id and r.status = 'open' and o.status in ('asked', 'offered', 'declined');
    if not found then raise exception 'This work is not open any more' using errcode = '23514'; end if;
end $$;

create function public.decline_job(p_offer_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare mine public.professionals := private.my_professional();
begin
    update public.helper_offers o set status = 'declined', answered_at = now()
    from public.helper_requests r where o.id = p_offer_id and o.professional_id = mine.id and r.id = o.request_id and r.status = 'open' and o.status in ('asked', 'offered');
    if not found then raise exception 'This work is not open any more' using errcode = '23514'; end if;
end $$;

create function private.my_booked_job(p_offer uuid, p_kind text) returns table (request_id uuid, professional_name text)
language plpgsql stable security definer set search_path = '' as $$
declare mine public.professionals := private.my_professional();
begin
    perform private.require_helpers();
    return query select r.id, o.name from public.helper_offers o join public.helper_requests r on r.id = o.request_id
        where o.id = p_offer and o.professional_id = mine.id and o.status = 'chosen' and r.status = 'booked' and r.kind = p_kind;
    if not found then raise exception 'This work is not booked with you' using errcode = '23514'; end if;
end $$;

create function public.send_plan(p_offer_id uuid, p_size_m2 numeric, p_corners integer, p_sides numeric[], p_plan_path text, p_corner_paths text[],
    p_neighbours_there integer, p_neighbours_total integer, p_declared boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
    job record;
    wrong text;
begin
    select * into job from private.my_booked_job(p_offer_id, 'surveyor');
    if p_declared is not true then raise exception 'Put your name to it first' using errcode = '23514'; end if;
    select path into wrong from unnest(p_corner_paths || p_plan_path) path
    where path not like job.request_id::text || '/%' or not exists (select 1 from storage.objects o where o.bucket_id = 'helper-files' and o.name = path) limit 1;
    if found then raise exception 'A file is missing' using errcode = '23514'; end if;
    insert into public.survey_plans (request_id, surveyor_name, size_m2, corners, sides, plan_path, corner_paths, neighbours_there, neighbours_total, measured_on)
    values (job.request_id, job.professional_name, p_size_m2, p_corners, coalesce(p_sides, '{}'), p_plan_path, p_corner_paths, p_neighbours_there, p_neighbours_total, private.today());
    update public.helper_requests set status = 'done', done_at = now() where id = job.request_id;
end $$;

create function public.finish_job(p_offer_id uuid, p_outcome text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare job record;
begin
    select * into job from private.my_booked_job(p_offer_id, 'advocate');
    if btrim(coalesce(p_note, '')) = '' then raise exception 'Write what you saw' using errcode = '23514'; end if;
    update public.helper_requests set status = 'done', done_at = now(), outcome = p_outcome, outcome_note = btrim(p_note) where id = job.request_id;
end $$;

-- ---------------------------------------------------------------- a survey on the listing

create function public.put_survey_on_listing(p_request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
    plan public.survey_plans;
    file_id uuid;
begin
    perform private.require_marketplace();
    select r.land_file_id into file_id from public.helper_requests r where r.id = p_request_id and r.asker_id = auth.uid() and r.status = 'done';
    select * into plan from public.survey_plans where request_id = p_request_id;
    if file_id is null or plan.request_id is null then raise exception 'There is no plan yet' using errcode = 'P0002'; end if;
    -- The size changes, so a person must look at it again.
    update public.listings set survey_request_id = p_request_id, size_m2 = plan.size_m2, measured = 'surveyor',
        status = 'draft', status_reason = null, reviewed_by = null, reviewer_name = null, reviewed_at = null, expires_at = null, agreement_version = null, agreed_at = null, commission_rate = null
    where land_file_id = file_id and seller_id = auth.uid() and status not in ('removed', 'sold');
    if not found then raise exception 'There is no listing for this land yet' using errcode = 'P0002'; end if;
end $$;

-- A size that is not the one on the plan is not "measured".
create function private.guard_survey() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if new.survey_request_id is not null and new.size_m2 is distinct from (select s.size_m2 from public.survey_plans s where s.request_id = new.survey_request_id) then
        new.survey_request_id := null;
        new.measured := null;
    end if;
    return new;
end $$;
create trigger guard_survey before update on public.listings for each row execute function private.guard_survey();

create or replace function private.more_facts(l public.listings) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('measured', l.measured, 'lives_there', l.lives_there, 'survey', private.plan_of(l.survey_request_id),
        -- Who stands in for the seller, so nobody hides who they work for.
        'helper_name', (select g.name from public.helper_grants g where g.land_file_id = l.land_file_id and g.kind = 'company' and g.status = 'active'
            and g.ends_on >= private.today() and (g.can_message or g.can_visit) order by g.created_at limit 1))
$$;

-- ---------------------------------------------------------------- what a helper may do

create function private.grant_live(g public.helper_grants) returns boolean
language sql stable security definer set search_path = '' as $$
    select g.status = 'active' and g.ends_on >= private.today() and private.helpers_on()
$$;

create function private.log_help(p_grant uuid, p_action text, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
    insert into public.helper_log (grant_id, action, detail) values (p_grant, p_action, p_detail)
$$;

create function private.check_end(p_ends_on date) returns void
language plpgsql stable set search_path = '' as $$
begin
    if p_ends_on is null or p_ends_on < private.today() or p_ends_on > private.today() + 366 then
        raise exception 'Choose a day within one year' using errcode = '22023';
    end if;
end $$;

create function private.my_grant(p_id uuid) returns public.helper_grants
language plpgsql stable security definer set search_path = '' as $$
declare mine public.helper_grants;
begin
    select * into mine from public.helper_grants where id = p_id and owner_id = auth.uid();
    if not found then raise exception 'Helper not found' using errcode = 'P0002'; end if;
    return mine;
end $$;

create function public.choose_company(p_land_file_id uuid, p_professional_id uuid, p_can_visit boolean, p_can_message boolean, p_can_photo boolean, p_can_change_price boolean, p_ends_on date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    company public.professionals;
    new_id uuid;
begin
    perform private.require_helpers();
    perform private.check_end(p_ends_on);
    if not private.owns_file(p_land_file_id) then raise exception 'Land file not found' using errcode = 'P0002'; end if;
    select * into company from public.professionals p where p.id = p_professional_id and p.kind = 'company' and private.pro_shows(p);
    if not found then raise exception 'They cannot take work now' using errcode = '23514'; end if;
    if p_can_change_price and (select s.side from private.sale_of(p_land_file_id) s) = 'buyer' then
        raise exception 'A buyer has no price to change' using errcode = '23514';
    end if;
    perform private.take_side(company.id, p_land_file_id);
    insert into public.helper_grants (land_file_id, owner_id, side, kind, professional_id, name, can_visit, can_message, can_photo, can_change_price, status, ends_on)
    values (p_land_file_id, auth.uid(), (select s.side from private.sale_of(p_land_file_id) s), 'company', company.id, company.name,
        coalesce(p_can_visit, false), coalesce(p_can_message, false), coalesce(p_can_photo, false), coalesce(p_can_change_price, false), 'asked', p_ends_on)
    returning id into new_id;
    perform private.log_help(new_id, 'chosen');
    return new_id;
end $$;

-- Somebody the buyer knows. They need no account: they get a link for each visit.
create function public.add_person_helper(p_land_file_id uuid, p_name text, p_relation text, p_knows_seller text,
    p_can_visit boolean, p_can_video boolean, p_can_see_price boolean, p_can_read_messages boolean, p_ends_on date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
    perform private.require_helpers();
    perform private.check_end(p_ends_on);
    if not private.owns_file(p_land_file_id) then raise exception 'Land file not found' using errcode = 'P0002'; end if;
    insert into public.helper_grants (land_file_id, owner_id, side, kind, name, relation, knows_seller, can_visit, can_photo, can_video, can_see_price, can_read_messages, status, ends_on)
    values (p_land_file_id, auth.uid(), (select s.side from private.sale_of(p_land_file_id) s), 'person', private.hide_phones(btrim(p_name)), nullif(btrim(p_relation), ''), p_knows_seller,
        coalesce(p_can_visit, false), coalesce(p_can_visit, false), coalesce(p_can_video, false), coalesce(p_can_see_price, false), coalesce(p_can_read_messages, false), 'active', p_ends_on)
    returning id into new_id;
    perform private.log_help(new_id, 'chosen');
    return new_id;
end $$;

create function public.change_grant(p_id uuid, p_can jsonb, p_ends_on date) returns void
language plpgsql security definer set search_path = '' as $$
declare mine public.helper_grants := private.my_grant(p_id);
begin
    perform private.require_helpers();
    perform private.check_end(p_ends_on);
    if mine.side = 'buyer' and coalesce((p_can ->> 'can_change_price')::boolean, false) then raise exception 'A buyer has no price to change' using errcode = '23514'; end if;
    update public.helper_grants set
        can_visit = coalesce((p_can ->> 'can_visit')::boolean, false),
        can_message = kind = 'company' and coalesce((p_can ->> 'can_message')::boolean, false),
        can_photo = coalesce((p_can ->> case kind when 'company' then 'can_photo' else 'can_visit' end)::boolean, false),
        can_change_price = kind = 'company' and coalesce((p_can ->> 'can_change_price')::boolean, false),
        can_video = kind = 'person' and coalesce((p_can ->> 'can_video')::boolean, false),
        can_see_price = kind = 'person' and coalesce((p_can ->> 'can_see_price')::boolean, false),
        can_read_messages = kind = 'person' and coalesce((p_can ->> 'can_read_messages')::boolean, false),
        ends_on = p_ends_on
    where id = mine.id and status in ('asked', 'active');
    if not found then raise exception 'This has ended' using errcode = '23514'; end if;
    perform private.log_help(mine.id, 'changed');
end $$;

-- It ends in the same moment, with every link that is still open.
create function public.stop_grant(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare mine public.helper_grants := private.my_grant(p_id);
begin
    update public.helper_grants set status = 'stopped', stopped_at = now() where id = mine.id and status in ('asked', 'active');
    if not found then raise exception 'This has ended' using errcode = '23514'; end if;
    update public.visit_tasks set cancelled_at = now(), token_hash = null where grant_id = mine.id and sent_at is null and cancelled_at is null;
    perform private.log_help(mine.id, 'stopped');
end $$;

create function private.client_grant(p_id uuid, p_live boolean) returns public.helper_grants
language plpgsql stable security definer set search_path = '' as $$
declare found_grant public.helper_grants;
begin
    select g.* into found_grant from public.helper_grants g join public.professionals p on p.id = g.professional_id where g.id = p_id and p.user_id = auth.uid();
    if not found then raise exception 'Client not found' using errcode = 'P0002'; end if;
    if p_live and not private.grant_live(found_grant) then raise exception 'You cannot do this for them any more' using errcode = '42501'; end if;
    if p_live and not exists (select 1 from public.professionals p where p.id = found_grant.professional_id and private.pro_shows(p)) then
        raise exception 'You cannot work here now' using errcode = '42501';
    end if;
    return found_grant;
end $$;

create function public.answer_client(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare client public.helper_grants := private.client_grant(p_id, false);
begin
    perform private.require_helpers();
    update public.helper_grants set status = case when p_accept then 'active' else 'declined' end where id = client.id and status = 'asked';
    if not found then raise exception 'You already answered' using errcode = '23514'; end if;
    perform private.log_help(client.id, case when p_accept then 'accepted' else 'declined' end);
end $$;

create function private.grant_card(g public.helper_grants) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('id', g.id, 'land_file_id', g.land_file_id, 'side', g.side, 'kind', g.kind, 'professional_id', g.professional_id, 'name', g.name, 'relation', g.relation,
        'knows_seller', g.knows_seller, 'can_visit', g.can_visit, 'can_message', g.can_message, 'can_photo', g.can_photo, 'can_change_price', g.can_change_price, 'can_video', g.can_video,
        'can_see_price', g.can_see_price, 'can_read_messages', g.can_read_messages, 'status', case when g.status in ('asked', 'active') and g.ends_on < private.today() then 'ended' else g.status end,
        'ends_on', g.ends_on, 'created_at', g.created_at, 'title', f.title, 'area_name', private.area_of(f))
    from public.land_files f where f.id = g.land_file_id
$$;

create function public.my_helpers(p_land_file_id uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(private.grant_card(g) order by g.created_at desc), '[]') from public.helper_grants g
    where g.owner_id = auth.uid() and (p_land_file_id is null or g.land_file_id = p_land_file_id)
$$;

create function private.log_of(p_grant uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'action', x.action, 'detail', x.detail, 'at', x.created_at) order by x.created_at desc), '[]')
    from public.helper_log x where x.grant_id = p_grant
$$;

create function public.get_helper_log(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select private.grant_card(g) || jsonb_build_object('log', private.log_of(g.id),
        'asked', (select count(*) from public.enquiries e join public.listings l on l.id = e.listing_id where l.land_file_id = g.land_file_id and g.side = 'owner'),
        'visits', (select count(*) from public.helper_log x where x.grant_id = g.id and x.action in ('visit_accepted', 'visit_sent')),
        'rated', exists (select 1 from public.helper_ratings r where r.grant_id = g.id))
    from public.helper_grants g where g.id = p_id and g.owner_id = auth.uid()
$$;

-- ---------------------------------------------------------------- what a company does for its client

create function public.my_clients() returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(private.grant_card(g) order by g.created_at desc), '[]')
    from public.helper_grants g join public.professionals p on p.id = g.professional_id
    where p.user_id = auth.uid() and private.helpers_on() and g.status in ('asked', 'active') and g.ends_on >= private.today()
$$;

create function public.get_client(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    client public.helper_grants := private.client_grant(p_id, false);
    result jsonb;
begin
    perform private.require_helpers();
    result := private.grant_card(client) || jsonb_build_object('log', private.log_of(client.id));
    if private.grant_live(client) then
        result := result || jsonb_build_object(
            'owner_name', (select nullif(btrim(x.display_name), '') from public.profiles x where x.id = client.owner_id),
            'listing', (select jsonb_build_object('id', l.id, 'status', l.status, 'price_ugx', l.price_ugx, 'size_m2', l.size_m2, 'area_name', l.area_name) from public.listings l where l.land_file_id = client.land_file_id and client.side = 'owner'),
            'place', case when client.can_visit then (select jsonb_build_object('latitude', f.latitude, 'longitude', f.longitude) from public.land_files f where f.id = client.land_file_id) end,
            'enquiries', case when client.side = 'owner' and (client.can_message or client.can_visit) then coalesce((
                select jsonb_agg(jsonb_build_object('id', e.id, 'created_at', e.created_at,
                    'last_message', case when client.can_message then (select m.body from public.messages m where m.enquiry_id = e.id order by m.created_at desc limit 1) end,
                    'visit', case when client.can_visit then (select jsonb_build_object('id', v.id, 'visit_at', v.visit_at, 'status', v.status, 'from_buyer', v.proposed_by = e.buyer_id)
                        from public.visits v where v.enquiry_id = e.id order by v.created_at desc limit 1) end) order by e.created_at desc)
                from public.enquiries e join public.listings l on l.id = e.listing_id where l.land_file_id = client.land_file_id), '[]') end,
            'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'visit_at', x.visit_at, 'sent_at', x.sent_at) order by x.visit_at desc) from public.visit_tasks x where x.grant_id = client.id and x.cancelled_at is null), '[]'));
    end if;
    return result;
end $$;

-- The conversation of one buyer, for a company that may answer.
create function private.client_enquiry(p_grant uuid, p_enquiry uuid) returns public.enquiries
language plpgsql stable security definer set search_path = '' as $$
declare
    client public.helper_grants := private.client_grant(p_grant, true);
    talk public.enquiries;
begin
    perform private.require_marketplace();
    select e.* into talk from public.enquiries e join public.listings l on l.id = e.listing_id
    where e.id = p_enquiry and l.land_file_id = client.land_file_id and client.side = 'owner';
    if not found then raise exception 'Enquiry not found' using errcode = 'P0002'; end if;
    return talk;
end $$;

create function public.client_messages(p_grant_id uuid, p_enquiry_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare talk public.enquiries := private.client_enquiry(p_grant_id, p_enquiry_id);
begin
    if not (private.client_grant(p_grant_id, true)).can_message then raise exception 'The owner did not allow this' using errcode = '42501'; end if;
    return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'created_at', m.created_at, 'helper_name', m.helper_name,
        'from', case when m.grant_id is not null then 'helper' when m.sender_id = talk.buyer_id then 'buyer' else 'owner' end) order by m.created_at)
        from (select * from public.messages x where x.enquiry_id = talk.id order by x.created_at desc limit 200) m), '[]');
end $$;

create function public.client_answer(p_grant_id uuid, p_enquiry_id uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
    client public.helper_grants := private.client_grant(p_grant_id, true);
    talk public.enquiries := private.client_enquiry(p_grant_id, p_enquiry_id);
begin
    if not client.can_message then raise exception 'The owner did not allow this' using errcode = '42501'; end if;
    if private.is_blocked(client.owner_id, talk.buyer_id) or private.is_blocked(auth.uid(), talk.buyer_id) then
        raise exception 'You cannot message this person' using errcode = '42501';
    end if;
    insert into public.messages (enquiry_id, sender_id, body, grant_id, helper_name) values (talk.id, auth.uid(), private.hide_phones(btrim(p_body)), client.id, client.name);
    perform private.log_help(client.id, 'message', jsonb_build_object('enquiry_id', talk.id));
end $$;

create function public.client_visit(p_grant_id uuid, p_visit_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
    client public.helper_grants := private.client_grant(p_grant_id, true);
    visit public.visits;
    talk public.enquiries;
begin
    if not client.can_visit then raise exception 'The owner did not allow this' using errcode = '42501'; end if;
    select * into visit from public.visits where id = p_visit_id for update;
    talk := private.client_enquiry(p_grant_id, visit.enquiry_id);
    -- Only a time that the buyer asked for.
    if visit.status <> 'proposed' or visit.proposed_by <> talk.buyer_id then raise exception 'This visit cannot be changed' using errcode = '23514'; end if;
    update public.visits set status = case when p_accept then 'accepted' else 'declined' end where id = visit.id;
    if p_accept then perform private.move_deal(visit.enquiry_id, 'visiting'); end if;
    perform private.log_help(client.id, case when p_accept then 'visit_accepted' else 'visit_declined' end, jsonb_build_object('visit_at', visit.visit_at));
end $$;

-- A new price goes back to a reviewer, as it does for the owner.
create function public.client_price(p_grant_id uuid, p_price_ugx bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
    client public.helper_grants := private.client_grant(p_grant_id, true);
    old_price bigint;
begin
    if not client.can_change_price or client.side <> 'owner' then raise exception 'The owner did not allow this' using errcode = '42501'; end if;
    select price_ugx into old_price from public.listings where land_file_id = client.land_file_id and status not in ('removed', 'sold') for update;
    if not found then raise exception 'Listing not found' using errcode = 'P0002'; end if;
    if old_price = p_price_ugx then return; end if;
    update public.listings set price_ugx = p_price_ugx, status = 'draft', status_reason = null, reviewed_by = null, reviewer_name = null, reviewed_at = null, expires_at = null,
        agreement_version = null, agreed_at = null, commission_rate = null
    where land_file_id = client.land_file_id;
    perform private.log_help(client.id, 'price', jsonb_build_object('from', old_price, 'to', p_price_ugx));
end $$;

-- Photos for the owner to see. They are not on the listing.
create function public.client_photo(p_grant_id uuid, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare client public.helper_grants := private.client_grant(p_grant_id, true);
begin
    if not client.can_photo then raise exception 'The owner did not allow this' using errcode = '42501'; end if;
    if p_path not like client.id::text || '/%' or not exists (select 1 from storage.objects o where o.bucket_id = 'helper-files' and o.name = p_path) then
        raise exception 'The file is missing' using errcode = '23514';
    end if;
    perform private.log_help(client.id, 'photo', jsonb_build_object('path', p_path));
end $$;

-- ---------------------------------------------------------------- a visit for somebody far away

-- The link is given back only once. A company needs none: it is signed in.
create function private.new_visit_link(p_task uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare new_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
    update public.visit_tasks set token_hash = encode(extensions.digest(new_token, 'sha256'), 'hex') where id = p_task;
    return new_token;
end $$;

create function public.ask_visit(p_grant_id uuid, p_visit_at timestamptz, p_asks text[], p_extra text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    helper public.helper_grants := private.my_grant(p_grant_id);
    task_id uuid;
begin
    perform private.require_helpers();
    if not private.grant_live(helper) or not helper.can_visit then raise exception 'This helper may not visit for you' using errcode = '23514'; end if;
    if p_visit_at <= now() or p_visit_at > now() + interval '180 days' then raise exception 'Choose a time in the future' using errcode = '22023'; end if;
    insert into public.visit_tasks (grant_id, visit_at, asks, extra, expires_at)
    values (helper.id, p_visit_at, p_asks, nullif(btrim(p_extra), ''), p_visit_at + interval '7 days') returning id into task_id;
    perform private.log_help(helper.id, 'visit_asked', jsonb_build_object('task_id', task_id, 'visit_at', p_visit_at));
    return jsonb_build_object('id', task_id, 'token', case when helper.kind = 'person' then private.new_visit_link(task_id) end);
end $$;

create function private.my_task(p_id uuid) returns public.visit_tasks
language plpgsql stable security definer set search_path = '' as $$
declare task public.visit_tasks;
begin
    select x.* into task from public.visit_tasks x join public.helper_grants g on g.id = x.grant_id where x.id = p_id and g.owner_id = auth.uid();
    if not found then raise exception 'Visit not found' using errcode = 'P0002'; end if;
    return task;
end $$;

create function public.cancel_task(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare task public.visit_tasks := private.my_task(p_id);
begin
    update public.visit_tasks set cancelled_at = now(), token_hash = null where id = task.id and sent_at is null and cancelled_at is null;
    if not found then raise exception 'This visit cannot be cancelled' using errcode = '23514'; end if;
    perform private.log_help(task.grant_id, 'visit_cancelled', jsonb_build_object('task_id', task.id));
end $$;

-- A new link stops the old one.
create function public.new_task_link(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare task public.visit_tasks := private.my_task(p_id);
begin
    perform private.require_helpers();
    if task.sent_at is not null or task.cancelled_at is not null or (select g.kind from public.helper_grants g where g.id = task.grant_id) <> 'person' then
        raise exception 'This visit has no link' using errcode = '23514';
    end if;
    return private.new_visit_link(task.id);
end $$;

create function private.task_open(x public.visit_tasks) returns boolean
language sql stable security definer set search_path = '' as $$
    select x.cancelled_at is null and x.sent_at is null and x.expires_at > now()
        and exists (select 1 from public.helper_grants g where g.id = x.grant_id and private.grant_live(g) and g.can_visit)
$$;

-- With the link, or as the company that was asked. Everything else gets nothing.
create function private.task_for(p_token text, p_task uuid) returns public.visit_tasks
language sql stable security definer set search_path = '' as $$
    select x.* from public.visit_tasks x
    where private.task_open(x) and case
        when p_token is not null then x.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
        else x.id = p_task and exists (select 1 from public.helper_grants g join public.professionals p on p.id = g.professional_id where g.id = x.grant_id and p.user_id = auth.uid()) end
$$;

create function public.open_task(p_token text default null, p_task_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    task public.visit_tasks := private.task_for(p_token, p_task_id);
    result jsonb;
begin
    if task.id is null then return null; end if;
    if task.opened_at is null then
        update public.visit_tasks set opened_at = now() where id = task.id;
        perform private.log_help(task.grant_id, 'visit_opened', jsonb_build_object('task_id', task.id));
    end if;
    select jsonb_build_object('id', task.id, 'folder', task.folder, 'visit_at', task.visit_at, 'asks', task.asks, 'extra', task.extra,
        'owner_name', (select nullif(btrim(p.display_name), '') from public.profiles p where p.id = g.owner_id), 'name', g.name,
        'title', f.title, 'area_name', private.area_of(f), 'place', jsonb_build_object('latitude', f.latitude, 'longitude', f.longitude),
        'price_ugx', case when g.can_see_price then (select l.price_ugx from public.enquiries e join public.listings l on l.id = e.listing_id where e.buyer_file_id = f.id limit 1) end,
        'messages', case when g.can_read_messages then (select jsonb_agg(jsonb_build_object('body', m.body, 'mine', m.sender_id = g.owner_id, 'created_at', m.created_at) order by m.created_at)
            from (select x.* from public.messages x join public.enquiries e on e.id = x.enquiry_id where e.buyer_file_id = f.id order by x.created_at desc limit 50) m) end,
        'photos', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind) order by x.taken_at) from public.visit_photos x where x.task_id = task.id), '[]'),
        'lives_there', task.lives_there, 'road', task.road, 'size_m2', task.size_m2, 'seller_is', task.seller_is, 'neighbours', task.neighbours, 'other_buyer', task.other_buyer,
        'lc1_met', task.lc1_met, 'lc1_words', task.lc1_words, 'extra_answer', task.extra_answer)
    into result from public.helper_grants g join public.land_files f on f.id = g.land_file_id where g.id = task.grant_id;
    return result;
end $$;

create function private.need_task(p_token text, p_task uuid) returns public.visit_tasks
language plpgsql stable security definer set search_path = '' as $$
declare task public.visit_tasks := private.task_for(p_token, p_task);
begin
    if task.id is null then raise exception 'This link does not work any more' using errcode = 'P0002'; end if;
    return task;
end $$;

create function public.save_task(p_answers jsonb, p_token text default null, p_task_id uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
    task public.visit_tasks := private.need_task(p_token, p_task_id);
    said jsonb;
begin
    if p_answers ? 'neighbours' then
        -- Only the two things we ask for are kept.
        select coalesce(jsonb_agg(jsonb_build_object('side', left(x ->> 'side', 20), 'words', left(x ->> 'words', 500))), '[]') into said
        from jsonb_array_elements(p_answers -> 'neighbours') x where btrim(coalesce(x ->> 'words', '')) <> '';
    end if;
    update public.visit_tasks set
        lives_there = case when p_answers ? 'lives_there' then p_answers ->> 'lives_there' else lives_there end,
        road = case when p_answers ? 'road' then p_answers ->> 'road' else road end,
        size_m2 = case when p_answers ? 'size_m2' then (p_answers ->> 'size_m2')::numeric else size_m2 end,
        seller_is = case when p_answers ? 'seller_is' then p_answers ->> 'seller_is' else seller_is end,
        neighbours = coalesce(said, neighbours),
        other_buyer = case when p_answers ? 'other_buyer' then (p_answers ->> 'other_buyer')::boolean else other_buyer end,
        lc1_met = case when p_answers ? 'lc1_met' then (p_answers ->> 'lc1_met')::boolean else lc1_met end,
        lc1_words = case when p_answers ? 'lc1_words' then nullif(btrim(p_answers ->> 'lc1_words'), '') else lc1_words end,
        extra_answer = case when p_answers ? 'extra_answer' then nullif(btrim(p_answers ->> 'extra_answer'), '') else extra_answer end
    where id = task.id;
end $$;

create function public.add_task_photo(p_kind text, p_path text, p_latitude double precision, p_longitude double precision, p_token text default null, p_task_id uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare task public.visit_tasks := private.need_task(p_token, p_task_id);
begin
    if p_path not like task.folder::text || '/%' or not exists (select 1 from storage.objects o where o.bucket_id = 'visit-photos' and o.name = p_path) then
        raise exception 'The photo is missing' using errcode = '23514';
    end if;
    insert into public.visit_photos (task_id, kind, storage_path, latitude, longitude) values (task.id, p_kind, p_path, p_latitude, p_longitude);
end $$;

-- After this nothing can be changed, so a second person cannot be answered with the first in mind.
create function public.send_task(p_token text default null, p_task_id uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare task public.visit_tasks := private.need_task(p_token, p_task_id);
begin
    if not exists (select 1 from public.visit_photos where task_id = task.id) then raise exception 'Add a photo first' using errcode = '23514'; end if;
    update public.visit_tasks set sent_at = now(), token_hash = null where id = task.id;
    perform private.log_help(task.grant_id, 'visit_sent', jsonb_build_object('task_id', task.id));
end $$;

create function private.task_report(x public.visit_tasks) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('id', x.id, 'grant_id', g.id, 'helper_name', g.name, 'helper_kind', g.kind, 'relation', g.relation, 'knows_seller', g.knows_seller, 'visit_at', x.visit_at,
        'asks', x.asks, 'extra', x.extra, 'opened_at', x.opened_at, 'sent_at', x.sent_at, 'cancelled_at', x.cancelled_at, 'expires_at', x.expires_at)
        -- Nothing is shown before it is sent.
        || case when x.sent_at is null then '{}'::jsonb else jsonb_build_object('lives_there', x.lives_there, 'road', x.road, 'size_m2', x.size_m2, 'seller_is', x.seller_is, 'neighbours', x.neighbours,
            'other_buyer', x.other_buyer, 'lc1_met', x.lc1_met, 'lc1_words', x.lc1_words, 'extra_answer', x.extra_answer,
            'photos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'path', p.storage_path, 'taken_at', p.taken_at,
                'metres', case when p.latitude is not null and f.location is not null then round(extensions.st_distance(f.location,
                    extensions.st_setsrid(extensions.st_makepoint(p.longitude, p.latitude), 4326)::extensions.geography)) end) order by p.taken_at) from public.visit_photos p where p.task_id = x.id), '[]')) end
    from public.helper_grants g join public.land_files f on f.id = g.land_file_id where g.id = x.grant_id
$$;

create function public.my_visits(p_land_file_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(private.task_report(x) order by x.visit_at desc), '[]')
    from public.visit_tasks x join public.helper_grants g on g.id = x.grant_id where g.land_file_id = p_land_file_id and g.owner_id = auth.uid() and x.cancelled_at is null
$$;

-- ---------------------------------------------------------------- stars

create function public.rate_helper(p_stars integer, p_on_day text, p_with_neighbours text, p_asked_more text, p_words text, p_request_id uuid default null, p_grant_id uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
    pro_id uuid;
    file_id uuid;
begin
    perform private.require_helpers();
    if num_nonnulls(p_request_id, p_grant_id) <> 1 then raise exception 'Say what work it was' using errcode = '22023'; end if;
    if p_request_id is not null then
        select o.professional_id, r.land_file_id into pro_id, file_id from public.helper_requests r join public.helper_offers o on o.request_id = r.id and o.status = 'chosen'
        where r.id = p_request_id and r.asker_id = auth.uid() and r.status = 'done';
    else
        -- Only a company that really did something.
        select g.professional_id, g.land_file_id into pro_id, file_id from public.helper_grants g where g.id = p_grant_id and g.owner_id = auth.uid()
            and exists (select 1 from public.helper_log x where x.grant_id = g.id and x.action in ('message', 'visit_accepted', 'photo', 'visit_sent'));
    end if;
    if pro_id is null then raise exception 'There is no finished work to rate' using errcode = '23514'; end if;
    insert into public.helper_ratings (professional_id, rater_id, request_id, grant_id, stars, on_day, with_neighbours, asked_more, words, area_name, side)
    select pro_id, auth.uid(), p_request_id, p_grant_id, p_stars, p_on_day, p_with_neighbours, p_asked_more, private.hide_phones(nullif(btrim(p_words), '')), nullif(btrim(coalesce(f.village, f.parish, f.district)), ''), s.side
    from public.land_files f cross join lateral private.sale_of(f.id) s where f.id = file_id;
exception when unique_violation then raise exception 'You already rated this work' using errcode = '23514';
end $$;

-- ---------------------------------------------------------------- reviewers

create function public.pro_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
    perform private.require_reviewer();
    return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'name', p.name, 'area_name', p.area_name, 'status', p.status, 'submitted_at', p.submitted_at,
        'open_reports', (select count(*) from public.professional_reports r where r.professional_id = p.id and r.status = 'open'),
        'new_paper', p.status = 'approved' and exists (select 1 from public.professional_papers x where x.professional_id = p.id and x.kind = 'certificate' and x.year >= private.this_year()
            and not exists (select 1 from public.professional_checks c where c.professional_id = p.id and c.check_type = 'certificate' and c.year = x.year and c.created_at >= x.created_at)))
        order by p.submitted_at)
        from public.professionals p where p.status = 'pending'
            or exists (select 1 from public.professional_reports r where r.professional_id = p.id and r.status = 'open')
            or (p.status = 'approved' and exists (select 1 from public.professional_papers x where x.professional_id = p.id and x.kind = 'certificate' and x.year >= private.this_year()
                and not exists (select 1 from public.professional_checks c where c.professional_id = p.id and c.check_type = 'certificate' and c.year = x.year and c.created_at >= x.created_at)))), '[]');
end $$;

create function private.require_other_pro(p_id uuid) returns public.professionals
language plpgsql stable security definer set search_path = '' as $$
declare pro public.professionals;
begin
    perform private.require_reviewer();
    select * into pro from public.professionals where id = p_id;
    if not found then raise exception 'Not found' using errcode = 'P0002'; end if;
    if pro.user_id = auth.uid() then raise exception 'You cannot review yourself' using errcode = '42501'; end if;
    return pro;
end $$;

create function public.review_pro(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pro public.professionals := private.require_other_pro(p_id);
begin
    return to_jsonb(pro) - 'reviewed_by' || jsonb_build_object('year', private.this_year(), 'missing', private.pro_missing(pro.id, true),
        'papers', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'year', x.year, 'path', x.storage_path) order by x.created_at) from public.professional_papers x where x.professional_id = pro.id), '[]'),
        'id_files', coalesce((select jsonb_agg(o.name order by o.created_at) from storage.objects o where o.bucket_id = 'seller-id' and starts_with(o.name, pro.user_id::text || '/')), '[]'),
        'checks', coalesce((select jsonb_agg(jsonb_build_object('check_type', c.check_type, 'year', c.year, 'ok', c.ok, 'seen_on', c.seen_on) order by c.created_at) from public.professional_checks c where c.professional_id = pro.id), '[]'),
        'reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason, 'detail', r.detail, 'status', r.status, 'created_at', r.created_at) order by r.created_at desc)
            from public.professional_reports r where r.professional_id = pro.id), '[]'));
end $$;

create function public.record_pro_check(p_id uuid, p_check_type text, p_ok boolean, p_year integer default null) returns void
language plpgsql security definer set search_path = '' as $$
declare pro public.professionals := private.require_other_pro(p_id);
begin
    if p_check_type = 'certificate' and p_ok and not exists (select 1 from public.professional_papers x where x.professional_id = pro.id and x.kind = 'certificate' and x.year = p_year) then
        raise exception 'There is no certificate for this year' using errcode = '23514';
    end if;
    insert into public.professional_checks (professional_id, check_type, year, ok, seen_by, seen_on) values (pro.id, p_check_type, p_year, p_ok, auth.uid(), private.today());
end $$;

create function public.decide_pro(p_id uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
    pro public.professionals := private.require_other_pro(p_id);
    missing text[] := private.pro_missing(p_id, true);
begin
    if p_approve and cardinality(missing) > 0 then raise exception 'Not ready: %', array_to_string(missing, ', ') using errcode = '23514'; end if;
    if not p_approve and btrim(coalesce(p_reason, '')) = '' then raise exception 'Give them a reason' using errcode = '23514'; end if;
    update public.professionals set status = case when p_approve then 'approved' else 'rejected' end, status_reason = case when p_approve then null else btrim(p_reason) end,
        reviewed_by = auth.uid(), reviewed_at = now() where id = pro.id and status = 'pending';
    if not found then raise exception 'This is not waiting for review' using errcode = '23514'; end if;
end $$;

-- A report that is right takes them out at once.
create function public.decide_pro_report(p_report_id uuid, p_uphold boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare report public.professional_reports;
begin
    perform private.require_reviewer();
    select * into report from public.professional_reports where id = p_report_id and status = 'open' for update;
    if not found then raise exception 'Report not found' using errcode = 'P0002'; end if;
    perform private.require_other_pro(report.professional_id);
    update public.professional_reports set status = case when p_uphold then 'upheld' else 'dismissed' end, decided_by = auth.uid(), decided_at = now() where id = report.id;
    if p_uphold and report.reason in ('asked_money', 'false_papers', 'both_sides') then
        update public.professionals set status = 'stopped', status_reason = report.reason where id = report.professional_id;
    end if;
end $$;

-- Opening an ID photo is written down first. Without it the storage gives nothing.
create function public.open_id_photo(p_path text) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform private.require_reviewer();
    insert into public.id_openings (storage_path, reviewer_id) values (p_path, auth.uid());
end $$;
create function private.just_opened_id(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
    select private.is_reviewer() and exists (select 1 from public.id_openings o where o.storage_path = p_path and o.reviewer_id = auth.uid() and o.opened_at > now() - interval '10 minutes')
$$;
