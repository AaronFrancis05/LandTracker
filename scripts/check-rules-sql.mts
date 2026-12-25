// Prints the SQL that keeps public.check_rules the same as content/checks.
// Run: npm run rules:sql > supabase/migrations/<timestamp>_check_rules.sql
import { checks } from "../content/checks/index.ts";

const rows = checks.map(
    (check) =>
        `    ('${check.id}', array[${check.appliesTo.map((group) => `'${group}'`).join(", ")}], ${check.critical}, ${check.seller}, ${check.version})`,
);

console.log(`-- Generated from content/checks by scripts/check-rules-sql.mts. Do not edit by hand.
insert into public.check_rules (id, groups, critical, seller, version) values
${rows.join(",\n")}
on conflict (id) do update set
    groups = excluded.groups, critical = excluded.critical, seller = excluded.seller, version = excluded.version;`);
