# Spec 009 — Web Ops role and a seamless dev loop

> Status: **phase 1 in progress** (2026-12-07), branch `feat/admin-web-ops-role`. Decisions confirmed
> by Raja (WebAdmin, head of Web Ops) in conversation the same day.

## Problem

The Web Ops team builds and fixes the site, including the admin lounge, but has no account that can
open it. They cannot see whether an admin screen or a migration they wrote works on the real site.
Their PRs also stall: every fork PR waits for Raja to approve CI and authorize the Vercel preview.

## Decisions

- **No staging project.** Everything is on the free tiers (GitHub, Vercel Hobby, Supabase). Web Ops
  tests on production with their own Web Ops role and locally with `supabase/tests/run-local.sh`.
- **Web Ops is a read-only house-wide view of the admin lounge.** It is not a Super Admin and not a
  position: it lives in its own table, so an RC or Head can also be Web Ops.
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

Stays closed to Web Ops: every write and request RPC, approvals, `blacklist_entries`,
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

## Phase 2 — drafts through approval (later)

Web Ops can create house-wide events, forms and notices as drafts; a Super Admin publishes them
through the existing `event_publish` / form-publish request flow. Web Ops can file the existing
member requests (they still need a Super Admin to approve), so they can test those flows end to end.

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
