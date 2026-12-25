-- Marketplace: listings, enquiries, messages, visits, reports, deals and commission.
-- Everything is switched off in app_settings until Aaron turns it on.
-- The rules are enforced here, so they hold even when somebody calls the database directly.

create table public.app_settings (
    id boolean primary key default true check (id),
    marketplace_enabled boolean not null default false,
    commission_enabled boolean not null default false,
    growth_enabled boolean not null default false,
    commission_rate numeric(5, 4) not null default 0.02 check (commission_rate between 0 and 0.1)
);
comment on table public.app_settings is 'One row. Changed by hand in the dashboard, only after the legal steps in HANDOVER.md.';
insert into public.app_settings default values;

create table public.organisations (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(btrim(name)) between 2 and 120),
    registration_no text not null check (char_length(btrim(registration_no)) between 2 and 60),
    contact_user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    reviewed_by uuid references auth.users (id) on delete set null,
    reviewed_at timestamptz,
    created_at timestamptz not null default now()
);
create index organisations_contact_idx on public.organisations (contact_user_id);
create index organisations_reviewer_idx on public.organisations (reviewed_by);

-- What a reviewer saw. The document itself stays in the seller-id bucket.
create table public.seller_checks (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users (id) on delete cascade,
    organisation_id uuid references public.organisations (id) on delete cascade,
    check_type text not null check (check_type in ('identity', 'registration', 'contact_authority', 'owns_or_authorised')),
    result text not null check (result in ('ok', 'problem')),
    seen_on date not null default current_date,
    seen_by uuid references auth.users (id) on delete set null,
    created_at timestamptz not null default clock_timestamp(),
    check (num_nonnulls(user_id, organisation_id) = 1)
);
create index seller_checks_user_idx on public.seller_checks (user_id);
create index seller_checks_organisation_idx on public.seller_checks (organisation_id);
create index seller_checks_seen_by_idx on public.seller_checks (seen_by);

create table public.listings (
    id uuid primary key default gen_random_uuid(),
    land_file_id uuid not null unique references public.land_files (id) on delete cascade,
    seller_id uuid not null references auth.users (id) on delete cascade,
    organisation_id uuid references public.organisations (id),
    price_ugx bigint not null check (price_ugx between 1 and 10000000000000),
    size_m2 numeric(14, 2) not null check (size_m2 > 0),
    purpose text not null check (purpose in ('home', 'farm', 'business', 'industry')),
    area_name text not null check (char_length(btrim(area_name)) between 2 and 80),
    description text check (char_length(description) <= 1000),
    -- About 1 km squares. Never the real place.
    approx_latitude numeric(5, 2),
    approx_longitude numeric(5, 2),
    status text not null default 'draft'
        check (status in ('draft', 'in_review', 'live', 'paused', 'under_offer', 'sold', 'expired', 'removed')),
    status_reason text check (char_length(status_reason) <= 500),
    agreement_version text,
    -- What the seller agreed to. Null when commission was off, so nothing can be owed later.
    commission_rate numeric(5, 4),
    agreed_at timestamptz,
    submitted_at timestamptz,
    reviewed_by uuid references auth.users (id) on delete set null,
    reviewer_name text,
    reviewed_at timestamptz,
    expires_at timestamptz,
    created_at timestamptz not null default now()
);
create index listings_seller_idx on public.listings (seller_id);
create index listings_organisation_idx on public.listings (organisation_id);
create index listings_reviewer_idx on public.listings (reviewed_by);
create index listings_public_idx on public.listings (reviewed_at desc) where status in ('live', 'under_offer');

create table public.listing_photos (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    -- The photo taken in the app, at the land. The public copy has its hidden location data removed.
    document_id uuid not null references public.documents (id) on delete cascade,
    storage_path text not null unique,
    created_at timestamptz not null default now(),
    unique (listing_id, document_id)
);
create index listing_photos_document_idx on public.listing_photos (document_id);

-- The search letter LandTracker buys itself. The seller's letter is never relied on.
create table public.platform_searches (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    issued_on date not null check (issued_on <= current_date),
    matches boolean not null,
    note text check (char_length(note) <= 500),
    recorded_by uuid references auth.users (id) on delete set null,
    created_at timestamptz not null default clock_timestamp()
);
create index platform_searches_listing_idx on public.platform_searches (listing_id, created_at desc);
create index platform_searches_recorded_by_idx on public.platform_searches (recorded_by);

