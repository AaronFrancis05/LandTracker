-- User A owns a file. User B and a signed-out visitor try to get at it.
create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
    perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user)::text end, true);
    execute format('set local role %I', case when p_user is null then 'anon' else 'authenticated' end);
end $$;
grant execute on function pg_temp.act_as(uuid) to public;
create function pg_temp.check_that(p_ok boolean, p_what text) returns void language plpgsql as $$
begin if p_ok is not true then raise exception 'FAILED: %', p_what; end if; end $$;
grant execute on function pg_temp.check_that(boolean, text) to public;
-- True when the statement is refused, or changes nothing.
create function pg_temp.blocked(p_sql text) returns boolean language plpgsql as $$
declare n bigint;
begin
    execute p_sql;
    get diagnostics n = row_count;
    return n = 0;
exception when insufficient_privilege or check_violation or no_data_found or foreign_key_violation then return true;
end $$;
grant execute on function pg_temp.blocked(text) to public;

insert into auth.users (id, email) values
    ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
    ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid');
select pg_temp.check_that((select count(*) = 2 from public.profiles), 'every new user gets a profile');

-- Every LandTracker table has row level security.
select pg_temp.check_that(not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
        and c.relname not in ('spatial_ref_sys', 'test_matrix')), 'RLS is on for every table');

-- ---------------------------------------------------------------- user A
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
insert into public.land_files (id, title, tenure, interest, latitude, longitude, block, plot)
values ('10000000-0000-0000-0000-000000000001', 'Plot at Seeta', 'mailo', 'kibanja', 0.36, 32.71, '110', '55');
insert into public.people (land_file_id, name, relation, phone)
values ('10000000-0000-0000-0000-000000000001', 'Test Seller', 'seller', '0700000000');
insert into public.documents (id, land_file_id, check_id, kind, storage_path, sha256, mime_type)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'registry_search', 'search_letter',
    '00000000-0000-0000-0000-00000000000a/10000000-0000-0000-0000-000000000001/x.pdf', repeat('a', 64), 'application/pdf');
insert into public.consents (user_id, text_version) values ('00000000-0000-0000-0000-00000000000a', 'v1');
insert into storage.objects (bucket_id, name)
values ('land-documents', '00000000-0000-0000-0000-00000000000a/10000000-0000-0000-0000-000000000001/x.pdf');

-- Saving, and two devices changing the same check.
select pg_temp.check_that((public.save_check('10000000-0000-0000-0000-000000000001', 'occupants', 'ok', 'phone 1', null, 'A', '2026-12-01', 1, 0) ->> 'conflict') = 'false', 'first save');
select pg_temp.check_that((public.save_check('10000000-0000-0000-0000-000000000001', 'occupants', 'problem', 'phone 2', null, 'A', '2026-12-01', 1, 0) ->> 'conflict') = 'true', 'an old device gets a conflict');
select pg_temp.check_that((select status = 'ok' and version = 1 from public.check_results where check_id = 'occupants'), 'a conflict does not overwrite');
select pg_temp.check_that(exists (select 1 from public.events where action = 'check_conflict' and detail ->> 'note' = 'phone 2'), 'the second answer is kept in the history');
select pg_temp.check_that((public.save_check('10000000-0000-0000-0000-000000000001', 'occupants', 'ok', 'phone 1', null, 'A', '2026-12-01', 1, 0) ->> 'conflict') = 'false', 'sending the same answer twice is not a conflict');
select pg_temp.check_that((public.save_check('10000000-0000-0000-0000-000000000001', 'occupants', 'problem', 'phone 2', null, 'A', '2026-12-01', 1, 1) ->> 'conflict') = 'false', 'choosing the second answer works');
select pg_temp.check_that(pg_temp.blocked($q$select public.save_check('10000000-0000-0000-0000-000000000001', 'plot_size', 'maybe', null, null, null, null, 1, 0)$q$), 'an unknown answer is refused');
select pg_temp.check_that(pg_temp.blocked($q$select public.save_check('10000000-0000-0000-0000-000000000001', 'plot_size', 'not_applicable', null, ' ', null, null, 1, 0)$q$), 'not applicable needs a reason');

