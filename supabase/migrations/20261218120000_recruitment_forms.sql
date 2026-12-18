-- Recruitment forms correctness & metadata:
-- 1. Archive disables submission/uploads: private.can_submit_form requires f.archived_at is null.
-- 2. Recruitment forms are standalone team selection forms (never event-bound or community-join).
-- 3. list_lounge_forms exposes community_code and community_name so Lounge cards render the
--    owning community name and wing colour directly.

create function pg_temp.patch_once(p_fn regprocedure, p_anchor text, p_new text)
returns void
language plpgsql
as $$
declare
  v_body text := pg_get_functiondef(p_fn);
  v_n integer := (length(v_body) - length(replace(v_body, p_anchor, ''))) / length(p_anchor);
begin
  if v_n <> 1 then
    raise exception '% changed: anchor found % times, expected 1: %', p_fn, v_n, p_anchor;
  end if;
  execute replace(v_body, p_anchor, p_new);
end;
$$;

-- Archived forms must stop accepting submissions and file uploads even on direct links.
select pg_temp.patch_once(
  'private.can_submit_form(uuid)'::regprocedure,
  'where f.id=p_form and f.is_open',
  'where f.id=p_form and f.archived_at is null and f.is_open'
);

-- Expose community_code and community_name on Lounge forms alongside community_id.
select pg_temp.patch_once(
  'public.list_lounge_forms()'::regprocedure,
  $$'submitted',exists($$,
  $$'community_code',(select c.code from public.communities c where c.id=f.community_id),'community_name',(select c.name from public.communities c where c.id=f.community_id),'submitted',exists($$
);

-- Recruitment forms never register an event or auto-add to a community on approval.
alter table public.lounge_forms
  add constraint lounge_forms_recruitment_standalone_check
  check (form_kind <> 'recruitment' or (event_id is null and not joins_community));
