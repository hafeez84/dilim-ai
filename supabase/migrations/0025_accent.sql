-- 0025_accent: the pink look (D148). profiles.accent is the choice on the theme screen (board 31,
-- "Renk: Yeşil / Pembe"); null follows board 02's answer: pink for "Kadın", lime otherwise. The app
-- keeps a copy on the phone so its first frame is right (mobile/src/theme/boot.ts).

alter table public.profiles
  add column accent text check (accent in ('lime', 'pink'));
grant update (accent) on public.profiles to authenticated;