-- History cannot be written, changed or removed, even by its owner.
select pg_temp.check_that((select count(*) >= 6 from public.events), 'history is written');
select pg_temp.check_that(pg_temp.blocked($q$insert into public.events (land_file_id, action) values ('10000000-0000-0000-0000-000000000001', 'x')$q$), 'cannot add history');
select pg_temp.check_that(pg_temp.blocked('update public.events set action = ''x'''), 'cannot change history');
select pg_temp.check_that(pg_temp.blocked('delete from public.events'), 'cannot delete history');
select pg_temp.check_that(not exists (select 1 from public.events where detail::text like '%0700000000%'), 'no phone numbers in history');
-- Nor can users promote themselves or forge a report.
select pg_temp.check_that(pg_temp.blocked('update public.profiles set role = ''reviewer'''), 'cannot change own role');
select pg_temp.check_that(pg_temp.blocked($q$insert into public.reports (land_file_id, snapshot, token_hash, expires_at) values ('10000000-0000-0000-0000-000000000001', '{}', 'x', now())$q$), 'cannot forge a report');
select pg_temp.check_that(pg_temp.blocked('update public.reports set expires_at = now() + interval ''1 year'''), 'cannot extend a report');
select pg_temp.check_that(pg_temp.blocked('select token_hash from public.reports'), 'cannot read token hashes');

create temp table shared on commit drop as
    select public.create_report('10000000-0000-0000-0000-000000000001') as plain,
           public.create_report('10000000-0000-0000-0000-000000000001', 7, true, true) as full_copy;
grant select on shared to public;

-- ---------------------------------------------------------------- user B
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.check_that((select count(*) = 0 from public.land_files), 'B sees no files');
select pg_temp.check_that((select count(*) = 0 from public.check_results), 'B sees no checks');
select pg_temp.check_that((select count(*) = 0 from public.documents), 'B sees no documents');
select pg_temp.check_that((select count(*) = 0 from public.people), 'B sees no people');
select pg_temp.check_that((select count(*) = 0 from public.events), 'B sees no history');
select pg_temp.check_that((select count(id) = 0 from public.reports), 'B sees no reports');
select pg_temp.check_that((select count(*) = 0 from public.consents), 'B sees no consents');
select pg_temp.check_that((select count(*) = 1 from public.profiles), 'B sees only their own profile');
select pg_temp.check_that((select count(*) = 0 from storage.objects), 'B sees no stored files');
-- B knows the id and still cannot do anything with it.
select pg_temp.check_that(pg_temp.blocked('update public.land_files set title = ''mine'' where id = ''10000000-0000-0000-0000-000000000001'''), 'B cannot change the file');
select pg_temp.check_that(pg_temp.blocked('delete from public.land_files where id = ''10000000-0000-0000-0000-000000000001'''), 'B cannot delete the file');
select pg_temp.check_that(pg_temp.blocked($q$insert into public.land_files (owner_id, title) values ('00000000-0000-0000-0000-00000000000a', 'x')$q$), 'B cannot create a file for A');
select pg_temp.check_that(pg_temp.blocked($q$insert into public.people (land_file_id, name, relation) values ('10000000-0000-0000-0000-000000000001', 'x', 'other')$q$), 'B cannot add a person');
select pg_temp.check_that(pg_temp.blocked($q$select public.save_check('10000000-0000-0000-0000-000000000001', 'disputes', 'ok', null, null, null, null, 1, 0)$q$), 'B cannot save a check');
select pg_temp.check_that(pg_temp.blocked($q$insert into public.documents (land_file_id, kind, storage_path, sha256, mime_type) values ('10000000-0000-0000-0000-000000000001', 'photo', '00000000-0000-0000-0000-00000000000b/10000000-0000-0000-0000-000000000001/y.jpg', repeat('b', 64), 'image/jpeg')$q$), 'B cannot add a document');
select pg_temp.check_that(pg_temp.blocked($q$insert into storage.objects (bucket_id, name) values ('land-documents', '00000000-0000-0000-0000-00000000000a/10000000-0000-0000-0000-000000000001/y.jpg')$q$), 'B cannot store into A''s folder');
select pg_temp.check_that(pg_temp.blocked($q$insert into storage.objects (bucket_id, name) values ('land-documents', '00000000-0000-0000-0000-00000000000b/10000000-0000-0000-0000-000000000001/y.jpg')$q$), 'B cannot store under A''s file');
select pg_temp.check_that(pg_temp.blocked('delete from storage.objects'), 'B cannot delete stored files');
select pg_temp.check_that(pg_temp.blocked($q$select public.create_report('10000000-0000-0000-0000-000000000001')$q$), 'B cannot make a report');
select public.revoke_report((select (plain ->> 'id')::uuid from shared));

