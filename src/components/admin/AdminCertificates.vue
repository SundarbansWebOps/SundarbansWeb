<!-- Community certificates, for Super Admins: paste a list from the sheet, check it, give the
     certificates, then see who has theirs and who still has to sign in. -->
<template>
  <div class="certs">
    <form class="adm-card" novalidate @submit.prevent="check">
      <h2 class="title">Give certificates</h2>
      <div class="adm-form">
        <label class="adm-field">
          <span>Community</span>
          <AdminSelect v-model="batch.community_code" :options="COMMUNITIES" />
        </label>
        <label class="adm-field">
          <span>Event name</span>
          <input v-model.trim="batch.event_name" class="adm-input" type="text" maxlength="120" />
        </label>
        <label class="adm-field">
          <span>Event date</span>
          <input v-model="batch.event_date" class="adm-input" type="date" />
        </label>
        <label class="adm-field">
          <span>Last day, if it ran longer</span>
          <input
            v-model="batch.event_end_date"
            class="adm-input"
            type="date"
            :min="batch.event_date"
          />
        </label>
        <label class="adm-field wide">
          <span>Students</span>
          <textarea
            v-model="list"
            class="adm-input list"
            rows="7"
            spellcheck="false"
            autocapitalize="none"
            aria-describedby="certs-help"
          ></textarea>
          <small id="certs-help">
            Paste rows from your sheet, one student per line: name, email, award, team. The name is
            printed as you write it; without one, the name on their Lounge profile is used. Write
            1st, 2nd, 3rd or a title such as Best Speaker, or leave the award empty for
            Participation.
          </small>
        </label>
      </div>
      <p v-for="p in problems" :key="p" class="adm-msg err" role="alert">{{ p }}</p>
      <p v-if="notice" class="adm-msg ok" role="status">{{ notice }}</p>
      <div class="adm-actions">
        <button type="submit" class="adm-btn" :class="checked ? 'ghost' : 'mari'" :disabled="busy">
          {{ busy && !checked ? 'Checking' : 'Check the list' }}
        </button>
        <button
          v-if="checked"
          type="button"
          class="adm-btn mari"
          :disabled="busy || !ready"
          @click="give"
        >
          Give {{ count(ready) }}
        </button>
      </div>
    </form>

    <section v-if="checked" class="adm-card" aria-labelledby="certs-check">
      <h2 id="certs-check" class="title">Check before you give them</h2>
      <p v-if="signers.length < 2" class="adm-msg err">
        The Secretary’s and Deputy Secretary’s signatures are not loaded, so Winner certificates
        cannot be given yet.
      </p>
      <div class="check">
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Award</th>
                <th scope="col">What happens</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in checked" :key="i">
                <td>
                  <button
                    type="button"
                    class="who"
                    :aria-pressed="i === shown"
                    :title="`Preview the certificate for ${r.name || r.email}`"
                    @click="shown = i"
                  >
                    <b>{{ r.name || 'Name not known yet' }}</b>
                    <small>{{ r.email }}</small>
                  </button>
                </td>
                <td>
                  {{ awardName(r) }}<small v-if="r.team">{{ r.team }}</small>
                </td>
                <td>
                  <span class="adm-badge" :class="CHECK[r.state].tone">{{
                    CHECK[r.state].label
                  }}</span>
                  <small>{{ CHECK[r.state].note }}</small>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <figure>
          <CertificateSheet v-bind="previewProps" />
          <figcaption class="adm-note">
            Preview. The real one has its own ID. Check the spelling of every name.
          </figcaption>
        </figure>
      </div>
    </section>

    <section class="adm-card" aria-labelledby="certs-all">
      <h2 id="certs-all" class="title">All certificates</h2>
      <p v-if="error" class="adm-msg err" role="alert">
        {{ error }}
        <button type="button" class="adm-btn ghost small" @click="load">Try again</button>
      </p>
      <p v-else-if="!rows" class="adm-note" role="status">Loading certificates…</p>
      <template v-else>
        <div class="adm-toolbar">
          <div class="adm-chips" role="group" aria-label="Show">
            <button
              v-for="f in filters"
              :key="f.id"
              type="button"
              class="adm-chip"
              :class="{ on: filter === f.id }"
              :aria-pressed="filter === f.id"
              @click="filter = f.id"
            >
              {{ f.label }} {{ f.n }}
            </button>
          </div>
          <input
            v-model.trim="query"
            class="adm-input find"
            type="search"
            placeholder="Name, email, event or ID"
            aria-label="Search certificates"
          />
          <button v-if="pending.length" type="button" class="adm-btn ghost" @click="copyPending">
            {{ copied ? 'Copied' : 'Copy emails still waiting' }}
          </button>
        </div>
        <p v-if="!visible.length" class="adm-empty">
          {{ rows.length ? 'No certificates match.' : 'No certificates given yet.' }}
        </p>
        <div v-else class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Certificate</th>
                <th scope="col">Status</th>
                <th scope="col"><span class="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in visible" :key="r.id">
                <td>
                  <b>{{ r.name || 'Name removed' }}</b
                  ><small>{{ r.email }}</small>
                </td>
                <td>
                  {{ awardName(r) }}
                  <small>{{ r.event_name }}, {{ eventDates(r) }}</small>
                </td>
                <td>
                  <span class="adm-badge" :class="STATUS[r.state].tone">{{
                    STATUS[r.state].label
                  }}</span>
                  <small v-if="r.code" class="mono">{{ r.code }}</small>
                  <small v-if="r.cancel_reason">{{ r.cancel_reason }}</small>
                </td>
                <td>
                  <div v-if="r.state !== 'cancelled'" class="row-acts">
                    <button
                      v-if="r.state === 'issued'"
                      type="button"
                      class="adm-btn ghost small"
                      :disabled="!!saving"
                      :aria-label="`Download the certificate for ${r.name}`"
                      @click="download(r)"
                    >
                      {{ saving?.code === r.code ? 'Making…' : 'PDF' }}
                    </button>
                    <button
                      type="button"
                      class="adm-btn danger small"
                      :aria-label="`Cancel the certificate for ${r.name || r.email}`"
                      @click="openCancel(r)"
                    >
                      Cancel
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <!-- The certificate being downloaded, drawn out of sight. -->
    <div v-if="saving?.signers" ref="offstage" class="offstage" aria-hidden="true">
      <CertificateSheet v-bind="sheetProps(saving)" />
    </div>

    <AdminDialog v-if="cancelling" title="Cancel this certificate?" @close="cancelling = null">
      <form class="adm-stack" @submit.prevent="cancel">
        <p class="adm-note">
          {{ cancelling.name || cancelling.email }}: {{ awardName(cancelling) }},
          {{ cancelling.event_name }}.
          {{
            cancelling.code
              ? 'The Verify page will show it as cancelled. This cannot be undone, but you can give a corrected one.'
              : 'The student will no longer see it waiting.'
          }}
        </p>
        <label class="adm-field">
          <span>Reason, for the activity log</span>
          <textarea
            v-model.trim="reason"
            class="adm-input"
            rows="2"
            required
            maxlength="500"
          ></textarea>
        </label>
        <p v-if="cancelError" class="adm-msg err" role="alert">{{ cancelError }}</p>
        <div class="adm-actions">
          <button type="submit" class="adm-btn danger" :disabled="busy || !reason">
            Cancel certificate
          </button>
        </div>
      </form>
    </AdminDialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import AdminDialog from './AdminDialog.vue';
