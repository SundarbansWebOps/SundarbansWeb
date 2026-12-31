-- The Head and Co-Heads of a members-only community can draft house-wide events (owner, 2026-12-31).
-- Other communities' events already reach the whole house. A members-only community (Girls) could
-- only make events for its own members, so opening one to everyone meant a second copy that a Super
-- Admin edited by hand. Its Head or Co-Head now gets the RC path: draft a house-wide
-- event (or move their own unpublished community event to the house) and ask a Super Admin to publish
-- it with the existing event_publish request. Nothing house-wide goes live without that approval.
--
-- Widening this helper covers the events policies, manages_event (posters, forms on the event,
-- removal) and request_event_publish. Its uses for standalone forms and notices also require
-- is_web_ops(), so those stay as they were.
create or replace function private.is_my_house_draft(p_region smallint, p_community smallint,
                                                     p_published_at timestamptz, p_created_by uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_region is null and p_community is null and p_published_at is null
     and p_created_by = (select auth.uid())
     and ((select private.my_rc_region()) is not null
          or (select private.is_web_ops())
          or exists (select 1 from public.communities c
                      where c.members_only and c.id = any (private.my_community_ids())));
$$;