-- ---------------------------------------------------------------- signed-out visitor
select pg_temp.act_as(null);
select pg_temp.check_that(pg_temp.blocked('select 1 from public.land_files'), 'a visitor cannot read files');
select pg_temp.check_that(pg_temp.blocked('select 1 from public.reports'), 'a visitor cannot list reports');
select pg_temp.check_that(pg_temp.blocked($q$select public.get_shared_report('any')$q$), 'a shared report needs an account');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.check_that(public.get_shared_report((select plain ->> 'token' from shared)) is not null, 'a shared link works, and B could not cancel it');
select pg_temp.check_that(public.get_shared_report('wrong') is null, 'a wrong link shows nothing');
select pg_temp.check_that((select plain::text not like '%0700000000%' and plain::text not like '%32.71%' and plain::text not like '%"location"%'
    and not plain -> 'snapshot' -> 'file' ? 'owner_id' from shared), 'phones, the pin and the owner id are left out by default');
select pg_temp.check_that((select full_copy::text like '%0700000000%' and full_copy::text like '%32.71%' from shared), 'the owner can choose to include them');

-- ---------------------------------------------------------------- frozen, cancelled, expired
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
update public.land_files set title = 'Changed later' where id = '10000000-0000-0000-0000-000000000001';
select pg_temp.check_that((public.get_shared_report((select plain ->> 'token' from shared)) -> 'snapshot' -> 'file' ->> 'title') = 'Plot at Seeta', 'a report is a frozen copy');
select public.revoke_report((select (plain ->> 'id')::uuid from shared));
select pg_temp.check_that(public.get_shared_report((select plain ->> 'token' from shared)) is null, 'a cancelled link shows nothing');
reset role;
update public.reports set expires_at = now() - interval '1 second' where id = (select (full_copy ->> 'id')::uuid from shared);
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.check_that(public.get_shared_report((select full_copy ->> 'token' from shared)) is null, 'an expired link shows nothing');

-- ---------------------------------------------------------------- same rules as the app
reset role;
select pg_temp.check_that(private.is_settled(row_data ->> 'tenure', row_data ->> 'interest') = (row_data ->> 'settled')::boolean
    and (select jsonb_agg(r.id order by r.id collate "C") from public.check_rules r
         where r.groups && private.check_groups(row_data ->> 'tenure', row_data ->> 'interest')) = row_data -> 'checks',
    'check rules for ' || (row_data ->> 'tenure') || ' / ' || (row_data ->> 'interest'))
from public.test_matrix, jsonb_array_elements(data) row_data;

-- ---------------------------------------------------------------- deleting an account
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check_that((select count(*) = 0 from public.land_files) and (select count(*) = 0 from public.check_results)
    and (select count(*) = 0 from public.documents) and (select count(*) = 0 from public.people)
    and (select count(*) = 0 from public.events) and (select count(*) = 0 from public.reports)
    and (select count(*) = 0 from public.consents), 'deleting an account removes every row');
