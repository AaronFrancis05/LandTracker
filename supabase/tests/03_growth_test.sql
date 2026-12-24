-- The Growth Map is public, but only when it is switched on and published.
create function pg_temp.check_that(p_ok boolean, p_what text) returns void language plpgsql as $$
begin if p_ok is not true then raise exception 'FAILED: %', p_what; end if; end $$;
grant execute on function pg_temp.check_that(boolean, text) to public;
create function pg_temp.blocked(p_sql text) returns boolean language plpgsql as $$
begin execute p_sql; return false;
exception when insufficient_privilege or check_violation then return true; end $$;
grant execute on function pg_temp.blocked(text) to public;
create function pg_temp.add(p_version text, p_id text, p_side double precision, p_band text, p_confidence text, p_published timestamptz) returns void language sql as $$
    insert into public.growth_cells (cell_id, model_version, area_name, district, geom, data_until, horizon_years, growth_band, confidence, top_reasons, built_before, built_now, published_at)
    values (p_id, p_version, 'Test area', 'Wakiso', extensions.st_makeenvelope(32.5, 0.3, 32.5 + p_side, 0.3 + p_side, 4326), '2023-06-30', 2, p_band, p_confidence, '{growing_here}', 10, 12.5, p_published)
$$;

select pg_temp.add('v1', 'a', 0.018, 'high', 'medium', now() - interval '1 day');
select pg_temp.add('v1', 'b', 0.018, 'unknown', null, now() - interval '1 day');
select pg_temp.add('v2', 'a', 0.018, 'low', 'low', null);
select pg_temp.check_that(pg_temp.blocked($q$select pg_temp.add('v1', 'c', 0.001, 'high', 'high', now())$q$), 'an area the size of a plot is refused');
select pg_temp.check_that(pg_temp.blocked($q$select pg_temp.add('v1', 'c', 0.018, 'unknown', 'high', now())$q$), 'no confidence without enough data');
select pg_temp.check_that(pg_temp.blocked($q$select pg_temp.add('v1', 'c', 0.018, 'low', null, now())$q$), 'a band always says how sure it is');

set local role anon;
select pg_temp.check_that((select count(*) = 0 from public.growth_cells), 'nothing is shown while it is off');
select pg_temp.check_that(public.growth_map() is null, 'and there is no map');
reset role;
update public.app_settings set growth_enabled = true;
set local role anon;
select pg_temp.check_that((select count(*) = 2 from public.growth_cells), 'the published map is public');
select pg_temp.check_that((select m ->> 'version' = 'v1' and jsonb_array_length(m -> 'cells') = 2 from public.growth_map() m), 'an unpublished version is not shown to anyone');
select pg_temp.check_that((select m #> '{cells,0,bounds}' = '[0.30000, 32.50000, 0.31800, 32.51800]' from public.growth_map() m), 'south, west, north, east');
select pg_temp.check_that(pg_temp.blocked($q$delete from public.growth_cells$q$), 'nobody can change it');
set local role authenticated;
select pg_temp.check_that((select count(*) = 2 from public.growth_cells), 'people who sign in see the same map');
select pg_temp.check_that(pg_temp.blocked($q$update public.growth_cells set growth_band = 'high'$q$), 'and cannot change it');
reset role;
