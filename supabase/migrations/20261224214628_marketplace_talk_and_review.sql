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
        'seller_checks', coalesce((select jsonb_agg(jsonb_build_object('check_type', s.check_type, 'result', s.result, 'seen_on', s.seen_on) order by s.created_at)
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
            when private.organisation_ok(o.id) then 'approved'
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
