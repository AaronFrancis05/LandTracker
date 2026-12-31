-- S sells, B buys, X is a stranger, R reviews.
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


create function pg_temp.id(p text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
grant execute on function pg_temp.id(text) to public;
create temp table ids (name text primary key, id uuid) on commit drop;
grant all on ids to public;
create function pg_temp.the(p text) returns uuid language sql stable as $$ select id from ids where name = p $$;
grant execute on function pg_temp.the(text) to public;
create function pg_temp.status() returns text language sql stable security definer as $$ select status from public.listings where id = pg_temp.the('listing') $$;
grant execute on function pg_temp.status() to public;

insert into auth.users (id, email) select pg_temp.id(x), x || '@test.invalid' from unnest(array['a1', 'b1', 'c1', 'd1']) x;
update public.profiles set role = 'reviewer', display_name = 'Reviewer One' where id = pg_temp.id('d1');

-- ---------------------------------------------------------------- off means off
select pg_temp.check_that((select not marketplace_enabled and not commission_enabled and not growth_enabled from public.app_settings), 'everything starts switched off');
select pg_temp.act_as(pg_temp.id('a1'));
insert into public.land_files (id, title, tenure, interest, district, county, latitude, longitude, block, plot, size_m2)
values (pg_temp.id('f1'), 'Seller plot', 'mailo', 'kibanja', 'Mukono', 'Kyaggwe', 0.361234, 32.714321, '110', '55', 500);
select pg_temp.check_that(pg_temp.blocked($q$select public.save_listing(pg_temp.id('f1'), 50000000, 500, 'home', 'Seeta')$q$), 'no listing while the marketplace is off');
select pg_temp.check_that(pg_temp.blocked('update public.app_settings set marketplace_enabled = true'), 'a user cannot switch it on');
reset role;
update public.app_settings set marketplace_enabled = true;

-- ---------------------------------------------------------------- the seller makes a listing
select pg_temp.act_as(pg_temp.id('a1'));
insert into ids select 'listing', public.save_listing(pg_temp.id('f1'), 50000000, 500, 'home', 'Seeta', 'Call me on 0772 123 456 or +256 772-123456. Near the church.');
select pg_temp.check_that((select description = 'Call me on [phone number hidden] or [phone number hidden]. Near the church.' from public.listings), 'no phone number in the advert');
select pg_temp.check_that((select approx_latitude = 0.36 and approx_longitude = 32.71 from public.listings), 'the place is rounded');
select pg_temp.check_that(array['check:landlord_consent', 'photos', 'identity'] <@ public.listing_todo(pg_temp.the('listing')), 'the seller sees what is missing');
select pg_temp.check_that(not array['check:site_visit'] <@ public.listing_todo(pg_temp.the('listing')), 'the buyer''s checks may still be open');
select pg_temp.check_that(pg_temp.blocked($q$select public.submit_listing(pg_temp.the('listing'), 'v1')$q$), 'cannot be sent for review without proof');
select pg_temp.check_that(pg_temp.blocked($q$update public.listings set status = 'live'$q$), 'a seller cannot publish');
select pg_temp.check_that(pg_temp.blocked($q$select public.decide_listing(pg_temp.the('listing'), true)$q$), 'a seller cannot approve');

select public.save_check(pg_temp.id('f1'), r.id, 'ok', 'secret note', null, 'S', '2026-12-01', 1, 0)
from public.check_rules r where r.seller and r.groups && array['all', 'kibanja'];
select pg_temp.check_that(array['check:landlord_consent'] <@ public.listing_todo(pg_temp.the('listing')), 'an answer without proof is not enough');
select pg_temp.check_that(not array['check:buyer_citizenship'] <@ public.listing_todo(pg_temp.the('listing')), 'a seller is not asked about the buyer''s citizenship');
insert into public.documents (land_file_id, check_id, kind, storage_path, sha256, mime_type)
select pg_temp.id('f1'), r.id, 'photo', pg_temp.id('a1') || '/' || pg_temp.id('f1') || '/' || r.id || '.jpg', repeat('a', 64), 'image/jpeg'
from public.check_rules r where r.seller and r.groups && array['all', 'kibanja'];
insert into storage.objects (bucket_id, name) select 'land-documents', storage_path from public.documents;
insert into public.documents (id, land_file_id, kind, storage_path, sha256, mime_type, captured_in_app) values
    (pg_temp.id('e1'), pg_temp.id('f1'), 'site_photo', pg_temp.id('a1') || '/' || pg_temp.id('f1') || '/s1.jpg', repeat('a', 64), 'image/jpeg', true),
    (pg_temp.id('e2'), pg_temp.id('f1'), 'site_photo', pg_temp.id('a1') || '/' || pg_temp.id('f1') || '/s2.jpg', repeat('a', 64), 'image/jpeg', false);
select pg_temp.check_that(pg_temp.blocked($q$insert into public.listing_photos (id, listing_id, document_id, storage_path)
    values (pg_temp.id('92'), pg_temp.the('listing'), pg_temp.id('e2'), pg_temp.the('listing') || '/' || pg_temp.id('92') || '.jpg')$q$), 'only photos taken in the app');
-- A photo from above is extra. It never stands in for the photo taken at the land.
select pg_temp.check_that(pg_temp.blocked($q$insert into public.listing_aerials (id, listing_id, storage_path, width, height, outline)
    values (pg_temp.id('93'), pg_temp.the('listing'), pg_temp.the('listing') || '/other.jpg', 1600, 1200, '{0.1,0.1,0.9,0.1,0.5,0.9}')$q$), 'the photo from above is named after itself');
do $$ declare bad text; begin
    foreach bad in array array['{}', '{0.1,0.1,0.9,0.1}', '{0.1,0.1,0.9,0.1,0.5}', '{0.1,0.1,0.9,0.1,0.5,1.2}', '{0.1,0.1,0.9,0.1,0.5,-0.2}', '{0.1,0.1,0.9,0.1,0.5,NULL}', '{0.1,0.1,0.9,0.1,0.5,NaN}', '{{0.1,0.1},{0.9,0.1},{0.5,0.9}}'] loop
        perform pg_temp.check_that(pg_temp.blocked(format($q$insert into public.listing_aerials (id, listing_id, storage_path, width, height, outline)
            values (pg_temp.id('93'), pg_temp.the('listing'), pg_temp.the('listing') || '/' || pg_temp.id('93') || '.jpg', 1600, 1200, %L)$q$, bad)), 'not an outline: ' || bad);
    end loop; end $$;
insert into public.listing_aerials (id, listing_id, storage_path, width, height, outline)
values (pg_temp.id('93'), pg_temp.the('listing'), pg_temp.the('listing') || '/' || pg_temp.id('93') || '.jpg', 1600, 1200, '{0.1,0.1,0.9,0.1,0.5,0.9}');
insert into storage.objects (bucket_id, name) values ('listing-photos', pg_temp.the('listing') || '/' || pg_temp.id('93') || '.jpg');
update public.listing_aerials set outline = '{0.2,0.1,0.9,0.1,0.5,0.9}';
select pg_temp.check_that(array['photos'] <@ public.listing_todo(pg_temp.the('listing')), 'a photo from above does not replace a photo taken at the land');
insert into public.listing_photos (id, listing_id, document_id, storage_path)
values (pg_temp.id('91'), pg_temp.the('listing'), pg_temp.id('e1'), pg_temp.the('listing') || '/' || pg_temp.id('91') || '.jpg');
insert into storage.objects (bucket_id, name) values
    ('listing-photos', pg_temp.the('listing') || '/' || pg_temp.id('91') || '.jpg'),
    ('seller-id', pg_temp.id('a1') || '/id.jpg');
select pg_temp.check_that(not exists (select 1 from storage.objects where bucket_id = 'seller-id'), 'nobody but a reviewer opens the ID, not even its owner');
select pg_temp.check_that(public.listing_todo(pg_temp.the('listing')) = '{}', 'nothing left for the seller: ' || public.listing_todo(pg_temp.the('listing'))::text);
select public.submit_listing(pg_temp.the('listing'), 'v1');
select pg_temp.check_that(pg_temp.status() = 'in_review', 'sent for review');
select pg_temp.check_that(pg_temp.blocked($q$delete from storage.objects where bucket_id in ('listing-photos', 'land-documents')$q$), 'what the reviewer sees cannot be swapped');
update public.listing_aerials set outline = '{0.3,0.1,0.9,0.1,0.5,0.9}';
delete from public.listing_aerials;
select pg_temp.check_that((select outline[1] = 0.2 from public.listing_aerials), 'nor can its outline be moved or removed');

-- ---------------------------------------------------------------- strangers see nothing before approval
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.search_listings() = '[]' and public.get_listing(pg_temp.the('listing')) is null, 'a listing in review is not public');
select pg_temp.check_that(pg_temp.blocked('select 1 from storage.objects'), 'nor are its photos');

