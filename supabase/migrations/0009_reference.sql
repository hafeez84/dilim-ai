-- 0009_reference: the reference tables of data-model.md (no user data) and the scheduled job
-- weather (user story 9). ramadan_times is created here and filled by story 10. The 81
-- provinces with their coordinates are supabase/functions/_shared/cities_tr.json, read by the
-- app and by weather-refresh (D74); the database knows them as the province domain of 0001_core.

-- weather_cache --------------------------------------------------------------------------------
-- One row per province: the weather now and the day's high, in whole degrees Celsius, written by
-- weather-refresh with the service role every three hours (a failed fetch leaves the old row).
-- Every signed-in user reads it: the app shows its city's row on Today and the theme screen; the
-- dietitian's context and the water goal (rules.ts waterGoal, from high_c) use it too. A row older
-- than rules.ts PARAMS.weatherMaxAgeHours (6) counts as no weather (D74).

create table public.weather_cache (
  city public.province primary key,
  fetched_at timestamptz not null default now(),
  temp_c smallint not null,
  high_c smallint not null,
  condition public.weather_condition not null
);

alter table public.weather_cache enable row level security;
create policy "weather_cache: read when signed in" on public.weather_cache
  for select to authenticated using (true);
revoke insert, update, delete on public.weather_cache from anon, authenticated;

-- ramadan_times --------------------------------------------------------------------------------
-- The official imsak and iftar time of each day of Ramadan per province (research.md section 9),
-- loaded once a year by story 10's seed. Read by every signed-in user.

create table public.ramadan_times (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  city public.province not null,
  day date not null,
  imsak time not null,
  iftar time not null,
  unique (city, day)
);

alter table public.ramadan_times enable row level security;
create policy "ramadan_times: read when signed in" on public.ramadan_times
  for select to authenticated using (true);
revoke insert, update, delete on public.ramadan_times from anon, authenticated;

-- weather --------------------------------------------------------------------------------------
-- Every three hours: calls weather-refresh with the cron secret and no body, as 0003_dietitian's
-- job push does (same Vault names; while either is missing, as in the local stack, it sends
-- nothing).

select cron.schedule('weather', '0 */3 * * *', $job$
  select net.http_post(
    url := v.url || '/functions/v1/weather-refresh',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v.secret
    ),
    timeout_milliseconds := 60000
  )
  from (
    select
      (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') as url,
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as secret
  ) v
  where v.url is not null and v.secret is not null
$job$);
