-- 0021_group_text_slow_plan: the seeded group "Haftada yarım kilo" says "yavaş plan yapanlar"
-- (decisions.md D134: half a kilo a week is the slow plan; board Gruplar). Migration 0010 is not
-- edited; this updates that one row, and only where it still has the old text. Applied with
-- `supabase migration up`.

update public.groups
set description = 'yavaş plan yapanlar'
where name = 'Haftada yarım kilo' and description = 'dengeli plan yapanlar';
