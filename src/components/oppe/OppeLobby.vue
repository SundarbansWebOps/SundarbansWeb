<template>
  <div class="lobby">
    <section class="hero">
      <div class="hero-main">
        <p class="eyebrow">Sundarbans Code Arena · Examination Mode</p>
        <h1>Python OPPE Examination</h1>
        <p class="lead">
          Practice and attempt IITM BS Python OPPE examinations in a realistic timed exam
          environment.
        </p>

        <div class="scheme-grid" aria-label="Official marking scheme">
          <div v-for="sec in OPPE_SECTION_CONFIG" :key="sec.section" class="scheme-card">
            <span class="mono sec-tag">{{ sec.title }}</span>
            <strong>{{ sec.totalMarks }} marks</strong>
            <small>{{ sec.questionCount }} × {{ sec.marksPerQuestion }} marks · {{ sec.label }}</small>
          </div>
        </div>

        <div v-if="loading" class="status-note">Loading your examination status…</div>

        <div v-else-if="errorMsg" class="err-box" role="alert">
          <p>{{ errorMsg }}</p>
          <button type="button" class="btn-ghost" @click="loadState">Retry</button>
        </div>

        <div v-else-if="examState?.result" class="actions">
          <RouterLink to="/code-arena/results" class="btn-primary">
            View Official Result ({{ examState.result.total_score }} / 100) →
          </RouterLink>
          <span class="hint">
            {{ signedInUser?.name }} · {{ signedInUser?.house }} · Completed
            {{ formatIstDateTime(examState.result.submitted_at) }} IST
          </span>
          <button type="button" class="btn-ghost" @click="handleSwitchStudent">
            New Student Entry
          </button>
        </div>

        <div v-else-if="examState?.attempt?.status === 'in_progress'" class="actions">
          <RouterLink to="/code-arena/exam" class="btn-primary">
            Resume Examination →
          </RouterLink>
          <span class="hint mono">
            {{ signedInUser?.name }} · {{ signedInUser?.house }} · Remaining: {{ remainingText }}
          </span>
        </div>

        <form v-else class="entry-form" @submit.prevent="handleStartWithDetails">
          <div class="entry-fields">
            <label>
              <span>Student Name</span>
              <input
                v-model="studentName"
                type="text"
                required
                maxlength="80"
                placeholder="Enter your full name"
                autocomplete="name"
              />
            </label>
            <label>
              <span>House Name</span>
              <input
                v-model="houseName"
                type="text"
                list="iitm-houses-list"
                required
                maxlength="60"
                placeholder="Select or type your house"
                autocomplete="off"
              />
              <datalist id="iitm-houses-list">
                <option v-for="h in IITM_HOUSES" :key="h" :value="h" />
              </datalist>
            </label>
          </div>
          <p v-if="formError" class="form-err">{{ formError }}</p>
          <div class="actions">
            <button type="submit" class="btn-primary" :disabled="starting">
              {{ starting ? 'Starting Examination…' : 'Submit & Start Exam (120 min) →' }}
            </button>
            <span class="hint">No login needed · Name &amp; House are used for final ranking.</span>
          </div>
        </form>
      </div>

      <aside class="assigned-card">
        <h1 class="struct-title">Examination Structure &amp; Marking</h1>
        <table class="rules-table">
          <thead>
            <tr>
              <th>Section</th>
              <th>Questions</th>
              <th>Marks / Q</th>
              <th>Section Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="sec in OPPE_SECTION_CONFIG" :key="sec.section">
              <td>
                <strong>{{ sec.title }}</strong> · {{ sec.label }}
              </td>
              <td class="mono">{{ sec.questionCount }}</td>
              <td class="mono">{{ sec.marksPerQuestion }}</td>
              <td class="mono">{{ sec.totalMarks }}</td>
            </tr>
            <tr class="total-row">
              <td colspan="3"><strong>Total Examination Marks</strong></td>
              <td class="mono"><strong>{{ OPPE_TOTAL_MARKS }}</strong></td>
            </tr>
          </tbody>
        </table>
      </aside>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { formatIstDateTime } from '../../lib/ist.js';
import { OPPE_SECTION_CONFIG, OPPE_TOTAL_MARKS } from '../../data/oppeMarking.js';
import {
  clearOppeParticipant,
  getAuthenticatedOppeUser,
  IITM_HOUSES,
  saveOppeParticipant,
} from '../../services/oppeApiClient.js';
import { fetchExamState } from '../../services/examAssignmentService.js';
import {
  computeRemainingMs,
  formatExamTimer,
  startExamSession,
} from '../../services/examSessionService.js';

const router = useRouter();
const signedInUser = ref(null);
const studentName = ref('');
const houseName = ref('');
const formError = ref('');
const loading = ref(false);
const starting = ref(false);
const errorMsg = ref('');
const examState = ref(null);
const serverOffsetMs = ref(0);
const tickNow = ref(Date.now());
let timer;

const remainingText = computed(() => {
  void tickNow.value;
  return formatExamTimer(computeRemainingMs(examState.value?.attempt?.ends_at, serverOffsetMs.value));
});

async function loadState() {
  loading.value = true;
  errorMsg.value = '';
  try {
    const user = await getAuthenticatedOppeUser();
    signedInUser.value = user;
    if (!user) return;
    studentName.value = user.name || '';
    houseName.value = user.house || '';
    const st = await fetchExamState(user, { autoAssign: false });
    examState.value = st;
    if (st?.server_time) {
      serverOffsetMs.value = new Date(st.server_time).getTime() - Date.now();
    }
  } catch (e) {
    errorMsg.value = e.message || 'Unable to load examination state.';
  } finally {
    loading.value = false;
  }
}

