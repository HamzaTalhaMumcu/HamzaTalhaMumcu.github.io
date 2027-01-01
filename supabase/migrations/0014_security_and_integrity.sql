-- P1/P2/P3 integrity hardening:
-- - trial-aware entitlement and paid/completed transaction handling
-- - atomic AI quota + insight persistence and hook persistence
-- - atomic campaign draft creation
-- - stronger campaign RLS ownership chain
-- - downgrade-safe plan triggers
-- - verified-only Paddle customer/subscription identity binding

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
    left join lateral (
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
      and (
        (
          s.status = 'active'
          and latest_transaction.status in ('completed', 'paid')
        )
        or (
          s.status = 'trialing'
          and coalesce(latest_transaction.status, 'trialing')
            not in ('past_due', 'canceled')
        )
      )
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

create or replace function public.authoritative_analysis_limit(
  p_user_id uuid
) returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when public.user_has_plan(p_user_id, 'advanced') then 1000
    when public.user_has_plan(p_user_id, 'pro') then 200
    when public.user_has_plan(p_user_id, 'starter') then 50
    else 3
  end;
$$;

revoke all on function public.authoritative_analysis_limit(uuid)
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

  authoritative_limit := public.authoritative_analysis_limit(p_user_id);
  if authoritative_limit < 1 then
    return false;
  end if;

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
from public, anon, authenticated;
grant execute on function public.consume_ai_generation(uuid, integer)
to authenticated;

create or replace function public.save_project_insights(
  p_project_id uuid,
  p_user_id uuid,
  p_analysis jsonb,
  p_strategy jsonb,
  p_variants jsonb
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_period date := date_trunc('month', timezone('utc', now()))::date;
  authoritative_limit integer;
  consumed boolean;
  variant_count integer := coalesce(jsonb_array_length(p_variants), 0);
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.projects
    where id = p_project_id
      and user_id = p_user_id
  ) then
    raise exception 'project_not_found' using errcode = 'P0002';
  end if;

  authoritative_limit := public.authoritative_analysis_limit(p_user_id);
  if authoritative_limit < 1 then
    return false;
  end if;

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

  if not coalesce(consumed, false) then
    return false;
  end if;

  delete from public.ad_variants
  where project_id = p_project_id
    and user_id = p_user_id;

  insert into public.product_analyses (project_id, user_id, result, status)
  values (p_project_id, p_user_id, coalesce(p_analysis, '{}'::jsonb), 'complete');

  insert into public.advertising_strategies (project_id, user_id, result)
  values (p_project_id, p_user_id, coalesce(p_strategy, '{}'::jsonb));

  if variant_count > 0 then
    insert into public.ad_variants (project_id, user_id, kind, content, position)
    select
      p_project_id,
      p_user_id,
      item->>'kind',
      coalesce(item->'content', '{}'::jsonb),
      coalesce((item->>'position')::integer, (ordinality - 1)::integer)
    from jsonb_array_elements(coalesce(p_variants, '[]'::jsonb))
      with ordinality as variants(item, ordinality)
    where item->>'kind' in ('hook', 'copy');
  end if;

  return true;
end;
$$;

revoke all on function public.save_project_insights(uuid, uuid, jsonb, jsonb, jsonb)
from public, anon, authenticated;
grant execute on function public.save_project_insights(uuid, uuid, jsonb, jsonb, jsonb)
to authenticated;

create or replace function public.save_hook_variants(
  p_project_id uuid,
  p_user_id uuid,
  p_variants jsonb
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_period date := date_trunc('month', timezone('utc', now()))::date;
  authoritative_limit integer;
  consumed boolean;
  variant_count integer := coalesce(jsonb_array_length(p_variants), 0);
  start_position integer;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.projects
    where id = p_project_id
      and user_id = p_user_id
  ) then
    raise exception 'project_not_found' using errcode = 'P0002';
  end if;

  if not public.user_has_plan(p_user_id, 'pro') then
    raise exception 'hook_generation_requires_pro' using errcode = '42501';
  end if;

  if variant_count < 1 then
    return false;
  end if;

  authoritative_limit := public.authoritative_analysis_limit(p_user_id);
  if authoritative_limit < 1 then
    return false;
  end if;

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

  if not coalesce(consumed, false) then
    return false;
  end if;

  select coalesce(max(position), -1) + 1
  into start_position
  from public.ad_variants
  where project_id = p_project_id
    and user_id = p_user_id;

  insert into public.ad_variants (project_id, user_id, kind, content, position)
  select
    p_project_id,
    p_user_id,
    'hook',
    coalesce(item->'content', '{}'::jsonb),
    start_position + (ordinality - 1)::integer
  from jsonb_array_elements(coalesce(p_variants, '[]'::jsonb))
    with ordinality as variants(item, ordinality);

  return true;
end;
$$;

revoke all on function public.save_hook_variants(uuid, uuid, jsonb)
from public, anon, authenticated;
grant execute on function public.save_hook_variants(uuid, uuid, jsonb)
to authenticated;

create or replace function public.create_draft_campaign(
  p_project_id uuid,
  p_user_id uuid,
  p_name text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_strategy jsonb;
  v_campaign_id uuid;
  v_ad_set_id uuid;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 120 then
    raise exception 'invalid_campaign_name' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.projects
    where id = p_project_id
      and user_id = p_user_id
  ) then
    raise exception 'project_not_found' using errcode = 'P0002';
  end if;

  if not public.user_has_plan(p_user_id, 'starter') then
    raise exception 'campaign_builder_requires_starter' using errcode = '42501';
  end if;

  select result
  into v_strategy
  from public.advertising_strategies
  where project_id = p_project_id
    and user_id = p_user_id
  order by created_at desc
  limit 1;

  if v_strategy is null then
    raise exception 'strategy_required' using errcode = 'P0002';
  end if;

  insert into public.campaigns (
    project_id,
    user_id,
    name,
    platform,
    objective,
    strategy_snapshot,
    creative_snapshot,
    status
  )
  values (
    p_project_id,
    p_user_id,
    v_name,
    'meta',
    v_strategy->>'objective',
    v_strategy,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'kind', v.kind,
            'content', v.content,
            'position', v.position
          )
          order by v.kind, v.position
        )
        from public.ad_variants v
        where v.project_id = p_project_id
          and v.user_id = p_user_id
      ),
      '[]'::jsonb
    ),
    'draft'
  )
  returning id into v_campaign_id;

  insert into public.campaign_ad_sets (campaign_id, user_id, name, targeting_notes)
  values (
    v_campaign_id,
    p_user_id,
    v_name || ' audience',
    'Define audience targeting before publishing.'
  )
  returning id into v_ad_set_id;

  insert into public.campaign_ads (ad_set_id, user_id, kind, content)
  select
    v_ad_set_id,
    p_user_id,
    v.kind,
    v.content
  from public.ad_variants v
  where v.project_id = p_project_id
    and v.user_id = p_user_id
  order by v.kind, v.position;

  return v_campaign_id;
