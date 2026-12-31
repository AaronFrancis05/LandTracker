-- The video call at the land, notifications on the phone, and links by text message.
-- Nothing here makes land public, and no notification or text carries what somebody wrote.

alter table public.app_settings
    -- Version 2: Ttaka sends the links by text message itself. Off until the account that pays for them exists.
    add column texts_enabled boolean not null default false,
    -- Where the function that sends notifications is. Not a secret. Empty: nothing is sent.
    add column notify_url text check (notify_url ~ '^https://');

-- ---------------------------------------------------------------- the video call

-- How two phones find each other for one visit: one row for each side, only while the page is open.
-- Picture and sound never pass through here and are never kept.
create table public.visit_calls (
    task_id uuid not null references public.visit_tasks (id) on delete cascade,
    side text not null check (side in ('owner', 'helper')),
    session uuid not null,
    -- Which session of the other side these words are for.
    to_session uuid,
    sdp text check (char_length(sdp) <= 30000),
    joined_at timestamptz not null default now(),
    seen_at timestamptz not null default now(),
    primary key (task_id, side)
);
alter table public.visit_calls enable row level security;
revoke all on public.visit_calls from anon, authenticated;
comment on table public.visit_calls is 'Only through call_step, which checks who asks and whether the owner still allows video.';

alter table public.helper_log drop constraint helper_log_action_check;
alter table public.helper_log add constraint helper_log_action_check check (action in ('chosen', 'accepted', 'declined', 'changed', 'stopped', 'message', 'visit_accepted', 'visit_declined',
    'visit_proposed', 'photo', 'price', 'visit_asked', 'visit_cancelled', 'visit_opened', 'visit_sent', 'video_call'));