-- ---------------------------------------------------------------- review
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.review_listing(pg_temp.the('listing'))$q$) and pg_temp.blocked('select public.review_queue()')
    and pg_temp.blocked($q$select public.record_seller_check(pg_temp.the('listing'), 'identity', true)$q$)
    and pg_temp.blocked($q$select public.record_platform_search(pg_temp.the('listing'), current_date, true)$q$)
    and pg_temp.blocked($q$select public.decide_listing(pg_temp.the('listing'), true)$q$), 'other people cannot review');
reset role;
select pg_temp.check_that(pg_temp.blocked($q$update public.listings set status = 'live', expires_at = now() + interval '60 days'$q$), 'not even the database owner can publish without a reviewer');
select pg_temp.check_that(pg_temp.blocked($q$update public.listings set status = 'live', reviewed_by = pg_temp.id('b1')$q$), 'the reviewer must be a reviewer');
select pg_temp.act_as(pg_temp.id('d1'));
select pg_temp.check_that((public.review_listing(pg_temp.the('listing')) || jsonb_build_object('q', public.review_queue()))::text !~* 'price|commission|50000000', 'a reviewer never sees the price or the commission');
select pg_temp.check_that(public.review_listing(pg_temp.the('listing')) -> 'aerial' -> 'outline' is not null and (select count(*) = 2 from storage.objects where bucket_id = 'listing-photos'), 'a reviewer sees the photo from above');
select pg_temp.check_that(not exists (select 1 from storage.objects where bucket_id = 'seller-id'), 'an ID opens only after the opening is written down');
select public.open_id_photo(pg_temp.id('a1') || '/id.jpg');
select pg_temp.check_that(exists (select 1 from storage.objects where bucket_id = 'seller-id') and exists (select 1 from storage.objects where bucket_id = 'land-documents'), 'a reviewer can open the papers');
select pg_temp.check_that(pg_temp.blocked($q$select public.decide_listing(pg_temp.the('listing'), true)$q$), 'not without the ID seen and our own search');
select public.record_seller_check(pg_temp.the('listing'), 'identity', true);
select public.record_seller_check(pg_temp.the('listing'), 'identity', false);
select pg_temp.check_that(pg_temp.status() = 'paused', 'a problem with the ID pauses the listing');
select pg_temp.act_as(pg_temp.id('a1'));
select public.submit_listing(pg_temp.the('listing'), 'v1');
select pg_temp.act_as(pg_temp.id('d1'));
select public.record_platform_search(pg_temp.the('listing'), current_date, true);
select pg_temp.check_that(pg_temp.blocked($q$select public.decide_listing(pg_temp.the('listing'), true)$q$), 'the newest answer about the ID counts');
select public.record_platform_search(pg_temp.the('listing'), current_date, false);
select pg_temp.act_as(pg_temp.id('a1'));
select public.submit_listing(pg_temp.the('listing'), 'v1');
select pg_temp.act_as(pg_temp.id('d1'));
select public.record_seller_check(pg_temp.the('listing'), 'identity', true);
select pg_temp.check_that(pg_temp.blocked($q$select public.decide_listing(pg_temp.the('listing'), true)$q$), 'not without our own search letter');
select pg_temp.check_that(pg_temp.blocked($q$select public.decide_listing(pg_temp.the('listing'), false)$q$), 'a refusal needs a reason');
select public.record_platform_search(pg_temp.the('listing'), current_date, true);
select public.decide_listing(pg_temp.the('listing'), true);
select pg_temp.check_that(pg_temp.status() = 'live', 'approved');

