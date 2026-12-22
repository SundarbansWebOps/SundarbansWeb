<template>
  <div class="oppe-adm">
    <div class="kpis">
      <div class="kpi">
        <small>Assigned Students</small>
        <strong class="mono">{{ overview?.metrics?.assigned_students ?? 0 }}</strong>
      </div>
      <div class="kpi">
        <small>Active Attempts</small>
        <strong class="mono">{{ overview?.metrics?.active_attempts ?? 0 }}</strong>
      </div>
      <div class="kpi">
        <small>Submitted Exams</small>
        <strong class="mono">{{ overview?.metrics?.submitted_count ?? 0 }}</strong>
      </div>
      <div class="kpi">
        <small>Average Score</small>
        <strong class="mono">{{ overview?.metrics?.average_score ?? 0 }} / 100</strong>
      </div>
    </div>

    <div class="subtabs">
      <button
        type="button"
        :class="{ on: subTab === 'students' }"
        @click="subTab = 'students'"
      >
        Students &amp; Results
      </button>
      <button type="button" :class="{ on: subTab === 'sets' }" @click="subTab = 'sets'">
        5 Exam Sets (35 Qs)
      </button>
      <button type="button" :class="{ on: subTab === 'logs' }" @click="subTab = 'logs'">
        Audit Logs
      </button>
    </div>

    <div v-if="errorMsg" class="err-box">{{ errorMsg }}</div>

    <!-- Students & Results -->
    <section v-if="subTab === 'students'" class="card">
      <header class="card-head">
        <h2>Assigned Students &amp; Evaluation Status</h2>
        <button type="button" class="sm-btn" @click="loadOverview">Refresh</button>
      </header>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Set</th>
              <th>Status</th>
              <th>Score (/100)</th>
              <th>Sections (30/40/30)</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="st in overview?.students || []" :key="st.user_id">
              <td>
                <strong>{{ st.student_name }}</strong>
                <small>{{ st.house_name || st.student_email || '—' }}</small>
              </td>
              <td class="mono">Set {{ st.set_number }}</td>
              <td>
                <span class="badge" :class="st.attempt_status">{{ st.attempt_status }}</span>
              </td>
              <td class="mono">
                <strong v-if="st.total_score !== null">{{ st.total_score }} / 100</strong>
                <span v-else>—</span>
              </td>
              <td class="mono">
                <span v-if="st.section_breakdown">
                  {{ st.section_breakdown.map((b) => b.score).join(' / ') }}
                </span>
                <span v-else>—</span>
              </td>
              <td class="acts">
                <button
                  v-if="st.attempt_id"
                  type="button"
                  class="sm-btn"
                  @click="openReview(st)"
                >
                  Code
                </button>
                <button
                  v-if="st.attempt_id"
                  type="button"
                  class="sm-btn"
                  @click="handleResetAttempt(st)"
                >
                  Reset Attempt
                </button>
                <button
                  type="button"
                  class="sm-btn danger"
                  @click="handleResetAssignment(st)"
                >
                  Reset Set
                </button>
              </td>
            </tr>
            <tr v-if="!(overview?.students || []).length">
              <td colspan="6" class="empty">No students assigned yet.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- All 5 Exam Sets -->
    <section v-else-if="subTab === 'sets'" class="sets-grid">
      <article v-for="s in overview?.sets || []" :key="s.set_number" class="card">
        <header class="card-head">
          <div>
            <span class="mono kicker">SET {{ s.set_number }} · {{ s.assigned_count }} assigned</span>
            <h2>{{ s.title }}</h2>
            <small>{{ s.source_label }} · {{ s.total_marks }} Marks</small>
          </div>
        </header>
        <div class="q-list">
          <div v-for="q in s.questions" :key="q.slug" class="q-row">
            <span class="mono">S{{ q.section }}Q{{ q.question_number }}</span>
            <div>
              <strong>{{ q.title }}</strong>
              <small>{{ q.question_type }} · {{ q.sample_count }} sample / {{ q.hidden_count }} hidden</small>
            </div>
            <span class="mono marks">{{ q.marks }}m</span>
          </div>
        </div>
      </article>
    </section>

    <!-- Audit Logs -->
    <section v-else class="card">
      <h2>OPPE Admin Audit Logs</h2>
      <ul v-if="overview?.audit_logs?.length" class="logs">
        <li v-for="l in overview.audit_logs" :key="l.id">
          <span class="mono">{{ formatIstDateTime(l.at) }}</span> — <strong>{{ l.actor }}</strong>:
          {{ l.action }}
        </li>
      </ul>
      <p v-else class="empty">No admin reset actions recorded yet.</p>
    </section>

    <!-- Submission Code Review Modal -->
    <div
      v-if="reviewData"
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      @click.self="reviewData = null"
    >
      <div class="modal-card">
        <header class="card-head">
          <div>
            <p class="mono kicker">SUBMISSION REVIEW · SET {{ reviewData.set_number }}</p>
            <h2>{{ reviewData.student_name }}</h2>
            <small v-if="reviewData.house_name">{{ reviewData.house_name }} House</small>
          </div>
          <button type="button" class="sm-btn" @click="reviewData = null">Close</button>
        </header>
        <div class="review-list">
          <article v-for="sub in reviewData.submissions" :key="sub.slug" class="review-item">
            <div class="rev-head">
              <strong>S{{ sub.section }}Q{{ sub.question_number }} · {{ sub.title }}</strong>
              <span class="mono">{{ sub.marks_awarded }} / {{ sub.max_marks }}m · {{ sub.status }}</span>
            </div>
            <small class="mono">
              Sample {{ sub.passed_sample_count }}/{{ sub.total_sample_count }} · Hidden
              {{ sub.passed_hidden_count }}/{{ sub.total_hidden_count }}
            </small>
            <pre class="mono code-view">{{ sub.source_code || '# No code saved' }}</pre>
          </article>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { formatIstDateTime } from '../../lib/ist.js';