create table public.plot_requests (
    id bigint generated always as identity primary key,
    listing_id uuid not null references public.listings (id) on delete cascade,
    user_id uuid not null references auth.users (id) on delete cascade,
    created_at timestamptz not null default now()
);
create index plot_requests_listing_idx on public.plot_requests (listing_id);
create index plot_requests_user_idx on public.plot_requests (user_id);

create table public.enquiries (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    buyer_id uuid not null references auth.users (id) on delete cascade,
    status text not null default 'open' check (status in ('open', 'closed')),
    buyer_file_id uuid references public.land_files (id) on delete set null,
    buyer_phone text check (char_length(buyer_phone) <= 30),
    seller_phone text check (char_length(seller_phone) <= 30),
    created_at timestamptz not null default now(),
    unique (listing_id, buyer_id)
);
create index enquiries_buyer_idx on public.enquiries (buyer_id);
create index enquiries_buyer_file_idx on public.enquiries (buyer_file_id);

create table public.messages (
    id uuid primary key default gen_random_uuid(),
    enquiry_id uuid not null references public.enquiries (id) on delete cascade,
    sender_id uuid not null references auth.users (id) on delete cascade,
    body text not null check (char_length(btrim(body)) between 1 and 2000),
    created_at timestamptz not null default now()
);
create index messages_enquiry_idx on public.messages (enquiry_id, created_at);
create index messages_sender_idx on public.messages (sender_id);

create table public.visits (
    id uuid primary key default gen_random_uuid(),
    enquiry_id uuid not null references public.enquiries (id) on delete cascade,
    proposed_by uuid not null references auth.users (id) on delete cascade,
    visit_at timestamptz not null,
    status text not null default 'proposed' check (status in ('proposed', 'accepted', 'declined', 'cancelled')),
    created_at timestamptz not null default now()
);
create index visits_enquiry_idx on public.visits (enquiry_id);
create index visits_proposed_by_idx on public.visits (proposed_by);

create table public.blocks (
    blocker_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    blocked_id uuid not null references auth.users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

create table public.listing_reports (
    id uuid primary key default gen_random_uuid(),
    listing_id uuid not null references public.listings (id) on delete cascade,
    reporter_id uuid references auth.users (id) on delete set null,
    reason text not null check (reason in ('not_owner', 'disputed', 'scam', 'already_sold', 'wrong_details', 'other')),
    detail text check (char_length(detail) <= 1000),
    serious boolean generated always as (reason in ('not_owner', 'disputed', 'scam')) stored,
    status text not null default 'open' check (status in ('open', 'upheld', 'dismissed')),
    seller_reply text check (char_length(seller_reply) <= 1000),
    decided_by uuid references auth.users (id) on delete set null,
    decided_at timestamptz,
    created_at timestamptz not null default now()
);
create unique index listing_reports_one_open on public.listing_reports (listing_id, reporter_id) where status = 'open';
create index listing_reports_reporter_idx on public.listing_reports (reporter_id);
create index listing_reports_decided_by_idx on public.listing_reports (decided_by);

create table public.deals (
    id uuid primary key default gen_random_uuid(),
    enquiry_id uuid not null unique references public.enquiries (id) on delete cascade,
    stage text not null default 'talking'
        check (stage in ('talking', 'visiting', 'checking', 'agreed', 'completed', 'cancelled')),
    sale_price_ugx bigint check (sale_price_ugx between 1 and 10000000000000),
    -- Not a foreign key: it is looked up when it matters, so a removed proof stops counting.
    completion_proof_id uuid,
    completed_at timestamptz,
    check (stage <> 'completed' or sale_price_ugx is not null)
);

-- Written only by the settle-deal function, from lib/commission.
create table public.commissions (
    id uuid primary key default gen_random_uuid(),
    -- Kept for audit when an account is deleted. The snapshot holds no names.
    deal_id uuid unique references public.deals (id) on delete set null,
    rate numeric(5, 4) not null,
    amount_ugx bigint not null check (amount_ugx >= 0),
    status text not null default 'not_due'
        check (status in ('not_due', 'due', 'invoiced', 'paid', 'refunded', 'sent_to_fund')),
    reason text not null,
    checks_snapshot jsonb,
    decided_at timestamptz not null default now()
);

-- Locked from the first moment. Access is given back in marketplace_access.
do $$
declare t text;
begin
    foreach t in array array['app_settings', 'organisations', 'seller_checks', 'listings', 'listing_photos', 'platform_searches',
        'plot_requests', 'enquiries', 'messages', 'visits', 'blocks', 'listing_reports', 'deals', 'commissions'] loop
        execute format('alter table public.%I enable row level security', t);
        execute format('revoke all on public.%I from anon, authenticated', t);
    end loop;
end $$;
