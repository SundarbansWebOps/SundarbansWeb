<template>
  <section class="view" aria-labelledby="practice-h">
    <div class="view-in">
      <header class="view-head">
        <span class="kicker mono">Question Practice</span>
        <h1 id="practice-h">Practice</h1>
        <p class="sub">
          Select PYQ practice sets and submit answers to the backend (`POST /pyq/practice`) under
          session {{ tutorState.sessionId.slice(0, 8) }}.
        </p>
      </header>

      <div class="practice-grid">
        <!-- Filter Card -->
        <form class="filter-card" @submit.prevent="startPractice">
          <div class="field">
            <label for="prac-course">Course</label>
            <select id="prac-course" v-model="selectedCode">
              <option v-for="c in courseOptions" :key="c.courseCode" :value="c.courseCode">
                {{ c.courseCode }} · {{ c.courseName }}
              </option>
            </select>
          </div>

          <div class="field">
            <label for="prac-paper">Paper</label>
            <select id="prac-paper" v-model="selectedPaper">
              <option value="ALL">All papers</option>
              <option v-for="p in paperOptions" :key="p.id" :value="p.id">
                {{ p.title }}
              </option>
            </select>
          </div>

          <div class="field">
            <label for="prac-topic">Topic</label>
            <select id="prac-topic" v-model="topic">
              <option value="">All topics</option>
              <option v-for="t in topics" :key="t.topic" :value="t.topic">
                {{ t.topic }} ({{ t.questionCount }})
              </option>
            </select>
          </div>

          <div class="field">
            <label for="prac-type">Question type</label>
            <select id="prac-type" v-model="qType">
              <option value="ALL">All types</option>
              <option value="MCQ">MCQ</option>
              <option value="MSQ">MSQ</option>
              <option value="NAT">NAT</option>
              <option value="SUBJECTIVE">SUBJECTIVE</option>
              <option value="UNKNOWN">UNKNOWN</option>
            </select>
          </div>

          <div class="field">
            <label for="prac-diff">Difficulty</label>
            <select id="prac-diff" v-model="difficulty">
              <option value="ALL">All difficulties</option>
              <option value="EASY">EASY</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HARD">HARD</option>
            </select>
          </div>

          <div class="field">
            <label for="prac-count">Number of questions</label>
            <input
              id="prac-count"
              v-model.number="questionCount"
              type="number"
              min="1"
              max="20"
              class="count-input"
            />
          </div>

          <button type="submit" class="start-btn" :disabled="loadingSet || !selectedCode">
            <LineIcon name="play" />
            <span>{{ loadingSet ? 'Selecting set…' : 'Start practice' }}</span>
          </button>
        </form>

        <!-- Practice Runner -->
        <div class="workspace-pane" :class="{ active: started || setError }">
          <div v-if="setError" class="err-box" role="alert">
            <p>{{ setError }}</p>
            <button type="button" class="ghost-btn" @click="startPractice">Retry</button>
          </div>

          <div v-else-if="loadingSet" class="idle-msg">
            Selecting questions from `/pyq/practice`…
          </div>

          <div v-else-if="!started" class="idle-card">
            <span class="badge mono">SESSION · {{ tutorState.sessionId.slice(0, 8) }}</span>
            <h2>Select a course &amp; filters</h2>
            <p class="idle-msg">
              Questions are fetched live from the backend PYQ bank and tracked directly under your
              session analytics.
            </p>
          </div>

          <div v-else-if="!questions.length" class="idle-card">
            <h2>No questions matched</h2>
            <p class="idle-msg">Try widening your paper, topic, or question type filters.</p>
          </div>

          <div v-else-if="currentQ" class="runner">
            <header class="run-head">
              <div class="run-meta">
                <span class="badge mono">Q{{ idx + 1 }} / {{ questions.length }}</span>
                <span class="pill mono">{{ currentQ.questionType }}</span>
                <span v-if="currentQ.marks != null" class="pill mono"
                  >{{ currentQ.marks }} marks</span
                >
              </div>
              <span v-if="currentQ.topic" class="pill mono">{{ currentQ.topic }}</span>
            </header>

            <p class="q-prompt">{{ currentQ.questionText }}</p>

            <!-- MCQ / MSQ options if returned by backend -->
            <div v-if="currentQ.options?.length" class="opt-list">
              <button
                v-for="opt in currentQ.options"
                :key="opt.label"
                type="button"
                class="opt-btn"
                :class="{ selected: isOptSelected(opt.label) }"
                :disabled="submitting"
                @click="pickOption(opt.label)"
              >
                <span class="opt-key mono">{{ opt.label }}</span>
                <span>{{ opt.text }}</span>
              </button>
            </div>

            <!-- Text/Numeric Input for NAT / SUBJECTIVE / optionless items -->
            <div v-else class="field">
              <label for="prac-ans">Your answer</label>
              <textarea
                id="prac-ans"
                v-model="answers[currentQ.id]"
                rows="3"
                placeholder="Type your answer (e.g. A, numeric value, or explanation)…"
              />
            </div>

            <div v-if="submitError" class="err-box" role="alert">{{ submitError }}</div>

            <!-- Real Backend Evaluation Response -->
            <div v-if="currentResult" class="fb-card" role="status">
              <div class="fb-head">
                <span class="badge mono">{{ currentResult.evaluation || 'EVALUATED' }}</span>
                <strong v-if="currentResult.correctness !== null" class="mono">
                  {{ currentResult.correctness ? 'CORRECT' : 'INCORRECT' }}
                </strong>
                <span v-else class="mono"
                  >Official Answer:
                  {{ currentResult.question?.officialAnswer ?? 'See notes' }}</span
                >
              </div>
              <p class="fb-body">
                {{ currentResult.explanation?.explanation || 'Submission recorded.' }}
              </p>
              <p v-if="currentResult.explanation?.suggestedAnswer" class="fb-body">
                <strong>AI Suggested:</strong> {{ currentResult.explanation.suggestedAnswer }}
              </p>
            </div>

            <footer class="run-foot">
              <button
                type="button"
                class="start-btn"
                :disabled="submitting || !hasAnswer"
                @click="submitAnswer"
              >
                {{ submitting ? 'Submitting…' : 'Submit answer' }}
              </button>

              <div class="nav-acts">
                <button type="button" class="ghost-btn" @click="askInChat">Ask in Chat</button>
                <button type="button" class="ghost-btn" :disabled="idx === 0" @click="idx--">
                  Prev
                </button>
                <button
                  type="button"
                  class="ghost-btn"
                  :disabled="idx >= questions.length - 1"
                  @click="idx++"
                >
                  Next
                </button>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import {
  fetchPyqDocuments,
  fetchPyqTopics,
  selectPracticeSet,
  submitPracticeAnswer,
} from '../../lib/tutorApi.js';
import { loadCatalog, selectCourse, tutorState } from '../../lib/tutorStore.js';