-- ---------------------------------------------------------------- the public
select pg_temp.act_as(null);
select pg_temp.check_that(pg_temp.blocked('select public.search_listings()') and pg_temp.blocked($q$select public.get_listing(pg_temp.the('listing'))$q$) and pg_temp.blocked('select 1 from storage.objects'), 'without an account no land is shown');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(jsonb_array_length(public.search_listings('muko', null, 60000000, 400, null, 'mailo', 'home')) = 1, 'found by search');
select pg_temp.check_that(public.search_listings('Gulu') = '[]' and public.search_listings(p_max_price => 100) = '[]' and public.search_listings('%') = '[]', 'search filters work');
-- Random ids are left out: their digits can look like a phone number or a place.
select pg_temp.check_that(regexp_replace((public.get_listing(pg_temp.the('listing')) || jsonb_build_object('s', public.search_listings()))::text,
    '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}', '', 'g')
    !~ '361234|714321|"block"|"plot"|"110"|secret note|0772|00000000a1"|test.invalid|"seller_id"', 'no exact place, plot number, note, phone or seller id');
select pg_temp.check_that(public.get_listing(pg_temp.the('listing')) ->> 'reviewer_name' = 'Reviewer One'
    and exists (select 1 from jsonb_array_elements(public.get_listing(pg_temp.the('listing')) -> 'checks') c where c ->> 'check_id' = 'boundary_survey' or c ->> 'status' = 'todo'), 'who checked, and what is unchecked');
