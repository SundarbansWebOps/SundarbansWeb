# Spec 009 — Web Ops role and a seamless dev loop

> Status (2026-12-07): **phase 1 in review** (PR #252, `feat/admin-web-ops-role`); **phase 2 built
> locally** on `feat/admin-web-ops-drafts`, stacked on phase 1. Decisions confirmed by Raja (WebAdmin,
> head of Web Ops) in conversation the same day.

## Problem

The Web Ops team builds and fixes the site, including the admin lounge, but has no account that can
open it. They cannot see whether an admin screen or a migration they wrote works on the real site.
Their PRs also stall: every fork PR waits for Raja to approve CI and authorize the Vercel preview.

## Decisions

- **No staging project.** Everything is on the free tiers (GitHub, Vercel Hobby, Supabase). Web Ops
  tests on production with their own Web Ops role and locally with `supabase/tests/run-local.sh`.
- **Web Ops sees the whole admin lounge but publishes and approves nothing.** Phase 1 is read-only;
  phase 2 lets them draft and file requests that a Super Admin decides. It is not a Super Admin and
  not a position: it lives in its own table, so an RC or Head can also be Web Ops.
- **The WebAdmin adds Web Ops directly, with no second approval.** Any Super Admin can end it
  (emergencies). The WebAdmin account is marked by `super_admin_allowlist.web_admin`; at most one
  row carries it.
- **Precedence on the dashboard:** Super Admin › Web Ops › RC › Head/Co-Head. A Web Ops member who
  is also an RC sees the Web Ops view; their RC powers stay in the database.
- **Code reaches production only by a reviewed merge to `main`; migrations too** (phase 3).

## Phase 1 — the role (this branch)

Backend, one forward migration:

| Piece | Rule |
|---|---|
| `public.web_ops_members` | `member_id`, `added_by`, `started_at`, `ended_at`, `ended_by`; one active row per member; rows are never deleted |
| `private.is_web_ops()` | Active row and an active, not-deleted member |
| `private.sees_house()` | `is_super_admin() or is_web_ops()` — used only by read paths |
| `public.add_web_ops(p_email)` | WebAdmin only. Target must be an active signed-in member, not a Super Admin, not already Web Ops. Audited `web_ops.add` |
| `public.end_web_ops(p_member_id)` | Any Super Admin. Audited `web_ops.end` |
| `public.list_web_ops()` | Super Admins and Web Ops: active members with who added them and when |
| `get_my_dashboard()` | Returns `role: 'web_ops'` after the Super Admin check |
| Audit | `actor_role` gains `web_ops`; `admin_audit_feed` accepts it as a filter |

Read access, additive only (no existing policy or write path changes):

- A permissive `SELECT … using (private.is_web_ops())` policy on every table the admin lounge reads:
  `admin_assignments`, `announcements`, `approval_requests`, `audit_log`,
  `certificate_name_requests`, `community_members`, `community_registrations`, `event_attendance`,
  `event_registrations`, `events`, `form_responses`, `issued_certificates`, `lounge_forms`,
  `member_region_requests`, `member_roster`, `members`, `regional_registrations`.
- Read RPCs that mean "the whole house" by `is_super_admin()` now use `sees_house()`:
  `admin_audit_feed`, `admin_dashboard_requests`, `admin_dashboard_summary`, `list_students`,
  `search_members`, `get_community_registrants`, `get_form_drive_folder`, `admin_lookup_email`
  (still rate-limited and audited).

Stays closed to Web Ops in phase 1 (phase 2 opens drafts and member requests): every write and
request RPC, approvals, `blacklist_entries`,
`member_private`, the house-upload Directory (`search_student_directory`), and the bulk exports
(`export_form_responses`, `export_event_records`).

Frontend:

- `auth.js`: `isWebOps`, `seesHouse` (Super Admin or Web Ops); `canAdmin` includes Web Ops.
- Admin lounge: Web Ops sees every tab a Super Admin sees except Directory, scoped to the whole
  house, with every create/edit/approve/export control hidden. The role chip reads **Web Ops** and a
  note says the view is read-only.
- Events, Forms and Notices list every row with its badges but no actions; editors do not open.
  Forms come from the `lounge_forms` read policy, since `list_lounge_forms` returns only managed
  forms. Form responses are not shown to Web Ops in phase 1 (the responses panel is built around
  managing them).
- Phones: RLS is per row, so Web Ops sees the phone column on `members` and in Find email, but not
  `member_private` or the Directory.
- Positions tab: a **Web Ops** section. The WebAdmin adds by email; Super Admins see an End button.
  Web Ops members see the list read-only.

Audit: `web_ops.add` / `web_ops.end` target the member (`members`), so Activity names them; they
file under the Roles category, and Web Ops is a role filter.

Tests: `supabase/tests/240_web_ops_role_test.sql` (pgTAP, synthetic identities) and
`e2e/admin-web-ops.spec.js` (mocked Supabase).

## Phase 2 — drafts through approval

Web Ops can create house-wide events, forms and notices as drafts and file the existing member
requests, so they can test those flows end to end. A Super Admin still publishes and approves
everything. One forward migration, `20261207130000_web_ops_drafts.sql`:

| Piece | Rule |
|---|---|
| `private.is_my_house_draft` | Also true for Web Ops. This gives them the RC house-draft path everywhere it is used: events insert/update/select policies, `manages_event` (posters, forms on the event, soft delete) and `request_event_publish` |
| Events | House-wide drafts only (no region or community). The UI never offers PAN BS; the database allows it on a house draft, as for RCs, and a Super Admin still approves it. Publish through the `event_publish` request; frozen while it is pending; theirs no longer once published |
| Event approval | `approve_event_publish` also publishes the event's forms as they stand, for RC and Web Ops drafts alike: unpublished ones that are not archived, open (`is_open`) and not past `closes_at`. The event audit lists `forms_published`. Event and form requests never overlap on one event: `request_event_publish` is refused while a form on the event has a pending publish or removal request, and `request_form_publish`/`request_form_delete` are refused while the event has one. While the event request is pending its forms are frozen for everyone but a Super Admin (`gate_form_publish`, both the old and new `event_id`). So approval touches no form request: no self-review or lock cycle with form requests, and the Super Admin approves the forms they saw. A form that still has a pending request (filed before these rules) is skipped. Locks: forms, then the event, as `save_lounge_form`. Before this the drafter lost the event on approval and its registration form stayed a draft |
| Forms | `manages_form` and `save_lounge_form` accept a house form the Web Ops member drafted (checked against the stored creator, so a member who is also an RC cannot move someone else's regional form into house scope), or a form on their own draft event. RCs still cannot make house forms (`is_web_ops()` guard). `form_needs_publish_approval` is true for every Web Ops form, even one tied to a position they hold: a restriction, never a grant |
| Notices | `save_announcement` saves a Web Ops house notice with `published_at` null, and keeps it null on later saves. They edit and delete only their own drafts. **No request object:** a Super Admin publishes it with Publish on Notices |
| Member requests | `file_member_request` (deletion, blacklist), `request_member_update` and `lock_request_target` accept Web Ops house-wide. Admin targets stay Super Admin only; status changes stay closed; `lock_request_for_review` stays Super Admin only; audit `actor_role` is `web_ops` |

Frontend:

- Events, Forms and Notices show **New** for Web Ops with the scope fixed to Whole house. Edit and
  delete appear only on their own drafts; other rows stay read-only. Forms merge every
  `lounge_forms` row with the managed rows from `list_lounge_forms`, and keep `can_manage` only on
  their own house drafts and forms on their own draft events.
- **A member who is also an RC or Head** (rare; the WebAdmin adds them only on request): the
  dashboard shows only the Web Ops view, which offers only Web Ops actions. Their position powers
  stay in the database, except that every form they publish needs a Super Admin.
- Web Ops can bind a new form to their own draft event from Forms; approving the event publishes
  it. Asking to publish a registration event saves its form first, then files the request. A plain
  save skips a bound form that is waiting for a Super Admin; publish and unpublish still try, so a
  conflict shows. When a step after the event write fails, the editor says the event was saved and
  shows the database's reason (form conflicts are no longer reworded as event conflicts). Ask to remove is hidden while the form has any pending request, and a pending
  form publish shows a note instead of Cancel to anyone but the requester.
- Cancel on a pending publish request shows only for the requester (`pending_request_mine`), since
  Web Ops can read every request.
- The Web Ops notice dialog has one **Save draft** button and no Publish.
- Students: Web Ops sees Edit details, Delete and Blacklist, which file requests. Change login email
  and Give a position stay Super Admin only.
- No Add students for Web Ops (roster writes stay closed).

Tests: `supabase/tests/241_web_ops_drafts_test.sql` (89 assertions, every denial checked by code
and message) and the phase-2 cases in
`e2e/admin-web-ops.spec.js`.

## Phase 3 — the dev loop (later, separate PRs)

| Step | Owner | What |
|---|---|---|
| GitHub team `web-ops`, Write access | Raja (org settings) | Members push branches to `SundarbansWebOps/SundarbansWeb`; CI and Vercel previews start without approval. `main` keeps its required review |
| Fork fallback | Raja | Actions setting `all_external_contributors` → "first-time contributors" |
| Migration check in PR CI | Code | Apply every migration to a throwaway local database and run pgTAP (the `run-local.sh` bootstrap) |
| Migration push on merge | Code + Raja | GitHub Action runs `supabase db push` on `main`; DB password in a `production` Environment limited to `main` |
| Vercel env check | Raja | Confirm only public values are stored before relaxing fork protection |

## Open questions

- Should Web Ops see exports once phase 2 lands? Default: no.
