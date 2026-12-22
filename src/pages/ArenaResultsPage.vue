<template>
  <ArenaShell>
    <div class="results-page">
      <header class="page-head">
        <div>
          <p class="eyebrow">Sundarbans Code Arena · Official Scorecard</p>
          <h1>Python OPPE Results</h1>
        </div>
        <RouterLink to="/code-arena" class="btn-ghost">← Back to Exam Lobby</RouterLink>
      </header>

      <div v-if="loading" class="card empty">Loading official examination results…</div>

      <template v-else>
        <section v-if="result" class="card scorecard">
          <div class="score-top">
            <div>
              <span class="mono status-badge" :class="result.auto_submitted ? 'auto' : 'ok'">
                {{ result.auto_submitted ? 'AUTO-SUBMITTED (TIME UP)' : 'FINAL SUBMISSION RECORDED' }}
              </span>
              <h2>{{ result.student_name }}</h2>
              <p class="sub">
                <strong v-if="result.house_name">{{ result.house_name }} House · </strong>
                {{ result.set_title }} (Set {{ result.set_number }}) · Submitted
                {{ formatIstDateTime(result.submitted_at) }} IST
              </p>
            </div>
            <div class="score-hero">
              <strong class="mono">{{ result.total_score }}</strong>
              <span class="mono">/ {{ result.max_score }}</span>
              <small>{{ result.percentage }}% Score</small>
            </div>
          </div>

          <div class="kpi-row">
            <div class="kpi">
              <small>Attempted</small>
              <b class="mono">{{ result.questions_attempted }} / 7</b>
            </div>
            <div class="kpi">
              <small>Fully Passed</small>
              <b class="mono ok-text">{{ result.questions_passed }}</b>
            </div>
            <div class="kpi">
              <small>Failed / Partial</small>
              <b class="mono err-text">{{ result.questions_failed }}</b>
            </div>
            <div class="kpi">
              <small>Assigned Set</small>
              <b class="mono">Set {{ result.set_number }}</b>
            </div>
          </div>

          <div class="section-grid">
            <div v-for="sec in result.section_breakdown" :key="sec.section" class="sec-card">
              <span class="mono sec-label">{{ sec.title }}</span>
              <strong class="mono">{{ sec.score }} / {{ sec.max_score }}</strong>
              <small>{{ sec.passed }} / {{ sec.question_count }} passed · {{ sec.label }}</small>
              <div class="bar">
                <i :style="{ width: `${Math.min(100, (sec.score / sec.max_score) * 100)}%` }" />
              </div>
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Section / Q#</th>
                  <th>Problem</th>
                  <th>Type</th>
                  <th>Sample Tests</th>
                  <th>Hidden Tests</th>
                  <th>Status</th>
                  <th>Marks</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="q in result.question_breakdown" :key="q.slug">
                  <td class="mono">S{{ q.section }} · Q{{ q.question_number }}</td>
                  <td>
                    <strong>{{ q.title }}</strong>
                  </td>
                  <td>{{ formatQuestionTypeLabel(q.question_type) }}</td>
                  <td class="mono">{{ q.passed_sample_count }} / {{ q.total_sample_count }}</td>
                  <td class="mono">{{ q.passed_hidden_count }} / {{ q.total_hidden_count }}</td>
                  <td>
                    <span class="st-pill" :class="statusClass(q.status)">{{ q.status }}</span>
                  </td>
                  <td class="mono">
                    <strong>{{ q.marks_awarded }}</strong> / {{ q.max_marks }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-else class="card empty">
          <h2>No final result yet</h2>
          <p v-if="!signedIn">Enter your name and house in the Exam Lobby to start your OPPE examination.</p>
          <p v-else>Complete and submit your assigned OPPE examination to view your marks out of 100.</p>
          <RouterLink to="/code-arena" class="btn-primary">Go to Exam Lobby →</RouterLink>
        </section>

        <section class="card">
          <header class="board-head">
            <div>
              <h2>OPPE Standings (Out of {{ OPPE_TOTAL_MARKS }} Marks)</h2>
              <p>Ranked by total score (/100), then earliest submission time.</p>
            </div>
          </header>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Student</th>
                  <th>House</th>
                  <th>Set</th>
                  <th>Passed</th>
                  <th>Score</th>
                  <th>Submitted (IST)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in leaderboard" :key="row.user_id">
                  <td class="mono">#{{ row.rank }}</td>
                  <td><strong>{{ row.student_name }}</strong></td>
                  <td>{{ row.house_name || '—' }}</td>
                  <td class="mono">Set {{ row.set_number }}</td>
                  <td class="mono">{{ row.questions_passed }} / 7</td>
                  <td class="mono"><strong>{{ row.total_score }}</strong> / {{ row.max_score }}</td>
                  <td class="mono">{{ formatIstDateTime(row.submitted_at) }}</td>
                </tr>
                <tr v-if="!leaderboard.length">
                  <td colspan="7" class="empty-cell">No submitted examinations yet.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </div>
  </ArenaShell>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import ArenaShell from '../components/arena/ArenaShell.vue';
import { formatIstDateTime } from '../lib/ist.js';
import { OPPE_TOTAL_MARKS } from '../data/oppeMarking.js';
import { getAuthenticatedOppeUser } from '../services/oppeApiClient.js';
import { fetchExamState } from '../services/examAssignmentService.js';
import { formatQuestionTypeLabel } from '../services/examQuestionService.js';
import { fetchOppeLeaderboard } from '../services/examResultService.js';

const loading = ref(true);
const signedIn = ref(false);
const result = ref(null);
const leaderboard = ref([]);

function statusClass(status) {
  if (status === 'passed') return 'ok';
  if (status === 'partial') return 'warn';
  if (status === 'not_attempted') return 'muted';
  return 'bad';
}

onMounted(async () => {
  try {
    leaderboard.value = await fetchOppeLeaderboard().catch(() => []);
    const user = await getAuthenticatedOppeUser();
    signedIn.value = Boolean(user);
    if (user) {
      const st = await fetchExamState(user, { autoAssign: false });
      result.value = st?.result || null;
    }
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.results-page {
  display: grid;
  gap: 20px;
}
.page-head {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 12px;
  flex-wrap: wrap;
}
.eyebrow {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--mari-ink);
}
h1 {
  margin: 0;
  font-size: clamp(26px, 3.2vw, 36px);
  letter-spacing: -0.03em;
}
h2 {
  margin: 0;
  font-size: 22px;
  letter-spacing: -0.02em;
}
.card {
  padding: 22px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 18px;
}
.score-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}
.status-badge {
  display: inline-block;
  margin-bottom: 8px;
  padding: 3px 9px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 700;
}
.status-badge.ok {
  background: color-mix(in srgb, var(--ide-ok) 15%, transparent);
  color: var(--ide-ok);
}
.status-badge.auto {
  background: var(--mari-soft);
  color: var(--mari-ink);
}
.sub {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: var(--ink-2);
}
.score-hero {
  padding: 14px 20px;
  border-radius: 14px;
  border: 1.5px solid var(--mari);
  background: var(--mari-soft);
  text-align: center;
}
.score-hero strong {
  font-size: 36px;
  color: var(--mari-ink);
}
.score-hero span {
  font-size: 18px;
  color: var(--ink-2);
  margin-left: 4px;
}
.score-hero small {
  display: block;
  font-size: 12px;
  font-weight: 700;
  color: var(--mari-ink);
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}
.kpi {
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--paper);
  border: 1px solid var(--line);
}
.kpi small {
  display: block;
  font-size: 12px;
  color: var(--ink-2);
}
.kpi b {
  font-size: 20px;
}
.ok-text {
  color: var(--ide-ok);
}
.err-text {
  color: var(--verm);
}
.section-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.sec-card {
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--paper);
  display: grid;
  gap: 5px;
}
.sec-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--mari-ink);
  text-transform: uppercase;
}
.sec-card strong {
  font-size: 22px;
}
.sec-card small {
  font-size: 12px;
  color: var(--ink-2);
}
.bar {
  height: 7px;
  border-radius: 99px;
  background: var(--sunk);
  overflow: hidden;
  margin-top: 4px;
}
.bar i {
  display: block;
  height: 100%;
  background: var(--mari);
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
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  text-align: left;
}
th {
  font-size: 12px;
  color: var(--ink-2);
}
.st-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 99px;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: capitalize;
}
.st-pill.ok {
  background: color-mix(in srgb, var(--ide-ok) 14%, transparent);
  color: var(--ide-ok);
}
.st-pill.warn {
  background: var(--mari-soft);
  color: var(--mari-ink);
}
.st-pill.bad {
  background: var(--verm-soft);
  color: var(--verm);
}
.st-pill.muted {
  background: var(--sunk);
  color: var(--ink-2);
}
.empty {
  text-align: center;
  justify-items: center;
  padding: 36px 20px;
}
.empty p {
  margin: 0;
  color: var(--ink-2);
}
.empty-cell {
  text-align: center;
  color: var(--ink-2);
  padding: 20px;
}
.board-head p {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--ink-2);
}
.btn-primary {
  display: inline-flex;
  align-items: center;
  height: 40px;
  padding: 0 18px;
  border-radius: 10px;
  background: var(--mari);
  color: var(--on-mari);
  font-weight: 700;
  text-decoration: none;
}
.btn-ghost {
  display: inline-flex;
  align-items: center;
  height: 38px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  text-decoration: none;
  font-size: 13.5px;
  font-weight: 650;
}
@media (max-width: 900px) {
  .kpi-row,
  .section-grid {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 560px) {
  .kpi-row,
  .section-grid {
    grid-template-columns: 1fr;
  }
}
</style>