import AdminSelect from './AdminSelect.vue';
import CertificateSheet from '../certificates/CertificateSheet.vue';
import { CERTIFICATE_COMMUNITIES } from '../certificates/communities.js';
import { downloadSheet } from '../certificates/download.js';
import { askConfirm } from '../../lib/admin-confirm.js';
import {
  awardCertificates,
  cancelCertificateAward,
  listCertificateAwards,
} from '../../lib/admin.js';
import { errorText } from '../../lib/auth.js';
import {
  awardName,
  eventDates,
  parseAwardList,
  pdfName,
  sheetProps,
} from '../../lib/certificate.js';
import { getCertificate } from '../../lib/lounge.js';

defineOptions({ inheritAttrs: false });

const COMMUNITIES = Object.entries(CERTIFICATE_COMMUNITIES).map(([value, c]) => ({
  value,
  label: c.label,
}));
// What the database answers for each student on a list; the first three are saved.
const CHECK = {
  issued: { label: 'Ready now', tone: 'mari', note: 'Appears in their Lounge at once.' },
  needs_name: {
    label: 'No name',
    tone: '',
    note: 'Add it to your list, or it waits until they fill in their profile.',
  },
  waiting_login: { label: 'Waiting for login', tone: '', note: 'Kept until they first sign in.' },
  duplicate: { label: 'Already given', tone: '', note: 'Nothing new is saved.' },
  not_on_list: {
    label: 'Not on the house list',
    tone: 'verm',
    note: 'Skipped. Add them under Students first.',
  },
  blocked: { label: 'Account not active', tone: 'verm', note: 'Skipped.' },
};
const SAVED = ['issued', 'needs_name', 'waiting_login'];
const STATUS = {
  issued: { label: 'Issued', tone: 'mari' },
  needs_name: { label: 'No name yet', tone: '' },
  waiting_login: { label: 'Waiting for login', tone: '' },
  cancelled: { label: 'Cancelled', tone: 'verm' },
};

