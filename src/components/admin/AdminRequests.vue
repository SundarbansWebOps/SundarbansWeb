<template>
  <div>
    <p v-if="error" ref="errorEl" class="adm-msg err" role="alert">{{ error }}</p>
    <p v-if="notice" class="adm-msg ok" role="status">{{ notice }}</p>
    <div class="request-desk" :class="{ 'mobile-open': mobileOpen }">
      <aside class="adm-card queue" aria-label="Request queue">
        <div class="adm-chips filters">
          <button
            class="adm-chip"
            :class="{ on: status === 'pending' && bucket === 'mine' }"
            @click="show('pending')"
          >
            For you</button
          ><button
            class="adm-chip"
            :class="{ on: status === 'pending' && bucket === 'waiting' }"
            @click="show('pending', 'waiting')"
          >
            Waiting for someone else</button
          ><button class="adm-chip" :class="{ on: status === 'decided' }" @click="show('decided')">
            Decided
          </button>
        </div>
        <button
          v-for="r in visible"
          :key="r.id"
          class="queue-row"
          :aria-current="!phone && selected?.id === r.id ? 'true' : undefined"
          :disabled="busy || loading"
          @click="select(r)"
        >
          <b
            ><span class="adm-badge mari">{{ requestLabel(r) }}</span> {{ targetName(r) }}</b
          ><small
            >{{ ageOf(r.requested_at) }} ·
            {{
              r.status === 'pending'
                ? r.can_decide
                  ? 'Needs your review'
                  : r.waiting_on
                : r.status
            }}</small
          >
        </button>
        <div v-if="!visible.length && !loading && !error" class="empty">
          <img :src="clearArt" alt="" /><b>Nothing here</b>
          <p>
            {{
              status === 'decided'
                ? 'Decisions appear here after review.'
                : 'No requests in this queue.'
            }}
          </p>
        </div>
        <p v-if="loading" class="adm-note" role="status">Loading requests...</p>
        <button
          v-if="requests.length < total && !legacy"
          class="adm-btn ghost small"
          :disabled="loading"
          @click="load(true)"
        >
          Load older requests
        </button>
        <p class="queue-footer keys">J / K move · A approve · R rejection note</p>
      </aside>
      <article v-if="selected" class="adm-card request-detail">
        <button class="adm-btn ghost small back" @click="showQueue">Back to requests</button>
        <p class="adm-kicker">{{ requestLabel(selected) }}</p>
        <h2>{{ targetName(selected) }}</h2>
        <p class="adm-note">
          Asked {{ ageOf(selected.requested_at) }} ·
          {{ dateOf(selected.requested_at, { year: 'numeric' }) }}
        </p>
        <div class="people">
          <div class="person">
            <b>{{ nameOf(targetOf(selected)) }}</b
            ><small>{{ targetOf(selected)?.email || 'Identity no longer available' }}</small
            ><small>{{ targetOf(selected)?.member_code }}</small>
          </div>
          <div class="person">
            <small>Requested by</small
            ><b>{{
              selected.requested_by === me
                ? 'You'
                : selected.category === 'admin'
                  ? nameOf(selected.requester)
                  : 'The student'
            }}</b
            ><small>{{
              selected.category === 'admin'
                ? 'A different Super Admin decides'
                : selected.category === 'region'
                  ? 'Current-region coordinator or Super Admin decides'
                  : 'A Super Admin decides'
            }}</small>
          </div>
        </div>
        <h3>Reason</h3>
        <blockquote>{{ selected.reason }}</blockquote>
        <h3>What changes</h3>
        <div class="adm-table-wrap">
          <table class="adm-table diff">
            <thead>
              <tr>
                <th>Field</th>
                <th>Before</th>
                <th>After</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="field in requestDiff(selected, lookups)" :key="field.field">
                <td>{{ field.field }}</td>
                <td>{{ field.before }}</td>
                <td>
                  <mark>{{ field.after }}</mark>
                </td>
              </tr>
              <tr v-if="!requestDiff(selected, lookups).length">
                <td>Account</td>
                <td>{{ targetOf(selected)?.account_status || 'Recorded student account' }}</td>
                <td>{{ requestLabel(selected) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="consequence">{{ requestConsequence(selected) }}</p>
        <button
          v-if="
            (selected.type === 'form_publish' || selected.type === 'form_delete') &&
            selected.target_form_id
          "
          type="button"
          class="adm-btn ghost small"
          @click="emit('navigate', 'forms', selected.target_form_id)"
        >
          Open the form
        </button>
        <h3>Request history</h3>
        <ul class="history">
          <li>Requested {{ dateOf(selected.requested_at, { year: 'numeric' }) }}</li>
          <li v-for="entry in selected.history || []" :key="entry.id">
            {{ REQUEST_LABEL[entry.type] || entry.category }} · {{ entry.status }} ·
            {{ dateOf(entry.reviewed_at || entry.requested_at)
            }}<small v-if="entry.review_note">{{ entry.review_note }}</small>
          </li>
          <li v-if="selected.reviewed_at">
            {{ selected.status }} {{ dateOf(selected.reviewed_at)
            }}<small>{{ selected.review_note }}</small>
          </li>
        </ul>
        <p v-if="legacy" class="adm-note">
          Earlier request history will be available after the dashboard database update.
        </p>
        <div v-if="selected.status === 'pending'" class="decision">
          <template v-if="selected.can_decide"
            ><label class="adm-field"
              ><span>Review note, optional</span
              ><input
                ref="rejectionNote"
                v-model.trim="notes[selected.id]"
                class="adm-input"
                maxlength="2000"
            /></label>
            <div class="decision-actions">
              <button
                :class="['adm-btn', selected.type === 'member_hard_delete' ? 'danger' : 'mari']"
                :disabled="busy || loading"
                @click="approve(selected)"
              >
                {{
                  selected.type === 'member_hard_delete' ? 'Approve and erase' : 'Approve'
                }}</button
              ><button class="adm-btn danger" :disabled="busy || loading" @click="reject(selected)">
                Reject
              </button>
            </div></template
          >
          <template v-else
            ><p class="adm-note">
              Waiting for {{ selected.waiting_on.toLowerCase() }}.
              {{ selected.requested_by === me ? 'You cannot approve your own request.' : '' }}
            </p>
            <button
              v-if="selected.category === 'admin' && selected.requested_by === me"
              class="adm-btn danger"
              :disabled="busy"
              @click="cancel(selected)"
            >
              Cancel request
            </button></template
          >
        </div>
        <p v-else class="outcome">
          {{ selected.status }} · {{ dateOf(selected.reviewed_at)
          }}<template v-if="selected.review_note"> · {{ selected.review_note }}</template>
        </p>
      </article>
      <div v-else class="adm-card request-detail empty">
        <p v-if="loading" class="adm-note">Loading requests...</p>
        <template v-else>
          <img :src="clearArt" alt="" />
          <h2>Choose a request</h2>
          <p>Open a request to see the reason, before values and proposed change.</p>
        </template>
      </div>
    </div>
  </div>
</template>
<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { askConfirm } from '../../lib/admin-confirm.js';
import { auth, errorText, isSuperAdmin } from '../../lib/auth.js';
import {
  REQUEST_LABEL,
  approveRequest,
  cancelRequest,
  executeContactChange,
  executeHardDelete,
  loadRequestDesk,
  rejectRequest,
  reviewCertificateNameRequest,
  reviewRegionRequest,
  syncSignInAccess,
} from '../../lib/admin.js';

import { usePhone } from '../../lib/media.js';
import { nameOf, dateOf, ageOf, requestDiff, requestConsequence } from '../../lib/admin-display.js';
import { ADMIN_ART } from './admin-art.js';
const clearArt = ADMIN_ART.emptyClear;

const props = defineProps({
  lookups: { type: Object, required: true },
  initialId: { type: String, default: null },
});
const emit = defineEmits(['changed', 'navigate']);

const me = computed(() => auth.profile?.id);
// On a phone the queue and the open request take turns on the screen, and the address says which:
// ?open=<id>. So Back returns to the queue, and a reload opens the same request.
const route = useRoute();
const router = useRouter();
const phone = usePhone();
const status = ref(route.query.list === 'decided' ? 'decided' : 'pending');
const bucket = ref('mine');
const selectedId = ref(props.initialId);
// The address wins on any width: turning a phone sideways must not change which request is open.
const chosenId = computed(() => route.query.open || (phone.value ? null : selectedId.value));
// Set until the request asked for by id (from Overview, or a reload) has been looked for.
let asked = !!chosenId.value;
const errorEl = ref(null);
const total = ref(0);
const page = ref(0);
const legacy = ref(false);
const rejectionNote = ref(null);
const visible = computed(() =>
  status.value !== 'pending'
    ? requests.value
    : requests.value.filter((r) => (bucket.value === 'mine' ? r.can_decide : !r.can_decide))
);
// A request that was asked for is that one or nothing, never the next in line: Approve sits right
// under it. Only a desktop that has not chosen yet shows the first.
const selected = computed(() =>
  chosenId.value || phone.value
    ? visible.value.find((r) => r.id === chosenId.value)
    : visible.value[0]
);
const mobileOpen = computed(() => !!route.query.open && (!!selected.value || loading.value));
watch(
  () => props.initialId,
  (id) => id && openRecord(id)
);
function openRecord(id) {
  asked = true;
  choose(id);
  if (!loading.value) settle();
}
// Shows the request that was asked for, or says that it is not here. On a desktop it stays chosen
// all the same, so nothing else appears in its place until a row is picked.
function settle() {
  if (!asked) return;
  asked = false;
  const id = chosenId.value;
  if (!id) return; // Back was pressed while it loaded
  const row = requests.value.find((r) => r.id === id);
  if (row) {
    bucket.value = row.can_decide ? 'mine' : 'waiting';
    return;
  }
  selectedId.value = id;
  notice.value = 'That request is no longer waiting here. It may already be decided.';
  showQueue();
}
function choose(id) {
  selectedId.value = id;
  if (!phone.value && !route.query.open) return;
  const list = status.value === 'decided' ? 'decided' : undefined;
  const query = { ...route.query, open: id, list };
  if (route.query.open) router.replace({ query });
  else router.push({ query });
}
function select(r) {
  choose(r.id);
  if (phone.value) window.scrollTo({ top: 0 });
}
function showQueue() {
  if (!route.query.open) return;
  const queue = { query: { ...route.query, open: undefined, list: undefined } };
  // Step back onto the queue it was opened from, rather than adding a second copy of it.
  if (window.history.state?.back === router.resolve(queue).fullPath) router.back();
  else router.replace(queue);
}
function shortcut(key, event) {
  // On a phone with a keyboard, only the request on the screen can be decided.
  if (!selected.value || (phone.value && !mobileOpen.value)) return;
  if (key === 'j' || key === 'k') {
    event.preventDefault();
    const i = visible.value.indexOf(selected.value);
    select(
      visible.value[Math.max(0, Math.min(visible.value.length - 1, i + (key === 'j' ? 1 : -1)))]
    );
  }
  if (
    key === 'a' &&
    !event.repeat &&
    selected.value.status === 'pending' &&
    selected.value.can_decide &&
    !busy.value &&
    !loading.value
  ) {
    event.preventDefault();
    approve(selected.value);
  }
  if (key === 'r' && selected.value.can_decide) {
    event.preventDefault();
    rejectionNote.value?.focus();
  }
}
defineExpose({ openRecord, shortcut, showQueue });
const requests = ref([]);
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const notes = reactive({});

const targetOf = (r) => r.target || r.target_snapshot?.member || r.member;
const targetName = (r) =>
  r.type === 'event_publish'
    ? r.requested_change?.event_name || 'Event'
    : r.type === 'form_publish' || r.type === 'form_delete'
      ? r.requested_change?.form_title || 'Form'
      : nameOf(targetOf(r));
const requestLabel = (r) =>
  REQUEST_LABEL[r.type] || (r.category === 'region' ? 'Region change' : 'Certificate name');
// Approvals that change whether the student may sign in.
const AFFECTS_SIGN_IN = new Set(['member_deletion', 'member_blacklist', 'member_status_change']);

let loads = 0;
async function load(more = false) {
  const turn = ++loads;
  loading.value = true;
  error.value = '';
  try {
    let nextPage = more ? page.value + 1 : 0;
    for (;;) {
      const result = await loadRequestDesk({ status: status.value, page: nextPage });
      if (turn !== loads) return; // another list was asked for meanwhile
      requests.value = nextPage ? requests.value.concat(result.rows) : result.rows;
      total.value = result.total;
      legacy.value = !!result.legacy;
      page.value = nextPage;
      // A reload may be on a request from further down: keep looking for it.
      const found = !asked || requests.value.some((r) => r.id === chosenId.value);
      if (found || !chosenId.value || legacy.value || !result.rows.length) break;
      if (requests.value.length >= total.value) break;
      nextPage++;
    }
    loading.value = false;
    settle();
  } catch (e) {
    if (turn === loads) error.value = errorText(e);
  } finally {
    if (turn === loads) loading.value = false;
  }
}
onMounted(() => load());
function show(s, group = 'mine') {
  status.value = s;
  bucket.value = group;
  selectedId.value = null;
  notice.value = '';
  // Not the last list's rows under this one's name, should it fail to load.
  requests.value = [];
  total.value = 0;
  showQueue();
  load();
}

async function act(r, run, message) {
  busy.value = true;
  error.value = notice.value = '';
  try {
    const result = await run();
    notice.value = typeof message === 'function' ? message(result) : message;
    // It is decided even if the list below fails to reload.
    requests.value = requests.value.filter((row) => row.id !== r.id);
    total.value--;
    // Back to the queue before it reloads: the next request must never slide in under the thumb
    // that just decided this one.
    showQueue();
    if (phone.value) window.scrollTo({ top: 0 });
    selectedId.value = null;
    await load();
    // Decided, but something after it needs attention.
    if (result?.warning) error.value = result.warning;
    emit('changed');
    // On a desktop the next request is now under the pointer: a double click must not decide it.
    await new Promise((resolve) => setTimeout(resolve, 700));
  } catch (e) {
    error.value = errorText(e);
    await nextTick();
    if (phone.value) errorEl.value?.scrollIntoView({ block: 'center' });
  } finally {
    busy.value = false;
  }
}

function approve(r) {
  if (r.category === 'region') return reviewRegion(r, true);
  if (r.category === 'certificate') return reviewCert(r, true);
  if (r.type === 'member_contact_change')
    return act(
      r,
      () => executeContactChange(r.id, notes[r.id]),
      'Approved. Their sign-in now uses the new email.'
    );
  if (r.type === 'member_hard_delete') {
    return askConfirm({
      title: `Erase ${targetName(r)}?`,
      message: 'Their account and data are removed for good. This cannot be undone.',
      confirmLabel: 'Erase permanently',
      danger: true,
    }).then(
      (yes) =>
        yes &&
        act(
          r,
          () => executeHardDelete(r.id),
          (result) => {
            const remaining = result?.form_files_remaining;
            return remaining
              ? `Their account has been removed. Drive cleanup is pending for ${remaining} file(s).`
              : 'Erased. Their account has been removed.';
          }
        )
    );
  }
  return act(
    r,
    async () => {
      await approveRequest(r.id, notes[r.id]);
      if (AFFECTS_SIGN_IN.has(r.type)) {
        try {
          await syncSignInAccess(r.target_member_id);
        } catch (e) {
          return {
            warning: `Approved, but sign-in access was not updated yet (${e.message}). Ask the web admin to check the apply-account-status function.`,
          };
        }
      }
    },
    'Approved and applied.'
  );
}
const reject = (r) =>
  r.category === 'region'
    ? reviewRegion(r, false)
    : r.category === 'certificate'
      ? reviewCert(r, false)
      : act(r, () => rejectRequest(r.id, notes[r.id]), 'Rejected. Nothing was changed.');
const cancel = (r) => act(r, () => cancelRequest(r.id), 'Request cancelled.');
const reviewRegion = (r, approve) =>
  act(
    r,
    () => reviewRegionRequest(r.id, approve, notes[r.id]),
    approve ? 'Region change applied.' : 'Region request rejected. Nothing was changed.'
  );
const reviewCert = (r, approve) =>
  act(
    r,
    () => reviewCertificateNameRequest(r.id, approve, notes[r.id]),
    approve
      ? 'Certificate name updated for future certificates.'
      : 'Certificate-name request rejected.'
  );
</script>

<style scoped>
.request-desk {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.queue {
  position: sticky;
  top: calc(var(--nav-h, 64px) + 22px);
  max-height: calc(100svh - var(--nav-h, 64px) - 44px);
  overflow: auto;
  padding: 8px;
}
.filters {
  padding: 4px 2px 12px;
}
.queue-row {
  display: block;
  width: 100%;
  background: transparent;
  color: var(--ink);
  border: 1px solid transparent;
  border-radius: 10px;
  text-align: left;
  font: inherit;
  padding: 12px 10px;
  cursor: pointer;
}
.queue-row[aria-current] {
  background: var(--mari-soft);
  border-color: var(--mari);
}
.queue-row:hover {
  background: color-mix(in srgb, var(--mari-soft) 55%, transparent);
}
.queue-row b {
  display: block;
  font-size: 14px;
  font-weight: 600;
}
.queue-row small {
  display: block;
  font-size: 12px;
  color: var(--ink-3);
  margin-top: 5px;
}
.queue-footer {
  color: var(--ink-3);
  font-size: 11px;
  border-top: 1px solid var(--line);
  margin: 12px 4px 0;
  padding: 12px 0 4px;
}
.request-detail {
  padding: 22px;
  min-width: 0;
}
h2 {
  margin: 4px 0 6px;
  font-size: 24px;
  line-height: 1.1;
  letter-spacing: -0.02em;
}
h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-3);
  margin: 22px 0 8px;
}
.people {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 20px;
}
.person {
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
}
.person b,
.person small {
  display: block;
  overflow-wrap: anywhere;
}
.person small {
  color: var(--ink-3);
  font-size: 12px;
  margin-top: 4px;
}
blockquote {
  margin: 0;
  padding: 10px 12px;
  border-left: 3px solid var(--mari);
  background: color-mix(in srgb, var(--mari-soft) 55%, transparent);
  border-radius: 0 10px 10px 0;
  color: var(--ink-2);
  white-space: pre-line;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.diff {
  border: 1px solid var(--line);
}
.diff td {
  overflow-wrap: anywhere;
}
.diff mark {
  background: var(--mari-soft);
  color: var(--mari-ink);
  padding: 2px 4px;
}
.consequence {
  background: color-mix(in srgb, var(--mari-soft) 55%, transparent);
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  padding: 12px;
  font-size: 14px;
  color: var(--ink-2);
}
.history {
  padding-left: 18px;
  font-size: 13px;
  color: var(--ink-2);
}
.history li {
  padding-bottom: 8px;
}
.history small {
  display: block;
  color: var(--ink-3);
  white-space: pre-line;
}
.decision {
  margin-top: 22px;
  border-top: 1px solid var(--line);
  padding-top: 16px;
}
.decision-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.outcome {
  background: var(--mari-soft);
  color: var(--mari-ink);
  border-radius: 10px;
  padding: 12px;
  white-space: pre-line;
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 24px 16px;
}
.empty img {
  width: 140px;
}
.empty p {
  color: var(--ink-3);
  font-size: 14px;
}
.back {
  display: none;
}
@media (max-width: 1020px) {
  .request-desk {
    grid-template-columns: 280px minmax(0, 1fr);
  }
  .people {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (hover: none), (max-width: 760px) {
  .keys {
    display: none;
  }
}
@media (max-width: 760px) {
  .request-desk {
    display: block;
  }
  .queue {
    position: static;
    max-height: none;
  }
  .filters .adm-chip {
    padding: 0 10px;
  }
  .request-detail {
    display: none;
    padding: 16px;
  }
  .mobile-open .queue {
    display: none;
  }
  .mobile-open .request-detail {
    display: block;
  }
  .back {
    display: inline-flex;
    margin-bottom: 16px;
  }
  .person {
    padding: 10px 12px;
  }
  /* Approve and Reject stay in reach above the bottom bar while the request scrolls. */
  .decision {
    display: contents;
  }
  .decision-actions {
    position: sticky;
    bottom: var(--desk-bar);
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin: 14px -16px -16px;
    padding: 12px 16px;
    border-top: 1px solid var(--line);
    border-radius: 0 0 var(--r) var(--r);
    background: var(--card);
  }
}
</style>
