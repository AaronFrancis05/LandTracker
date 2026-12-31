-- Everything happens inside the app, with an account. A link only invites: the first account that opens it takes it,
-- and after that it works for nobody else. Without an account nothing of a land file, a visit, a call, an agreement,
-- a report or a listing can be opened.

alter table public.helper_grants add column helper_user_id uuid references auth.users (id) on delete set null;
create index helper_grants_helper_user_idx on public.helper_grants (helper_user_id);
comment on column public.helper_grants.helper_user_id is 'The account of a person who took the link of a visit. The next visits go straight to it. A company has professional_id.';
alter table public.must_agree add column user_id uuid references auth.users (id) on delete set null;
create index must_agree_user_idx on public.must_agree (user_id);
comment on column public.must_agree.user_id is 'The account that took the link and answers. Never the seller.';

-- ---------------------------------------------------------------- one side in each sale

-- The land is their own, they are a buyer of it, or they already help the other side.
create function private.account_on_other_side(p_user uuid, p_file uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from private.sale_of(p_file) s join public.helper_sides h on h.sale_file_id = s.sale_file_id join public.professionals p on p.id = h.professional_id
        where p.user_id = p_user and h.side <> s.side
    ) or exists (
        select 1 from private.sale_of(p_file) s join public.land_files f on f.id in (s.sale_file_id, p_file) where f.owner_id = p_user
    ) or exists (
        select 1 from private.sale_of(p_file) s join public.listings l on l.land_file_id = s.sale_file_id join public.enquiries e on e.listing_id = l.id where e.buyer_id = p_user
    ) or exists (
        select 1 from private.sale_of(p_file) s join public.helper_grants g on g.helper_user_id = p_user and g.side <> s.side
        cross join lateral private.sale_of(g.land_file_id) other where other.sale_file_id = s.sale_file_id
    ) or exists (
        -- The family of the seller does not look at the land for the buyer.
        select 1 from private.sale_of(p_file) s join public.listings l on l.land_file_id = s.sale_file_id join public.must_agree m on m.listing_id = l.id
        where s.side = 'buyer' and m.user_id = p_user and m.removed_at is null
    )