select pg_temp.check_that((select count(*) = 2 from storage.objects), 'only the public photos can be seen');
select pg_temp.check_that(public.search_listings() -> 0 -> 'aerial' -> 'outline' = '[0.2000, 0.1000, 0.9000, 0.1000, 0.5000, 0.9000]' and public.get_listing(pg_temp.the('listing')) -> 'aerial' ->> 'width' = '1600', 'the photo from above and its outline are public');
select pg_temp.act_as(null);
select pg_temp.check_that(pg_temp.blocked($q$select public.request_plot_numbers(pg_temp.the('listing'))$q$) and pg_temp.blocked($q$select public.start_enquiry(pg_temp.the('listing'))$q$), 'sign in to ask');
do $$ declare t text; begin
    foreach t in array array['organisations', 'seller_checks', 'listings', 'listing_photos', 'listing_aerials', 'platform_searches', 'plot_requests', 'enquiries',
        'messages', 'visits', 'blocks', 'listing_reports', 'deals', 'commissions'] loop
        perform pg_temp.check_that(pg_temp.blocked('select 1 from public.' || t), 'a visitor cannot read ' || t);
    end loop; end $$;

-- ---------------------------------------------------------------- buyer and seller
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.request_plot_numbers(pg_temp.the('listing')) ->> 'plot' = '55', 'plot numbers on request');
select pg_temp.check_that((select count(*) = 1 from public.plot_requests), 'and each request is recorded');
insert into ids select 'enquiry', public.start_enquiry(pg_temp.the('listing'));
select pg_temp.check_that(public.send_message(pg_temp.the('enquiry'), 'My number is 0701.234.567') ->> 'body' = 'My number is [phone number hidden]', 'phone numbers hidden until both agree');
select pg_temp.check_that(public.send_message(pg_temp.the('enquiry'), 'Is 50 000 000 the last price for 500 m2?') ->> 'body' like '%50 000 000%', 'prices are not hidden');
select public.share_phone(pg_temp.the('enquiry'), '0701234567');
select pg_temp.check_that(public.get_enquiry(pg_temp.the('enquiry')) -> 'other_phone' = 'null' and public.get_enquiry(pg_temp.the('enquiry')) -> 'place' = 'null', 'nothing before the seller agrees');
insert into ids select 'visit', public.propose_visit(pg_temp.the('enquiry'), now() + interval '2 days');
select pg_temp.check_that(pg_temp.blocked($q$select public.answer_visit(pg_temp.the('visit'), 'accepted')$q$), 'a buyer cannot accept their own visit');
select pg_temp.check_that(public.get_enquiry(pg_temp.the('enquiry')) -> 'place' = 'null', 'asking for a visit does not show the place');

-- The buyer's own file starts empty, whatever the seller has shown.
insert into ids select 'buyer_file', public.make_buyer_file(pg_temp.the('enquiry'));
select pg_temp.check_that((select owner_id = pg_temp.id('b1') and latitude is null from public.land_files where id = pg_temp.the('buyer_file'))
    and not exists (select 1 from public.check_results), 'no check is done for the buyer');
