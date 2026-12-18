-- =============================================================================
-- Overdue push notifications (bonus)
--
-- push_tokens            Expo push tokens of signed-in phones, one row per token.
-- overdue_notifications  One row per (schedule, day) already notified, so a missed window
--                        is announced exactly once even with several API instances running.
-- =============================================================================

create table public.push_tokens (
  token       text primary key check (token ~ '^Expo(nent)?PushToken\[[^]]+\]$'),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  platform    text not null check (platform in ('ios', 'android')),
  updated_at  timestamptz not null default now()
);

create index push_tokens_user_id_idx on public.push_tokens (user_id);

create table public.overdue_notifications (
  schedule_id  uuid not null references public.cleaning_schedules (id) on delete cascade,
  slot_date    date not null,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  notified_at  timestamptz not null default now(),
  primary key (schedule_id, slot_date)
);

alter table public.push_tokens           enable row level security;
alter table public.overdue_notifications enable row level security;

-- Start from nothing (Supabase grants ALL on new tables by default).
revoke all on public.push_tokens, public.overdue_notifications from anon, authenticated;

-- A user sees and removes only their own phones. Registering goes through
-- register_push_token() below, because signing in on a shared phone moves its token
-- away from the previous user, a row the new user could not update under RLS.
grant select, delete on public.push_tokens to authenticated;

create policy "push_tokens: own rows"
  on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()));

create policy "push_tokens: delete own rows"
  on public.push_tokens for delete to authenticated
  using (user_id = (select auth.uid()));

-- overdue_notifications has no policies: only the API's overdue job (service role) uses it.

-- ---------------------------------------------------------------------------
-- register_push_token: stores this phone's token for the signed-in user.
-- ---------------------------------------------------------------------------
create function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = 'CP401';
  end if;

  insert into public.push_tokens (token, user_id, platform, updated_at)
  values (p_token, v_uid, p_platform, now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = excluded.updated_at;
exception
  when check_violation then
    raise exception 'Invalid push token or platform' using errcode = 'CP422';
end;
$$;

revoke execute on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