end;
$$;

revoke all on function public.create_draft_campaign(uuid, uuid, text)
from public, anon, authenticated;
grant execute on function public.create_draft_campaign(uuid, uuid, text)
to authenticated;

-- Paddle identity binding: only server-verified checkout identity OR an
-- existing binding is trusted. Email matching is intentionally removed.

create or replace function public.upsert_paddle_customer(
  p_customer_id text,
  p_user_id uuid,
  p_email text,
  p_last_event_at timestamptz
) returns void
language sql
as $$
  insert into public.customers
    (customer_id, user_id, email, paddle_last_event_at)
  values
    (
      p_customer_id,
      p_user_id,
      lower(trim(p_email)),
      p_last_event_at
    )
  on conflict (customer_id) do update set
    user_id = coalesce(public.customers.user_id, excluded.user_id),
    email = excluded.email,
    paddle_last_event_at = greatest(
      coalesce(public.customers.paddle_last_event_at, excluded.paddle_last_event_at),
      excluded.paddle_last_event_at
    ),
    updated_at = timezone('utc', now())
  where public.customers.paddle_last_event_at is null
     or public.customers.paddle_last_event_at <= excluded.paddle_last_event_at;
$$;

revoke all on function public.upsert_paddle_customer(text, uuid, text, timestamptz)
from public, anon, authenticated;
grant execute on function public.upsert_paddle_customer(text, uuid, text, timestamptz)
to service_role;

create or replace function public.upsert_paddle_subscription(
  p_subscription_id text,
  p_user_id uuid,
  p_customer_id text,
  p_status text,
  p_plan_id text,
  p_price_id text,
  p_product_id text,
  p_scheduled_change_action text,
  p_scheduled_change_effective_at timestamptz,
  p_paddle_created_at timestamptz,
  p_paddle_items jsonb,
  p_last_event_at timestamptz
) returns void
language plpgsql
as $$
declare
  v_customer_user_id uuid;
  v_existing_user_id uuid;
  v_user_id uuid;
begin
  select c.user_id
  into v_customer_user_id
  from public.customers c
  where c.customer_id = p_customer_id;

  select s.user_id
  into v_existing_user_id
  from public.subscriptions s
  where s.provider_subscription_id = p_subscription_id;

  v_user_id := coalesce(v_existing_user_id, v_customer_user_id, p_user_id);

  if v_user_id is null then
    return;
  end if;

  insert into public.subscriptions (
    user_id,
    plan_id,
    status,
    provider_customer_id,
    provider_subscription_id,
    scheduled_change_action,
    scheduled_change_effective_at,
    price_id,
    product_id,
    paddle_created_at,
    paddle_last_event_at,
    paddle_items,
    cancelled,
    current_period_end
  )
  values (
    v_user_id,
    p_plan_id,
    p_status,
    p_customer_id,
    p_subscription_id,
    p_scheduled_change_action,
    p_scheduled_change_effective_at,
    p_price_id,
    p_product_id,
    p_paddle_created_at,
    p_last_event_at,
    p_paddle_items,
    p_status = 'canceled',
    null
  )
  on conflict (provider_subscription_id)
    where provider_subscription_id is not null
  do update set
    user_id = coalesce(subscriptions.user_id, excluded.user_id),
    plan_id = excluded.plan_id,
    status = excluded.status,
    provider_customer_id = excluded.provider_customer_id,
    scheduled_change_action = excluded.scheduled_change_action,
    scheduled_change_effective_at = excluded.scheduled_change_effective_at,
    price_id = excluded.price_id,
    product_id = excluded.product_id,
    paddle_created_at = coalesce(
      subscriptions.paddle_created_at,
      excluded.paddle_created_at
    ),
    paddle_last_event_at = excluded.paddle_last_event_at,
    paddle_items = excluded.paddle_items,
    cancelled = excluded.status = 'canceled',
    updated_at = timezone('utc', now())
  where subscriptions.paddle_last_event_at is null
    or subscriptions.paddle_last_event_at < excluded.paddle_last_event_at;