$$;
create or replace function private.on_other_side(p_professional uuid, p_file uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select coalesce((select private.account_on_other_side(p.user_id, p_file) from public.professionals p where p.id = p_professional), false)
$$;

-- ---------------------------------------------------------------- visits

-- Only the account that took the visit, or the company that was asked. A link by itself opens nothing any more.
create or replace function private.task_for(p_token text, p_task uuid) returns public.visit_tasks
language sql stable security definer set search_path = '' as $$
    select x.* from public.visit_tasks x
    where p_token is null and x.id = p_task and private.task_open(x) and exists (
        select 1 from public.helper_grants g left join public.professionals p on p.id = g.professional_id
        where g.id = x.grant_id and auth.uid() in (g.helper_user_id, p.user_id))
$$;

-- The first account that opens the link takes the visit. Null: the link is wrong, old or cancelled.
create function public.take_visit(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    task public.visit_tasks;
    helper public.helper_grants;
begin
    if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
    select x.* into task from public.visit_tasks x where x.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and private.task_open(x);
    if task.id is null then return null; end if;
    -- Two accounts can open the same link in the same moment. Only one of them gets it.
    select g.* into helper from public.helper_grants g where g.id = task.grant_id for update;
    if helper.helper_user_id = auth.uid() then return jsonb_build_object('id', task.id); end if;
    if helper.helper_user_id is not null then return '{"refused": "taken"}'; end if;
    if helper.owner_id = auth.uid() then return '{"refused": "own"}'; end if;
    if private.account_on_other_side(auth.uid(), helper.land_file_id) then return '{"refused": "side"}'; end if;
    update public.helper_grants set helper_user_id = auth.uid() where id = helper.id;
    return jsonb_build_object('id', task.id);
end $$;

-- Somebody who took a link before has an account, so the visit goes straight to it.
create or replace function public.ask_visit(p_grant_id uuid, p_visit_at timestamptz, p_asks text[], p_extra text default null) returns jsonb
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
    if helper.helper_user_id is not null then perform private.tell(helper.helper_user_id, 'task', task_id); end if;
    return jsonb_build_object('id', task_id, 'token', case when helper.kind = 'person' and helper.helper_user_id is null then private.new_visit_link(task_id) end);
end $$;

-- A new link stops the old one, and the account that took it. What that account wrote and was not sent goes away,
-- so one report is never the words of two people.
create or replace function public.new_task_link(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
    task public.visit_tasks := private.my_task(p_id);
    helper public.helper_grants := private.my_grant(task.grant_id);
begin
    perform private.require_helpers();
    if task.sent_at is not null or task.cancelled_at is not null or helper.kind <> 'person' then
        raise exception 'This visit has no link' using errcode = '23514';
    end if;
    if helper.helper_user_id is not null then
        update public.helper_grants set helper_user_id = null where id = helper.id;
        delete from public.visit_photos p using public.visit_tasks x where p.task_id = x.id and x.grant_id = helper.id and x.sent_at is null;
        update public.visit_tasks set opened_at = null, lives_there = null, road = null, size_m2 = null, seller_is = null, neighbours = default,
            other_buyer = null, lc1_met = null, lc1_words = null, extra_answer = null
        where grant_id = helper.id and sent_at is null;
    end if;
    return private.new_visit_link(task.id);
end $$;

-- The owner also sees which account took the link, so a link that went to the wrong person is noticed.
alter function private.task_report(public.visit_tasks) rename to task_report_answers;
create function private.task_report(x public.visit_tasks) returns jsonb
language sql stable security definer set search_path = '' as $$
    select private.task_report_answers(x) || jsonb_build_object('taken', g.helper_user_id is not null,
        'taken_by', (select nullif(btrim(p.display_name), '') from public.profiles p where p.id = g.helper_user_id))
    from public.helper_grants g where g.id = x.grant_id
$$;

-- Only the account that makes the visit adds its photos.
create or replace function private.can_add_visit_photo(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.visit_tasks x where x.folder::text = p_folder and (private.task_for(null, x.id)).id is not null)
        and (select count(*) from storage.objects o where o.bucket_id = 'visit-photos' and starts_with(o.name, p_folder || '/')) < 60
$$;

-- ---------------------------------------------------------------- the video call

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in ('message', 'client_message', 'visit', 'visit_answer', 'listing_live', 'listing_back', 'listing_removed',
    'new_land', 'agreed', 'job', 'offer', 'chosen', 'done', 'client', 'client_answer', 'task', 'found', 'call', 'call_me', 'pro_result', 'review', 'review_pro'));

-- The same as before. Both sides have an account now, so whoever is waited for is told.
create or replace function public.call_step(p_session uuid default null, p_to uuid default null, p_sdp text default null, p_token text default null, p_task_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    mine record;
    helper public.helper_grants;
    was_here boolean;
    other public.visit_calls;
begin
    -- What is left behind when an app closes in the middle.
    delete from public.visit_calls where seen_at < now() - interval '1 hour';
    select * into mine from private.call_side(p_token, p_task_id);
    if mine.task_id is null then return null; end if;
    if p_session is null then
        delete from public.visit_calls c where c.task_id = mine.task_id and c.side = mine.side;
        return null;
    end if;
    select * into other from public.visit_calls c where c.task_id = mine.task_id and c.side <> mine.side and c.seen_at > now() - interval '20 seconds';
    was_here := exists (select 1 from public.visit_calls c where c.task_id = mine.task_id and c.side = mine.side and c.seen_at > now() - interval '2 minutes');

    insert into public.visit_calls as c (task_id, side, session, to_session, sdp) values (mine.task_id, mine.side, p_session, p_to, p_sdp)
    on conflict on constraint visit_calls_pkey do update set
        to_session = case when excluded.sdp is null and c.session = excluded.session then c.to_session else excluded.to_session end,
        sdp = case when excluded.sdp is null and c.session = excluded.session then c.sdp else excluded.sdp end,
        session = excluded.session, seen_at = now(), joined_at = case when was_here then c.joined_at else now() end;

    select g.* into helper from public.helper_grants g where g.id = mine.grant_id;
    if not was_here and other.task_id is null then
        if mine.side = 'helper' then
            perform private.tell(helper.owner_id, 'call', mine.task_id, helper.land_file_id);
        else
            perform private.tell(coalesce(helper.helper_user_id, (select p.user_id from public.professionals p where p.id = helper.professional_id)), 'call_me', mine.task_id);
        end if;
    end if;
    -- The owner answered: they see each other now. One line in the log for one call.
    if mine.side = 'owner' and p_sdp is not null and not exists (
        select 1 from public.helper_log x where x.grant_id = helper.id and x.action = 'video_call' and x.created_at > now() - interval '30 minutes') then
        perform private.log_help(helper.id, 'video_call', jsonb_build_object('task_id', mine.task_id));
    end if;
    return jsonb_build_object('side', mine.side, 'other', case when other.task_id is not null then jsonb_build_object('session', other.session, 'to', other.to_session, 'sdp', other.sdp) end);
end $$;

-- ---------------------------------------------------------------- who must agree

drop function public.open_agree(text), public.answer_agree(text, text), private.agree_link(text);

-- A new link stops the old one. Whoever said no answers from the same account, so nobody else can turn a no into a yes.
create or replace function public.ask_must_agree(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
    person public.must_agree := private.my_must_agree(p_id);
    new_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
    perform private.require_marketplace();
    if person.answer = 'yes' then raise exception 'This person has already agreed' using errcode = '23514'; end if;
    update public.must_agree set token_hash = encode(extensions.digest(new_token, 'sha256'), 'hex'), asked_at = now(), expires_at = now() + interval '30 days',
        user_id = case when answer = 'no' then user_id end
    where id = person.id;
    return new_token;
end $$;

create function private.agree_open(m public.must_agree) returns boolean
language sql stable security definer set search_path = '' as $$
    select m.removed_at is null and m.expires_at > now() and private.marketplace_on()
$$;

create function public.take_agree(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare person public.must_agree;
begin
    if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
    select m.* into person from public.must_agree m where m.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and private.agree_open(m) for update;
    if person.id is null then return null; end if;
    if person.user_id = auth.uid() then return jsonb_build_object('id', person.id); end if;
    if person.user_id is not null then return '{"refused": "taken"}'; end if;
    if exists (select 1 from public.listings l where l.id = person.listing_id and l.seller_id = auth.uid()) then return '{"refused": "own"}'; end if;
    -- One account answers for one person.
    if exists (select 1 from public.must_agree m where m.listing_id = person.listing_id and m.user_id = auth.uid() and m.removed_at is null) then return '{"refused": "twice"}'; end if;
    update public.must_agree set user_id = auth.uid() where id = person.id;
    return jsonb_build_object('id', person.id);
end $$;

create function private.my_agree(p_id uuid) returns public.must_agree
language sql stable security definer set search_path = '' as $$
    select m.* from public.must_agree m where m.id = p_id and m.user_id = auth.uid() and private.agree_open(m)
$$;
create function public.open_agree(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('name', m.name, 'relation', m.relation, 'answer', m.answer, 'area_name', l.area_name, 'size_m2', l.size_m2,
        'seller_name', (select nullif(btrim(p.display_name), '') from public.profiles p where p.id = l.seller_id))
    from private.my_agree(p_id) m join public.listings l on l.id = m.listing_id
$$;
create function public.answer_agree(p_id uuid, p_answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare person public.must_agree := private.my_agree(p_id);
begin
    if person.id is null then raise exception 'You cannot answer this any more' using errcode = 'P0002'; end if;
    if p_answer is null or p_answer not in ('yes', 'no') then raise exception 'Answer yes or no' using errcode = '22023'; end if;
    update public.must_agree set answer = p_answer, answered_at = now() where id = person.id;
    -- They may change their mind. A no takes the land out of the search at once.
    if p_answer = 'no' then
        update public.listings set status = 'paused', status_reason = 'person_said_no'
        where id = person.listing_id and status in ('live', 'under_offer', 'in_review');
    end if;
end $$;

-- ---------------------------------------------------------------- what others ask of me

create function public.asked_of_me() returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'visits', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'visit_at', x.visit_at, 'can_video', g.can_video, 'area_name', private.area_of(f),
                'owner_name', (select nullif(btrim(p.display_name), '') from public.profiles p where p.id = g.owner_id)) order by x.visit_at), '[]')
            from public.visit_tasks x join public.helper_grants g on g.id = x.grant_id join public.land_files f on f.id = g.land_file_id
            where (private.task_for(null, x.id)).id is not null),
        'agrees', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'area_name', l.area_name, 'answer', m.answer,
                'seller_name', (select nullif(btrim(p.display_name), '') from public.profiles p where p.id = l.seller_id)) order by m.asked_at desc), '[]')
            from public.must_agree m join public.listings l on l.id = m.listing_id where m.user_id = auth.uid() and private.agree_open(m)))
