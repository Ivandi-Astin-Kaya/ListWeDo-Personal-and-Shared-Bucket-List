-- Fase 1 RPG. Jalankan sekali setelah schema.sql dan schema_coop.sql.
alter table users add column if not exists xp_total bigint not null default 0;
alter table users add column if not exists timezone text not null default 'Asia/Jakarta';
alter table users add column if not exists timezone_changed_at timestamptz;
alter table users add column if not exists streak_quest_current integer not null default 0;
alter table users add column if not exists streak_quest_best integer not null default 0;
alter table users add column if not exists last_quest_date date;
alter table users add column if not exists quest_safety_week date;
alter table users add column if not exists streak_login_current integer not null default 0;
alter table users add column if not exists streak_login_best integer not null default 0;
alter table users add column if not exists last_login_date date;
alter table users add column if not exists login_safety_week date;
alter table items add column if not exists main_xp_size text not null default 'medium' check (main_xp_size in ('small','medium','large','epic'));
alter table micro_steps add column if not exists xp_size text not null default 'medium' check (xp_size in ('small','medium','large'));
alter table micro_steps add column if not exists closed_without_xp boolean not null default false;
alter table micro_steps add column if not exists xp_claimed boolean not null default false;
alter table micro_steps add column if not exists created_at timestamptz;
update micro_steps s set created_at = i.created_at from items i where s.item_id = i.id and s.created_at is null;
update micro_steps set xp_claimed = true where done = true and xp_claimed = false;
alter table micro_steps alter column created_at set default now();
alter table micro_steps alter column created_at set not null;
alter table board_items add column if not exists main_xp_size text not null default 'medium' check (main_xp_size in ('small','medium','large','epic'));
alter table board_steps add column if not exists xp_size text not null default 'medium' check (xp_size in ('small','medium','large'));
alter table board_steps add column if not exists completed_by uuid references users(id) on delete set null;
alter table board_steps add column if not exists closed_without_xp boolean not null default false;
alter table board_steps add column if not exists xp_claimed boolean not null default false;
alter table board_steps add column if not exists created_at timestamptz;
update board_steps s set created_at = i.created_at from board_items i where s.board_item_id = i.id and s.created_at is null;
update board_steps set xp_claimed = true where done = true and xp_claimed = false;
alter table board_steps alter column created_at set default now();
alter table board_steps alter column created_at set not null;

create table if not exists xp_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  source text not null check (source in ('side','main','focus','achievement','login')),
  reason text not null,
  period_key text not null,
  quest_id uuid,
  amount integer not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, reason, period_key)
);
alter table xp_log drop constraint if exists xp_log_source_check;
alter table xp_log add constraint xp_log_source_check check (source in ('side','main','focus','achievement','login'));
create index if not exists xp_log_user_created_idx on xp_log(user_id, created_at desc);
alter table xp_log enable row level security;

create table if not exists login_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  local_date date not null,
  reward_xp integer not null default 0,
  created_at timestamptz not null default now(),
  unique(user_id, local_date)
);
alter table login_days enable row level security;

create table if not exists focus_today (
  user_id uuid not null references users(id) on delete cascade,
  local_date date not null,
  side_quest_id uuid not null,
  quest_type text not null check (quest_type in ('personal','board')),
  created_at timestamptz not null default now(),
  primary key(user_id, local_date, quest_type, side_quest_id)
);
alter table focus_today enable row level security;

create table if not exists user_achievements (
  user_id uuid not null references users(id) on delete cascade,
  code text not null,
  unlocked_at timestamptz not null default now(),
  xp integer not null,
  primary key(user_id, code)
);
alter table user_achievements enable row level security;