import { toast } from '../../lib/store.js';
import {
  adminResetAssignment,
  adminResetAttempt,
  fetchAdminExamOverview,
  fetchAdminStudentSubmissions,
} from '../../services/examResultService.js';

const subTab = ref('students');
const overview = ref(null);
const errorMsg = ref('');
const reviewData = ref(null);

async function loadOverview() {
  errorMsg.value = '';
  try {
    overview.value = await fetchAdminExamOverview();
  } catch (e) {
    errorMsg.value = e.message || 'Unable to load OPPE admin overview.';
  }
}

async function openReview(st) {
  try {
    reviewData.value = await fetchAdminStudentSubmissions(st.user_id);
  } catch (e) {
    toast(e.message || 'Failed to load submissions.');
  }
}

async function handleResetAttempt(st) {
  await adminResetAttempt(st.user_id);
  toast(`Reset attempt for ${st.student_name}`);
  await loadOverview();
}

async function handleResetAssignment(st) {
  await adminResetAssignment(st.user_id, null);
  toast(`Reset set assignment for ${st.student_name}`);
  await loadOverview();
}

onMounted(loadOverview);
</script>

<style scoped>
.oppe-adm {
  display: grid;
  gap: 16px;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.kpi {
  padding: 14px 16px;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: var(--card);
}
.kpi small {
  display: block;
  font-size: 12px;
  color: var(--ink-2);
}
.kpi strong {
  font-size: 24px;
}
.subtabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.subtabs button {
  padding: 7px 14px;
  border-radius: 99px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  font-size: 13px;
  font-weight: 650;
}
.subtabs button.on {
  background: var(--ink);
  color: var(--paper);
  border-color: var(--ink);
}
.card {
  padding: 18px;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 12px;
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 12px;
}
.card-head h2 {
  margin: 0;
  font-size: 18px;
}
.kicker {
  margin: 0 0 2px;
  font-size: 11px;
  font-weight: 700;
  color: var(--mari-ink);
}
.table-wrap {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}
th,
td {
  padding: 10px 10px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: middle;
}
td small {
  display: block;
  color: var(--ink-2);
  font-size: 11.5px;
}
.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 99px;
  font-size: 11.5px;
  font-weight: 700;
  background: var(--sunk);
}
.badge.submitted,
.badge.auto_submitted {
  background: color-mix(in srgb, var(--ide-ok) 15%, transparent);
  color: var(--ide-ok);
}
.badge.in_progress {
  background: var(--mari-soft);
  color: var(--mari-ink);
}
.acts {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.sm-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--paper);
  font-size: 12px;
  font-weight: 650;
}
.sm-btn.danger {
  color: var(--verm);
}
.sets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 14px;
}
.q-list {
  display: grid;
  gap: 6px;
}
.q-row {
  display: grid;
  grid-template-columns: 48px 1fr auto;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--paper);
  border: 1px solid var(--line);
  font-size: 13px;
}
.q-row small {
  display: block;
  font-size: 11.5px;
  color: var(--ink-2);
}
.marks {
  font-weight: 700;
  color: var(--mari-ink);
}
.logs {
  margin: 0;
  padding-left: 18px;
  display: grid;
  gap: 6px;
  font-size: 13px;
}
.empty {
  text-align: center;
  color: var(--ink-2);
  padding: 20px;
}
.err-box {
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--verm-soft);
  color: var(--verm);
  font-weight: 600;
  font-size: 13px;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: grid;
  place-items: center;
  padding: 16px;
  background: color-mix(in srgb, var(--sunk) 82%, transparent);
}
.modal-card {
  width: min(820px, 100%);
  max-height: 86vh;
  overflow-y: auto;
  padding: 22px;
  border-radius: 16px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  display: grid;
  gap: 14px;
}
.review-list {
  display: grid;
  gap: 12px;
}
.review-item {
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--paper);
  display: grid;
  gap: 6px;
}
.rev-head {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.code-view {
  margin: 0;
  padding: 10px;
  border-radius: 8px;
  background: var(--sunk);
  font-size: 12px;
  overflow-x: auto;
  white-space: pre-wrap;
}
@media (max-width: 900px) {
  .kpis {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 560px) {
  .kpis,
  .sets-grid {
    grid-template-columns: 1fr;
  }
}
</style>