$$;

-- ---------------------------------------------------------------- access

revoke execute on function public.take_visit(text), public.take_agree(text), public.open_agree(uuid), public.answer_agree(uuid, text), public.asked_of_me() from public, anon, authenticated;
grant execute on function public.take_visit(text), public.take_agree(text), public.open_agree(uuid), public.answer_agree(uuid, text), public.asked_of_me() to authenticated;

revoke execute on function public.get_shared_report(text), public.search_listings(text, bigint, bigint, numeric, numeric, text, text, integer), public.get_listing(uuid),
    public.open_task(text, uuid), public.save_task(jsonb, text, uuid), public.add_task_photo(text, text, double precision, double precision, text, uuid), public.send_task(text, uuid),
    public.can_call(text, uuid), public.call_step(uuid, uuid, text, text, uuid) from public, anon;

drop policy "landtracker see listing photos" on storage.objects;
create policy "landtracker see listing photos" on storage.objects for select to authenticated
    using (bucket_id = 'listing-photos' and private.can_see_listing_photo(name));
drop policy "landtracker add visit photos" on storage.objects;
create policy "landtracker add visit photos" on storage.objects for insert to authenticated
    with check (bucket_id = 'visit-photos' and private.can_add_visit_photo((storage.foldername(name))[1]));