-- Only for an open visit, only while the owner lets this helper use video. Everybody else gets nothing.
create function private.call_side(p_token text, p_task uuid) returns table (task_id uuid, side text, grant_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare
    task public.visit_tasks := private.task_for(p_token, p_task);
    is_side text := 'helper';
begin
    if task.id is null and p_token is null then
        select x.* into task from public.visit_tasks x join public.helper_grants g on g.id = x.grant_id
        where x.id = p_task and g.owner_id = auth.uid() and private.task_open(x);
        is_side := 'owner';
    end if;
    return query select task.id, is_side, g.id from public.helper_grants g where g.id = task.grant_id and g.can_video;
end $$;

create function public.can_call(p_token text default null, p_task_id uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from private.call_side(p_token, p_task_id))
$$;

-- Says "I am here", leaves words for the other side and gives back theirs. Without a session it says "I am gone".
-- Null means that the call is not allowed, or not any more: the page ends it.
create function public.call_step(p_session uuid default null, p_to uuid default null, p_sdp text default null, p_token text default null, p_task_id uuid default null) returns jsonb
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
    -- Somebody with a link has no account, so only the owner can be told.
    if mine.side = 'helper' and not was_here and other.task_id is null then
        perform private.tell(helper.owner_id, 'call', mine.task_id, helper.land_file_id);
    end if;
    -- The owner answered: they see each other now. One line in the log for one call.
    if mine.side = 'owner' and p_sdp is not null and not exists (
        select 1 from public.helper_log x where x.grant_id = helper.id and x.action = 'video_call' and x.created_at > now() - interval '30 minutes') then
        perform private.log_help(helper.id, 'video_call', jsonb_build_object('task_id', mine.task_id));
    end if;
    return jsonb_build_object('side', mine.side, 'other', case when other.task_id is not null then jsonb_build_object('session', other.session, 'to', other.to_session, 'sdp', other.sdp) end);
end $$;

-- The same as before, and whether the helper may show the land by video.
create or replace function public.open_task(p_token text default null, p_task_id uuid default null) returns jsonb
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
    select jsonb_build_object('id', task.id, 'folder', task.folder, 'visit_at', task.visit_at, 'asks', task.asks, 'extra', task.extra, 'can_video', g.can_video,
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

-- ---------------------------------------------------------------- notifications

-- The phones of one person that asked to be told.
create table public.push_devices (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    token text not null unique check (char_length(token) between 20 and 4096),
    platform text not null check (platform in ('android', 'ios')),
    created_at timestamptz not null default now()
);
create index push_devices_user_idx on public.push_devices (user_id);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant select on public.push_devices to authenticated;
create policy "own phones" on public.push_devices for select to authenticated using (user_id = (select auth.uid()));

-- What still has to be sent. A line goes away when it is sent, and after a day in any case.
create table public.notifications (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    kind text not null check (kind in ('message', 'client_message', 'visit', 'visit_answer', 'listing_live', 'listing_back', 'listing_removed', 'new_land', 'agreed', 'job', 'offer', 'chosen', 'done',
        'client', 'client_answer', 'task', 'found', 'call', 'pro_result', 'review', 'review_pro')),
    -- Which page to open. Never what was written there.
    about uuid,
    land uuid,
    created_at timestamptz not null default now()
);
create index notifications_created_idx on public.notifications (created_at);
create index notifications_user_idx on public.notifications (user_id);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
comment on table public.notifications is 'Only for the function that sends them.';

-- A phone belongs to the person who is signed in on it now, so the one before gets nothing on it any more.
create function public.save_device(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
    insert into public.push_devices (user_id, token, platform) values (auth.uid(), p_token, p_platform)
    on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, created_at = now();
    delete from public.push_devices where id in (select d.id from public.push_devices d where d.user_id = auth.uid() order by d.created_at desc offset 10);
end $$;
create function public.remove_device(p_token text) returns void
language sql security definer set search_path = '' as $$
    delete from public.push_devices where token = p_token and user_id = auth.uid()
$$;

-- Nobody is told about what they did themself, and nothing is kept for somebody who did not ask to be told.
create function private.tell(p_user uuid, p_kind text, p_about uuid default null, p_land uuid default null) returns void
language sql security definer set search_path = '' as $$
    insert into public.notifications (user_id, kind, about, land)
    select p_user, p_kind, p_about, p_land
    where p_user is distinct from auth.uid() and exists (select 1 from public.push_devices d where d.user_id = p_user)
$$;

-- Wakes the function that sends. It takes no orders: it only sends what waits here. So it needs no secret.
create function private.ring() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target text := (select notify_url from public.app_settings);
begin
    if target is not null and to_regproc('net.http_post') is not null and exists (select 1 from added) then
        execute 'select net.http_post(url := $1, body := ''{}''::jsonb)' using target;
    end if;
    return null;
exception when others then
    raise warning 'Notifications were not sent: %', sqlerrm;
    return null;
end $$;
create trigger ring after insert on public.notifications referencing new table as added for each statement execute function private.ring();

do $$ begin
    if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net with schema extensions; end if;
exception when others then raise notice 'pg_net is not here, so nothing is sent from this database';
end $$;

-- The one place that says whether land fits what somebody waits for.
create function private.alert_fits(a public.land_alerts, l public.listings) returns boolean
language sql stable security definer set search_path = '' as $$
    select private.is_public(l) and l.seller_id <> a.user_id
        and (btrim(a.area) = '' or strpos(lower(concat_ws(' ', l.area_name, f.district)), lower(btrim(a.area))) > 0)
        and (a.min_price is null or l.price_ugx >= a.min_price) and (a.max_price is null or l.price_ugx <= a.max_price)
        and (a.min_size is null or l.size_m2 >= a.min_size) and (a.max_size is null or l.size_m2 <= a.max_size)
        and (a.tenure is null or f.tenure = a.tenure) and (a.purpose is null or l.purpose = a.purpose)
    from public.land_files f where f.id = l.land_file_id
$$;
create or replace function public.my_alerts() returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'area', a.area, 'tenure', a.tenure, 'purpose', a.purpose,
        'min_price', a.min_price, 'max_price', a.max_price, 'min_size', a.min_size, 'max_size', a.max_size, 'seen_at', a.seen_at,
        'fresh', (select count(*) from public.listings l where l.reviewed_at > a.seen_at and private.alert_fits(a, l))) order by a.created_at desc), '[]')
    from public.land_alerts a where a.user_id = auth.uid()