const batch = reactive({
  community_code: 'cultural',
  event_name: '',
  event_date: '',
  event_end_date: '',
});
const list = ref('');
const problems = ref([]);
const notice = ref('');
const busy = ref(false);
const checked = ref(null); // the pasted rows with the database's answers, or null
const shown = ref(0);
const ready = computed(() => checked.value?.filter((r) => SAVED.includes(r.state)).length ?? 0);
const count = (n) => `${n} certificate${n === 1 ? '' : 's'}`;

// What was checked is what is given: any edit asks for a new check.
let sent = null;
let sequence = 0;
watch([batch, list], () => {
  sequence++;
  checked.value = null;
  notice.value = '';
});

function read() {
  const { rows: students, errors } = parseAwardList(list.value);
  if (!batch.event_name) errors.unshift('Enter the event name.');
  if (!batch.event_date) errors.unshift('Choose the event date.');
  if (batch.event_end_date && batch.event_end_date <= batch.event_date)
    errors.push('The last day must be after the event date.');
  if (!students.length && !errors.some((e) => e.startsWith('Line')))
    errors.push('Paste at least one student.');
  if (students.length > 500) errors.push('Give at most 500 certificates at a time.');
  problems.value = errors;
  return errors.length
    ? null
    : { batch: { ...batch, event_end_date: batch.event_end_date || null }, rows: students };
}

async function check() {
  notice.value = '';
  checked.value = null;
  sent = read();
  if (!sent) return;
  const mine = ++sequence;
  busy.value = true;
  try {
    const answers = await awardCertificates(sent.batch, sent.rows, { checkOnly: true });
    if (mine !== sequence) return;
    checked.value = sent.rows.map((r, i) => ({ ...r, ...answers[i] }));
    shown.value = 0;
  } catch (e) {
    if (mine === sequence) problems.value = [errorText(e)];
  } finally {
    busy.value = false;
  }
}

async function give() {
  const yes = await askConfirm({
    title: `Give ${count(ready.value)}?`,
    message: `${batch.event_name}, ${eventDates(sent.batch)}. Students see theirs in the Lounge straight away. A certificate cannot be edited afterwards, only cancelled.`,
    confirmLabel: 'Give certificates',
  });
  if (!yes) return;
  busy.value = true;
  try {
    const answers = await awardCertificates(sent.batch, sent.rows, { checkOnly: false });
    const saved = answers.filter((r) => SAVED.includes(r.state));
    const issued = saved.filter((r) => r.state === 'issued').length;
    checked.value = null;
    notice.value = `Gave ${count(saved.length)}. ${issued} issued now, ${saved.length - issued} waiting for the student.`;
    await load();
  } catch (e) {
    problems.value = [errorText(e)];
  } finally {
    busy.value = false;
  }
}

