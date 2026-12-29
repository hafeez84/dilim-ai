-- 0022_onboarding_answers: the new onboarding (D141, D142). The answers of boards 141 (where the
-- user heard of us), 142 (another calorie app before), 144 (a dietitian or trainer) and 147 (what
-- the user wants to achieve) are kept with the profile for the owner's own statistics; no function
-- that builds a prompt reads this column. Board 150's answer is the existing add_burned (D89).
-- Written only by onboarding_complete (service role): the user can read the column through the
-- table's "read own" policy and the export, but not change it (no update grant).

alter table public.profiles
  add column onboarding_answers jsonb not null default '{}'
    check (jsonb_typeof(onboarding_answers) = 'object');

-- As in 0001_core.sql, with add_burned and onboarding_answers set from the answers too.
create or replace function public.onboarding_complete(
  p_user_id uuid, p_profile jsonb, p_consents jsonb, p_plan jsonb
) returns public.plans
language plpgsql
set search_path = ''
as $$
declare
  v_plan public.plans;
begin
  insert into public.profiles (
    id, display_name, sex, birth_date, height_cm, workouts, goal, target_weight_kg,
    health_conditions, language, timezone
  )
  select p_user_id, r.display_name, r.sex, r.birth_date, r.height_cm, r.workouts, r.goal,
    r.target_weight_kg, r.health_conditions, r.language, r.timezone
  from jsonb_populate_record(null::public.profiles, p_profile) r
  on conflict (id) do nothing;

  if not found then
    select * into strict v_plan from public.plans where user_id = p_user_id and active;
    return v_plan;
  end if;

  -- Optional answers: a key left out keeps the column default.
  update public.profiles p
  set (obstacles, exclusions, meal_times, add_burned, onboarding_answers) =
    (select r.obstacles, r.exclusions, r.meal_times, r.add_burned, r.onboarding_answers
     from jsonb_populate_record(p, p_profile) r)
  where p.id = p_user_id;

  insert into public.consents (user_id, kind, granted, text_version)
  select p_user_id, r.kind, r.granted, r.text_version
  from jsonb_populate_recordset(null::public.consents, p_consents) r;

  insert into public.plans (
    user_id, start_date, start_weight_kg, target_weight_kg, energy_need_kcal, deficit_kcal,
    target_kcal, protein_g, carbs_g, fat_g, target_date
  )
  select p_user_id, r.start_date, r.start_weight_kg, r.target_weight_kg, r.energy_need_kcal,
    r.deficit_kcal, r.target_kcal, r.protein_g, r.carbs_g, r.fat_g, r.target_date
  from jsonb_populate_record(null::public.plans, p_plan) r
  returning * into v_plan;

  insert into public.weigh_ins (user_id, local_date, weight_kg, source)
  values (p_user_id, v_plan.start_date, v_plan.start_weight_kg, 'manual');

  return v_plan;
end;
$$;

revoke execute on function public.onboarding_complete from public, anon, authenticated;
grant execute on function public.onboarding_complete to service_role;
