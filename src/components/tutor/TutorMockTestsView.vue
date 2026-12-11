<template>
  <section class="view" aria-labelledby="mocks-h">
    <div class="view-in">
      <header class="view-head">
        <span class="kicker mono">Timed Assessment</span>
        <h1 id="mocks-h">Mock tests</h1>
        <p class="sub">
          Server-backed mock tests (`/pyq/mock/start`, `/pyq/mock/:id`, `/pyq/mock/submit`) under
          session {{ tutorState.sessionId.slice(0, 8) }}.
        </p>
      </header>

      <div v-if="mockError" class="err-box" role="alert">
        <p>{{ mockError }}</p>
        <button type="button" class="ghost-btn" @click="mockError = ''">Dismiss</button>
      </div>

      <!-- Setup Screen -->
      <form v-if="phase === 'config'" class="config-card" @submit.prevent="handleStartMock">
        <div v-if="tutorState.activeMockId" class="resume-bar">
          <div>
            <span class="badge mono">IN-PROGRESS MOCK</span>
            <p class="res-id mono">ID: {{ tutorState.activeMockId }}</p>
          </div>
          <button
            type="button"
            class="ghost-btn"
            :disabled="loadingMock"
            @click="resumeExistingMock"
          >
            {{ loadingMock ? 'Loading…' : 'Resume Mock' }}
          </button>
        </div>

        <div class="field">
          <label for="mock-course">Course</label>
          <select id="mock-course" v-model="selectedCode">
            <option v-for="c in courseOptions" :key="c.courseCode" :value="c.courseCode">
              {{ c.courseCode }} · {{ c.courseName }}
            </option>
          </select>
        </div>

        <div class="field">
          <label for="mock-paper">Paper</label>
          <select id="mock-paper" v-model="selectedPaper">
            <option value="AVAILABLE">Available questions</option>
            <option v-for="p in paperOptions" :key="p.id" :value="p.id">
              {{ p.title }}
            </option>
          </select>
        </div>

        <div class="field">
          <label for="mock-title">Title</label>
          <input id="mock-title" v-model="title" type="text" />
        </div>

        <div class="two-col">
          <div class="field">
            <label for="mock-duration">Duration (min)</label>
            <input id="mock-duration" v-model.number="duration" type="number" min="5" max="180" />
          </div>

          <div class="field">
            <label for="mock-questions">Questions</label>
            <input
              id="mock-questions"
              v-model.number="questionsCount"
              type="number"
              min="1"
              max="30"
            />
          </div>
        </div>

        <button type="submit" class="start-btn" :disabled="loadingMock || !selectedCode">
          {{ loadingMock ? 'Creating mock test…' : 'Start mock test' }}
        </button>
      </form>

      <!-- Live Mock Runner -->
      <div v-else-if="phase === 'active' && activeMock" class="exam-shell">
        <div class="exam-bar">
          <div class="exam-meta">
            <span class="badge mono">{{ activeMock.courseCode }}</span>
            <strong>{{ activeMock.title }}</strong>
            <span v-if="activeMock.totalMarks != null" class="pill mono">
              {{ activeMock.totalMarks }} marks
            </span>
          </div>
          <div class="exam-right">
            <span class="timer-pill mono" :class="{ urgent: remainingSec < 120 }">
              {{ formattedRemaining }}
            </span>
            <button
              type="button"
              class="start-btn"
              :disabled="submittingMock"
              @click="handleSubmitMock"
            >
              {{ submittingMock ? 'Submitting…' : 'Submit test' }}
            </button>
          </div>
        </div>

        <div class="exam-grid">
          <div v-if="activeEntry" class="q-pane">
            <div class="q-top">
              <span class="badge mono">Q{{ idx + 1 }} of {{ examEntries.length }}</span>
              <span class="pill mono">
                {{ activeEntry.question.questionType }}
                <template v-if="activeEntry.marksPossible">
                  · {{ activeEntry.marksPossible }}m</template
                >
              </span>
            </div>

            <p class="q-prompt">{{ activeEntry.question.questionText }}</p>

            <div v-if="activeEntry.question.options?.length" class="opt-list">
              <button
                v-for="opt in activeEntry.question.options"
                :key="opt.label"
                type="button"
                class="opt-btn"
                :class="{ selected: isOptSelected(activeEntry.question, opt.label) }"
                @click="pickOption(activeEntry.question, opt.label)"
              >
                <span class="opt-key mono">{{ opt.label }}</span>
                <span>{{ opt.text }}</span>
              </button>
            </div>

            <div v-else class="field">
              <label for="mock-ans">Your answer</label>
              <textarea
                id="mock-ans"
                v-model="examAnswers[activeEntry.question.id]"
                rows="3"
                placeholder="Type answer…"
              />
            </div>

            <div class="q-nav">
              <button type="button" class="ghost-btn" :disabled="idx === 0" @click="idx--">
                Previous
              </button>
              <button
                type="button"
                class="ghost-btn"
                :disabled="idx >= examEntries.length - 1"
                @click="idx++"
              >
                Next
              </button>
            </div>
          </div>

          <aside class="palette-pane" aria-label="Question palette">
            <p class="pal-h mono">Questions ({{ answeredCount }}/{{ examEntries.length }})</p>
            <div class="pal-grid">
              <button
                v-for="(entry, qIdx) in examEntries"
                :key="entry.question.id"
                type="button"
                class="pal-btn mono"
                :class="{ current: qIdx === idx, answered: isEntryAnswered(entry) }"
                @click="idx = qIdx"
              >
                {{ qIdx + 1 }}
              </button>
            </div>
          </aside>
        </div>
      </div>

      <!-- Backend Submitted Report -->
      <div v-else-if="submittedMock" class="report-shell">
        <div class="report-card">
          <span class="badge mono">{{ submittedMock.status || 'SUBMITTED' }}</span>
          <h2>{{ submittedMock.title }}</h2>
          <div class="rep-kpis">
            <div>
              <span class="k-lbl">Score</span>
              <strong class="mono">
                {{ submittedMock.score ?? 0 }} / {{ submittedMock.totalMarks ?? '—' }}
              </strong>
            </div>
            <div>
              <span class="k-lbl">Course</span>
              <strong class="mono">{{ submittedMock.courseCode }}</strong>
            </div>
            <div>
              <span class="k-lbl">Submitted</span>
              <strong class="mono">{{ formatTime(submittedMock.submittedAt) }}</strong>
            </div>
          </div>

          <div class="rep-acts">
            <button type="button" class="start-btn" @click="resetToConfig">
              Create another mock
            </button>
            <button type="button" class="ghost-btn" @click="setSection('analytics')">
              View Analytics
            </button>
          </div>
        </div>

        <ul class="rev-list">
          <li
            v-for="(entry, rIdx) in submittedMock.questions || []"
            :key="entry.id || rIdx"
            class="rev-item"
          >
            <div class="rev-head">
              <span class="mono">Q{{ rIdx + 1 }} · {{ entry.question?.questionType }}</span>
              <span class="pill mono">
                Selected: {{ entry.selectedAnswer ?? '—' }} · Official:
                {{ entry.question?.officialAnswer ?? 'N/A' }}
              </span>
            </div>
            <p class="rev-prompt">{{ entry.question?.questionText }}</p>
            <p v-if="entry.question?.aiExplanation" class="rev-exp">
              {{ entry.question.aiExplanation }}
            </p>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import {
  fetchMockTestDetail,
  fetchPyqDocuments,
  startMockTest,
  submitMockTest,
} from '../../lib/tutorApi.js';
import { loadCatalog, setSection, tutorState } from '../../lib/tutorStore.js';