end;
$$;

revoke all on function public.upsert_paddle_subscription(
  text,
  uuid,
  text,
  text,
  text,
  text,
  text,
  text,
  timestamptz,
  timestamptz,
  jsonb,
  timestamptz
) from public, anon, authenticated;

grant execute on function public.upsert_paddle_subscription(
  text,
  uuid,
  text,
  text,
  text,
  text,
  text,
  text,
  timestamptz,
  timestamptz,
  jsonb,
  timestamptz
) to service_role;

-- Campaign RLS ownership chain must match projects ownership.

drop policy if exists "Users can manage their campaigns" on public.campaigns;
create policy "Users can manage their campaigns"
on public.campaigns
for all
to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1
    from public.projects p
    where p.id = campaigns.project_id
      and p.user_id = auth.uid()
  )
)
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.projects p
    where p.id = campaigns.project_id
      and p.user_id = auth.uid()
  )
);

drop policy if exists "Users can manage their campaign ad sets" on public.campaign_ad_sets;
create policy "Users can manage their campaign ad sets"
on public.campaign_ad_sets
for all
to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1
    from public.campaigns c
    join public.projects p on p.id = c.project_id
    where c.id = campaign_ad_sets.campaign_id
      and c.user_id = auth.uid()
      and p.user_id = auth.uid()
  )
)
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.campaigns c
    join public.projects p on p.id = c.project_id
    where c.id = campaign_ad_sets.campaign_id
      and c.user_id = auth.uid()
      and p.user_id = auth.uid()
  )
);

drop policy if exists "Users can manage their campaign ads" on public.campaign_ads;
create policy "Users can manage their campaign ads"
on public.campaign_ads
for all
to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1
    from public.campaign_ad_sets s
    join public.campaigns c on c.id = s.campaign_id
    join public.projects p on p.id = c.project_id
    where s.id = campaign_ads.ad_set_id
      and s.user_id = auth.uid()
      and c.user_id = auth.uid()
      and p.user_id = auth.uid()
  )
)
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.campaign_ad_sets s
    join public.campaigns c on c.id = s.campaign_id
    join public.projects p on p.id = c.project_id
    where s.id = campaign_ads.ad_set_id
      and s.user_id = auth.uid()
      and c.user_id = auth.uid()
      and p.user_id = auth.uid()
  )
);

-- Downgrades must not prevent owners from archiving/editing existing records
-- or clearing previously saved premium Brand Brain fields.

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
  if tg_op = 'INSERT' and not public.user_has_plan(new.user_id, 'starter') then
    raise exception 'campaign_builder_requires_starter'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_starter_feature_access()
from public, anon, authenticated;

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
  if not public.user_has_plan(new.id, 'starter') then
    if tg_op = 'INSERT' and (
      new.brand_values is not null
      or new.preferred_words is not null
      or new.avoid_words is not null
    ) then
      raise exception 'full_brand_brain_requires_starter'
        using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and (
      (new.brand_values is not null and new.brand_values is distinct from old.brand_values)
      or (new.preferred_words is not null and new.preferred_words is distinct from old.preferred_words)
      or (new.avoid_words is not null and new.avoid_words is distinct from old.avoid_words)
    ) then
      raise exception 'full_brand_brain_requires_starter'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_full_brand_brain_access()
from public, anon, authenticated;

-- Atomic webhook idempotency: the first delivery claims the event; a failed
-- processing attempt releases the claim so Paddle's retry can run it again.

create or replace function public.claim_processed_webhook(
  p_event_id text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inserted boolean;
begin
  insert into public.processed_webhooks (event_id)
  values (p_event_id)
  on conflict (event_id) do nothing
  returning true into v_inserted;
  return coalesce(v_inserted, false);
end;
$$;

revoke all on function public.claim_processed_webhook(text)
from public, anon, authenticated;
grant execute on function public.claim_processed_webhook(text)
to service_role;

create or replace function public.release_processed_webhook(
  p_event_id text
) returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.processed_webhooks
  where event_id = p_event_id;
$$;

revoke all on function public.release_processed_webhook(text)
from public, anon, authenticated;
grant execute on function public.release_processed_webhook(text)
to service_role;

notify pgrst, 'reload schema';