$$;

create function private.tell_reviewers(p_kind text, p_about uuid, p_not uuid) returns void
language sql security definer set search_path = '' as $$
    select private.tell(p.id, p_kind, p_about) from public.profiles p where p.role = 'reviewer' and p.id <> p_not
$$;

-- One function for every table. Whatever goes wrong here never stops what the person was doing.
create function private.tell_about() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
    deal record;
    owner uuid;
    pro uuid;
begin
    case tg_table_name
        when 'messages' then
            select e.buyer_id, l.seller_id, l.land_file_id into deal from public.enquiries e join public.listings l on l.id = e.listing_id where e.id = new.enquiry_id;
            perform private.tell(case when new.sender_id = deal.buyer_id then deal.seller_id else deal.buyer_id end, 'message', new.enquiry_id);
            -- A company that answers for the seller.
            if new.sender_id = deal.buyer_id then
                perform private.tell(p.user_id, 'client_message', g.id) from public.helper_grants g join public.professionals p on p.id = g.professional_id
                where g.land_file_id = deal.land_file_id and g.can_message and private.grant_live(g);
            end if;
        when 'visits' then
            select e.buyer_id, l.seller_id into deal from public.enquiries e join public.listings l on l.id = e.listing_id where e.id = new.enquiry_id;
            if tg_op = 'INSERT' then
                perform private.tell(case when new.proposed_by = deal.buyer_id then deal.seller_id else deal.buyer_id end, 'visit', new.enquiry_id);
            elsif new.status is distinct from old.status and new.status in ('accepted', 'declined') then
                perform private.tell(new.proposed_by, 'visit_answer', new.enquiry_id);
            end if;
        when 'listings' then
            if new.status = old.status then return null; end if;
            if new.status = 'in_review' then
                perform private.tell_reviewers('review', new.id, new.seller_id);
            elsif old.status = 'in_review' and new.status = 'live' then
                perform private.tell(new.seller_id, 'listing_live', new.id, new.land_file_id);
                insert into public.notifications (user_id, kind)
                select distinct a.user_id, 'new_land' from public.land_alerts a
                where private.alert_fits(a, new) and exists (select 1 from public.push_devices d where d.user_id = a.user_id);
            elsif old.status = 'in_review' and new.status = 'draft' then
                perform private.tell(new.seller_id, 'listing_back', new.id, new.land_file_id);
            elsif new.status = 'removed' then
                perform private.tell(new.seller_id, 'listing_removed', new.id, new.land_file_id);
            end if;
        when 'must_agree' then
            if new.answer is not null and new.answered_at is distinct from old.answered_at then
                perform private.tell(l.seller_id, 'agreed', l.id, l.land_file_id) from public.listings l where l.id = new.listing_id;
            end if;
        when 'helper_offers' then
            select r.asker_id into owner from public.helper_requests r where r.id = new.request_id;
            select p.user_id into pro from public.professionals p where p.id = new.professional_id;
            if tg_op = 'INSERT' then
                perform private.tell(pro, 'job', new.id);
            elsif new.status is distinct from old.status and new.status = 'offered' then
                perform private.tell(owner, 'offer', new.request_id);
            elsif new.status is distinct from old.status and new.status = 'chosen' then
                perform private.tell(pro, 'chosen', new.id);
            end if;
        when 'helper_requests' then
            if new.status = 'done' and old.status <> 'done' then perform private.tell(new.asker_id, 'done', new.id); end if;
        when 'helper_grants' then
            if tg_op = 'INSERT' then
                perform private.tell(p.user_id, 'client', new.id) from public.professionals p where p.id = new.professional_id;
            elsif old.status = 'asked' and new.status in ('active', 'declined') then
                perform private.tell(new.owner_id, 'client_answer', new.id);
            end if;
        when 'visit_tasks' then
            if tg_op = 'INSERT' then
                perform private.tell(p.user_id, 'task', new.id) from public.helper_grants g join public.professionals p on p.id = g.professional_id where g.id = new.grant_id;
            elsif old.sent_at is null and new.sent_at is not null then
                perform private.tell(g.owner_id, 'found', new.id, g.land_file_id) from public.helper_grants g where g.id = new.grant_id;
            end if;
        when 'professionals' then
            if new.status = old.status then return null; end if;
            if new.status = 'pending' then
                perform private.tell_reviewers('review_pro', new.id, new.user_id);
            elsif old.status = 'pending' and new.status in ('approved', 'rejected') then
                perform private.tell(new.user_id, 'pro_result', new.id);
            end if;
    end case;
    return null;