const selectedCode = ref(tutorState.selectedCourseCode || 'BSCCS2003');
const selectedPaper = ref('AVAILABLE');
const title = ref(`${selectedCode.value} Practice Mock`);
const duration = ref(30);
const questionsCount = ref(5);
const paperOptions = ref([]);

const phase = ref('config');
const loadingMock = ref(false);
const submittingMock = ref(false);
const mockError = ref('');

const activeMock = ref(null);
const submittedMock = ref(null);
const idx = ref(0);
const examAnswers = reactive({});
const remainingSec = ref(0);
let timerHandle = null;

const courseOptions = computed(() =>
  tutorState.courses.length
    ? tutorState.courses
    : [{ courseCode: 'BSCCS2003', courseName: 'Programming Modern Applications' }]
);

const examEntries = computed(() => activeMock.value?.questions || []);
const activeEntry = computed(() => examEntries.value[idx.value] || null);

const formattedRemaining = computed(() => {
  const m = Math.floor(remainingSec.value / 60);
  const s = remainingSec.value % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
});

function isEntryAnswered(entry) {
  const val = examAnswers[entry.question.id];
  if (Array.isArray(val)) return val.length > 0;
  return String(val || '').trim().length > 0;
}

const answeredCount = computed(() => examEntries.value.filter(isEntryAnswered).length);

