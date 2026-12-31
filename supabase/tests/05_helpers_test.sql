-- Surveyors, companies, advocates, helpers and visits. S sells, B buys, X is a stranger, R reviews, G surveys, C is a company, V is an advocate.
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
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000005' || p)::uuid $$;
grant execute on function pg_temp.id(text) to public;
create temp table kept (name text primary key, value text) on commit drop;
grant all on kept to public;
create function pg_temp.the(p text) returns text language sql stable as $$ select value from kept where name = p $$;
grant execute on function pg_temp.the(text) to public;
create function pg_temp.u(p text) returns uuid language sql stable as $$ select value::uuid from kept where name = p $$;
grant execute on function pg_temp.u(text) to public;

insert into auth.users (id, email) select pg_temp.id(x), 'h' || x || '@test.invalid' from unnest(array['a1', 'b1', 'c1', 'c2', 'd1', '91', '92', '93', '94']) x;
update public.profiles set role = 'reviewer', display_name = 'Reviewer Two' where id = pg_temp.id('d1');
update public.profiles set display_name = 'Sarah' where id = pg_temp.id('b1');
update public.profiles set display_name = 'Okello James' where id = pg_temp.id('c1');

-- ---------------------------------------------------------------- off means off
select pg_temp.check_that((select not helpers_enabled from public.app_settings), 'helpers start switched off');
select pg_temp.act_as(pg_temp.id('91'));
select pg_temp.check_that(pg_temp.blocked($q$select public.save_pro('surveyor', 'Grace', '1', 'Kyengera', 0.3, 32.5, '{measure}', '{English}', false, '0772000001', false)$q$)
    and pg_temp.blocked($q$select public.find_helpers('surveyor')$q$), 'nothing works while it is off');
select pg_temp.check_that(pg_temp.blocked('update public.app_settings set helpers_enabled = true'), 'a user cannot switch it on');
reset role;
update public.app_settings set helpers_enabled = true, marketplace_enabled = true;

-- ---------------------------------------------------------------- joining
create function pg_temp.join_as(p_user text, p_kind text, p_name text) returns void language plpgsql as $$
declare paper uuid := gen_random_uuid(); kinds text[] := case when p_kind = 'company' then array['registration', 'authority'] else array['certificate'] end; k text;
begin
    perform pg_temp.act_as(pg_temp.id(p_user));
    insert into kept select p_name, public.save_pro(p_kind, p_name, 'R-' || p_user, 'Kyengera', 0.3012, 32.5012, '{measure}', '{English}', false, '07720000' || p_user, false, 5, 150000);
    perform pg_temp.check_that(pg_temp.blocked('select public.submit_pro()'), 'not without papers');
    foreach k in array kinds loop
        paper := gen_random_uuid();
        insert into storage.objects (bucket_id, name) values ('pro-papers', pg_temp.id(p_user) || '/' || paper || '.jpg');
        perform public.add_pro_paper(paper, k, case when k = 'certificate' then extract(year from now() at time zone 'Africa/Kampala')::int end, pg_temp.id(p_user) || '/' || paper || '.jpg');
    end loop;
    insert into storage.objects (bucket_id, name) values ('seller-id', pg_temp.id(p_user) || '/id.jpg');
    perform public.submit_pro();
end $$;
grant execute on function pg_temp.join_as(text, text, text) to public;
create function pg_temp.pass(p_name text) returns void language plpgsql as $$
declare c text;
begin
    perform pg_temp.act_as(pg_temp.id('d1'));
    foreach c in array array['id_match', 'phone_call', 'board_list', 'registration', 'authority'] loop perform public.record_pro_check(pg_temp.u(p_name), c, true); end loop;
end $$;
grant execute on function pg_temp.pass(text) to public;

