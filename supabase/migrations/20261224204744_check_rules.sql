-- Generated from content/checks by scripts/check-rules-sql.mts. Do not edit by hand.
insert into public.check_rules (id, groups, critical, seller, version) values
    ('seller_identity', array['all'], true, true, 1),
    ('authority_to_sell', array['all'], true, true, 1),
    ('registry_search', array['title', 'lease', 'kibanja'], true, true, 1),
    ('title_match', array['title', 'lease'], true, true, 1),
    ('encumbrances', array['title', 'lease'], true, true, 1),
    ('lease_terms', array['lease'], true, true, 1),
    ('landlord_consent', array['kibanja'], true, true, 1),
    ('ground_rent', array['kibanja'], true, true, 1),
    ('clan_consent', array['customary'], true, true, 1),
    ('customary_certificate', array['customary'], false, false, 1),
    ('family_consent', array['all'], true, true, 1),
    ('site_visit', array['all'], true, false, 1),
    ('occupants', array['all'], true, true, 1),
    ('neighbours', array['all'], true, false, 1),
    ('disputes', array['all'], true, false, 1),
    ('protected_land', array['all'], true, false, 1),
    ('plot_size', array['all'], true, true, 1),
    ('subdivision', array['all'], true, true, 1),
    ('boundary_survey', array['title', 'lease'], true, false, 1),
    ('written_agreement', array['all'], true, false, 1)
on conflict (id) do update set
    groups = excluded.groups, critical = excluded.critical, seller = excluded.seller, version = excluded.version;
