-- The video call, notifications and the count of text messages. S sells, B buys from abroad, X is a stranger, R reviews, C is a company.
create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
    perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user)::text end, true);
    execute format('set local role %I', case when p_user is null then 'anon' else 'authenticated' end);
end $$;
grant execute on function pg_temp.act_as(uuid) to public;
create function pg_temp.check_that(p_ok boolean, p_what text) returns void language plpgsql as $$
begin if p_ok is not true then raise exception 'FAILED: %', p_what; end if; end $$;
grant execute on function pg_temp.check_that(boolean, text) to public;
create function pg_temp.blocked(p_sql text) returns boolean language plpgsql as $$
declare n bigint;
begin
    execute p_sql;
    get diagnostics n = row_count;
    return n = 0;
exception when insufficient_privilege or check_violation or no_data_found or foreign_key_violation or invalid_parameter_value then return true;
end $$;
grant execute on function pg_temp.blocked(text) to public;
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000006' || p)::uuid $$;
grant execute on function pg_temp.id(text) to public;
create temp table kept (name text primary key, value text) on commit drop;
grant all on kept to public;
create function pg_temp.the(p text) returns text language sql stable as $$ select value from kept where name = p $$;
grant execute on function pg_temp.the(text) to public;
-- What waits to be sent to somebody, and an empty list after it.
create function pg_temp.told(p_user text) returns text language plpgsql security definer as $$
declare kinds text;
begin
    select coalesce(string_agg(kind, ',' order by kind), '') into kinds from public.notifications where user_id = pg_temp.id(p_user);
    delete from public.notifications where user_id = pg_temp.id(p_user);
    return kinds;
end $$;
grant execute on function pg_temp.told(text) to public;

insert into auth.users (id, email) select pg_temp.id(x), 'c' || x || '@test.invalid' from unnest(array['a1', 'b1', 'c1', 'c2', 'd1', '93']) x;
update public.profiles set role = 'reviewer' where id = pg_temp.id('d1');
update public.app_settings set helpers_enabled = true, marketplace_enabled = true;
insert into public.professionals (id, user_id, kind, name, registration_no, area_name, status) values (pg_temp.id('e3'), pg_temp.id('93'), 'company', 'Good Land', 'R', 'Kampala', 'approved');
insert into public.land_files (id, owner_id, title, tenure, interest, district, village, latitude, longitude) values
    (pg_temp.id('f1'), pg_temp.id('a1'), 'Seller plot', 'mailo', 'title', 'Wakiso', 'Nansana', 0.36, 32.51), (pg_temp.id('f2'), pg_temp.id('b1'), 'Buyer copy', 'mailo', 'title', 'Wakiso', 'Nansana', 0.36, 32.51);
insert into public.listings (id, land_file_id, seller_id, price_ugx, size_m2, purpose, area_name) values (pg_temp.id('71'), pg_temp.id('f1'), pg_temp.id('a1'), 50000000, 500, 'home', 'Nansana');
insert into public.enquiries (id, listing_id, buyer_id, buyer_file_id) values (pg_temp.id('e1'), pg_temp.id('71'), pg_temp.id('b1'), pg_temp.id('f2'));

-- ---------------------------------------------------------------- phones
select pg_temp.act_as(null);
select pg_temp.check_that(pg_temp.blocked($q$select public.save_device('token-of-a-stranger-1', 'android')$q$), 'not without an account');
select pg_temp.act_as(pg_temp.id('b1'));
select public.save_device('token-of-the-buyer-01', 'android');
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(pg_temp.blocked('select 1 from public.push_devices') and pg_temp.blocked('select 1 from public.notifications') and pg_temp.blocked('select public.take_notifications()')
    and pg_temp.blocked($q$select public.forget_devices(array['token-of-the-buyer-01'])$q$), 'another user sees no phones and no notifications');