select pg_temp.join_as('91', 'surveyor', 'Grace');
select pg_temp.check_that(pg_temp.blocked($q$update public.professionals set status = 'approved'$q$) and pg_temp.blocked($q$select public.decide_pro(pg_temp.u('Grace'), true)$q$)
    and pg_temp.blocked($q$select public.record_pro_check(pg_temp.u('Grace'), 'phone_call', true)$q$), 'nobody lets themself in');
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(public.find_helpers('surveyor') = '[]' and public.get_helper(pg_temp.u('Grace')) is null, 'not shown before a person looked');
select pg_temp.check_that(pg_temp.blocked('select 1 from public.professionals') and pg_temp.blocked('select 1 from public.professional_papers') and pg_temp.blocked('select 1 from storage.objects'), 'a stranger sees no record and no papers');
select pg_temp.check_that(pg_temp.blocked($q$insert into storage.objects (bucket_id, name) values ('pro-papers', pg_temp.id('91') || '/x.jpg')$q$), 'nor adds papers for somebody else');
select pg_temp.pass('Grace');
select pg_temp.check_that(pg_temp.blocked($q$select public.decide_pro(pg_temp.u('Grace'), true)$q$), 'not without the certificate for this year');
select pg_temp.check_that(pg_temp.blocked($q$select public.record_pro_check(pg_temp.u('Grace'), 'certificate', true, 2021)$q$), 'nor with one that was never sent');
select pg_temp.check_that(exists (select 1 from storage.objects where bucket_id = 'pro-papers'), 'a reviewer opens the papers');
select public.record_pro_check(pg_temp.u('Grace'), 'certificate', true, private.this_year());
select public.decide_pro(pg_temp.u('Grace'), true);
select pg_temp.join_as('92', 'surveyor', 'Peter'); select pg_temp.pass('Peter');
select public.record_pro_check(pg_temp.u('Peter'), 'certificate', true, private.this_year()); select public.decide_pro(pg_temp.u('Peter'), true);
select pg_temp.join_as('93', 'company', 'Good Land'); select pg_temp.pass('Good Land'); select public.decide_pro(pg_temp.u('Good Land'), true);
select pg_temp.join_as('94', 'advocate', 'Vera'); select pg_temp.pass('Vera');
select public.record_pro_check(pg_temp.u('Vera'), 'certificate', true, private.this_year()); select public.decide_pro(pg_temp.u('Vera'), true);
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(jsonb_array_length(public.find_helpers('surveyor')) = 2 and public.find_helpers('surveyor')::text !~ '0772', 'shown now, without a phone number');
select pg_temp.check_that(public.get_helper(pg_temp.u('Grace')) ->> 'phone' is null, 'the number stays hidden unless they chose to show it');
reset role;
-- The first of January.
update public.professional_checks set year = year - 1 where professional_id = pg_temp.u('Peter') and check_type = 'certificate';
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(jsonb_array_length(public.find_helpers('surveyor')) = 1 and public.get_helper(pg_temp.u('Peter')) is null, 'without the certificate for this year they stop showing');
reset role;
update public.professional_checks set year = year + 1 where professional_id = pg_temp.u('Peter') and check_type = 'certificate';

-- ---------------------------------------------------------------- the land, and a buyer
select pg_temp.act_as(pg_temp.id('a1'));
insert into public.land_files (id, title, tenure, interest, district, village, latitude, longitude, size_m2) values (pg_temp.id('f1'), 'Seller plot', 'mailo', 'title', 'Wakiso', 'Nansana', 0.361234, 32.514321, 500);
insert into kept select 'listing', public.save_listing(pg_temp.id('f1'), 50000000, 500, 'home', 'Nansana');
select pg_temp.act_as(pg_temp.id('b1'));
insert into public.land_files (id, title, tenure, interest, latitude, longitude) values (pg_temp.id('f2'), 'Buyer copy', 'mailo', 'title', 0.361234, 32.514321);
reset role;
insert into public.enquiries (id, listing_id, buyer_id, buyer_file_id) values (pg_temp.id('e1'), pg_temp.u('listing'), pg_temp.id('b1'), pg_temp.id('f2'));

