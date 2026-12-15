begin;

-- A retry receipt is not a second learning record. Do not retain another copy
-- of the answer text, and leave both historical RPC signatures unchanged.
create table private.legacy_review_retry_receipts (
  attempt_id uuid primary key,
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  due_at timestamptz not null,
  interval_days integer not null check (interval_days >= 0),
  repetitions integer not null check (repetitions >= 0)
);
alter table private.legacy_review_retry_receipts enable row level security;
revoke all on table private.legacy_review_retry_receipts from public, anon, authenticated, service_role;

create function public.study_graph_record_legacy_review_once(
  p_token text,
  p_attempt_id uuid,
  p_item_id text,
  p_item_kind text,
  p_grade text,
  p_exercise_id text,
  p_answer_type text,
  p_answer_text text,
  p_is_correct boolean,
  p_response_ms integer,
  p_used_hint boolean
)
returns table(due_at timestamptz, interval_days integer, repetitions integer)
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_hash text;
  v_receipt private.legacy_review_retry_receipts%rowtype;
begin
  -- This boundary is called only with service_role by the application server.
  -- Require the existing legacy store token before looking up any receipt.
  if private.study_graph_token_valid(p_token) is not true then
    raise exception using errcode = '42501', message = 'unauthorized';
  end if;
  if p_attempt_id is null or p_item_id is null or length(btrim(p_item_id)) not between 1 and 200
     or p_answer_text is null or length(p_answer_text) > 2000 or p_is_correct is null then
    raise exception using errcode = '22023', message = 'invalid_legacy_review_request';
  end if;

  v_hash := encode(extensions.digest(convert_to(jsonb_build_array(
    'legacy-review-v1', p_item_id, p_item_kind, p_grade, p_exercise_id,
    p_answer_type, p_answer_text, p_is_correct, p_response_ms, p_used_hint
  )::text, 'UTF8'), 'sha256'), 'hex');

  -- Serialize the same id first; then serialize fresh submissions for the same
  -- legacy item. Separate lock namespaces ensure a consistent acquisition order.
  perform pg_advisory_xact_lock(364217001, hashtext(p_attempt_id::text));
  select r.* into v_receipt from private.legacy_review_retry_receipts r where r.attempt_id = p_attempt_id;
  if found then
    if v_receipt.request_hash <> v_hash then
      raise exception using errcode = '23505', message = 'legacy_attempt_conflict';
    end if;
    return query select v_receipt.due_at, v_receipt.interval_days, v_receipt.repetitions;
    return;
  end if;

  perform pg_advisory_xact_lock(364217002, hashtext(p_item_id));
  select recorded.due_at, recorded.interval_days, recorded.repetitions
    into v_receipt.due_at, v_receipt.interval_days, v_receipt.repetitions
  from public.study_graph_record_review(
    p_token, p_item_id, p_item_kind, p_grade, p_exercise_id, p_answer_type,
    p_answer_text, p_is_correct, p_response_ms, p_used_hint
  ) recorded;
  insert into private.legacy_review_retry_receipts (attempt_id, request_hash, due_at, interval_days, repetitions)
    values (p_attempt_id, v_hash, v_receipt.due_at, v_receipt.interval_days, v_receipt.repetitions);
  return query select v_receipt.due_at, v_receipt.interval_days, v_receipt.repetitions;
end;
$$;

revoke all on function public.study_graph_record_legacy_review_once(text, uuid, text, text, text, text, text, text, boolean, integer, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.study_graph_record_legacy_review_once(text, uuid, text, text, text, text, text, text, boolean, integer, boolean)
  to service_role;

commit;
