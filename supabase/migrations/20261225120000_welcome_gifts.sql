-- Welcome gifts: a personal letter kept in the Lounge for someone who joins a team or takes a new
-- role. It waits inside a gift box; opening it plays once and the letter stays in their profile.
--
-- One row per person, team and role, matched by the email they sign in with, so a letter can be
-- written before the person has ever signed in. To welcome another team, insert more rows:
--   insert into public.welcome_gifts (email, name, team, role, letter, signed_name, signed_role)
--   values ('<student email>', '<name>', 'Design Team', 'Member', '<letter>', '<name>', '<role>');
-- Never commit those rows: the repo is public and they hold students' emails.

create table public.welcome_gifts (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email)) and email <> ''),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  team text not null check (char_length(btrim(team)) between 1 and 80),
  role text not null default 'Member' check (char_length(btrim(role)) between 1 and 40),
  letter text not null check (char_length(btrim(letter)) between 1 and 600),
  signed_name text not null check (char_length(btrim(signed_name)) between 1 and 80),
  signed_role text not null check (char_length(btrim(signed_role)) between 1 and 80),
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  unique (email, team, role)
);
-- No policies: members reach their own letters only through the two functions below.
alter table public.welcome_gifts enable row level security;
revoke all on public.welcome_gifts from public, anon, authenticated;

create function public.list_my_welcome_gifts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_active_member() then
    raise exception 'Account is not active' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', g.id, 'name', g.name, 'team', g.team, 'role', g.role, 'letter', g.letter,
      'signed_name', g.signed_name, 'signed_role', g.signed_role, 'opened_at', g.opened_at
    ) order by g.created_at desc, g.id)
      from public.welcome_gifts g
      join public.members m on lower(btrim(m.email)) = g.email
     where m.id = auth.uid()
  ), '[]'::jsonb);
end;
$$;

-- Keeps the first opening time; opening again changes nothing.
create function public.open_my_welcome_gift(p_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opened timestamptz;
begin
  if not private.is_active_member() then
    raise exception 'Account is not active' using errcode = '42501';
  end if;
  update public.welcome_gifts g
     set opened_at = coalesce(g.opened_at, now())
    from public.members m
   where g.id = p_id and m.id = auth.uid() and lower(btrim(m.email)) = g.email
  returning g.opened_at into v_opened;
  if v_opened is null then
    raise exception 'This letter is not yours to open' using errcode = '42501';
  end if;
  return v_opened;
end;
$$;

revoke all on function public.list_my_welcome_gifts() from public, anon;
revoke all on function public.open_my_welcome_gift(uuid) from public, anon;
grant execute on function public.list_my_welcome_gifts() to authenticated;
grant execute on function public.open_my_welcome_gift(uuid) to authenticated;