-- ---------------------------------------------------------------- asking for a price
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.ask_helpers(pg_temp.id('f1'), 'measure', 'any', array[pg_temp.u('Grace')])$q$), 'not for land that is not yours');
select pg_temp.act_as(pg_temp.id('a1'));
insert into kept select 'request', public.ask_helpers(pg_temp.id('f1'), 'measure', 'any', array[pg_temp.u('Grace'), pg_temp.u('Peter')]);
select pg_temp.act_as(pg_temp.id('91'));
insert into kept select 'offer', x ->> 'id' from jsonb_array_elements(public.my_jobs()) x;
select pg_temp.check_that(not public.get_job(pg_temp.u('offer')) ?| array['latitude', 'phone', 'asker_name', 'papers'] and (public.get_job(pg_temp.u('offer')) ->> 'approx_latitude') = '0.36', 'only the area before the owner chose');
select pg_temp.check_that(pg_temp.blocked($q$select public.answer_job(pg_temp.u('offer'), 450000, '{measuring}', now() - interval '1 day')$q$), 'not in the past');
select public.answer_job(pg_temp.u('offer'), 450000, '{measuring,plan}', now() + interval '3 days');
select pg_temp.act_as(pg_temp.id('92'));
select pg_temp.check_that(public.get_job(pg_temp.u('offer')) is null and pg_temp.blocked($q$select public.answer_job(pg_temp.u('offer'), 1, '{plan}', now() + interval '3 days')$q$), 'another surveyor cannot see or change this price');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.get_request(pg_temp.u('request')) is null and public.my_requests() = '[]' and pg_temp.blocked('select 1 from public.helper_requests')
    and pg_temp.blocked($q$select public.choose_offer(pg_temp.u('offer'), '0700000000')$q$), 'nor can another user');
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(public.get_request(pg_temp.u('request'))::text !~ '07720000', 'no number before choosing');
select public.choose_offer(pg_temp.u('offer'), '0700000001');
select pg_temp.check_that(public.get_request(pg_temp.u('request'))::text ~ '0772000091', 'the number after choosing');
insert into public.survey_guests (id, request_id, kind, name) values (pg_temp.id('71'), pg_temp.u('request'), 'neighbour', 'Okello');
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(pg_temp.blocked('select 1 from public.survey_guests') and pg_temp.blocked($q$insert into public.survey_guests (request_id, kind, name) values (pg_temp.u('request'), 'other', 'Me')$q$), 'nobody else sees or adds guests');

-- ---------------------------------------------------------------- one side in one sale
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(jsonb_array_length(public.find_helpers('surveyor', null, pg_temp.id('f2'))) = 1, 'the seller''s surveyor is not offered to the buyer');
select pg_temp.check_that(pg_temp.blocked($q$select public.ask_helpers(pg_temp.id('f2'), 'measure', 'any', array[pg_temp.u('Grace')])$q$), 'and the server refuses');
insert into kept select 'request2', public.ask_helpers(pg_temp.id('f2'), 'measure', 'any', array[pg_temp.u('Peter')]);
-- Peter was asked by both. He answers the buyer, and the buyer chooses him.
select pg_temp.act_as(pg_temp.id('92'));
insert into kept select 'offer2', x ->> 'id' from jsonb_array_elements(public.my_jobs()) x where x ->> 'request_status' = 'open';
select public.answer_job(pg_temp.u('offer2'), 300000, '{measuring}', now() + interval '3 days');
select pg_temp.act_as(pg_temp.id('b1')); select public.choose_offer(pg_temp.u('offer2'), null);
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.ask_helpers(pg_temp.id('f1'), 'corners', 'any', array[pg_temp.u('Peter')])$q$), 'the buyer''s surveyor cannot work for the seller');

