alter table public.processed_webhooks
  add column status text not null default 'processed',
  add column claimed_at timestamptz,
  add column claim_token uuid;

alter table public.processed_webhooks
  alter column processed_at drop not null,
  add constraint processed_webhooks_status_check
    check (status in ('processing', 'processed'));

drop function public.claim_processed_webhook(text);
drop function public.release_processed_webhook(text);

create function public.claim_processed_webhook(
  p_event_id text
) returns table (outcome text, claim_token uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_claim_token uuid := gen_random_uuid();
  v_acquired_token uuid;
  v_status text;
begin
  insert into public.processed_webhooks (
    event_id,
    status,
    claimed_at,
    claim_token,
    processed_at
  )
  values (
    p_event_id,
    'processing',
    now(),
    v_claim_token,
    null
  )
  on conflict (event_id) do update
  set
    status = 'processing',
    claimed_at = now(),
    claim_token = v_claim_token,
    processed_at = null
  where public.processed_webhooks.status = 'processing'
    and public.processed_webhooks.claimed_at < now() - interval '5 minutes'
  returning public.processed_webhooks.claim_token into v_acquired_token;

  if v_acquired_token is not null then
    return query select 'claimed'::text, v_acquired_token;
    return;
  end if;

  select webhook.status
  into v_status
  from public.processed_webhooks as webhook
  where webhook.event_id = p_event_id;

  return query
  select
    case when v_status = 'processed' then 'processed' else 'busy' end,
    null::uuid;
end;
$$;

revoke all on function public.claim_processed_webhook(text)
from public, anon, authenticated;
grant execute on function public.claim_processed_webhook(text)
to service_role;

create function public.complete_processed_webhook(
  p_event_id text,
  p_claim_token uuid
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_updated integer;
begin
  update public.processed_webhooks
  set
    status = 'processed',
    processed_at = now(),
    claimed_at = null,
    claim_token = null
  where event_id = p_event_id
    and status = 'processing'
    and claim_token = p_claim_token;

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.complete_processed_webhook(text, uuid)
from public, anon, authenticated;
grant execute on function public.complete_processed_webhook(text, uuid)
to service_role;

create function public.release_processed_webhook(
  p_event_id text,
  p_claim_token uuid
) returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.processed_webhooks
  where event_id = p_event_id
    and status = 'processing'
    and claim_token = p_claim_token;
$$;

revoke all on function public.release_processed_webhook(text, uuid)
from public, anon, authenticated;
grant execute on function public.release_processed_webhook(text, uuid)
to service_role;

notify pgrst, 'reload schema';
