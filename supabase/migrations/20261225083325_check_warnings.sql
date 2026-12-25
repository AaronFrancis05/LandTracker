-- A smaller problem that is not a reason to stop: the size on the title is missing, or a neighbour cannot be reached.
-- It never makes a seller's check ready for a listing: private.listing_missing() still asks for "ok" with proof.
alter table public.check_results drop constraint check_results_status_check;
alter table public.check_results add constraint check_results_status_check
    check (status in ('todo', 'ok', 'warning', 'problem', 'not_applicable'));