-- ---------------------------------------------------------------- the plan
select pg_temp.act_as(pg_temp.id('91'));
select pg_temp.check_that((public.get_job(pg_temp.u('offer')) ->> 'latitude')::float = 0.361234 and public.get_job(pg_temp.u('offer')) ->> 'phone' = '0700000001', 'the exact place and the number after choosing');
insert into storage.objects (bucket_id, name) select 'helper-files', pg_temp.the('request') || '/' || x || '.jpg' from unnest(array['plan', 'c1', 'c2', 'c3', 'c4']) x;
select pg_temp.check_that(pg_temp.blocked($q$insert into storage.objects (bucket_id, name) values ('helper-files', pg_temp.the('request2') || '/plan.jpg')$q$), 'no files for somebody else''s work');
create function pg_temp.plan(p_declared boolean) returns void language sql as $$
    select public.send_plan(pg_temp.u('offer'), 405, 4, '{15,27,15,27}', pg_temp.the('request') || '/plan.jpg', array(select pg_temp.the('request') || '/c' || n || '.jpg' from generate_series(1, 4) n), 3, 3, p_declared) $$;
grant execute on function pg_temp.plan(boolean) to public;
select pg_temp.check_that(pg_temp.blocked('select pg_temp.plan(false)'), 'the surveyor must put their name to it');
select pg_temp.plan(true);
select pg_temp.check_that(not public.get_job(pg_temp.u('offer')) ?| array['latitude', 'phone'], 'the exact place is gone again when the work is done');
select pg_temp.check_that(pg_temp.blocked($q$select public.rate_helper(5, 'yes', 'yes', 'no', 'Me', pg_temp.u('request'))$q$), 'nobody rates their own work');
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that((select count(*) = 5 from storage.objects where bucket_id = 'helper-files'), 'the owner sees the plan');
select public.rate_helper(4, 'yes', 'yes', 'no', 'Came early. Call 0772 111 222', pg_temp.u('request'));
select pg_temp.check_that(pg_temp.blocked($q$select public.rate_helper(1, 'no', 'no', 'yes', '', pg_temp.u('request'))$q$), 'once for each job');
select pg_temp.check_that(public.get_helper(pg_temp.u('Grace')) ->> 'stars' = '4.0' and public.get_helper(pg_temp.u('Grace')) ->> 'jobs' = '1' and public.get_helper(pg_temp.u('Grace'))::text !~ '0772', 'the stars show, without a name or a number');
select public.put_survey_on_listing(pg_temp.u('request'));
select pg_temp.check_that((select size_m2 = 405 and status = 'draft' and measured = 'surveyor' from public.listings where id = pg_temp.u('listing')), 'the size on the listing is the measured one, and a person looks again');
select public.save_listing(pg_temp.id('f1'), 50000000, 900, 'home', 'Nansana');
select pg_temp.check_that((select survey_request_id is null and measured is null from public.listings where id = pg_temp.u('listing')), 'another size is not a measured size');
select public.put_survey_on_listing(pg_temp.u('request'));
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.put_survey_on_listing(pg_temp.u('request'))$q$) and pg_temp.blocked($q$select 1 from storage.objects where bucket_id = 'helper-files'$q$), 'the buyer cannot open the seller''s files');

-- ---------------------------------------------------------------- an advocate reads the papers only while they work on it
insert into public.documents (land_file_id, check_id, kind, storage_path, sha256, mime_type) values
    (pg_temp.id('f2'), 'title_match', 'photo', pg_temp.id('b1') || '/' || pg_temp.id('f2') || '/t.jpg', repeat('a', 64), 'image/jpeg'),
    (pg_temp.id('f2'), 'seller_identity', 'photo', pg_temp.id('b1') || '/' || pg_temp.id('f2') || '/i.jpg', repeat('a', 64), 'image/jpeg');