watch(
  selectedCode,
  (code) => {
    selectedPaper.value = 'AVAILABLE';
    title.value = `${code} Practice Mock`;
    if (!code) return;
    fetchPyqDocuments({ courseCode: code })
      .then((res) => (paperOptions.value = Array.isArray(res) ? res : []))
      .catch(() => (paperOptions.value = []));
  },
  { immediate: true }
);

function clearTimer() {
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
}

onUnmounted(clearTimer);

function beginCountdown(minutes) {
  remainingSec.value = Math.max(1, Number(minutes) || 30) * 60;
  clearTimer();
  timerHandle = setInterval(() => {
    if (remainingSec.value <= 1) {
      handleSubmitMock();
    } else {
      remainingSec.value -= 1;
    }
  }, 1000);
}

async function handleStartMock() {
  loadingMock.value = true;
  mockError.value = '';
  for (const k of Object.keys(examAnswers)) delete examAnswers[k];
  try {
    const data = await startMockTest({
      sessionId: tutorState.sessionId,
      courseCode: selectedCode.value,
      documentId: selectedPaper.value,
      title: title.value,
      durationMinutes: duration.value,
      questionCount: questionsCount.value,
    });
    activeMock.value = data;
    tutorState.activeMockId = data?.id || null;
    idx.value = 0;
    phase.value = 'active';
    beginCountdown(data?.durationMinutes ?? duration.value);
  } catch (err) {
    mockError.value = err?.message || 'Unable to start mock test.';
  } finally {
    loadingMock.value = false;
  }
}

async function resumeExistingMock() {
  if (!tutorState.activeMockId) return;
  loadingMock.value = true;
  mockError.value = '';
  try {
    const data = await fetchMockTestDetail({
      id: tutorState.activeMockId,
      sessionId: tutorState.sessionId,
    });
    if (data?.status === 'SUBMITTED') {
      submittedMock.value = data;
      tutorState.activeMockId = null;
      phase.value = 'results';
      return;
    }
    activeMock.value = data;
    idx.value = 0;
    phase.value = 'active';
    beginCountdown(data?.durationMinutes ?? 30);
  } catch (err) {
    mockError.value = err?.message || 'Could not resume saved mock test.';
    tutorState.activeMockId = null;
  } finally {
    loadingMock.value = false;
  }
}

function isOptSelected(q, lbl) {
  const val = examAnswers[q.id];
  return Array.isArray(val) ? val.includes(lbl) : val === lbl;
}

function pickOption(q, lbl) {
  if (q.questionType === 'MSQ') {
    const cur = Array.isArray(examAnswers[q.id]) ? [...examAnswers[q.id]] : [];
    const pos = cur.indexOf(lbl);
    if (pos === -1) cur.push(lbl);
    else cur.splice(pos, 1);
    examAnswers[q.id] = cur;
  } else {
    examAnswers[q.id] = lbl;
  }
}

async function handleSubmitMock() {
  if (!activeMock.value || submittingMock.value) return;
  clearTimer();
  submittingMock.value = true;
  mockError.value = '';
  try {
    const formattedAnswers = examEntries.value.map((entry) => {
      const raw = examAnswers[entry.question.id];
      const answer = Array.isArray(raw) ? raw.join(',') : String(raw || '').trim();
      return {
        questionId: entry.question.id,
        answer,
      };
    });
    const res = await submitMockTest({
      mockTestId: activeMock.value.id,
      sessionId: tutorState.sessionId,
      answers: formattedAnswers,
    });
    submittedMock.value = res?.mock || res;
    tutorState.activeMockId = null;
    phase.value = 'results';
  } catch (err) {
    mockError.value = err?.message || 'Mock submission failed.';
  } finally {
    submittingMock.value = false;
  }
}

function resetToConfig() {
  clearTimer();
  submittedMock.value = null;
  activeMock.value = null;
  phase.value = 'config';
}

