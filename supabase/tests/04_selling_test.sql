-- Selling in steps, people who must agree, views and alerts. S sells, B buys, X is a stranger, R reviews.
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
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
grant execute on function pg_temp.id(text) to public;
create temp table kept (name text primary key, value text) on commit drop;
grant all on kept to public;
create function pg_temp.the(p text) returns text language sql stable as $$ select value from kept where name = p $$;
grant execute on function pg_temp.the(text) to public;
create function pg_temp.listing() returns uuid language sql stable as $$ select value::uuid from kept where name = 'listing' $$;
grant execute on function pg_temp.listing() to public;
create function pg_temp.state() returns text language sql stable security definer as $$ select status || coalesce(':' || status_reason, '') from public.listings where id = (select value::uuid from kept where name = 'listing') $$;
grant execute on function pg_temp.state() to public;

insert into auth.users (id, email) select pg_temp.id(x), x || '@test.invalid' from unnest(array['4a', '4b', '4c', '4d']) x;
update public.profiles set role = 'reviewer', display_name = 'Reviewer One' where id = pg_temp.id('4d');
update public.app_settings set marketplace_enabled = true;

select pg_temp.act_as(pg_temp.id('4a'));
insert into public.land_files (id, title, tenure, interest, district, latitude, longitude, size_m2)
values (pg_temp.id('4f'), 'Seller plot', 'mailo', 'title', 'Mukono', 0.361234, 32.714321, 500);
insert into kept select 'listing', public.save_listing(pg_temp.id('4f'), 50000000, 500, 'home', 'Seeta');

-- ---------------------------------------------------------------- the answers
select public.save_listing_answers(pg_temp.listing(), 'not_yet', 'tenant');
select public.save_listing_answers(pg_temp.listing(), 'plan');
select pg_temp.check_that((select measured = 'plan' and lives_there = 'tenant' from public.listings where id = pg_temp.listing()), 'one answer does not wipe the other');
select pg_temp.check_that(pg_temp.blocked($q$select public.save_listing_answers(pg_temp.listing(), 'certainly')$q$), 'only known answers');
select pg_temp.act_as(pg_temp.id('4c'));
select pg_temp.check_that(pg_temp.blocked($q$select public.save_listing_answers(pg_temp.listing(), 'plan')$q$), 'a stranger cannot answer');
select pg_temp.check_that(pg_temp.blocked($q$select public.add_must_agree(pg_temp.listing(), 'Mary', 'spouse')$q$) and public.listing_people(pg_temp.listing()) is null, 'nor add or see people');