insert into storage.objects (bucket_id, name) select 'land-documents', storage_path from public.documents;
insert into kept select 'request3', public.ask_helpers(pg_temp.id('f2'), 'read_papers', 'any', array[pg_temp.u('Vera')], true);
select pg_temp.act_as(pg_temp.id('94'));
insert into kept select 'offer3', x ->> 'id' from jsonb_array_elements(public.my_jobs()) x;
select public.answer_job(pg_temp.u('offer3'), 200000, '{reading}', now() + interval '2 days');
select pg_temp.check_that(pg_temp.blocked($q$select 1 from storage.objects where bucket_id = 'land-documents'$q$), 'not before being chosen');
select pg_temp.act_as(pg_temp.id('b1')); select public.choose_offer(pg_temp.u('offer3'), null);
select pg_temp.act_as(pg_temp.id('94'));
select pg_temp.check_that((select count(*) = 1 from storage.objects where bucket_id = 'land-documents') and jsonb_array_length(public.get_job(pg_temp.u('offer3')) -> 'papers') = 1, 'the papers, but never the seller''s ID');
select public.finish_job(pg_temp.u('offer3'), 'problem', 'The title is in another name.');
select pg_temp.check_that(pg_temp.blocked($q$select 1 from storage.objects where bucket_id = 'land-documents'$q$), 'closed again after the work');

-- ---------------------------------------------------------------- a company stands in for the seller
select pg_temp.act_as(pg_temp.id('a1'));
insert into kept select 'grant', public.choose_company(pg_temp.id('f1'), pg_temp.u('Good Land'), false, false, false, false, current_date + 30);
select pg_temp.act_as(pg_temp.id('93'));
select pg_temp.check_that(pg_temp.blocked($q$select public.client_price(pg_temp.u('grant'), 1)$q$), 'nothing before they agree');
select public.answer_client(pg_temp.u('grant'), true);
select pg_temp.check_that(pg_temp.blocked($q$select public.client_price(pg_temp.u('grant'), 1)$q$) and pg_temp.blocked($q$select public.client_answer(pg_temp.u('grant'), pg_temp.id('e1'), 'Hello')$q$)
    and pg_temp.blocked($q$select public.client_messages(pg_temp.u('grant'), pg_temp.id('e1'))$q$) and pg_temp.blocked($q$insert into storage.objects (bucket_id, name) values ('helper-files', pg_temp.the('grant') || '/a.jpg')$q$), 'every permission starts off');
select pg_temp.check_that(public.get_client(pg_temp.u('grant')) ->> 'place' is null and public.get_client(pg_temp.u('grant')) ->> 'enquiries' is null, 'no exact place and no buyers');
select pg_temp.act_as(pg_temp.id('a1'));
select public.change_grant(pg_temp.u('grant'), '{"can_message": true, "can_change_price": true, "can_visit": true, "can_photo": true}', current_date + 30);
reset role; insert into public.visits (id, enquiry_id, proposed_by, visit_at) values (pg_temp.id('81'), pg_temp.id('e1'), pg_temp.id('b1'), now() + interval '2 days');
select pg_temp.act_as(pg_temp.id('93'));
select public.client_answer(pg_temp.u('grant'), pg_temp.id('e1'), 'Come on Friday. 0772 123 456');
select public.client_visit(pg_temp.u('grant'), pg_temp.id('81'), true);
select public.client_price(pg_temp.u('grant'), 48000000);
insert into storage.objects (bucket_id, name) values ('helper-files', pg_temp.the('grant') || '/a.jpg');
select public.client_photo(pg_temp.u('grant'), pg_temp.the('grant') || '/a.jpg');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that((select helper_name = 'Good Land' and body like '%hidden%' from public.messages where enquiry_id = pg_temp.id('e1')), 'the buyer sees who answered, and no number');
select pg_temp.check_that(public.my_helpers() = '[]' and public.get_helper_log(pg_temp.u('grant')) is null and pg_temp.blocked('select 1 from public.helper_grants') and pg_temp.blocked('select 1 from public.helper_log'), 'but not the owner''s settings or log');
select pg_temp.check_that(pg_temp.blocked($q$select public.choose_company(pg_temp.id('f2'), pg_temp.u('Good Land'), true, false, false, false, current_date + 3)$q$), 'the seller''s company cannot stand in for the buyer');
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that((select price_ugx = 48000000 and status = 'draft' from public.listings where id = pg_temp.u('listing')), 'a new price goes back to a person');
select pg_temp.check_that((select array_agg(x ->> 'action') from jsonb_array_elements(public.get_helper_log(pg_temp.u('grant')) -> 'log') x) @> array['chosen', 'accepted', 'changed', 'message', 'visit_accepted', 'price', 'photo'], 'everything is in the log');
select pg_temp.check_that(pg_temp.blocked('update public.helper_log set action = ''photo''') and pg_temp.blocked('delete from public.helper_log'), 'and the owner cannot change it');
reset role;
select pg_temp.check_that(pg_temp.blocked('update public.helper_log set detail = ''{}''') and pg_temp.blocked('delete from public.helper_log'), 'nor can anybody else');
select pg_temp.act_as(pg_temp.id('a1')); select public.stop_grant(pg_temp.u('grant'));
select pg_temp.act_as(pg_temp.id('93'));
select pg_temp.check_that(pg_temp.blocked($q$select public.client_answer(pg_temp.u('grant'), pg_temp.id('e1'), 'Again')$q$) and public.my_clients() = '[]', 'it ends at once');

