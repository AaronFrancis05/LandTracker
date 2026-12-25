-- Growth Map: areas where building has been growing. Written a few times a year by the batch job in ml/.
-- Nothing here comes from a land file. An area is never a plot: the smallest allowed is about 1 km2.

create table public.growth_cells (
    cell_id text not null check (cell_id ~ '^[a-z0-9-]{1,40}$'),
    model_version text not null check (char_length(model_version) between 1 and 40),
    area_name text not null check (char_length(area_name) between 1 and 80),
    district text not null check (char_length(district) between 1 and 80),
    geom extensions.geometry (polygon, 4326) not null,
    data_until date not null,
    horizon_years smallint not null check (horizon_years between 1 and 5),
    -- 'unknown' is shown as "Not enough data". It never means low growth.
    growth_band text not null check (growth_band in ('low', 'medium', 'high', 'unknown')),
    confidence text check (confidence in ('low', 'medium', 'high')),
    top_reasons text[] not null default '{}'
        check (top_reasons <@ array['growing_here', 'growing_slowly', 'little_growth']),
    constraints text[] not null default '{}' check (constraints <@ array['wetland', 'forest', 'protected', 'steep']),
    -- Percent of the land covered by buildings, two years before data_until and on that day.
    built_before numeric(4, 1) not null check (built_before between 0 and 100),
    built_now numeric(4, 1) not null check (built_now between 0 and 100),
    published_at timestamptz,
    primary key (model_version, cell_id),
    check ((growth_band = 'unknown') = (confidence is null)),
    check (extensions.st_area(geom::extensions.geography) >= 900000)
);
comment on table public.growth_cells is 'Public once published_at is set and app_settings.growth_enabled is on. Everyone sees the same map at the same time.';
create index growth_cells_published on public.growth_cells (published_at);

alter table public.growth_cells enable row level security;
revoke all on public.growth_cells from anon, authenticated;
grant select on public.growth_cells to anon, authenticated;
create policy "the published map is public" on public.growth_cells for select to anon, authenticated
    using (published_at <= now() and (select growth_enabled from public.app_settings));

-- The newest published map in one small answer, for slow connections. Row security above still decides what is in it.
create function public.growth_map() returns jsonb
language sql stable security invoker set search_path = '' as $$
    with newest as (
        select g.model_version from public.growth_cells g order by g.published_at desc, g.model_version desc limit 1
    )
    select jsonb_build_object(
        'version', min(g.model_version),
        'data_until', min(g.data_until),
        'horizon_years', min(g.horizon_years),
        'published_at', min(g.published_at),
        'cells', jsonb_agg(jsonb_build_object(
            'id', g.cell_id, 'area', g.area_name, 'district', g.district,
            'bounds', jsonb_build_array(
                round(extensions.st_ymin(g.geom)::numeric, 5), round(extensions.st_xmin(g.geom)::numeric, 5),
                round(extensions.st_ymax(g.geom)::numeric, 5), round(extensions.st_xmax(g.geom)::numeric, 5)),
            'band', g.growth_band, 'confidence', g.confidence, 'reasons', g.top_reasons, 'constraints', g.constraints,
            'built_before', g.built_before, 'built_now', g.built_now
        ) order by g.district, g.area_name, g.cell_id)
    )
    from public.growth_cells g join newest n using (model_version)
    having count(*) > 0
$$;
revoke all on function public.growth_map() from public;
grant execute on function public.growth_map() to anon, authenticated;
