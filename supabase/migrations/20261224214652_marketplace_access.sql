-- ---------------------------------------------------------------- access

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