select public.remove_device('token-of-the-buyer-01');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that((select count(*) = 1 from public.push_devices), 'nor takes one away');
select pg_temp.act_as(pg_temp.id('a1')); select public.save_device('token-of-the-seller-1', 'android');
select pg_temp.act_as(pg_temp.id('93')); select public.save_device('token-of-the-company1', 'android');
select pg_temp.act_as(pg_temp.id('d1')); select public.save_device('token-of-the-review-1', 'android');

-- ---------------------------------------------------------------- who is told
select pg_temp.act_as(pg_temp.id('b1'));
select public.send_message(pg_temp.id('e1'), 'Is it still for sale?');
select pg_temp.check_that(pg_temp.told('a1') = 'message' and pg_temp.told('b1') = '' and pg_temp.told('93') = '', 'only the other one is told about a message');
insert into kept select 'visit', public.propose_visit(pg_temp.id('e1'), now() + interval '2 days');
select pg_temp.check_that(pg_temp.told('a1') = 'visit', 'and about a visit');
select pg_temp.act_as(pg_temp.id('a1')); select public.answer_visit(pg_temp.the('visit')::uuid, 'accepted');
select pg_temp.check_that(pg_temp.told('b1') = 'visit_answer', 'and about the answer');
select pg_temp.act_as(pg_temp.id('b1'));
insert into public.land_alerts (area, tenure) values ('nansana', 'mailo'), ('wakiso', null);
insert into public.land_alerts (area) values ('gulu');
select pg_temp.act_as(pg_temp.id('c1')); insert into public.land_alerts (area) values ('nansana');
reset role;
select set_config('request.jwt.claims', '', true);
-- The rules for a review have their own test.
alter table public.listings disable trigger guard_listing;
update public.listings set status = 'in_review' where id = pg_temp.id('71');
select pg_temp.check_that(pg_temp.told('d1') = 'review' and pg_temp.told('a1') = '', 'a reviewer is told that land waits');
update public.listings set status = 'live', reviewed_at = clock_timestamp(), expires_at = now() + interval '60 days' where id = pg_temp.id('71');
select pg_temp.check_that(pg_temp.told('a1') = 'listing_live' and pg_temp.told('b1') = 'new_land', 'the seller, and once whoever waits for such land');
select pg_temp.check_that(not exists (select 1 from public.notifications), 'nobody who did not ask to be told');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that((select count(*) = 2 from jsonb_array_elements(public.my_alerts()) x where (x ->> 'fresh')::int = 1), 'the page with alerts counts the same land');
reset role;
update public.listings set status = 'paused' where id = pg_temp.id('71');
select pg_temp.check_that(pg_temp.told('a1') = '', 'nothing about a pause');
alter table public.listings enable trigger guard_listing;