-- ---------------------------------------------------------------- a visit for a buyer far away
select pg_temp.act_as(pg_temp.id('b1'));
insert into kept select 'person', public.add_person_helper(pg_temp.id('f2'), 'Okello', 'Brother', 'no', true, false, false, false, current_date + 30);
insert into kept select 'task', public.ask_visit(pg_temp.u('person'), now() + interval '2 days', '{corners,neighbours}')::text;
insert into kept select 'token', pg_temp.the('task')::jsonb ->> 'token';
insert into kept select 'task_id', pg_temp.the('task')::jsonb ->> 'id';
select pg_temp.check_that(public.take_visit(pg_temp.the('token')) = '{"refused": "own"}', 'nobody visits for themself');
select pg_temp.act_as(null);
select pg_temp.check_that(pg_temp.blocked($q$select public.take_visit(pg_temp.the('token'))$q$) and pg_temp.blocked($q$select public.open_task(null, pg_temp.u('task_id'))$q$) and pg_temp.blocked('select public.asked_of_me()'), 'not without an account');
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(public.take_visit(pg_temp.the('token')) = '{"refused": "side"}', 'not the seller');
select pg_temp.act_as(pg_temp.id('93'));
select pg_temp.check_that(public.take_visit(pg_temp.the('token')) = '{"refused": "side"}', 'nor somebody who works for the seller');
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(public.take_visit('wrong') is null and public.open_task(null, pg_temp.u('task_id')) is null and public.open_task(pg_temp.the('token')) is null, 'a wrong link gives nothing, and the visit opens only after it was taken');
select pg_temp.check_that(public.take_visit(pg_temp.the('token')) ->> 'id' = pg_temp.the('task_id') and public.take_visit(pg_temp.the('token')) ->> 'id' = pg_temp.the('task_id'), 'the first account takes it');
select pg_temp.act_as(pg_temp.id('c2'));
select pg_temp.check_that(public.take_visit(pg_temp.the('token')) = '{"refused": "taken"}' and public.open_task(null, pg_temp.u('task_id')) is null and public.asked_of_me() -> 'visits' = '[]'
    and pg_temp.blocked($q$select public.save_task('{"road": "car"}', p_task_id => pg_temp.u('task_id'))$q$), 'after that it works for nobody else');
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(public.asked_of_me() #>> '{visits,0,id}' = pg_temp.the('task_id') and public.asked_of_me() #>> '{visits,0,owner_name}' = 'Sarah', 'the helper finds it again in the app');
select pg_temp.check_that(public.open_task(null, pg_temp.u('task_id')) ->> 'owner_name' = 'Sarah' and public.open_task(null, pg_temp.u('task_id')) ->> 'price_ugx' is null, 'the task, without the price');
insert into kept select 'folder', public.open_task(null, pg_temp.u('task_id')) ->> 'folder';
select public.save_task('{"lives_there": "nobody", "neighbours": [{"side": "left", "words": "The owner is an old man", "phone": "x"}]}', p_task_id => pg_temp.u('task_id'));
select pg_temp.check_that(pg_temp.blocked($q$select public.send_task(null, pg_temp.u('task_id'))$q$), 'not without a photo');
insert into storage.objects (bucket_id, name) values ('visit-photos', pg_temp.the('folder') || '/p1.jpg');
select pg_temp.check_that(pg_temp.blocked($q$insert into storage.objects (bucket_id, name) values ('visit-photos', gen_random_uuid() || '/p1.jpg')$q$) and pg_temp.blocked($q$select 1 from storage.objects where bucket_id = 'visit-photos'$q$), 'only into this folder, and nothing can be read back');
select public.add_task_photo('corner', pg_temp.the('folder') || '/p1.jpg', 0.3613, 32.5143, null, pg_temp.u('task_id'));
select pg_temp.act_as(pg_temp.id('c2'));
select pg_temp.check_that(pg_temp.blocked($q$insert into storage.objects (bucket_id, name) values ('visit-photos', pg_temp.the('folder') || '/p9.jpg')$q$), 'nobody else adds a photo');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(not (public.my_visits(pg_temp.id('f2')) -> 0) ? 'photos' and pg_temp.blocked($q$select 1 from storage.objects where bucket_id = 'visit-photos'$q$), 'nothing is shown before it is sent');
select pg_temp.check_that((public.my_visits(pg_temp.id('f2')) #>> '{0,taken}')::boolean and public.my_visits(pg_temp.id('f2')) #>> '{0,taken_by}' = 'Okello James', 'the owner sees which account took it');

-- It went to the wrong person. A new link takes it back, with everything that was not sent.
insert into kept select 'again', public.new_task_link(pg_temp.u('task_id'));
select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(public.open_task(null, pg_temp.u('task_id')) is null and public.asked_of_me() -> 'visits' = '[]' and public.take_visit(pg_temp.the('token')) is null, 'the one before has nothing any more');
select pg_temp.act_as(pg_temp.id('c2'));
select pg_temp.check_that(public.take_visit(pg_temp.the('again')) ->> 'id' = pg_temp.the('task_id') and public.open_task(null, pg_temp.u('task_id')) ->> 'lives_there' is null and public.open_task(null, pg_temp.u('task_id')) -> 'photos' = '[]'
    and public.open_task(null, pg_temp.u('task_id')) -> 'neighbours' = '[]', 'the next one starts empty');
select public.save_task('{"lives_there": "tenant", "neighbours": [{"side": "left", "words": "The owner is an old man", "phone": "x"}]}', p_task_id => pg_temp.u('task_id'));
insert into storage.objects (bucket_id, name) values ('visit-photos', pg_temp.the('folder') || '/p3.jpg');
select public.add_task_photo('corner', pg_temp.the('folder') || '/p3.jpg', 0.3613, 32.5143, null, pg_temp.u('task_id'));
select public.send_task(null, pg_temp.u('task_id'));
select pg_temp.check_that(public.open_task(null, pg_temp.u('task_id')) is null and pg_temp.blocked($q$select public.save_task('{"road": "car"}', p_task_id => pg_temp.u('task_id'))$q$)
    and pg_temp.blocked($q$insert into storage.objects (bucket_id, name) values ('visit-photos', pg_temp.the('folder') || '/p2.jpg')$q$), 'it ends when the answers are sent');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that((public.my_visits(pg_temp.id('f2')) #>> '{0,photos,0,metres}')::int < 20 and jsonb_array_length(public.my_visits(pg_temp.id('f2')) #> '{0,photos}') = 1 and public.my_visits(pg_temp.id('f2')) #>> '{0,neighbours,0,phone}' is null, 'photos with how far from the pin, and only what we asked for');
select pg_temp.check_that(exists (select 1 from storage.objects where bucket_id = 'visit-photos'), 'the buyer sees the photo');
insert into kept select 'second', public.ask_visit(pg_temp.u('person'), now() + interval '3 days', '{road}')::text;
select pg_temp.check_that(pg_temp.the('second')::jsonb ->> 'token' is null, 'the next visit needs no link');
select pg_temp.act_as(pg_temp.id('c2'));
select pg_temp.check_that(public.open_task(null, (pg_temp.the('second')::jsonb ->> 'id')::uuid) is not null, 'it is in the account of the helper');
select pg_temp.act_as(pg_temp.id('b1'));
select public.stop_grant(pg_temp.u('person'));
select pg_temp.act_as(pg_temp.id('c2'));
select pg_temp.check_that(public.open_task(null, (pg_temp.the('second')::jsonb ->> 'id')::uuid) is null and public.asked_of_me() -> 'visits' = '[]', 'stopping a helper stops the visit');
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(public.my_visits(pg_temp.id('f2')) = '[]' and pg_temp.blocked('select 1 from public.visit_tasks') and pg_temp.blocked($q$select 1 from storage.objects where bucket_id = 'visit-photos'$q$)
    and pg_temp.blocked($q$select public.ask_visit(pg_temp.u('person'), now() + interval '3 days', '{road}')$q$), 'the seller sees nothing of it');

-- ---------------------------------------------------------------- after the money
select pg_temp.act_as(pg_temp.id('b1'));
insert into public.purchase_steps (land_file_id, step, done_on) values (pg_temp.id('f2'), 'receipt', current_date);
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(pg_temp.blocked('select 1 from public.purchase_steps') and pg_temp.blocked($q$insert into public.purchase_steps (land_file_id, step, done_on) values (pg_temp.id('f2'), 'title', current_date)$q$), 'nobody else sees or adds steps');

-- ---------------------------------------------------------------- reports
select public.report_helper(pg_temp.u('Good Land'), 'asked_money', 'They asked for a deposit');
select pg_temp.check_that(public.get_helper(pg_temp.u('Good Land')) ->> 'open_reports' = '1', 'an open complaint shows');
select pg_temp.check_that(pg_temp.blocked('select 1 from public.professional_reports') and pg_temp.blocked('select public.pro_queue()') and pg_temp.blocked($q$select public.review_pro(pg_temp.u('Good Land'))$q$), 'but not who said it');
select pg_temp.act_as(pg_temp.id('93'));
select pg_temp.check_that(public.my_pro()::text !~ 'deposit', 'nor does the company see it');
select pg_temp.act_as(pg_temp.id('d1'));
insert into kept select 'report', public.review_pro(pg_temp.u('Good Land')) #>> '{reports,0,id}';
select public.decide_pro_report(pg_temp.u('report'), true);
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(public.get_helper(pg_temp.u('Good Land')) is null and public.find_helpers('company') = '[]', 'a report that is right takes them out');

-- ---------------------------------------------------------------- another name needs another look, and an account can go
select pg_temp.act_as(pg_temp.id('92'));
select public.save_pro('surveyor', 'Peter and Sons', 'R-92', 'Kyengera', null, null, '{measure}', '{}', false, '0772000092', false);
select pg_temp.check_that(public.my_pro() ->> 'status' = 'draft' and not (public.my_pro() ->> 'shows')::boolean, 'another name must be looked at again');
reset role;
do $$ declare who text; begin
    foreach who in array array['a1', 'b1', '91', '93', 'd1'] loop delete from auth.users where id = pg_temp.id(who); end loop;
end $$;
select pg_temp.check_that(not exists (select 1 from public.helper_grants where owner_id in (pg_temp.id('a1'), pg_temp.id('b1'))) and not exists (select 1 from public.helper_log), 'deleting an account takes everything with it, the log too');