const selectedCode = ref(tutorState.selectedCourseCode || 'BSCCS2003');
const selectedPaper = ref('ALL');
const topic = ref('');
const qType = ref('ALL');
const difficulty = ref('ALL');
const questionCount = ref(5);

const paperOptions = ref([]);
const topics = ref([]);

const started = ref(false);
const loadingSet = ref(false);
const setError = ref('');
const questions = ref([]);
const idx = ref(0);

const answers = reactive({});
const results = reactive({});
const submitting = ref(false);
const submitError = ref('');

const courseOptions = computed(() =>
  tutorState.courses.length
    ? tutorState.courses
    : [{ courseCode: 'BSCCS2003', courseName: 'Programming Modern Applications' }]
);

const currentQ = computed(() => questions.value[idx.value] || null);
const currentResult = computed(() => (currentQ.value ? results[currentQ.value.id] || null : null));

const hasAnswer = computed(() => {
  const q = currentQ.value;
  if (!q) return false;
  const val = answers[q.id];
  if (Array.isArray(val)) return val.length > 0;
  return String(val || '').trim().length > 0;
});

watch(
  selectedCode,
  async (code) => {
    selectedPaper.value = 'ALL';
    if (!code) return;
    fetchPyqDocuments({ courseCode: code })
      .then((res) => (paperOptions.value = Array.isArray(res) ? res : []))
      .catch(() => (paperOptions.value = []));
  },
  { immediate: true }
);

function isOptSelected(lbl) {
  const q = currentQ.value;
  if (!q) return false;
  const val = answers[q.id];
  return Array.isArray(val) ? val.includes(lbl) : val === lbl;
}