const previewProps = computed(() => {
  const r = checked.value[shown.value] ?? checked.value[0];
  return sheetProps({
    ...sent.batch,
    ...r,
    name: r.name || 'Student Name',
    code: 'SH-PREVIEW',
    issued_at: new Date().toISOString(),
    signers: signers.value,
  });
});

/* ---------- Everything given so far ---------- */
const rows = ref(null);
const signers = ref([]);
const error = ref('');
const filter = ref('all');
const query = ref('');
const copied = ref(false);

async function load() {
  error.value = '';
  try {
    const data = await listCertificateAwards();
    signers.value = data.signers;
    rows.value = data.rows;
  } catch (e) {
    error.value = errorText(e);
  }
}
onMounted(load);

const filters = computed(() =>
  [
    { id: 'all', label: 'All', n: rows.value.length },
    ...Object.entries(STATUS).map(([id, s]) => ({
      id,
      label: s.label,
      n: rows.value.filter((r) => r.state === id).length,
    })),
  ].filter((f) => f.id === 'all' || f.n || f.id === filter.value)
);
const visible = computed(() => {
  const q = query.value.toLowerCase();
  return rows.value.filter(
    (r) =>
      (filter.value === 'all' || r.state === filter.value) &&
      [r.name, r.email, r.event_name, r.code].some((v) => v?.toLowerCase().includes(q))
  );
});
const pending = computed(() => [
  ...new Set(
    visible.value
      .filter((r) => ['needs_name', 'waiting_login'].includes(r.state))
      .map((r) => r.email)
  ),
]);
async function copyPending() {
  try {
    await navigator.clipboard.writeText(pending.value.join(', '));
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    error.value = 'The browser did not allow copying.';
  }
}

const saving = ref(null);
const offstage = ref(null);
async function download(row) {
  error.value = '';
  saving.value = { code: row.code };
  try {
    saving.value = await getCertificate(row.code);
    if (!saving.value) throw new Error('This certificate was cancelled. Reload the list.');
    await nextTick();
    await downloadSheet(offstage.value.querySelector('svg.sheet'), pdfName(saving.value));
  } catch (e) {
    error.value = errorText(e);
  } finally {
    saving.value = null;
  }
}

const cancelling = ref(null);
const reason = ref('');
const cancelError = ref('');
function openCancel(row) {
  reason.value = cancelError.value = '';
  cancelling.value = row;
}
async function cancel() {
  busy.value = true;
  cancelError.value = '';
  try {
    await cancelCertificateAward(cancelling.value.id, reason.value);
    cancelling.value = null;
    await load();
  } catch (e) {
    cancelError.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.certs {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
.title {
  margin: 0 0 14px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.list {
  white-space: pre;
}
@media (min-width: 761px) {
  .list {
    font-size: 13.5px;
  }
}
.adm-card .adm-msg,
.adm-card .adm-actions {
  margin-top: 14px;
}
.check {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 20px;
  align-items: start;
}
figure {
  display: grid;
  gap: 10px;
  margin: 0;
}
/* Narrow screens scroll the table sideways instead of breaking emails apart. */
.adm-table {
  min-width: 560px;
}
td small {
  display: block;
  margin-top: 3px;
  color: var(--ink-3);
  font-size: 12.5px;
  overflow-wrap: anywhere;
}
.who {
  display: block;
  width: 100%;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.who[aria-pressed='true'] b {
  color: var(--mari-ink);
}
.find {
  flex: 1 1 200px;
  width: auto;
}
.offstage {
  position: fixed;
  top: 0;
  left: -9999px;
  width: 1123px;
}
.row-acts {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 1020px) {
  .check {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
