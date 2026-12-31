-- ---------------------------------------------------------------- access

-- Most of these tables have no policy at all: they are only read and changed through the functions, which check who asks.

create function private.is_my_request(p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.helper_requests r where r.id = p_request and r.asker_id = (select auth.uid()))
$$;
grant select, insert (id, request_id, kind, name), update (state), delete on public.survey_guests to authenticated;
create policy "guests of own survey" on public.survey_guests for all to authenticated using (private.is_my_request(request_id)) with check (private.is_my_request(request_id));

grant select, insert (id, land_file_id, step, done_on), update (done_on), delete on public.purchase_steps to authenticated;
create policy "steps of own files" on public.purchase_steps for all to authenticated using (private.owns_file(land_file_id)) with check (private.owns_file(land_file_id));

-- For "Download my data". Each person reads only their own rows.
grant select on public.professionals to authenticated;
create policy "own professional record" on public.professionals for select to authenticated using (user_id = (select auth.uid()));
grant select on public.helper_requests to authenticated;
create policy "own requests" on public.helper_requests for select to authenticated using (asker_id = (select auth.uid()));
grant select on public.helper_grants to authenticated;
create policy "own helpers" on public.helper_grants for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.helper_log to authenticated;
create policy "log of own helpers" on public.helper_log for select to authenticated using (exists (select 1 from public.helper_grants g where g.id = grant_id and g.owner_id = (select auth.uid())));

do $$
declare f regprocedure;
begin
    for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
        'find_helpers', 'get_helper', 'report_helper', 'my_pro', 'save_pro', 'add_pro_paper', 'submit_pro', 'ask_helpers', 'my_requests', 'get_request', 'choose_offer', 'cancel_request',
        'my_jobs', 'get_job', 'answer_job', 'decline_job', 'send_plan', 'finish_job', 'put_survey_on_listing', 'choose_company', 'add_person_helper', 'change_grant', 'stop_grant', 'answer_client',
        'my_helpers', 'get_helper_log', 'my_clients', 'get_client', 'client_messages', 'client_answer', 'client_visit', 'client_price', 'client_photo', 'ask_visit', 'cancel_task', 'new_task_link',
        'open_task', 'save_task', 'add_task_photo', 'send_task', 'my_visits', 'rate_helper', 'pro_queue', 'review_pro', 'record_pro_check', 'decide_pro', 'decide_pro_report', 'open_id_photo')
    loop
        execute format('revoke execute on function %s from public, anon', f);
        execute format('grant execute on function %s to authenticated', f);
    end loop;
end $$;
-- The person with a link has no account.
grant execute on function public.open_task(text, uuid), public.save_task(jsonb, text, uuid), public.add_task_photo(text, text, double precision, double precision, text, uuid), public.send_task(text, uuid) to anon;

-- ---------------------------------------------------------------- file storage

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
    ('pro-papers', 'pro-papers', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']),
    ('helper-files', 'helper-files', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']),
    ('visit-photos', 'visit-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- pro-papers: <user id>/<paper id>.<extension>. The person themself and a reviewer.
create policy "landtracker add own pro papers" on storage.objects for insert to authenticated
    with check (bucket_id = 'pro-papers' and (storage.foldername(name))[1] = (select auth.uid())::text and private.helpers_on());
create policy "landtracker read pro papers" on storage.objects for select to authenticated
    using (bucket_id = 'pro-papers' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_reviewer()));

-- helper-files: <request id>/... from the chosen surveyor, or <grant id>/... from a company that may add photos.
create function private.can_add_helper_file(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
    select private.helpers_on() and (
        exists (select 1 from public.helper_offers o join public.helper_requests r on r.id = o.request_id join public.professionals p on p.id = o.professional_id
                where r.id::text = p_folder and o.status = 'chosen' and r.status = 'booked' and p.user_id = auth.uid())
        or exists (select 1 from public.helper_grants g join public.professionals p on p.id = g.professional_id
                where g.id::text = p_folder and p.user_id = auth.uid() and private.grant_live(g) and g.can_photo))
        and (select count(*) from storage.objects o where o.bucket_id = 'helper-files' and starts_with(o.name, p_folder || '/')) < 100
$$;
create function private.can_see_helper_file(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.helper_requests r where r.id::text = p_folder and (r.asker_id = auth.uid() or exists (
            select 1 from public.helper_offers o join public.professionals p on p.id = o.professional_id where o.request_id = r.id and o.status = 'chosen' and p.user_id = auth.uid())))
        or exists (select 1 from public.helper_grants g where g.id::text = p_folder and (g.owner_id = auth.uid() or exists (select 1 from public.professionals p where p.id = g.professional_id and p.user_id = auth.uid())))
        -- A reviewer compares the plan with the listing it is on.
        or (private.is_reviewer() and exists (select 1 from public.listings l where l.survey_request_id::text = p_folder and l.status in ('in_review', 'live', 'under_offer', 'paused')))
$$;
create policy "landtracker add helper files" on storage.objects for insert to authenticated
    with check (bucket_id = 'helper-files' and private.can_add_helper_file((storage.foldername(name))[1]));
create policy "landtracker read helper files" on storage.objects for select to authenticated
    using (bucket_id = 'helper-files' and private.can_see_helper_file((storage.foldername(name))[1]));

-- visit-photos: <folder of the visit>/<photo id>.jpg. Only while the visit is open, and only the owner can look at them.
create function private.can_add_visit_photo(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.visit_tasks x where x.folder::text = p_folder and private.task_open(x))
        and (select count(*) from storage.objects o where o.bucket_id = 'visit-photos' and starts_with(o.name, p_folder || '/')) < 60
$$;
create function private.can_see_visit_photo(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.visit_tasks x join public.helper_grants g on g.id = x.grant_id where x.folder::text = p_folder and x.sent_at is not null and g.owner_id = auth.uid())
$$;
create policy "landtracker add visit photos" on storage.objects for insert to anon, authenticated
    with check (bucket_id = 'visit-photos' and private.can_add_visit_photo((storage.foldername(name))[1]));
create policy "landtracker read visit photos" on storage.objects for select to authenticated
    using (bucket_id = 'visit-photos' and private.can_see_visit_photo((storage.foldername(name))[1]));

-- An advocate reads the papers of a land file only while they work on it. Never the seller's ID.
create function private.advocate_reads(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
    select private.helpers_on() and exists (
        select 1 from public.documents d join public.helper_requests r on r.land_file_id = d.land_file_id and r.kind = 'advocate' and r.status = 'booked'
        join public.helper_offers o on o.request_id = r.id and o.status = 'chosen' join public.professionals p on p.id = o.professional_id
        where d.storage_path = p_path and d.check_id is distinct from 'seller_identity' and p.user_id = auth.uid())
$$;
create policy "landtracker advocate reads papers" on storage.objects for select to authenticated
    using (bucket_id = 'land-documents' and private.advocate_reads(name));

-- A reviewer opens an ID only after it was written down that they do.
drop policy "landtracker reviewer reads seller id" on storage.objects;
create policy "landtracker reviewer reads seller id" on storage.objects for select to authenticated
    using (bucket_id = 'seller-id' and private.just_opened_id(name));
