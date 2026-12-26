-- A photo from above, such as a drone photo, with the land outlined by the seller. At most one for each listing.
-- It is extra: it was not taken in the app, so it never replaces the photos taken at the land (private.listing_missing).
create table public.listing_aerials (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null unique references public.listings (id) on delete cascade,
    storage_path text not null unique,
    width integer not null check (width between 1 and 10000),
    height integer not null check (height between 1 and 10000),
    -- The corners as x, y, x, y, each from 0 to 1 across and down the photo. A drawing on a picture, never a place on a map.
    outline numeric(5, 4)[] not null check (
        array_ndims(outline) = 1 and cardinality(outline) between 6 and 24 and cardinality(outline) % 2 = 0
        and array_position(outline, null) is null and 0 <= all (outline) and 1 >= all (outline)),
    created_at timestamptz not null default now()
);
alter table public.listing_aerials enable row level security;
revoke all on public.listing_aerials from anon, authenticated;

-- The same rules as listing_photos: only on the seller's own draft, so what the reviewer saw is what buyers see.
create function private.is_own_draft(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.listings l where l.id = p_listing and l.seller_id = (select auth.uid()) and l.status = 'draft')
$$;
grant select, insert, delete, update (outline) on public.listing_aerials to authenticated;
create policy "aerial of own listings" on public.listing_aerials for select to authenticated
    using (exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid())));
create policy "add aerial to own draft" on public.listing_aerials for insert to authenticated
    with check (storage_path = listing_id::text || '/' || id::text || '.jpg' and private.is_own_draft(listing_id));
create policy "change aerial of own draft" on public.listing_aerials for update to authenticated
    using (private.is_own_draft(listing_id)) with check (private.is_own_draft(listing_id));
create policy "remove aerial from own draft" on public.listing_aerials for delete to authenticated
    using (private.is_own_draft(listing_id));

create or replace function private.can_see_listing_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from (
            select p.listing_id from public.listing_photos p where p.storage_path = p_path
            union all select a.listing_id from public.listing_aerials a where a.storage_path = p_path
        ) photo join public.listings l on l.id = photo.listing_id
        where private.is_public(l) or l.seller_id = auth.uid() or private.is_reviewer())
$$;

create function private.listing_aerial(p_listing uuid) returns jsonb
language sql stable set search_path = '' as $$
    select jsonb_build_object('path', a.storage_path, 'width', a.width, 'height', a.height, 'outline', to_jsonb(a.outline))
    from public.listing_aerials a where a.listing_id = p_listing
$$;

-- Unchanged, except for the photo from above.
create or replace function private.listing_card(l public.listings) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'id', l.id, 'area_name', l.area_name, 'price_ugx', l.price_ugx, 'size_m2', l.size_m2, 'purpose', l.purpose,
        'tenure', f.tenure, 'interest', f.interest, 'status', l.status,
        'approx_latitude', l.approx_latitude, 'approx_longitude', l.approx_longitude, 'reviewed_at', l.reviewed_at,
        'photo', (select p.storage_path from public.listing_photos p where p.listing_id = l.id order by p.created_at, p.id limit 1),
        'aerial', private.listing_aerial(l.id))
    from public.land_files f where f.id = l.land_file_id
$$;

create or replace function public.review_listing(p_listing_id uuid) returns jsonb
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
        'aerial', private.listing_aerial(l.id),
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