exception when others then
    raise warning 'Nobody was told about %: %', tg_table_name, sqlerrm;
    return null;
end $$;
create trigger tell_about after insert on public.messages for each row execute function private.tell_about();
create trigger tell_about after insert or update of status on public.visits for each row execute function private.tell_about();
create trigger tell_about after update of status on public.listings for each row execute function private.tell_about();
create trigger tell_about after update of answered_at on public.must_agree for each row execute function private.tell_about();
create trigger tell_about after insert or update of status on public.helper_offers for each row execute function private.tell_about();
create trigger tell_about after update of status on public.helper_requests for each row execute function private.tell_about();
create trigger tell_about after insert or update of status on public.helper_grants for each row execute function private.tell_about();
create trigger tell_about after insert or update of sent_at on public.visit_tasks for each row execute function private.tell_about();
create trigger tell_about after update of status on public.professionals for each row execute function private.tell_about();

-- Only for the function that sends. What is taken is gone from here, so nothing is sent twice.
create function public.take_notifications() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare taken jsonb;
begin
    delete from public.notifications where created_at < now() - interval '1 day';
    with gone as (
        delete from public.notifications where id in (select n.id from public.notifications n order by n.created_at limit 200 for update skip locked) returning *
    )
    select jsonb_agg(jsonb_build_object('kind', g.kind, 'about', g.about, 'land', g.land,
        'devices', (select jsonb_agg(jsonb_build_object('token', d.token, 'platform', d.platform)) from public.push_devices d where d.user_id = g.user_id)))
    into taken from gone g;
    return coalesce(taken, '[]');
end $$;
-- The app is not on these phones any more.
create function public.forget_devices(p_tokens text[]) returns void
language sql security definer set search_path = '' as $$
    delete from public.push_devices where token = any (p_tokens)
$$;

-- ---------------------------------------------------------------- text messages (version 2)

-- Only to count. Never the number or the words.
create table public.sent_texts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    created_at timestamptz not null default now()
);
create index sent_texts_user_idx on public.sent_texts (user_id, created_at);
alter table public.sent_texts enable row level security;
revoke all on public.sent_texts from anon, authenticated;

create function public.count_text() returns void
language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
    if not (select texts_enabled from public.app_settings) then raise exception 'Text messages are not switched on' using errcode = '42501'; end if;
    -- One at a time for each person, so two at once cannot both be the last one.
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 7));
    delete from public.sent_texts where created_at < now() - interval '1 day';
    if (select count(*) from public.sent_texts where user_id = auth.uid()) >= 20 then
        raise exception 'You sent 20 text messages today. Try again tomorrow, or share the link yourself.' using errcode = '23514';
    end if;
    insert into public.sent_texts (user_id) values (auth.uid());
end $$;

-- ---------------------------------------------------------------- access

revoke execute on function public.can_call(text, uuid), public.call_step(uuid, uuid, text, text, uuid), public.save_device(text, text), public.remove_device(text), public.count_text(),
    public.take_notifications(), public.forget_devices(text[]) from public, anon, authenticated;
grant execute on function public.save_device(text, text), public.remove_device(text), public.count_text() to authenticated;
-- The person with a link has no account.
grant execute on function public.can_call(text, uuid), public.call_step(uuid, uuid, text, text, uuid) to anon, authenticated;
grant execute on function public.take_notifications(), public.forget_devices(text[]) to service_role;