async function handleStartWithDetails() {
  formError.value = '';
  const name = studentName.value.trim();
  const house = houseName.value.trim();
  if (!name || !house) {
    formError.value = 'Please enter both Student Name and House Name.';
    return;
  }
  starting.value = true;
  try {
    const user = saveOppeParticipant({ name, house });
    signedInUser.value = user;
    await startExamSession(user);
    router.push('/code-arena/exam');
  } catch (e) {
    formError.value = e.message || 'Could not start examination.';
  } finally {
    starting.value = false;
  }
}

function handleSwitchStudent() {
  clearOppeParticipant();
  signedInUser.value = null;
  examState.value = null;
  studentName.value = '';
  houseName.value = '';
  formError.value = '';
}

onMounted(() => {
  loadState();
  timer = setInterval(() => {
    tickNow.value = Date.now();
  }, 1000);
});

onBeforeUnmount(() => clearInterval(timer));
</script>

<style scoped>
.lobby {
  display: grid;
  gap: 20px;
}
.hero {
  display: grid;
  grid-template-columns: 1.3fr 0.9fr;
  gap: 20px;
  align-items: start;
}
.hero-main {
  padding: 26px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 16px;
  align-content: center;
}
.eyebrow {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--mari-ink);
}
h1 {
  margin: 0;
  font-size: clamp(28px, 3.4vw, 40px);
  letter-spacing: -0.03em;
  line-height: 1.08;
}
.lead {
  margin: 0;
  font-size: 15px;
  line-height: 1.55;
  color: var(--ink-2);
}
.scheme-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.scheme-card {
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--paper);
  display: grid;
  gap: 3px;
}
.sec-tag {
  font-size: 11px;
  font-weight: 700;
  color: var(--mari-ink);
  text-transform: uppercase;
}
.scheme-card strong {
  font-size: 20px;
  letter-spacing: -0.02em;
}
.scheme-card small {
  font-size: 12px;
  color: var(--ink-2);
  line-height: 1.35;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 2px;
}
.entry-form {
  display: grid;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--paper);
}
.entry-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.entry-fields label {
  display: grid;
  gap: 5px;
  font-size: 13px;
  font-weight: 700;
}
.entry-fields input {
  height: 42px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1.5px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font: inherit;
  font-size: 14px;
}
.form-err {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--verm);
}
.btn-primary {
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 0 20px;
  border: 0;
  border-radius: 10px;
  background: var(--mari);
  color: var(--on-mari);
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
}
.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.btn-ghost {
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: transparent;
  font-size: 13px;
  font-weight: 600;
}
.hint {
  font-size: 13px;
  color: var(--ink-2);
}
.status-note {
  font-size: 14px;
  color: var(--ink-2);
}
.err-box {
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  color: var(--verm);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.err-box p {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
}
.assigned-card {
  padding: 22px;
  border-radius: 16px;
  border: 1.5px solid var(--mari);
  background: var(--card);
  display: grid;
  gap: 14px;
  align-content: start;
}
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.kicker {
  font-size: 11px;
  font-weight: 700;
  color: var(--mari-ink);
}
.total-pill {
  padding: 3px 9px;
  border-radius: 99px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  font-size: 11.5px;
  font-weight: 700;
}
.assigned-card h1.struct-title {
  margin: 0;
  font-size: clamp(26px, 2.6vw, 32px);
  letter-spacing: -0.03em;
  line-height: 1.12;
}
.assigned-card h2 {
  margin: 0;
  font-size: 22px;
  letter-spacing: -0.02em;
}
.set-sub {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--mari-ink);
}
.set-desc {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--ink-2);
}
.meta-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.meta-grid dt {
  font-size: 11.5px;
  color: var(--ink-3);
}
.meta-grid dd {
  margin: 2px 0 0;
  font-size: 14px;
  font-weight: 700;
}
.status-val {
  color: var(--w-tech);
}
.rules-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}
.panel {
  padding: 20px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 14px;
  align-content: start;
}
.panel h3 {
  margin: 0;
  font-size: 17px;
  letter-spacing: -0.02em;
}
.rules-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}
.rules-table th,
.rules-table td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: top;
}
.rules-table th {
  font-size: 12px;
  color: var(--ink-2);
  font-weight: 700;
}
.total-row td {
  border-bottom: 0;
  background: var(--sunk);
}
.rule-list {
  margin: 0;
  padding-left: 18px;
  display: grid;
  gap: 8px;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--ink-2);
}
.rule-list strong {
  color: var(--ink);
}
.sets-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}
.sets-head p {
  margin: 3px 0 0;
  font-size: 13px;
  color: var(--ink-2);
}
.text-link {
  font-size: 13px;
  font-weight: 700;
  color: var(--mari-ink);
  text-decoration: none;
}
.set-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}
.set-item {
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--paper);
  display: flex;
  align-items: center;
  gap: 12px;
}
.set-item.mine {
  border-color: var(--mari);
  background: var(--mari-soft);
}
.set-num {
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--sunk);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}
.set-item strong {
  display: block;
  font-size: 13.5px;
}
.set-item small {
  display: block;
  font-size: 12px;
  color: var(--ink-2);
}
.mine-tag {
  margin-left: auto;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--mari-ink);
}
.prev-result {
  border-color: var(--mari);
}
.prev-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}
.prev-stat {
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--paper);
}
.prev-stat small {
  display: block;
  font-size: 12px;
  color: var(--ink-2);
}
.prev-stat strong {
  font-size: 19px;
}
@media (max-width: 900px) {
  .hero,
  .rules-grid {
    grid-template-columns: 1fr;
  }
  .prev-grid {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 640px) {
  .scheme-grid,
  .entry-fields,
  .prev-grid {
    grid-template-columns: 1fr;
  }
}
</style>