-- ---------------------------------------------------------------- the call
select pg_temp.act_as(pg_temp.id('b1'));
insert into kept select 'person', public.add_person_helper(pg_temp.id('f2'), 'Okello', 'Brother', 'no', true, false, false, false, current_date + 30);
insert into kept select 'task', public.ask_visit(pg_temp.the('person')::uuid, now() + interval '1 day', '{corners}')::text;
insert into kept select 'token', pg_temp.the('task')::jsonb ->> 'token';
insert into kept select 'task_id', pg_temp.the('task')::jsonb ->> 'id';
select pg_temp.check_that(public.call_step(pg_temp.id('01'), p_task_id => pg_temp.the('task_id')::uuid) is null, 'no call while the owner did not allow video');
select pg_temp.act_as(null);
select pg_temp.check_that(pg_temp.blocked($q$select public.can_call(null, pg_temp.the('task_id')::uuid)$q$) and pg_temp.blocked($q$select public.call_step(pg_temp.id('09'), p_task_id => pg_temp.the('task_id')::uuid)$q$), 'no call without an account');
select pg_temp.act_as(pg_temp.id('c2'));
select public.take_visit(pg_temp.the('token'));
select public.save_device('token-of-the-helper-1', 'android');
select pg_temp.check_that(not public.can_call(null, pg_temp.the('task_id')::uuid) and not (public.open_task(null, pg_temp.the('task_id')::uuid) ->> 'can_video')::boolean, 'nor for the helper');
select pg_temp.act_as(pg_temp.id('b1'));
select public.change_grant(pg_temp.the('person')::uuid, '{"can_visit": true, "can_video": true}', current_date + 30);
select pg_temp.act_as(pg_temp.id('c2'));
select pg_temp.check_that(not public.can_call(pg_temp.the('token')) and public.call_step(pg_temp.id('09'), p_token => pg_temp.the('token')) is null, 'the link itself opens no call');
select pg_temp.check_that(public.can_call(null, pg_temp.the('task_id')::uuid) and public.call_step(pg_temp.id('02'), p_task_id => pg_temp.the('task_id')::uuid) = '{"side": "helper", "other": null}', 'the helper waits');
select pg_temp.check_that(pg_temp.told('b1') = 'call', 'the owner is told that somebody waits at the land');
select public.call_step(pg_temp.id('02'), p_task_id => pg_temp.the('task_id')::uuid);
select pg_temp.check_that(pg_temp.told('b1') = '', 'once, and not every few seconds');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.call_step(pg_temp.id('01'), p_task_id => pg_temp.the('task_id')::uuid) #>> '{other,session}' = pg_temp.id('02')::text, 'the owner sees the helper');
select pg_temp.act_as(pg_temp.id('c2'));
select public.call_step(pg_temp.id('02'), pg_temp.id('01'), 'offer', p_task_id => pg_temp.the('task_id')::uuid);
select public.call_step(pg_temp.id('02'), p_task_id => pg_temp.the('task_id')::uuid);
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.call_step(pg_temp.id('01'), p_task_id => pg_temp.the('task_id')::uuid) -> 'other' = jsonb_build_object('session', pg_temp.id('02'), 'to', pg_temp.id('01'), 'sdp', 'offer'), 'words stay until the next ones');
select public.call_step(pg_temp.id('01'), pg_temp.id('02'), 'answer', p_task_id => pg_temp.the('task_id')::uuid);
select pg_temp.check_that((select count(*) = 1 from public.helper_log where action = 'video_call'), 'the call is in the log');
select pg_temp.act_as(pg_temp.id('c2'));
select pg_temp.check_that(public.call_step(pg_temp.id('02'), p_task_id => pg_temp.the('task_id')::uuid) #>> '{other,sdp}' = 'answer', 'and back');
select pg_temp.check_that(public.call_step(pg_temp.id('03'), p_task_id => pg_temp.the('task_id')::uuid) is not null and pg_temp.blocked('select 1 from public.visit_calls'), 'nobody reads the table');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.call_step(pg_temp.id('01'), p_task_id => pg_temp.the('task_id')::uuid) #>> '{other,sdp}' is null, 'a new session starts without old words');
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(not public.can_call(null, pg_temp.the('task_id')::uuid) and public.call_step(pg_temp.id('08'), p_task_id => pg_temp.the('task_id')::uuid) is null and pg_temp.blocked('select 1 from public.visit_calls'), 'another user cannot join');
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(not public.can_call(null, pg_temp.the('task_id')::uuid), 'nor the seller');
select pg_temp.act_as(pg_temp.id('b1'));
select public.change_grant(pg_temp.the('person')::uuid, '{"can_visit": true, "can_video": false}', current_date + 30);
select pg_temp.act_as(pg_temp.id('c2'));
select pg_temp.check_that(public.call_step(pg_temp.id('03'), p_task_id => pg_temp.the('task_id')::uuid) is null, 'taking video away ends the call at once');
reset role;
update public.helper_grants set can_video = true where id = pg_temp.the('person')::uuid;
select pg_temp.act_as(pg_temp.id('b1'));
select public.call_step(p_task_id => pg_temp.the('task_id')::uuid);
reset role;
select pg_temp.check_that((select count(*) = 1 from public.visit_calls), 'whoever leaves is gone');
delete from public.visit_calls; delete from public.notifications;
select pg_temp.act_as(pg_temp.id('b1'));
select public.call_step(pg_temp.id('01'), p_task_id => pg_temp.the('task_id')::uuid);
select pg_temp.check_that(pg_temp.told('c2') = 'call_me', 'the helper is told when the owner waits');
insert into kept select 'next visit', public.ask_visit(pg_temp.the('person')::uuid, now() + interval '4 days', '{road}')::text;
select pg_temp.check_that(pg_temp.told('c2') = 'task' and pg_temp.the('next visit')::jsonb ->> 'token' is null, 'and about the next visit, without a link');
reset role;

-- ---------------------------------------------------------------- helpers are told too
insert into public.helper_grants (id, land_file_id, owner_id, side, kind, professional_id, name, can_visit, can_video, can_message, status, ends_on)
values (pg_temp.id('61'), pg_temp.id('f1'), pg_temp.id('a1'), 'owner', 'company', pg_temp.id('e3'), 'Good Land', true, true, true, 'asked', current_date + 9);
select pg_temp.check_that(pg_temp.told('93') = 'client', 'a company is told that somebody chose it');
select pg_temp.act_as(pg_temp.id('93')); select public.answer_client(pg_temp.id('61'), true);
select pg_temp.check_that(pg_temp.told('a1') = 'client_answer', 'and the owner that it answered');
select pg_temp.act_as(pg_temp.id('a1'));
insert into kept select 'task2', public.ask_visit(pg_temp.id('61'), now() + interval '1 day', '{corners}') ->> 'id';
select pg_temp.check_that(pg_temp.told('93') = 'task', 'and the company about a visit');
select public.call_step(pg_temp.id('04'), p_task_id => pg_temp.the('task2')::uuid);
select pg_temp.check_that(pg_temp.told('93') = 'call_me', 'and that the owner waits for a video call');
select pg_temp.act_as(pg_temp.id('93'));
select pg_temp.check_that(public.call_step(pg_temp.id('05'), p_task_id => pg_temp.the('task2')::uuid) ->> 'side' = 'helper', 'the company joins without a link');
select pg_temp.act_as(pg_temp.id('b1')); select public.send_message(pg_temp.id('e1'), 'And the price?');
select pg_temp.check_that(pg_temp.told('93') = 'client_message' and pg_temp.told('a1') = 'message', 'a company that may answer is told about questions');

-- ---------------------------------------------------------------- sending, and moving a phone
select public.send_message(pg_temp.id('e1'), 'Hello?');
set local role service_role;
insert into kept select 'taken', public.take_notifications()::text;
select pg_temp.check_that(pg_temp.the('taken') ~ 'token-of-the-seller-1' and pg_temp.the('taken') !~ 'Hello' and public.take_notifications() = '[]', 'sent once, without what was written');
select public.forget_devices(array['token-of-the-company1']);
select pg_temp.act_as(pg_temp.id('93'));
select pg_temp.check_that((select count(*) = 0 from public.push_devices), 'a phone without the app is forgotten');
select public.save_device('token-of-the-seller-1', 'android');
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that((select count(*) = 0 from public.push_devices), 'a phone belongs to whoever is signed in on it');

-- ---------------------------------------------------------------- text messages
select pg_temp.check_that(pg_temp.blocked('select public.count_text()') and pg_temp.blocked('update public.app_settings set texts_enabled = true'), 'off means off');
reset role;
update public.app_settings set texts_enabled = true;
select pg_temp.act_as(pg_temp.id('a1'));
do $$ begin for n in 1..20 loop perform public.count_text(); end loop; end $$;
select pg_temp.check_that(pg_temp.blocked('select public.count_text()'), 'no more than 20 in a day');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(pg_temp.blocked('select 1 from public.sent_texts'), 'another user cannot see them');
reset role;
do $$ declare who text; begin foreach who in array array['a1', 'b1', 'c2', 'd1', '93'] loop delete from auth.users where id = pg_temp.id(who); end loop; end $$;
select pg_temp.check_that(not exists (select 1 from public.visit_calls) and not exists (select 1 from public.sent_texts) and not exists (select 1 from public.push_devices where user_id <> pg_temp.id('c1')), 'everything goes with the account');