select pg_temp.check_that(jsonb_array_length(public.seller_proof(pg_temp.the('buyer_file'))) > 5
    and public.seller_proof(pg_temp.the('buyer_file'))::text not like '%.jpg%', 'the seller''s answers show, papers only after a visit is accepted');

select pg_temp.act_as(pg_temp.id('c1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.get_enquiry(pg_temp.the('enquiry'))$q$) and pg_temp.blocked($q$select public.send_message(pg_temp.the('enquiry'), 'hi')$q$)
    and pg_temp.blocked($q$select public.answer_visit(pg_temp.the('visit'), 'accepted')$q$) and pg_temp.blocked($q$select public.complete_deal(pg_temp.the('enquiry'), 1)$q$)
    and pg_temp.blocked('select 1 from public.messages') and pg_temp.blocked('select 1 from public.visits') and public.seller_proof(pg_temp.the('buyer_file')) = '[]'
    and public.my_enquiries() = '[]', 'a stranger cannot join in or read');
select pg_temp.check_that((select count(*) = 2 from storage.objects), 'a stranger sees only the public photos');
select pg_temp.check_that(pg_temp.blocked($q$select public.deal_facts(pg_temp.the('enquiry'))$q$) and pg_temp.blocked('select 1 from public.deals') and pg_temp.blocked('select 1 from public.commissions'), 'nobody reads deals or commission directly');

select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(public.get_enquiry(pg_temp.the('enquiry')) -> 'other_phone' = 'null', 'the seller sees no phone before sharing their own');
select public.share_phone(pg_temp.the('enquiry'), '0772123456');
select public.answer_visit(pg_temp.the('visit'), 'accepted');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.get_enquiry(pg_temp.the('enquiry')) ->> 'other_phone' = '0772123456' and (public.get_enquiry(pg_temp.the('enquiry')) -> 'place' ->> 'latitude')::float = 0.361234, 'both agreed: phone and place show');
select pg_temp.check_that((select count(*) > 5 and bool_and(name not like '%seller_identity%') from storage.objects where bucket_id = 'land-documents'), 'papers open after the visit is accepted, but never the ID');

-- Blocking works both ways.
select public.set_block(pg_temp.the('enquiry'), true);
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.send_message(pg_temp.the('enquiry'), 'hello?')$q$) and pg_temp.blocked($q$select public.propose_visit(pg_temp.the('enquiry'), now() + interval '1 day')$q$), 'a blocked person cannot write');
select public.set_block(pg_temp.the('enquiry'), false);
select pg_temp.check_that(pg_temp.blocked($q$select public.send_message(pg_temp.the('enquiry'), 'hello?')$q$), 'and cannot undo the block');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.send_message(pg_temp.the('enquiry'), 'hello')$q$), 'nor can the person who blocked');
select public.set_block(pg_temp.the('enquiry'), false);

-- ---------------------------------------------------------------- a second listing for the same land
select pg_temp.act_as(pg_temp.id('c1'));
insert into public.land_files (id, title, tenure, interest, latitude, longitude, block, plot) values (pg_temp.id('f2'), 'Copy', 'mailo', 'kibanja', 0.5, 32.5, ' 110', '55 ');
insert into ids select 'copy', public.save_listing(pg_temp.id('f2'), 1000, 500, 'home', 'Seeta');
reset role;
select pg_temp.check_that(private.duplicate_listing(pg_temp.the('copy')), 'the same block and plot is noticed');
update public.land_files set block = '7' where id = pg_temp.id('f2');
select pg_temp.check_that(not private.duplicate_listing(pg_temp.the('copy')), 'a different block is fine');
update public.land_files set latitude = 0.361234, longitude = 32.714322 where id = pg_temp.id('f2');
select pg_temp.check_that(private.duplicate_listing(pg_temp.the('copy')), 'the same pin is noticed');

