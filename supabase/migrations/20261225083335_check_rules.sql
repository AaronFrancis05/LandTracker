-- Generated from content/checks by scripts/check-rules-sql.mts. Do not edit by hand.
insert into public.check_rules (id, groups, critical, seller, version) values
    ('buyer_citizenship', array['all'], true, false, 1),
    ('seller_identity', array['all'], true, true, 2),
    ('authority_to_sell', array['all'], true, true, 2),
    ('registry_search', array['title', 'lease', 'kibanja'], true, true, 2),
    ('title_match', array['title', 'lease'], true, true, 2),
    ('encumbrances', array['title', 'lease'], true, true, 2),
    ('lease_terms', array['lease'], true, true, 2),
    ('landlord_consent', array['kibanja'], true, true, 2),
    ('ground_rent', array['kibanja'], true, true, 2),
    ('clan_consent', array['customary'], true, true, 2),
    ('customary_certificate', array['customary'], true, false, 2),
    ('family_consent', array['all'], true, true, 2),
    ('site_visit', array['all'], true, false, 2),
    ('occupants', array['all'], true, true, 2),
    ('neighbours', array['all'], true, false, 2),
    ('disputes', array['all'], true, false, 2),
    ('protected_land', array['all'], true, false, 2),
    ('plot_size', array['all'], true, true, 2),
    ('subdivision', array['all'], true, true, 2),
    ('boundary_survey', array['title', 'lease'], true, false, 2),
    ('written_agreement', array['all'], true, false, 2)
on conflict (id) do update set
    groups = excluded.groups, critical = excluded.critical, seller = excluded.seller, version = excluded.version;
