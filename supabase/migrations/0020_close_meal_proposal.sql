-- 0020_close_meal_proposal: "Düzelt" closes the proposal it belongs to (decisions.md D138; board
-- 137). Before, the card kept its buttons, so a user who logged the food by hand from the search
-- and then tapped "Kaydet" on the old card logged it twice. Applied with `supabase migration up`.
--
-- The user reads proposals but writes none (0019_chat_tools.sql): this function is their only
-- write, limited to their own open proposal, as log_meal_proposal is. Returns replaced (closed now,
-- or before), used (logged before) or not_found (no such proposal of the caller).

create function public.close_meal_proposal(p_proposal uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state text;
begin
  update public.meal_proposals set state = 'replaced'
  where id = p_proposal and user_id = auth.uid() and state = 'open';
  select state into v_state from public.meal_proposals
  where id = p_proposal and user_id = auth.uid();
  if not found then return 'not_found'; end if;
  return case v_state when 'logged' then 'used' else 'replaced' end;
end;
$$;

revoke execute on function public.close_meal_proposal from public, anon;
grant execute on function public.close_meal_proposal to authenticated;
