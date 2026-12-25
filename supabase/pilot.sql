-- How the pilot is going (HANDOVER.md, Phase 4). Reads only, and shows only totals: no names, places or files.
-- Paste in the Supabase SQL editor. Run the two questions one at a time: the editor shows only the last answer.
with files as (
    select f.id, private.check_groups(f.tenure, f.interest) as groups
    from public.land_files f
    where f.archived_at is null and f.tenure <> 'unsure' and f.interest <> 'unsure'
),
answers as (
    select f.id, r.id as check_id, coalesce(c.status, 'todo') as status
    from files f
    join public.check_rules r on r.critical and r.groups && f.groups
    left join public.check_results c on c.land_file_id = f.id and c.check_id = r.id
),
results as (
    select id, bool_and(status in ('ok', 'warning', 'not_applicable')) as complete, bool_or(status = 'problem') as problem, bool_and(status <> 'todo') as answered
    from answers group by id
)
select
    count(*) as land_files,
    count(*) filter (where answered) as every_critical_check_answered,
    round(100.0 * count(*) filter (where answered) / nullif(count(*), 0)) as percent_answered, -- target: 60 or more
    count(*) filter (where complete) as checks_complete,
    count(*) filter (where problem) as serious_problem_found -- target: 3 or more. Ask each buyer if it was before they paid
from results;

-- Where people stop: the critical checks most often left undone.
with files as (
    select f.id, private.check_groups(f.tenure, f.interest) as groups
    from public.land_files f
    where f.archived_at is null and f.tenure <> 'unsure' and f.interest <> 'unsure'
)
select r.id as critical_check, count(*) as files, count(*) filter (where coalesce(c.status, 'todo') = 'todo') as not_done
from files f
join public.check_rules r on r.critical and r.groups && f.groups
left join public.check_results c on c.land_file_id = f.id and c.check_id = r.id
group by r.id
order by not_done desc, r.id;