-- ---------------------------------------------------------------- pausing
select pg_temp.act_as(pg_temp.id('c1'));
select public.report_listing(pg_temp.the('listing'), 'wrong_details', 'size');
select pg_temp.check_that(pg_temp.status() = 'live', 'a small report does not pause');
select pg_temp.act_as(pg_temp.id('b1'));
select public.report_listing(pg_temp.the('listing'), 'not_owner', 'His brother owns it');
select pg_temp.check_that(pg_temp.status() = 'paused' and public.search_listings() = '[]', 'a serious report pauses at once');
select pg_temp.act_as(pg_temp.id('a1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.submit_listing(pg_temp.the('listing'), 'v1')$q$) and pg_temp.blocked($q$select public.change_listing(pg_temp.the('listing'), 'withdraw')$q$), 'the seller cannot go around a report');
select pg_temp.check_that(public.my_listing_reports(pg_temp.the('listing'))::text like '%brother%' and public.my_listing_reports(pg_temp.the('listing'))::text not like '%' || pg_temp.id('b1') || '%', 'the seller is told why, not who');
insert into ids select 'report', (r ->> 'id')::uuid from jsonb_array_elements(public.my_listing_reports(pg_temp.the('listing'))) r where r ->> 'reason' = 'not_owner';
select public.reply_to_report(pg_temp.the('report'), 'He signed the consent');
select pg_temp.act_as(pg_temp.id('d1'));
select public.decide_report(pg_temp.the('report'), false);
select pg_temp.check_that(pg_temp.status() = 'live', 'a dismissed report puts it back');
select pg_temp.act_as(pg_temp.id('b1'));
select public.report_listing(pg_temp.the('listing'), 'scam');
select pg_temp.check_that(pg_temp.status() = 'live', 'one person cannot pause it again and again');
reset role;
update public.listing_reports set status = 'dismissed';

select pg_temp.act_as(pg_temp.id('a1'));
select public.save_check(pg_temp.id('f1'), 'disputes', 'problem', 'Court case', null, 'S', '2026-12-02', 1, 0);
select pg_temp.check_that(pg_temp.status() = 'paused', 'a new problem pauses at once');
select public.save_check(pg_temp.id('f1'), 'disputes', 'todo', null, null, null, null, 1, 1);
select pg_temp.check_that(pg_temp.status() = 'paused', 'and it does not come back by itself');
create function pg_temp.publish() returns void language plpgsql as $$ begin
    perform pg_temp.act_as(pg_temp.id('a1'));
    perform public.submit_listing(pg_temp.the('listing'), 'v1');
    perform pg_temp.act_as(pg_temp.id('d1'));
    perform public.decide_listing(pg_temp.the('listing'), true);
    perform pg_temp.act_as(pg_temp.id('a1'));
end $$;
grant execute on function pg_temp.publish() to public;
select pg_temp.publish();
select pg_temp.check_that(pg_temp.status() = 'live', 'reviewed again');
delete from public.documents where check_id = 'landlord_consent';
select pg_temp.check_that(pg_temp.status() = 'paused', 'taking proof away pauses');
insert into public.documents (land_file_id, check_id, kind, storage_path, sha256, mime_type) values (pg_temp.id('f1'), 'landlord_consent', 'photo', pg_temp.id('a1') || '/' || pg_temp.id('f1') || '/lc2.jpg', repeat('a', 64), 'image/jpeg');
select pg_temp.publish();
update public.land_files set plot = '56' where id = pg_temp.id('f1');
select pg_temp.check_that(pg_temp.status() = 'paused', 'changing which land it is pauses');
select pg_temp.publish();
select public.save_listing(pg_temp.id('f1'), 1, 500, 'home', 'Seeta');
select pg_temp.check_that(pg_temp.status() = 'draft', 'changing the advert needs a new review');
select pg_temp.publish();

-- 60 days
select pg_temp.check_that(pg_temp.blocked($q$select public.change_listing(pg_temp.the('listing'), 'renew')$q$), 'too early to renew');
reset role;
update public.listings set expires_at = now() - interval '1 day' where id = pg_temp.the('listing');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.search_listings() = '[]' and public.get_listing(pg_temp.the('listing')) is null, 'an expired listing is gone');
select pg_temp.act_as(pg_temp.id('a1'));
select public.change_listing(pg_temp.the('listing'), 'renew');
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(jsonb_array_length(public.search_listings()) = 1, 'confirmed again');

-- ---------------------------------------------------------------- the sale and commission
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(pg_temp.blocked($q$select public.complete_deal(pg_temp.the('enquiry'), 5)$q$) and pg_temp.blocked($q$select public.agree_deal(pg_temp.the('enquiry'))$q$), 'only the seller closes the sale');
select pg_temp.act_as(pg_temp.id('a1'));
select public.agree_deal(pg_temp.the('enquiry'));
select pg_temp.check_that(pg_temp.status() = 'under_offer', 'under offer');
select public.complete_deal(pg_temp.the('enquiry'), 48000000, pg_temp.id('e1'));
select pg_temp.check_that(pg_temp.status() = 'sold', 'sold');
select pg_temp.check_that(pg_temp.blocked($q$insert into public.commissions (rate, amount_ugx, status, reason) values (0.02, 1, 'due', 'x')$q$), 'a user cannot write commission');
reset role;
select pg_temp.check_that(pg_temp.blocked($q$insert into public.commissions (rate, amount_ugx, status, reason, checks_snapshot) values (0.02, 1, 'invoiced', 'x', '[]')$q$)
    and pg_temp.blocked($q$insert into public.commissions (rate, amount_ugx, status, reason, checks_snapshot) values (0.02, 1, 'due', 'x', '[]')$q$), 'switched off: no invoice for anybody');
select pg_temp.check_that((select f ->> 'rate' is null and f ->> 'buyer_result' = 'not_ready' and (f ->> 'has_completion_proof')::boolean from public.deal_facts(pg_temp.the('enquiry')) f), 'facts: agreed without commission, buyer not finished');
insert into public.check_results (land_file_id, check_id, status, reason) select pg_temp.the('buyer_file'), id, 'not_applicable', 'test' from public.check_rules;
select pg_temp.check_that(public.deal_facts(pg_temp.the('enquiry')) ->> 'buyer_result' = 'complete', 'facts: complete');
update public.check_results set status = 'warning' where land_file_id = pg_temp.the('buyer_file') and check_id = 'plot_size';
select pg_temp.check_that(public.deal_facts(pg_temp.the('enquiry')) ->> 'buyer_result' = 'complete', 'facts: a warning does not stop');
update public.check_results set status = 'problem' where land_file_id = pg_temp.the('buyer_file') and check_id = 'disputes';
select pg_temp.check_that(public.deal_facts(pg_temp.the('enquiry')) ->> 'buyer_result' = 'stop', 'facts: stop');

-- A company needs its registration, a contact with authority and the right to sell.
select pg_temp.act_as(pg_temp.id('c1'));
insert into public.organisations (id, name, registration_no) values (pg_temp.id('71'), 'Test Estates', '80020001');
select pg_temp.check_that(pg_temp.blocked($q$update public.organisations set status = 'approved'$q$), 'a company cannot approve itself');
select public.save_listing(pg_temp.id('f2'), 1000, 500, 'home', 'Seeta', null, pg_temp.id('71'));
reset role;
select pg_temp.check_that(array['organisation'] <@ private.listing_missing(pg_temp.the('copy'), true), 'a company must be approved first');
insert into public.seller_checks (organisation_id, check_type, result) select pg_temp.id('71'), x, 'ok' from unnest(array['registration', 'contact_authority', 'owns_or_authorised']) x;
select pg_temp.check_that(not array['organisation'] <@ private.listing_missing(pg_temp.the('copy'), true), 'approved after all three');
insert into public.seller_checks (organisation_id, check_type, result) values (pg_temp.id('71'), 'owns_or_authorised', 'problem');
select pg_temp.check_that(array['organisation'] <@ private.listing_missing(pg_temp.the('copy'), true), 'and not after a problem is found');

-- ---------------------------------------------------------------- off again, then deleting accounts
update public.app_settings set marketplace_enabled = false;
select pg_temp.act_as(pg_temp.id('b1'));
select pg_temp.check_that(public.search_listings() = '[]' and public.my_enquiries() = '[]' and pg_temp.blocked($q$select public.send_message(pg_temp.the('enquiry'), 'x')$q$), 'switching off closes it');
reset role;
delete from auth.users where id in (pg_temp.id('a1'), pg_temp.id('c1'));
select pg_temp.check_that((select count(*) = 0 from public.listings) and (select count(*) = 0 from public.enquiries) and (select count(*) = 0 from public.messages)
    and (select count(*) = 0 from public.organisations) and (select count(*) = 0 from public.seller_checks), 'deleting an account removes its listings');