function pickOption(lbl) {
  const q = currentQ.value;
  if (!q) return;
  if (q.questionType === 'MSQ') {
    const cur = Array.isArray(answers[q.id]) ? [...answers[q.id]] : [];
    const pos = cur.indexOf(lbl);
    if (pos === -1) cur.push(lbl);
    else cur.splice(pos, 1);
    answers[q.id] = cur;
  } else {
    answers[q.id] = lbl;
  }
}

async function startPractice() {
  loadingSet.value = true;
  setError.value = '';
  submitError.value = '';
  try {
    const data = await selectPracticeSet({
      sessionId: tutorState.sessionId,
      courseCode: selectedCode.value,
      documentId: selectedPaper.value,
      topic: topic.value,
      difficulty: difficulty.value,
      questionType: qType.value,
      limit: questionCount.value,
    });
    questions.value = Array.isArray(data?.questions) ? data.questions : [];
    idx.value = 0;
    started.value = true;
  } catch (err) {
    setError.value = err?.message || 'Unable to select practice questions.';
  } finally {
    loadingSet.value = false;
  }
}

async function submitAnswer() {
  const q = currentQ.value;
  if (!q || !hasAnswer.value) return;
  submitting.value = true;
  submitError.value = '';
  const rawVal = answers[q.id];
  const answer = Array.isArray(rawVal) ? rawVal.join(',') : String(rawVal).trim();
  try {
    results[q.id] = await submitPracticeAnswer({
      sessionId: tutorState.sessionId,
      questionId: q.id,
      answer,
    });
  } catch (err) {
    submitError.value = err?.message || 'Failed to submit answer.';
  } finally {
    submitting.value = false;
  }
}

async function askInChat() {
  const q = currentQ.value;
  if (!q) return;
  await selectCourse(selectedCode.value, { openInChat: true });
  tutorState.selectedMode = 'PYQ';
  tutorState.composerDraft = `Explain step by step how to solve this ${selectedCode.value} question:\n${q.questionText}`;
}

onMounted(async () => {
  await loadCatalog();
  if (
    tutorState.courses.length &&
    !tutorState.courses.some((c) => c.courseCode === selectedCode.value)
  ) {
    selectedCode.value = tutorState.courses[0].courseCode;
  }
  fetchPyqTopics()
    .then((res) => (topics.value = Array.isArray(res) ? res : []))
    .catch(() => {});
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
  max-width: 1120px;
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

.practice-grid {
  display: grid;
  grid-template-columns: 310px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.filter-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  padding: 18px;
  border-radius: var(--r);
  border: 1px solid var(--line-strong);
  background: var(--card);
}

.field {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 5px;
}

.field label {
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-2);
}

.field select,
.field input,
.field textarea {
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--ink);
  font: inherit;
  font-size: 13px;
}

.count-input {
  width: 90px;
}

.start-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 9px 14px;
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

.start-btn :deep(.ic) {
  width: 14px;
  height: 14px;
}

.workspace-pane {
  min-height: 360px;
  padding: 24px;
  border-radius: var(--r);
  border: 1px dashed var(--line-strong);
  background: var(--sunk);
  display: grid;
  place-items: center;
}

.workspace-pane.active {
  border-style: solid;
  background: var(--card);
  place-items: stretch;
}

.idle-card {
  max-width: 500px;
  display: grid;
  gap: 10px;
}

.idle-card h2 {
  margin: 0;
  font-size: 19px;
}

.idle-msg {
  margin: 0;
  font-size: 14px;
  color: var(--ink-2);
}

.badge,
.pill {
  justify-self: start;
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

.runner {
  display: grid;
  gap: 14px;
  align-content: start;
}

.run-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}

.run-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.q-prompt {
  margin: 0;
  font-size: 15px;
  line-height: 1.55;
  white-space: pre-wrap;
  color: var(--ink);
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

.fb-card {
  padding: 13px 15px;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  display: grid;
  gap: 6px;
}

.fb-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.fb-body {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--ink);
}

.run-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.nav-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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

.err-box {
  padding: 12px;
  border-radius: 9px;
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

@media (max-width: 900px) {
  .practice-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* A long unbroken token (an identifier, a formula) wraps instead of widening its card. */
.q-prompt,
.opt-btn,
.fb-body {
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
