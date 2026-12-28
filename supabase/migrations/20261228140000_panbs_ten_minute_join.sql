-- PAN BS events: registration closes and the meeting link opens at one moment, 10 minutes before
-- the start, so Register hands over to Join with no gap. An organizer's typed closing time does not
-- apply; is_open still closes registration earlier. Joining never depends on the form.
create function private.panbs_join_opens(p_starts_at timestamptz) returns timestamptz
language sql immutable set search_path to ''
as $$ select p_starts_at - interval '10 minutes' $$;

create function private.set_panbs_form_close() returns trigger
language plpgsql security definer set search_path to ''
as $$
declare v_close timestamptz;
begin
  select private.panbs_join_opens(e.starts_at) into v_close
    from public.events e where e.id = new.event_id and e.panbs and e.starts_at is not null;
  if v_close is null then return new; end if;
  if new.opens_at >= v_close then
    raise exception 'PAN BS registration closes 10 minutes before the event starts; open it earlier than that'
      using errcode = '22023';
  end if;
  new.closes_at := v_close;
  return new;
end $$;

create trigger lounge_forms_panbs_close
  before insert or update on public.lounge_forms
  for each row when (new.event_id is not null) execute function private.set_panbs_form_close();

-- Moving the event, or making it PAN BS, moves its form's closing time (set by the trigger above).
create function private.sync_panbs_form_close() returns trigger
language plpgsql security definer set search_path to ''
as $$
begin
  update public.lounge_forms f set updated_at = now()
   where f.event_id = new.id and f.closes_at is distinct from private.panbs_join_opens(new.starts_at);
  return null;
end $$;

create trigger events_panbs_form_close
  after update on public.events
  for each row when (new.panbs and new.starts_at is not null
    and (new.starts_at is distinct from old.starts_at or not old.panbs))
  execute function private.sync_panbs_form_close();

revoke execute on function private.panbs_join_opens(timestamptz), private.set_panbs_form_close(),
  private.sync_panbs_form_close() from public, anon, authenticated;

create or replace function public.get_panbs_join_link(p_event_id uuid)
 returns text
 language sql
 stable security definer
 set search_path to ''
as $function$
  select nullif(btrim(e.gmail_link), '')
  from public.events e
  where e.id = p_event_id and e.panbs and e.is_public
    and e.published_at is not null and e.published_at <= now()
    and e.deleted_at is null and e.cancelled_at is null and not e.archive
    and now() >= private.panbs_join_opens(e.starts_at) and now() < e.ends_at;
$function$;

-- Sessions still ahead take the rule now; finished ones keep their recorded closing time.
update public.lounge_forms f set updated_at = now()
  from public.events e
 where e.id = f.event_id and e.panbs and e.deleted_at is null and e.starts_at > now();