-- ---------------------------------------------------------------- who must agree
select pg_temp.act_as(pg_temp.id('4a'));
insert into kept select 'mary', public.add_must_agree(pg_temp.listing(), 'Mary Nakato', 'spouse');
insert into kept select 'john', public.add_must_agree(pg_temp.listing(), 'John 0772 123 456', 'child');
select pg_temp.check_that(public.listing_people(pg_temp.listing())::text not like '%0772%', 'no phone number is kept');
select pg_temp.check_that(pg_temp.blocked('select 1 from public.must_agree') and pg_temp.blocked('update public.must_agree set answer = ''yes'''), 'the seller cannot answer for somebody');
insert into kept select 'link', public.ask_must_agree(pg_temp.the('mary')::uuid);
insert into kept select 'link of john', public.ask_must_agree(pg_temp.the('john')::uuid);
select pg_temp.check_that(public.take_agree(pg_temp.the('link')) = '{"refused": "own"}', 'the seller cannot take it');
select pg_temp.act_as(null);
select pg_temp.check_that(pg_temp.blocked($q$select public.take_agree(pg_temp.the('link'))$q$) and pg_temp.blocked($q$select public.open_agree(pg_temp.the('mary')::uuid)$q$), 'not without an account');
select pg_temp.act_as(pg_temp.id('4c'));
select pg_temp.check_that(public.take_agree('wrong') is null and public.open_agree(pg_temp.the('mary')::uuid) is null, 'a wrong link gives nothing, and the number alone neither');
select pg_temp.check_that(public.take_agree(pg_temp.the('link')) ->> 'id' = pg_temp.the('mary') and public.take_agree(pg_temp.the('link')) ->> 'id' = pg_temp.the('mary'), 'she takes it, and can open it again');
select pg_temp.check_that(public.take_agree(pg_temp.the('link of john')) = '{"refused": "twice"}', 'and answers for one person only');
select pg_temp.check_that(public.open_agree(pg_temp.the('mary')::uuid) ->> 'name' = 'Mary Nakato' and public.open_agree(pg_temp.the('mary')::uuid)::text !~ '50000000', 'she sees what it is about, not the price');
select pg_temp.check_that(public.asked_of_me() #>> '{agrees,0,id}' = pg_temp.the('mary') and jsonb_array_length(public.asked_of_me() -> 'agrees') = 1, 'and finds it again in the app');
select pg_temp.act_as(pg_temp.id('4d'));
select pg_temp.check_that(public.take_agree(pg_temp.the('link')) = '{"refused": "taken"}' and public.open_agree(pg_temp.the('mary')::uuid) is null and public.asked_of_me() -> 'agrees' = '[]'
    and pg_temp.blocked($q$select public.answer_agree(pg_temp.the('mary')::uuid, 'yes')$q$), 'nobody else can read or answer it');
select pg_temp.act_as(pg_temp.id('4c'));
select pg_temp.check_that(pg_temp.blocked($q$select public.answer_agree(pg_temp.the('mary')::uuid, 'maybe')$q$), 'only yes or no');
select public.answer_agree(pg_temp.the('mary')::uuid, 'no');
select pg_temp.act_as(pg_temp.id('4a'));
select pg_temp.check_that('person_said_no' = any (public.listing_todo(pg_temp.listing())), 'a no is in the way');
select pg_temp.check_that(pg_temp.blocked($q$select public.remove_must_agree(pg_temp.the('mary')::uuid)$q$), 'somebody who said no cannot be taken off the list');
select public.remove_must_agree(pg_temp.the('john')::uuid);
insert into kept select 'link2', public.ask_must_agree(pg_temp.the('mary')::uuid);
select pg_temp.act_as(pg_temp.id('4d'));
select pg_temp.check_that(public.take_agree(pg_temp.the('link')) is null, 'a new link stops the old one');
select pg_temp.check_that(public.take_agree(pg_temp.the('link2')) = '{"refused": "taken"}', 'and nobody else can turn a no into a yes');
select pg_temp.act_as(pg_temp.id('4c'));
select public.answer_agree(pg_temp.the('mary')::uuid, 'yes');
reset role;
select pg_temp.check_that(private.listing_missing(pg_temp.listing(), true) && array['person_said_no', 'person_not_answered'] = false, 'everyone agreed');

-- ---------------------------------------------------------------- live, then she changes her mind
update public.listings set status = 'in_review', submitted_at = now() where id = pg_temp.listing();
select pg_temp.act_as(pg_temp.id('4d'));
select pg_temp.check_that(jsonb_array_length(public.review_listing(pg_temp.listing()) -> 'must_agree') = 2 and public.review_listing(pg_temp.listing()) ->> 'lives_there' = 'tenant', 'a reviewer sees who must agree, and who was taken off');
reset role;
create function pg_temp.go_live() returns void language sql as $$
    update public.listings set status = 'live', status_reason = null, reviewed_by = pg_temp.id('4d'), reviewed_at = now() - interval '1 hour', expires_at = now() + interval '60 days' where id = pg_temp.listing()
$$;
alter table public.listings disable trigger user;
select pg_temp.go_live();
alter table public.listings enable trigger user;

-- ---------------------------------------------------------------- how many people looked
select pg_temp.act_as(null);
select pg_temp.check_that(pg_temp.blocked($q$select public.get_listing(pg_temp.listing())$q$) and pg_temp.blocked($q$select public.note_view(pg_temp.listing())$q$), 'a listing opens and counts only with an account');
select pg_temp.act_as(pg_temp.id('4b'));
select pg_temp.check_that(public.get_listing(pg_temp.listing()) ->> 'measured' = 'plan', 'and then everybody can read it');
select public.note_view(pg_temp.listing()); select public.note_view(pg_temp.listing());
select pg_temp.act_as(pg_temp.id('4c')); select public.note_view(pg_temp.listing());
select pg_temp.check_that(public.listing_numbers(pg_temp.listing()) is null, 'only the seller sees the numbers');
select pg_temp.act_as(pg_temp.id('4a')); select public.note_view(pg_temp.listing());
select pg_temp.check_that(public.listing_numbers(pg_temp.listing()) = '{"looked": 2, "asked": 0}', 'each person counts once, and the seller does not');
select pg_temp.check_that(pg_temp.blocked('select 1 from public.listing_views'), 'nobody sees who looked');

-- ---------------------------------------------------------------- tell me about new land
select pg_temp.act_as(pg_temp.id('4b'));
insert into public.land_alerts (id, area, max_price) values (pg_temp.id('41'), 'seeta', 60000000), (pg_temp.id('42'), 'Gulu', null);
select pg_temp.check_that((select string_agg(x ->> 'fresh', ',') from jsonb_array_elements(public.my_alerts()) x) = '0,0', 'only what is new since then');
update public.land_alerts set seen_at = now() - interval '1 day' where user_id = auth.uid();
select pg_temp.check_that((select sum((x ->> 'fresh')::int) from jsonb_array_elements(public.my_alerts()) x) = 1, 'one new piece of land in Seeta');
select pg_temp.act_as(pg_temp.id('4c'));
select pg_temp.check_that(public.my_alerts() = '[]' and pg_temp.blocked('select 1 from public.land_alerts') and pg_temp.blocked('delete from public.land_alerts')
    and pg_temp.blocked($q$insert into public.land_alerts (user_id) values (pg_temp.id('4b'))$q$), 'nobody else sees or changes them');

select pg_temp.act_as(pg_temp.id('4c'));
select public.answer_agree(pg_temp.the('mary')::uuid, 'no');
select pg_temp.check_that(pg_temp.state() = 'paused:person_said_no', 'a no takes the land out of the search at once');
select pg_temp.check_that(public.get_listing(pg_temp.listing()) is null, 'and the public link stops');
reset role;
