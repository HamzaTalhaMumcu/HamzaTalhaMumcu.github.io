create or replace function public.user_has_plan(
  p_user_id uuid,
  p_minimum_plan text
) returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with entitled_plan as (
    select max(
      case s.plan_id
        when 'starter' then 1
        when 'pro' then 2
        when 'x' then 3
        when 'advanced' then 3
        else 0
      end
    ) as plan_rank
    from public.subscriptions s
    join lateral (
      select t.status
      from public.paddle_transactions t
      where t.subscription_id = s.provider_subscription_id
        and t.paddle_last_event_at is not null
      order by t.paddle_last_event_at desc
      limit 1
    ) latest_transaction on true
    where s.user_id = p_user_id
      and s.status in ('active', 'trialing')
      and s.cancelled = false
      and s.provider_subscription_id is not null
      and latest_transaction.status = 'completed'
  ),
  requested_plan as (
    select case p_minimum_plan
      when 'starter' then 1
      when 'pro' then 2
      when 'x' then 3
      when 'advanced' then 3
      else 0
    end as plan_rank
  )
  select coalesce((select plan_rank from entitled_plan), 0)
    >= (select plan_rank from requested_plan);
$$;

revoke all on function public.user_has_plan(uuid, text)
from public, anon, authenticated;

create or replace function public.consume_ai_generation(
  p_user_id uuid,
  p_limit integer default 10
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_period date := date_trunc('month', timezone('utc', now()))::date;
  authoritative_limit integer;
  consumed boolean;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    return false;
  end if;

  authoritative_limit := case
    when public.user_has_plan(p_user_id, 'advanced') then 1000
    when public.user_has_plan(p_user_id, 'pro') then 200
    when public.user_has_plan(p_user_id, 'starter') then 50
    else 3
  end;

  insert into public.ai_usage (user_id, period_start, generations)
  values (p_user_id, current_period, 0)
  on conflict (user_id) do nothing;

  update public.ai_usage
  set period_start = current_period, generations = 0
  where user_id = p_user_id
    and period_start < current_period;

  update public.ai_usage
  set generations = generations + 1
  where user_id = p_user_id
    and period_start = current_period
    and generations < authoritative_limit
  returning true into consumed;

  return coalesce(consumed, false);
end;
$$;

revoke all on function public.consume_ai_generation(uuid, integer)
from public, anon;
grant execute on function public.consume_ai_generation(uuid, integer)
to authenticated;

create or replace function public.enforce_project_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  project_limit integer;
  current_projects integer;
begin
  if auth.uid() is null then
    return new;
  end if;
  if auth.uid() <> new.user_id then
    raise exception 'Project owner does not match the authenticated user.'
      using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  project_limit := case
    when public.user_has_plan(new.user_id, 'pro') then null
    when public.user_has_plan(new.user_id, 'starter') then 20
    else 1
  end;
  if project_limit is null then
    return new;
  end if;

  select count(*) into current_projects
  from public.projects
  where user_id = new.user_id;
  if current_projects >= project_limit then
    raise exception 'project_limit_reached'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_project_plan_limit()
from public, anon, authenticated;

drop trigger if exists projects_enforce_plan_limit on public.projects;
create trigger projects_enforce_plan_limit
before insert on public.projects
for each row execute function public.enforce_project_plan_limit();

create or replace function public.enforce_starter_feature_access()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if auth.uid() <> new.user_id then
    raise exception 'Record owner does not match the authenticated user.'
      using errcode = '42501';
  end if;
  if not public.user_has_plan(new.user_id, 'starter') then
    raise exception 'campaign_builder_requires_starter'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_starter_feature_access()
from public, anon, authenticated;

drop trigger if exists campaigns_require_starter on public.campaigns;
create trigger campaigns_require_starter
before insert or update on public.campaigns
for each row execute function public.enforce_starter_feature_access();

drop trigger if exists campaign_ad_sets_require_starter on public.campaign_ad_sets;
create trigger campaign_ad_sets_require_starter
before insert or update on public.campaign_ad_sets
for each row execute function public.enforce_starter_feature_access();

drop trigger if exists campaign_ads_require_starter on public.campaign_ads;
create trigger campaign_ads_require_starter
before insert or update on public.campaign_ads
for each row execute function public.enforce_starter_feature_access();

create or replace function public.enforce_full_brand_brain_access()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if auth.uid() <> new.id then
    raise exception 'Profile owner does not match the authenticated user.'
      using errcode = '42501';
  end if;
  if (
    (tg_op = 'INSERT' and (
      new.brand_values is not null
      or new.preferred_words is not null
      or new.avoid_words is not null
    ))
    or (tg_op = 'UPDATE' and (
      new.brand_values is distinct from old.brand_values
      or new.preferred_words is distinct from old.preferred_words
      or new.avoid_words is distinct from old.avoid_words
    ))
  ) and not public.user_has_plan(new.id, 'starter') then
    raise exception 'full_brand_brain_requires_starter'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_full_brand_brain_access()
from public, anon, authenticated;

drop trigger if exists profiles_require_starter_brand_brain on public.profiles;
create trigger profiles_require_starter_brand_brain
before insert or update on public.profiles
for each row execute function public.enforce_full_brand_brain_access();

notify pgrst, 'reload schema';