create table if not exists cheers (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  activity_id uuid not null references coop_activity_logs(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(activity_id, user_id)
);
create index if not exists cheers_board_created_idx on cheers(board_id, created_at desc);
alter table cheers enable row level security;

create or replace function record_xp(p_user_id uuid, p_source text, p_reason text, p_period_key text, p_quest_id uuid, p_amount integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_before bigint; v_after bigint; v_inserted uuid;
begin
  if p_source not in ('side','main','focus','achievement','login') or p_amount < 1 or p_amount > 1000 then raise exception 'invalid_xp'; end if;
  select xp_total into v_before from users where id = p_user_id for update;
  if v_before is null then raise exception 'user_not_found'; end if;
  insert into xp_log(user_id, source, reason, period_key, quest_id, amount)
    values(p_user_id, p_source, p_reason, p_period_key, p_quest_id, p_amount)
    on conflict(user_id, reason, period_key) do nothing returning id into v_inserted;
  if v_inserted is null then
    return jsonb_build_object('awarded', false, 'xp_before', v_before, 'xp_after', v_before, 'amount', 0);
  end if;
  update users set xp_total = xp_total + p_amount where id = p_user_id returning xp_total into v_after;
  return jsonb_build_object('awarded', true, 'xp_before', v_before, 'xp_after', v_after, 'amount', p_amount);
end $$;
revoke all on function record_xp(uuid,text,text,text,uuid,integer) from public, anon, authenticated;

create or replace function award_xp(p_user_id uuid, p_source text, p_reason text, p_period_key text, p_amount integer, p_quest_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return record_xp(p_user_id, p_source, p_reason, p_period_key, p_quest_id, p_amount);
end $$;
revoke all on function award_xp(uuid,text,text,text,integer,uuid) from public, anon, authenticated;
grant execute on function award_xp(uuid,text,text,text,integer,uuid) to service_role;

create or replace function unlock_achievement(p_user_id uuid, p_code text, p_amount integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_code text; v_xp jsonb;
begin
  insert into user_achievements(user_id, code, xp) values(p_user_id, p_code, p_amount)
    on conflict(user_id, code) do nothing returning code into v_code;
  if v_code is null then return null; end if;
  v_xp := record_xp(p_user_id, 'achievement', 'achievement:' || p_code, 'once', null, p_amount);
  return jsonb_build_object('code', p_code, 'amount', p_amount, 'xp', v_xp);
end $$;
revoke all on function unlock_achievement(uuid,text,integer) from public, anon, authenticated;

create or replace function check_achievements(p_user_id uuid, p_learning_now boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_side integer; v_main integer; v_streak integer; v_rows jsonb := '[]'::jsonb; v_one jsonb; v_friend boolean;
begin
  select count(*) into v_side from xp_log where user_id = p_user_id and source = 'side';
  select count(*) into v_main from xp_log where user_id = p_user_id and source = 'main';
  select streak_quest_current into v_streak from users where id = p_user_id;
  if v_side >= 1 then v_one := unlock_achievement(p_user_id, 'first_side', 20); if v_one is not null then v_rows := v_rows || jsonb_build_array(v_one); end if; end if;
  if v_side >= 10 then v_one := unlock_achievement(p_user_id, 'side_10', 30); if v_one is not null then v_rows := v_rows || jsonb_build_array(v_one); end if; end if;
  if v_main >= 1 then v_one := unlock_achievement(p_user_id, 'first_main', 50); if v_one is not null then v_rows := v_rows || jsonb_build_array(v_one); end if; end if;
  if v_main >= 5 then v_one := unlock_achievement(p_user_id, 'main_5', 100); if v_one is not null then v_rows := v_rows || jsonb_build_array(v_one); end if; end if;
  if v_streak >= 7 then v_one := unlock_achievement(p_user_id, 'quest_streak_7', 50); if v_one is not null then v_rows := v_rows || jsonb_build_array(v_one); end if; end if;
  if v_streak >= 30 then v_one := unlock_achievement(p_user_id, 'quest_streak_30', 200); if v_one is not null then v_rows := v_rows || jsonb_build_array(v_one); end if; end if;
  select exists(select 1 from xp_log x join board_items i on i.id = x.quest_id
    where x.user_id = p_user_id and x.source = 'side' and i.added_by is not null and i.added_by <> p_user_id) into v_friend;
  if v_friend then v_one := unlock_achievement(p_user_id, 'help_friend', 20); if v_one is not null then v_rows := v_rows || jsonb_build_array(v_one); end if; end if;
  if p_learning_now then v_one := unlock_achievement(p_user_id, 'first_learning', 20); if v_one is not null then v_rows := v_rows || jsonb_build_array(v_one); end if; end if;
  return v_rows;
end $$;
revoke all on function check_achievements(uuid,boolean) from public, anon, authenticated;
grant execute on function check_achievements(uuid,boolean) to service_role;

create or replace function attach_achievements(p_user_id uuid, p_xp jsonb, p_achievements jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_total bigint; v_extra integer;
begin
  select xp_total into v_total from users where id = p_user_id;
  select coalesce(sum((a->>'amount')::integer),0) into v_extra from jsonb_array_elements(p_achievements) a;
  p_xp := jsonb_set(p_xp, '{amount}', to_jsonb(coalesce((p_xp->>'amount')::integer,0) + v_extra), true);
  p_xp := jsonb_set(p_xp, '{xp_after}', to_jsonb(v_total), true);
  p_xp := jsonb_set(p_xp, '{awarded}', to_jsonb(coalesce((p_xp->>'awarded')::boolean,false) or v_extra > 0), true);
  return jsonb_set(p_xp, '{achievements}', coalesce(p_achievements, '[]'::jsonb), true);
end $$;
revoke all on function attach_achievements(uuid,jsonb,jsonb) from public, anon, authenticated;

create or replace function update_quest_streak(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user users%rowtype; v_today date; v_gap integer; v_current integer; v_safe_week date;
begin
  select * into v_user from users where id = p_user_id for update;
  if not found then raise exception 'user_not_found'; end if;
  v_today := (now() at time zone v_user.timezone)::date;
  if v_user.last_quest_date = v_today then
    return jsonb_build_object('current', v_user.streak_quest_current, 'best', v_user.streak_quest_best);
  end if;
  v_gap := case when v_user.last_quest_date is null then null else v_today - v_user.last_quest_date end;
  v_current := case when v_gap = 1 then v_user.streak_quest_current + 1
    when v_gap = 2 and v_user.quest_safety_week is distinct from date_trunc('week', v_today)::date then v_user.streak_quest_current + 1
    else 1 end;
  v_safe_week := v_user.quest_safety_week;
  if v_gap = 2 then v_safe_week := date_trunc('week', v_today)::date; end if;
  update users set streak_quest_current = v_current, streak_quest_best = greatest(streak_quest_best, v_current),
    last_quest_date = v_today, quest_safety_week = v_safe_week where id = p_user_id;
  return jsonb_build_object('current', v_current, 'best', greatest(v_user.streak_quest_best, v_current));
end $$;
revoke all on function update_quest_streak(uuid) from public, anon, authenticated;

create or replace function set_user_timezone(p_user_id uuid, p_timezone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user users%rowtype;
begin
  if not exists(select 1 from pg_timezone_names where name = p_timezone) then raise exception 'invalid_timezone'; end if;
  select * into v_user from users where id = p_user_id for update;
  if not found then raise exception 'user_not_found'; end if;
  if v_user.timezone = p_timezone then return jsonb_build_object('ok', true, 'timezone', p_timezone); end if;
  if v_user.timezone_changed_at is not null and v_user.timezone_changed_at > now() - interval '30 days' then raise exception 'timezone_cooldown'; end if;
  update users set timezone = p_timezone, timezone_changed_at = now() where id = p_user_id;
  return jsonb_build_object('ok', true, 'timezone', p_timezone);
end $$;
revoke all on function set_user_timezone(uuid,text) from public, anon, authenticated;
grant execute on function set_user_timezone(uuid,text) to service_role;

create or replace function set_focus_today(p_user_id uuid, p_side_quest_id uuid, p_quest_type text, p_selected boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user users%rowtype; v_today date; v_count integer;
begin
  select * into v_user from users where id = p_user_id for update;
  if not found then raise exception 'user_not_found'; end if;
  v_today := (now() at time zone v_user.timezone)::date;
  if p_quest_type = 'personal' then
    if not exists(select 1 from micro_steps s join items i on i.id = s.item_id where s.id = p_side_quest_id and s.done = false and i.user_id = p_user_id and i.done = false) then raise exception 'not_found'; end if;
  elsif p_quest_type = 'board' then
    if not exists(select 1 from board_steps s join board_items i on i.id = s.board_item_id join board_members m on m.board_id = i.board_id
      where s.id = p_side_quest_id and s.done = false and m.user_id = p_user_id and i.done = false) then raise exception 'not_found'; end if;
  else raise exception 'invalid'; end if;
  if p_selected then
    select count(*) into v_count from focus_today where user_id = p_user_id and local_date = v_today;
    if not exists(select 1 from focus_today where user_id = p_user_id and local_date = v_today and quest_type = p_quest_type and side_quest_id = p_side_quest_id) and v_count >= 5 then raise exception 'focus_limit'; end if;
    insert into focus_today(user_id, local_date, side_quest_id, quest_type) values(p_user_id, v_today, p_side_quest_id, p_quest_type)
      on conflict(user_id, local_date, quest_type, side_quest_id) do nothing;
  else
    delete from focus_today where user_id = p_user_id and local_date = v_today and quest_type = p_quest_type and side_quest_id = p_side_quest_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function set_focus_today(uuid,uuid,text,boolean) from public, anon, authenticated;
grant execute on function set_focus_today(uuid,uuid,text,boolean) to service_role;

create or replace function award_focus_bonus(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_zone text; v_today date; v_count integer; v_pending integer;
begin
  select timezone into v_zone from users where id = p_user_id;
  v_today := (now() at time zone v_zone)::date;
  select count(*) into v_count from focus_today where user_id = p_user_id and local_date = v_today;
  if v_count = 0 then return jsonb_build_object('awarded', false, 'amount', 0); end if;
  select count(*) into v_pending from focus_today f
    left join micro_steps ps on f.quest_type = 'personal' and ps.id = f.side_quest_id
    left join board_steps bs on f.quest_type = 'board' and bs.id = f.side_quest_id
    where f.user_id = p_user_id and f.local_date = v_today and
      coalesce((ps.done and not ps.closed_without_xp), (bs.done and not bs.closed_without_xp), true) = false;
  if v_pending > 0 then return jsonb_build_object('awarded', false, 'amount', 0); end if;
  return record_xp(p_user_id, 'focus', 'focus-complete', v_today::text, null, 10);
end $$;
revoke all on function award_focus_bonus(uuid) from public, anon, authenticated;

create or replace function touch_daily_login(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user users%rowtype; v_today date; v_gap integer; v_current integer; v_best integer; v_safe_week date; v_reward integer := 3; v_xp jsonb;
begin
  select * into v_user from users where id = p_user_id for update;
  if not found then raise exception 'user_not_found'; end if;
  v_today := (now() at time zone v_user.timezone)::date;
  if exists(select 1 from login_days where user_id = p_user_id and local_date = v_today) then
    return jsonb_build_object('first_today', false, 'current', v_user.streak_login_current,
      'best', v_user.streak_login_best, 'xp', jsonb_build_object('awarded', false, 'amount', 0));
  end if;
  v_gap := case when v_user.last_login_date is null then null else v_today - v_user.last_login_date end;
  v_current := case when v_gap = 1 then v_user.streak_login_current + 1
    when v_gap = 2 and v_user.login_safety_week is distinct from date_trunc('week', v_today)::date then v_user.streak_login_current + 1
    else 1 end;
  v_safe_week := v_user.login_safety_week;
  if v_gap = 2 then v_safe_week := date_trunc('week', v_today)::date; end if;
  if v_current in (3,7,14,30,60,100) then
    v_reward := v_reward + case v_current when 3 then 10 when 7 then 30 when 14 then 60 when 30 then 150 when 60 then 300 when 100 then 500 else 0 end;
  elsif v_current > 100 and (v_current - 100) % 30 = 0 then v_reward := v_reward + 150;
  end if;
  insert into login_days(user_id, local_date, reward_xp) values(p_user_id, v_today, v_reward);
  update users set streak_login_current = v_current, streak_login_best = greatest(streak_login_best, v_current),
    last_login_date = v_today, login_safety_week = v_safe_week where id = p_user_id returning streak_login_best into v_best;
  v_xp := record_xp(p_user_id, 'login', 'login-day:' || v_today::text, v_today::text, null, v_reward);
  return jsonb_build_object('first_today', true, 'current', v_current, 'best', v_best, 'xp', v_xp);
end $$;
revoke all on function touch_daily_login(uuid) from public, anon, authenticated;
grant execute on function touch_daily_login(uuid) to service_role;

create or replace function complete_side_quest(p_user_id uuid, p_item_id uuid, p_step_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_total bigint; v_count integer; v_size text; v_amount integer; v_done boolean; v_claimed boolean; v_created timestamptz; v_zone text; v_today date; v_daily integer; v_xp jsonb; v_focus jsonb; v_ach jsonb; v_streak integer;
begin
  perform 1 from items where id = p_item_id and user_id = p_user_id for update;
  if not found then raise exception 'not_found'; end if;
  if (select done from items where id = p_item_id) then raise exception 'quest_closed'; end if;
  select done, xp_claimed, created_at, xp_size into v_done, v_claimed, v_created, v_size from micro_steps where id = p_step_id and item_id = p_item_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_done then
    select xp_total into v_total from users where id = p_user_id;
    return jsonb_build_object('awarded', false, 'xp_before', v_total, 'xp_after', v_total, 'amount', 0);
  end if;
  if v_claimed then
    update micro_steps set done = true where id = p_step_id;
    select xp_total into v_total from users where id = p_user_id;
    return jsonb_build_object('awarded', false, 'xp_before', v_total, 'xp_after', v_total, 'amount', 0);
  end if;
  update micro_steps set done = true, closed_without_xp = false, xp_claimed = true where id = p_step_id;
  perform update_quest_streak(p_user_id);
  select count(*) into v_count from xp_log where user_id = p_user_id and quest_id = p_item_id and source = 'side';
  select xp_total into v_total from users where id = p_user_id;
  if v_count >= 10 then v_xp := jsonb_build_object('awarded', false, 'xp_before', v_total, 'xp_after', v_total, 'amount', 0);
  else
    v_amount := case v_size when 'small' then 10 when 'large' then 50 else 25 end;
    select streak_quest_current into v_streak from users where id = p_user_id;
    v_amount := round(v_amount * (1 + least(4, (v_streak / 7)) * 0.05))::integer;
    if v_created >= now() - interval '5 minutes' then
      select timezone into v_zone from users where id = p_user_id;
      v_today := (now() at time zone v_zone)::date;
      select coalesce(sum(amount),0) into v_daily from xp_log where user_id = p_user_id and source = 'side' and period_key = v_today::text and reason like 'fast-step:%';
      v_amount := least(v_amount, greatest(0, 50 - v_daily));
      if v_amount > 0 then v_xp := record_xp(p_user_id, 'side', 'fast-step:' || p_step_id::text, v_today::text, p_item_id, v_amount);
      else v_xp := jsonb_build_object('awarded', false, 'xp_before', v_total, 'xp_after', v_total, 'amount', 0); end if;
    else
      v_xp := record_xp(p_user_id, 'side', 'step:' || p_step_id::text, 'once', p_item_id, v_amount);
    end if;
  end if;
  v_focus := award_focus_bonus(p_user_id);
  if coalesce((v_focus->>'awarded')::boolean, false) then
    v_xp := jsonb_build_object('awarded', true, 'amount', coalesce((v_xp->>'amount')::integer,0) + (v_focus->>'amount')::integer,
      'xp_before', (v_xp->>'xp_before')::bigint, 'xp_after', (v_focus->>'xp_after')::bigint, 'focus_bonus', (v_focus->>'amount')::integer);
  end if;
  v_ach := check_achievements(p_user_id, false);
  return attach_achievements(p_user_id, v_xp, v_ach);
end $$;
revoke all on function complete_side_quest(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function complete_side_quest(uuid,uuid,uuid) to service_role;

create or replace function complete_main_quest(p_user_id uuid, p_item_id uuid, p_what_you_learn text, p_photo_url text default null, p_remove_photo boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_item items%rowtype; v_xp jsonb; v_ach jsonb; v_amount integer; v_base integer; v_streak integer; v_zone text; v_total bigint; v_result items%rowtype;
begin
  select * into v_item from items where id = p_item_id and user_id = p_user_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_item.done is distinct from true then update micro_steps set done = true, closed_without_xp = true, xp_claimed = true where item_id = p_item_id and done = false; end if;
  update items set done = true, what_you_learn = p_what_you_learn,
    photo_url = case when p_photo_url is not null then p_photo_url when p_remove_photo then null else photo_url end,
    updated_at = now()
    where id = p_item_id returning * into v_result;
  if v_item.done is distinct from true then
    perform update_quest_streak(p_user_id);
    v_base := case v_item.main_xp_size when 'small' then 50 when 'large' then 200 when 'epic' then 400 else 100 end;
    select timezone into v_zone from users where id = p_user_id;
    v_amount := case when v_item.target_year = extract(year from now() at time zone v_zone)::integer then round(v_base * 1.1)::integer else v_base end;
    select streak_quest_current into v_streak from users where id = p_user_id;
    v_amount := round(v_amount * (1 + least(4, (v_streak / 7)) * 0.05))::integer;
    v_xp := record_xp(p_user_id, 'main', 'main:' || p_item_id::text, 'once', p_item_id, v_amount);
  else
    select xp_total into v_total from users where id = p_user_id;
    v_xp := jsonb_build_object('awarded', false, 'amount', 0, 'xp_before', v_total, 'xp_after', v_total);
  end if;
  v_ach := check_achievements(p_user_id, p_what_you_learn <> '');
  v_xp := attach_achievements(p_user_id, v_xp, v_ach);
  return jsonb_build_object('item', to_jsonb(v_result), 'xp', v_xp);
end $$;
revoke all on function complete_main_quest(uuid,uuid,text,text,boolean) from public, anon, authenticated;
grant execute on function complete_main_quest(uuid,uuid,text,text,boolean) to service_role;

create or replace function complete_board_side_quest(p_user_id uuid, p_board_id uuid, p_item_id uuid, p_step_id uuid, p_expected_updated_at timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_item board_items%rowtype; v_done boolean; v_claimed boolean; v_created timestamptz; v_size text; v_zone text; v_today date; v_daily integer; v_count integer; v_amount integer; v_before bigint; v_xp jsonb; v_focus jsonb; v_ach jsonb; v_streak integer;
begin
  if not exists(select 1 from board_members where board_id = p_board_id and user_id = p_user_id) then raise exception 'forbidden'; end if;
  select * into v_item from board_items where id = p_item_id and board_id = p_board_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_item.done then raise exception 'quest_closed'; end if;
  if v_item.updated_at <> p_expected_updated_at then raise exception 'conflict'; end if;
  select done, xp_claimed, created_at, xp_size into v_done, v_claimed, v_created, v_size from board_steps where id = p_step_id and board_item_id = p_item_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_done then
    select xp_total into v_before from users where id = p_user_id;
    return jsonb_build_object('awarded', false, 'xp_before', v_before, 'xp_after', v_before, 'amount', 0);
  end if;
  if v_claimed then
    update board_steps set done = true, completed_by = p_user_id, closed_without_xp = false where id = p_step_id;
    select xp_total into v_before from users where id = p_user_id;
    return jsonb_build_object('awarded', false, 'xp_before', v_before, 'xp_after', v_before, 'amount', 0);
  end if;
  update board_steps set done = true, completed_by = p_user_id, closed_without_xp = false, xp_claimed = true where id = p_step_id;
  update board_items set updated_at = now() where id = p_item_id;
  perform update_quest_streak(p_user_id);
  select count(*) into v_count from xp_log where user_id = p_user_id and quest_id = p_item_id and source = 'side';
  select xp_total into v_before from users where id = p_user_id;
  if v_count >= 10 then v_xp := jsonb_build_object('awarded', false, 'xp_before', v_before, 'xp_after', v_before, 'amount', 0);
  else
    v_amount := case v_size when 'small' then 10 when 'large' then 50 else 25 end;
    select streak_quest_current into v_streak from users where id = p_user_id;
    v_amount := round(v_amount * (1 + least(4, (v_streak / 7)) * 0.05))::integer;
    if v_created >= now() - interval '5 minutes' then
      select timezone into v_zone from users where id = p_user_id;
      v_today := (now() at time zone v_zone)::date;
      select coalesce(sum(amount),0) into v_daily from xp_log where user_id = p_user_id and source = 'side' and period_key = v_today::text and reason like 'fast-step:%';
      v_amount := least(v_amount, greatest(0, 50 - v_daily));
      if v_amount > 0 then v_xp := record_xp(p_user_id, 'side', 'fast-step:' || p_step_id::text, v_today::text, p_item_id, v_amount);
      else v_xp := jsonb_build_object('awarded', false, 'xp_before', v_before, 'xp_after', v_before, 'amount', 0); end if;
    else
      v_xp := record_xp(p_user_id, 'side', 'board-step:' || p_step_id::text, 'once', p_item_id, v_amount);
    end if;
  end if;
  v_focus := award_focus_bonus(p_user_id);
  if coalesce((v_focus->>'awarded')::boolean, false) then
    v_xp := jsonb_build_object('awarded', true, 'amount', coalesce((v_xp->>'amount')::integer,0) + (v_focus->>'amount')::integer,
      'xp_before', (v_xp->>'xp_before')::bigint, 'xp_after', (v_focus->>'xp_after')::bigint, 'focus_bonus', (v_focus->>'amount')::integer);
  end if;
  v_ach := check_achievements(p_user_id, false);
  return attach_achievements(p_user_id, v_xp, v_ach);
end $$;
revoke all on function complete_board_side_quest(uuid,uuid,uuid,uuid,timestamptz) from public, anon, authenticated;
grant execute on function complete_board_side_quest(uuid,uuid,uuid,uuid,timestamptz) to service_role;

create or replace function complete_board_main_quest(p_user_id uuid, p_board_id uuid, p_item_id uuid, p_expected_updated_at timestamptz,
  p_what_you_learn text, p_photo_url text default null, p_remove_photo boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_item board_items%rowtype; v_user uuid; v_base integer; v_amount integer; v_final integer; v_streak integer; v_zone text; v_extra integer; v_after bigint; v_xp jsonb; v_ach jsonb; v_rewards jsonb := '[]'::jsonb;
begin
  if not exists(select 1 from board_members where board_id = p_board_id and user_id = p_user_id) then raise exception 'forbidden'; end if;
  select * into v_item from board_items where id = p_item_id and board_id = p_board_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_item.updated_at <> p_expected_updated_at then raise exception 'conflict'; end if;
  if v_item.done is distinct from true then update board_steps set done = true, completed_by = null, closed_without_xp = true, xp_claimed = true where board_item_id = p_item_id and done = false; end if;
  update board_items set done = true, what_you_learn = p_what_you_learn,
    photo_url = case when p_photo_url is not null then p_photo_url when p_remove_photo then null else photo_url end,
    updated_at = now() where id = p_item_id;
  if v_item.done is distinct from true then
    v_base := case v_item.main_xp_size when 'small' then 50 when 'large' then 200 when 'epic' then 400 else 100 end;
    perform update_quest_streak(p_user_id);
    for v_user in select distinct completed_by from board_steps where board_item_id = p_item_id and completed_by is not null
      union select p_user_id where not exists(select 1 from board_steps where board_item_id = p_item_id and completed_by is not null)
      order by 1
    loop
      select timezone into v_zone from users where id = v_user;
      v_amount := case when v_item.target_year = extract(year from now() at time zone v_zone)::integer then round(v_base * 1.1)::integer else v_base end;
      select streak_quest_current into v_streak from users where id = v_user;
      v_final := round(v_amount * (1 + least(4, (v_streak / 7)) * 0.05))::integer;
      v_xp := record_xp(v_user, 'main', 'board-main:' || p_item_id::text, 'once', p_item_id, v_final);
      if (v_xp->>'awarded')::boolean then
        perform update_quest_streak(v_user);
        v_ach := check_achievements(v_user, v_user = p_user_id and p_what_you_learn <> '');
        select coalesce(sum((a->>'amount')::integer),0) into v_extra from jsonb_array_elements(v_ach) a;
        select xp_total into v_after from users where id = v_user;
        v_rewards := v_rewards || jsonb_build_array(jsonb_build_object('user_id', v_user, 'amount', (v_xp->>'amount')::integer + v_extra,
          'xp_before', (v_xp->>'xp_before')::bigint, 'xp_after', v_after, 'awarded', true, 'achievements', v_ach));
      end if;
    end loop;
  end if;
  return jsonb_build_object('rewards', v_rewards);
end $$;
revoke all on function complete_board_main_quest(uuid,uuid,uuid,timestamptz,text,text,boolean) from public, anon, authenticated;
grant execute on function complete_board_main_quest(uuid,uuid,uuid,timestamptz,text,text,boolean) to service_role;