function formatTime(iso) {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? 'Just now'
    : d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

onMounted(async () => {
  await loadCatalog();
  if (
    tutorState.courses.length &&
    !tutorState.courses.some((c) => c.courseCode === selectedCode.value)
  ) {
    selectedCode.value = tutorState.courses[0].courseCode;
  }
});
</script>

<style scoped>
.view {
  flex: 1 1 auto;
  min-height: 0;
  /* Safari counts a long <option> as page width; this view only scrolls down. */
  overflow: hidden auto;
  padding: clamp(20px, 3vw, 36px);
}

.view-in {
  max-width: 960px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;
}

.view-head {
  display: grid;
  gap: 6px;
}

.kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mari-ink);
}

.view-head h1 {
  margin: 0;
  font-size: clamp(26px, 3.2vw, 34px);
  font-weight: 750;
  color: var(--ink);
}

.sub {
  margin: 0;
  font-size: 14px;
  color: var(--ink-2);
}

.config-card {
  max-width: 680px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  padding: 20px;
  border-radius: var(--r);
  border: 1px solid var(--line-strong);
  background: var(--card);
}

.resume-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
}

.res-id {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--ink-2);
}

.field {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 5px;
}

.field label {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
}

.field select,
.field input,
.field textarea {
  width: 100%;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--ink);
  font: inherit;
  font-size: 13.5px;
}

.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.start-btn {
  padding: 9px 16px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  background: var(--mari);
  color: var(--on-mari);
  font-size: 13.5px;
  font-weight: 700;
}

.start-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ghost-btn {
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
}

.ghost-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.badge,
.pill {
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  font-size: 10.5px;
  font-weight: 700;
}

.pill {
  background: var(--sunk);
  border: 1px solid var(--line);
  color: var(--ink-2);
}

.exam-shell,
.report-shell {
  display: grid;
  gap: 16px;
}

.exam-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-radius: var(--r);
  border: 1px solid var(--line-strong);
  background: var(--card);
}

.exam-meta,
.exam-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.timer-pill {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  font-size: 13px;
  font-weight: 750;
}

.timer-pill.urgent {
  border-color: var(--verm);
  background: var(--verm-soft);
  color: var(--verm);
}

.exam-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 230px;
  gap: 16px;
  align-items: start;
}

.q-pane,
.palette-pane,
.report-card {
  padding: 18px;
  border-radius: var(--r);
  border: 1px solid var(--line-strong);
  background: var(--card);
  display: grid;
  gap: 14px;
}

.q-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.q-prompt {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.55;
  white-space: pre-wrap;
}

.opt-list {
  display: grid;
  gap: 8px;
}

.opt-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--ink);
  text-align: left;
  font-size: 13.5px;
}

.opt-btn.selected {
  border-color: var(--mari-ink);
  background: var(--mari-soft);
}

.opt-key {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--card);
  border: 1px solid var(--line);
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}

.q-nav {
  display: flex;
  justify-content: space-between;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.pal-h {
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-2);
}

.pal-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}

.pal-btn {
  height: 32px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--ink);
  font-size: 12px;
  font-weight: 700;
}

.pal-btn.answered {
  background: var(--mari-soft);
  border-color: var(--mari-ink);
}

.pal-btn.current {
  box-shadow: 0 0 0 2px var(--mari);
}

.rep-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.rep-kpis > div {
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--sunk);
  display: grid;
  gap: 2px;
}

.k-lbl {
  font-size: 11.5px;
  color: var(--ink-3);
}

.rep-kpis strong {
  font-size: 19px;
}

.rep-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rev-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 10px;
}

.rev-item {
  padding: 14px 16px;
  border-radius: 11px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 6px;
}

.rev-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}

.rev-prompt {
  margin: 0;
  font-size: 13.5px;
  white-space: pre-wrap;
}

.rev-exp {
  margin: 0;
  font-size: 12.5px;
  color: var(--ink-2);
}

.err-box {
  padding: 12px 14px;
  border-radius: 9px;
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

@media (max-width: 860px) {
  .exam-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .two-col,
  .rep-kpis {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* A long unbroken token (an identifier, a formula) wraps instead of widening its card. */
.q-prompt,
.opt-btn,
.rev-prompt,
.rev-exp {
  overflow-wrap: anywhere;
}

@media (max-width: 900px) {
  /* Below 16px, iOS zooms the page when a field is focused. */
  .field select,
  .field input,
  .field textarea {
    font-size: 16px;
  }
}
</style>
