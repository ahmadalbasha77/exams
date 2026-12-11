-- عدّاد محاولات الدخول (الحماية من تخمين كلمات السر)، مشترك بين كل نسخ الخادم.
-- الخادم بيستدعيه بالمفتاح السري فقط؛ ما في أي صلاحية للزوار.

create table if not exists public.login_throttle (
  key           text primary key,
  attempts      integer not null default 0,
  window_start  timestamptz not null default now(),
  locked_until  timestamptz
);

alter table public.login_throttle enable row level security;
revoke all on public.login_throttle from anon, authenticated;

-- يسجّل محاولة للمفتاح ويرجع 0 إذا مسموح، أو عدد الثواني الباقية للقفل.
-- القفل على الصف (for update) بيخلّي الطلبات المتوازية تنحسب وحدة وحدة.
create or replace function public.login_attempt(p_key text, p_max integer, p_window_s integer, p_lock_s integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r public.login_throttle;
begin
  insert into public.login_throttle (key) values (p_key) on conflict (key) do nothing;
  select * into r from public.login_throttle where key = p_key for update;

  if r.locked_until is not null and r.locked_until > now() then
    return ceil(extract(epoch from (r.locked_until - now())))::integer;
  end if;

  if r.window_start < now() - make_interval(secs => p_window_s) then
    r.attempts := 0;
    r.window_start := now();
  end if;
  r.attempts := r.attempts + 1;

  if r.attempts > p_max then
    update public.login_throttle
       set attempts = 0, window_start = now(), locked_until = now() + make_interval(secs => p_lock_s)
     where key = p_key;
    return p_lock_s;
  end if;

  update public.login_throttle
     set attempts = r.attempts, window_start = r.window_start, locked_until = null
   where key = p_key;
  return 0;
end;
$$;

revoke execute on function public.login_attempt(text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.login_attempt(text, integer, integer, integer) to service_role;
grant select, insert, update, delete on public.login_throttle to service_role;
