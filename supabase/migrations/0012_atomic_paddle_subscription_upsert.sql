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
  v_user_id uuid;
begin
  select coalesce(p_user_id, c.user_id)
  into v_user_id
  from public.customers c
  where c.customer_id = p_customer_id;

  v_user_id := coalesce(p_user_id, v_user_id);

  if v_user_id is null then
    select u.id
    into v_user_id
    from public.customers c
    join auth.users u on lower(u.email) = lower(c.email)
    where c.customer_id = p_customer_id
    limit 1;
  end if;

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
    user_id = coalesce(excluded.user_id, subscriptions.user_id),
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

revoke all privileges on function public.upsert_paddle_subscription(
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

notify pgrst, 'reload schema';
