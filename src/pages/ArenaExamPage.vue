<template>
  <div class="exam-root">
    <!-- Loading / Gate states -->
    <div v-if="loading" class="gate">
      <div class="gate-card">
        <p class="mono kicker">SUNDARBANS CODE ARENA</p>
        <h1>Preparing OPPE Examination…</h1>
        <p>Restoring your assigned question set, saved code, and server timer.</p>
      </div>
    </div>

    <div v-else-if="needsDetails" class="gate">
      <form class="gate-card" @submit.prevent="submitParticipantAndStart">
        <p class="mono kicker">SUNDARBANS CODE ARENA · PYTHON OPPE</p>
        <h1>Enter Your Details to Start</h1>
        <p>Only your name and house are required to begin the 120-minute examination and record your final rank.</p>
        <label class="gate-field">
          <span>Student Name</span>
          <input
            v-model="entryName"
            type="text"
            required
            maxlength="80"
            placeholder="Enter your full name"
            autocomplete="name"
          />
        </label>
        <label class="gate-field">
          <span>House Name</span>
          <input
            v-model="entryHouse"
            type="text"
            list="exam-houses-list"
            required
            maxlength="60"
            placeholder="Select or type your house"
            autocomplete="off"
          />
          <datalist id="exam-houses-list">
            <option v-for="h in IITM_HOUSES" :key="h" :value="h" />
          </datalist>
        </label>
        <p v-if="entryError" class="gate-err">{{ entryError }}</p>
        <div class="gate-acts">
          <button type="submit" class="btn-primary" :disabled="startingExam">
            {{ startingExam ? 'Starting Exam…' : 'Submit & Start Exam →' }}
          </button>
          <RouterLink to="/code-arena" class="btn-ghost">Back to Exam Lobby</RouterLink>
        </div>
      </form>
    </div>

    <div v-else-if="gateError" class="gate">
      <div class="gate-card">
        <p class="mono kicker">EXAMINATION UNAVAILABLE</p>
        <h1>{{ gateTitle }}</h1>
        <p>{{ gateError }}</p>
        <div class="gate-acts">
          <RouterLink to="/code-arena" class="btn-ghost">Back to Exam Lobby</RouterLink>
        </div>
      </div>
    </div>

    <!-- Main Full-Screen Exam Simulator -->
    <template v-else-if="examSet && currentQuestion">
      <!-- Exam Top Header -->
      <header class="exam-header">
        <div class="hdr-left">
          <span class="brand-mark mono">SC</span>
          <div class="hdr-titles">
            <strong>Sundarbans Code Arena · Python OPPE Examination</strong>
            <small>{{ examSet.title }} · Set {{ examSet.set_number }} · {{ OPPE_TOTAL_MARKS }} Marks</small>
          </div>
        </div>

        <div class="hdr-center">
          <div class="timer-box mono" :class="timerUrgency" role="timer" aria-live="polite">
            <small>TIME LEFT</small>
            <b>{{ timerText }}</b>
          </div>
        </div>

        <div class="hdr-right">
          <span class="save-indicator mono" :class="{ busy: saving }">
            {{ saveLabel }}
          </span>
          <button
            type="button"
            class="icon-btn"
            :aria-label="editorTheme === 'dark' ? 'Switch editor to light mode' : 'Switch editor to dark mode'"
            @click="editorTheme = editorTheme === 'dark' ? 'light' : 'dark'"
          >
            {{ editorTheme === 'dark' ? 'Light' : 'Dark' }}
          </button>
          <button type="button" class="btn-submit-exam" @click="confirmModalOpen = true">
            Submit Exam
          </button>
        </div>
      </header>

      <!-- Workspace Body -->
      <div class="exam-body">
        <!-- Left Section & Question Navigation Palette -->
        <aside class="palette" aria-label="Question navigation">
          <div v-for="sec in sectionedQuestions" :key="sec.section" class="pal-section">
            <div class="pal-sec-head">
              <strong>{{ sec.title }}</strong>
              <span class="mono">{{ sec.marksPerQuestion }}m × {{ sec.questionCount }} = {{ sec.totalMarks }}m</span>
            </div>
            <div class="pal-grid">
              <button
                v-for="q in sec.questions"
                :key="q.slug"
                type="button"
                class="pal-btn mono"
                :class="[
                  paletteClass(q.slug),
                  { active: q.slug === currentQuestion.slug },
                ]"
                :title="`Section ${q.section} Q${q.question_number}: ${q.title} (${q.marks} marks)`"
                @click="selectQuestion(q.slug)"
              >
                <span>Q{{ q.order_index }}</span>
                <small>{{ q.marks }}m</small>
              </button>
            </div>
          </div>

          <div class="pal-legend">
            <div><i class="lg answered" /> Answered ({{ paletteCounts.answered }})</div>
            <div><i class="lg unanswered" /> Not Answered ({{ paletteCounts.unanswered }})</div>
            <div><i class="lg review" /> Marked Review ({{ paletteCounts.review }})</div>
            <div><i class="lg not-visited" /> Not Visited ({{ paletteCounts.notVisited }})</div>
          </div>

          <div class="pal-summary">
            <small>Student</small>
            <strong>{{ currentUser?.name }}</strong>
            <small v-if="currentUser?.house">{{ currentUser.house }}</small>
            <small class="mono">Set {{ examSet.set_number }} · 30 / 40 / 30 = 100</small>
          </div>
        </aside>

        <!-- Question Statement Pane -->
        <section class="q-pane" aria-label="Problem statement">
          <div class="q-meta">
            <span class="mono pill sec">Section {{ currentQuestion.section }} · Q{{ currentQuestion.question_number }}</span>
            <span class="mono pill type">{{ formatQuestionTypeLabel(currentQuestion.question_type) }}</span>
            <DifficultyBadge :difficulty="currentQuestion.difficulty" />
            <span class="mono pill marks">{{ currentQuestion.marks }} Marks</span>
          </div>

          <h1 class="q-title">{{ currentQuestion.title }}</h1>

          <div class="q-md" v-html="renderedDescription" />

          <div v-if="currentQuestion.function_name" class="q-block">
            <h3>Required Function Signature</h3>
            <pre class="mono code-box">def {{ currentQuestion.function_name }}(...)</pre>
          </div>

          <div v-if="currentQuestion.file_name" class="q-block">
            <h3>Input File</h3>
            <p>
              Read input data from <code>{{ currentQuestion.file_name }}</code> (also passed as
              <code>sys.argv[1]</code>) and print output to standard output.
            </p>
          </div>

          <div v-if="currentQuestion.input_format" class="q-block">
            <h3>Input Format</h3>
            <p class="pre-line">{{ currentQuestion.input_format }}</p>
          </div>

          <div v-if="currentQuestion.output_format" class="q-block">
            <h3>Output Format</h3>
            <p class="pre-line">{{ currentQuestion.output_format }}</p>
          </div>

          <div v-if="currentQuestion.constraints?.length" class="q-block">
            <h3>Constraints</h3>
            <ul class="constraint-list">
              <li v-for="(c, idx) in currentQuestion.constraints" :key="idx">{{ c }}</li>
            </ul>
          </div>

          <div v-if="currentQuestion.examples?.length" class="q-block">
            <h3>Examples</h3>
            <div v-for="(ex, idx) in currentQuestion.examples" :key="idx" class="ex-card">
              <div class="ex-head mono">Example {{ idx + 1 }}</div>
              <div class="ex-grid">
                <div>
                  <small>Input</small>
                  <pre class="mono">{{ ex.input }}</pre>
                </div>
                <div>
                  <small>Output</small>
                  <pre class="mono">{{ ex.output === '' ? '(empty line)' : ex.output }}</pre>
                </div>
              </div>
              <p v-if="ex.explanation" class="ex-note">{{ ex.explanation }}</p>
            </div>
          </div>
        </section>

        <!-- Code Editor & Test Runner Pane -->
        <section class="editor-pane" aria-label="Python code editor">
          <div class="editor-toolbar">
            <div class="tb-left">
              <span class="mono lang-pill">Python 3</span>
              <span v-if="currentSub" class="mono q-score-pill" :class="subScoreClass">
                Evaluated: {{ currentSub.marks_awarded }} / {{ currentQuestion.marks }}m
              </span>
            </div>
            <div class="tb-right">
              <button type="button" class="sm-btn" @click="adjustFont(-1)">A-</button>
              <span class="mono fs-label">{{ fontSize }}px</span>
              <button type="button" class="sm-btn" @click="adjustFont(1)">A+</button>
              <button type="button" class="sm-btn" @click="resetToStarter">Reset</button>
            </div>
          </div>

          <div class="monaco-wrap">
            <MonacoEditor
              v-model="currentCode"
              language="python"
              :editor-theme="editorTheme"
              :font-size="fontSize"
              :disable-clipboard="false"
            />
          </div>

          <div class="runner-bar">
            <div class="runner-acts">
              <button
                type="button"
                class="btn-run"
                :disabled="running || evaluating"
                @click="handleRunSample"
              >
                {{ running ? 'Running Samples…' : 'Run Sample Tests' }}
              </button>
              <button
                type="button"
                class="btn-eval"
                :disabled="running || evaluating"
                @click="handleSubmitQuestion"
              >
                {{ evaluating ? 'Evaluating…' : 'Submit Code' }}
              </button>
            </div>
            <span v-if="lastRunMeta" class="mono run-meta">
              {{ lastRunMeta }}
            </span>
          </div>

          <!-- Results Drawer -->
          <div class="output-drawer">
            <div class="drawer-head">
              <strong class="mono">TEST EXECUTION OUTPUT</strong>
              <span v-if="execResult" class="mono verdict" :class="verdictClass">
                {{ execResultLabel }}
              </span>
            </div>

            <div v-if="!execResult && !execError" class="drawer-empty">
              Click <strong>Run Sample Tests</strong> to verify visible examples, or
              <strong>Submit Code</strong> to evaluate against both public and hidden test cases.
            </div>

            <div v-else-if="execError" class="err-pre mono">{{ execError }}</div>

            <div v-else class="drawer-content">
              <div v-if="execResult.mode === 'submit_question'" class="hidden-summary">
                <div>
                  <small>Sample Tests</small>
                  <b class="mono">{{ execResult.passed_sample_count }} / {{ execResult.total_sample_count }}</b>
                </div>
                <div>
                  <small>Hidden Tests</small>
                  <b class="mono">{{ execResult.passed_hidden_count }} / {{ execResult.total_hidden_count }}</b>
                </div>
                <div>
                  <small>Question Marks</small>
                  <b class="mono">{{ execResult.marks_awarded }} / {{ execResult.max_marks }}</b>
                </div>
              </div>

              <pre v-if="execResult.stderr" class="err-pre mono">{{ execResult.stderr }}</pre>

              <div v-if="displayedCases.length" class="case-list">
                <div
                  v-for="tc in displayedCases"
                  :key="tc.index"
                  class="case-item"
                  :class="tc.passed ? 'pass' : 'fail'"
                >
                  <div class="case-head mono">
                    <span>Sample Case {{ tc.index }}</span>
                    <strong>{{ tc.passed ? 'PASSED' : tc.status.toUpperCase() }}</strong>
                  </div>
                  <div class="case-io">
                    <div>
                      <small>Your Output</small>
                      <pre class="mono">{{ tc.stdout || '(empty)' }}</pre>
                    </div>
                    <div>
                      <small>Expected Output</small>
                      <pre class="mono">{{ tc.expected || '(empty)' }}</pre>
                    </div>
                  </div>
                  <pre v-if="tc.stderr" class="err-pre mono">{{ tc.stderr }}</pre>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- Bottom Exam Navigation Bar -->
      <footer class="exam-footer">
        <div class="foot-left">
          <button
            type="button"
            class="btn-ghost"
            :disabled="currentIndex === 0"
            @click="goRelative(-1)"
          >
            ← Previous Question
          </button>
          <button type="button" class="btn-review" @click="toggleMarkForReview">
            {{ isMarkedReview ? 'Unmark Review' : 'Mark for Review' }}
          </button>
          <button type="button" class="btn-ghost" @click="clearCode">Clear Code</button>
        </div>

        <div class="foot-right">
          <button type="button" class="btn-primary" @click="saveAndNext">
            {{ currentIndex < allQuestions.length - 1 ? 'Save & Next →' : 'Save Answer' }}
          </button>
          <button type="button" class="btn-submit-exam" @click="confirmModalOpen = true">
            Submit Examination
          </button>
        </div>
      </footer>

      <!-- Final Submission Confirmation Modal -->
      <div
        v-if="confirmModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sub-modal-title"
        @click.self="confirmModalOpen = false"
      >
        <div class="modal-card">
          <p class="mono kicker">CONFIRM FINAL SUBMISSION</p>
          <h2 id="sub-modal-title">Submit Python OPPE Examination?</h2>
          <p class="modal-sub">
            Once submitted, the timer stops and your code is locked. Any saved code that has not yet
            been evaluated will be automatically graded before generating your scorecard out of 100.
          </p>
          <div class="modal-stats">
            <div><small>Answered</small><b class="mono ok-t">{{ paletteCounts.answered }}</b></div>
            <div><small>Not Answered</small><b class="mono err-t">{{ paletteCounts.unanswered }}</b></div>
            <div><small>Marked Review</small><b class="mono warn-t">{{ paletteCounts.review }}</b></div>
            <div><small>Not Visited</small><b class="mono">{{ paletteCounts.notVisited }}</b></div>
          </div>
          <div class="modal-acts">
            <button type="button" class="btn-ghost" @click="confirmModalOpen = false">
              Continue Exam
            </button>
            <button
              type="button"
              class="btn-submit-exam"
              :disabled="finalSubmitting"
              @click="handleFinalSubmit(false)"
            >
              {{ finalSubmitting ? 'Grading & Submitting…' : 'Confirm & Submit Exam' }}
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import MonacoEditor from '../components/arena/MonacoEditor.vue';
import DifficultyBadge from '../components/arena/DifficultyBadge.vue';
import { renderSafeMarkdown } from '../lib/markdown.js';
import { toast } from '../lib/store.js';
import { OPPE_TOTAL_MARKS } from '../data/oppeMarking.js';
import {
  getAuthenticatedOppeUser,
  IITM_HOUSES,
  saveOppeParticipant,
} from '../services/oppeApiClient.js';
import {
  formatQuestionTypeLabel,
  groupQuestionsBySection,
} from '../services/examQuestionService.js';
import {
  computeRemainingMs,
  formatExamTimer,
  startExamSession,
} from '../services/examSessionService.js';
import { runSampleTests } from '../services/pythonExecutionService.js';
import { evaluateAndSubmitQuestion } from '../services/examEvaluationService.js';
import {
  saveQuestionDraft,
  submitFinalExam,
} from '../services/examSubmissionService.js';

const router = useRouter();
const loading = ref(true);
const needsDetails = ref(false);
const entryName = ref('');
const entryHouse = ref('');
const entryError = ref('');
const startingExam = ref(false);
const gateTitle = ref('Could not open examination');
const gateError = ref('');
const currentUser = ref(null);
const examSet = ref(null);
const attempt = ref(null);
const submissions = reactive({});
const drafts = reactive({});
const questionStates = reactive({}); // 'not_visited' | 'visited' | 'answered' | 'review'
const activeSlug = ref('');
const editorTheme = ref('dark');
const fontSize = ref(14);
const saving = ref(false);
const lastSavedAt = ref('');
const running = ref(false);
const evaluating = ref(false);
const execResult = ref(null);
const execError = ref('');
const confirmModalOpen = ref(false);
const finalSubmitting = ref(false);
const serverOffsetMs = ref(0);
const tickNow = ref(Date.now());
let tickTimer;
let autosaveTimer;
let autoSubmitTriggered = false;

const allQuestions = computed(() => examSet.value?.questions || []);
const sectionedQuestions = computed(() => groupQuestionsBySection(allQuestions.value));
const currentIndex = computed(() =>
  Math.max(
    0,
    allQuestions.value.findIndex((q) => q.slug === activeSlug.value)
  )
);
const currentQuestion = computed(() => allQuestions.value[currentIndex.value] || null);
const currentSub = computed(() =>
  currentQuestion.value ? submissions[currentQuestion.value.slug] || null : null
);
const renderedDescription = computed(() =>
  renderSafeMarkdown(currentQuestion.value?.description || '')
);

const currentCode = computed({
  get() {
    if (!currentQuestion.value) return '';
    return drafts[currentQuestion.value.slug] ?? currentQuestion.value.starter_code ?? '';
  },
  set(val) {
    if (!currentQuestion.value) return;
    const slug = currentQuestion.value.slug;
    drafts[slug] = val;
    if (questionStates[slug] !== 'review') {
      const hasAnswer =
        Boolean(val.trim()) && val.trim() !== (currentQuestion.value.starter_code || '').trim();
      if (hasAnswer) questionStates[slug] = 'answered';
      else if (submissions[slug]?.is_final) questionStates[slug] = 'answered';
      else questionStates[slug] = 'visited';
    }
    scheduleAutosave(slug);
  },
});

const isMarkedReview = computed(
  () => currentQuestion.value && questionStates[currentQuestion.value.slug] === 'review'
);

const remainingMs = computed(() => {
  void tickNow.value;
  return computeRemainingMs(attempt.value?.ends_at, serverOffsetMs.value);
});
const timerText = computed(() => formatExamTimer(remainingMs.value));
const timerUrgency = computed(() => {
  if (remainingMs.value <= 5 * 60_000) return 'danger';
  if (remainingMs.value <= 15 * 60_000) return 'warn';
  return 'normal';
});

const saveLabel = computed(() => {
  if (saving.value) return 'Saving…';
  if (lastSavedAt.value) return `Saved ${lastSavedAt.value}`;
  return 'Autosave on';
});

const paletteCounts = computed(() => {
  let answered = 0;
  let unanswered = 0;
  let review = 0;
  let notVisited = 0;
  for (const q of allQuestions.value) {
    const st = questionStates[q.slug] || 'not_visited';
    if (st === 'review') review++;
    else if (st === 'answered') answered++;
    else if (st === 'visited') unanswered++;
    else notVisited++;
  }
  return { answered, unanswered, review, notVisited };
});

function paletteClass(slug) {
  const st = questionStates[slug] || 'not_visited';
  if (st === 'review') return 'st-review';
  if (st === 'answered') return 'st-answered';
  if (st === 'visited') return 'st-unanswered';
  return 'st-not-visited';
}

const subScoreClass = computed(() => {
  if (!currentSub.value || !currentQuestion.value) return '';
  if (currentSub.value.marks_awarded >= currentQuestion.value.marks) return 'ok';
  if (currentSub.value.marks_awarded > 0) return 'warn';
  return 'bad';
});

const displayedCases = computed(() => {
  if (!execResult.value) return [];
  return execResult.value.cases || execResult.value.sample_cases || [];
});

const lastRunMeta = computed(() => {
  if (!execResult.value) return '';
  const parts = [];
  if (execResult.value.runtime_ms != null) parts.push(`${execResult.value.runtime_ms}ms`);
  if (execResult.value.memory_kb != null) parts.push(`${Math.round(execResult.value.memory_kb / 1024)} MB`);
  if (execResult.value.engine) parts.push(execResult.value.engine);
  return parts.join(' · ');
});

const verdictClass = computed(() => {
  const st = execResult.value?.status;
  if (st === 'passed') return 'ok';
  if (st === 'partial') return 'warn';
  return 'bad';
});

const execResultLabel = computed(() => {
  const r = execResult.value;
  if (!r) return '';
  if (r.mode === 'run_sample') {
    return `${r.passed_sample_count}/${r.total_sample_count} sample passed`;
  }
  return `${r.status.toUpperCase()} · ${r.marks_awarded}/${r.max_marks} marks`;
});

function adjustFont(delta) {
  fontSize.value = Math.max(12, Math.min(20, fontSize.value + delta));
}

function scheduleAutosave(slug) {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => persistDraft(slug), 1200);
}

async function persistDraft(slug = activeSlug.value) {
  if (!slug || !attempt.value || attempt.value.status !== 'in_progress') return;
  saving.value = true;
  try {
    await saveQuestionDraft({
      questionSlug: slug,
      sourceCode: drafts[slug] ?? '',
      questionStates: { ...questionStates },
      currentQuestionSlug: activeSlug.value,
      userOverride: currentUser.value,
    });
    const d = new Date();
    lastSavedAt.value = d.toTimeString().slice(0, 5);
  } catch {
    /* keep local draft in memory and retry on next change/navigation */
  } finally {
    saving.value = false;
  }
}

async function selectQuestion(slug) {
  if (slug === activeSlug.value) return;
  await persistDraft(activeSlug.value);
  activeSlug.value = slug;
  execResult.value = null;
  execError.value = '';
  if (!questionStates[slug] || questionStates[slug] === 'not_visited') {
    questionStates[slug] = 'visited';
  }
}

function goRelative(step) {
  const nextIdx = currentIndex.value + step;
  if (nextIdx >= 0 && nextIdx < allQuestions.value.length) {
    selectQuestion(allQuestions.value[nextIdx].slug);
  }
}

function toggleMarkForReview() {
  if (!currentQuestion.value) return;
  const slug = currentQuestion.value.slug;
  if (questionStates[slug] === 'review') {
    const code = drafts[slug] || '';
    questionStates[slug] =
      code.trim() && code.trim() !== (currentQuestion.value.starter_code || '').trim()
        ? 'answered'
        : 'visited';
  } else {
    questionStates[slug] = 'review';
  }
  persistDraft(slug);
}

function clearCode() {
  if (!currentQuestion.value) return;
  currentCode.value = '';
  toast('Code cleared for this question');
}

function resetToStarter() {
  if (!currentQuestion.value) return;
  currentCode.value = currentQuestion.value.starter_code || '';
  toast('Restored starter template');
}

async function saveAndNext() {
  await persistDraft(activeSlug.value);
  if (currentIndex.value < allQuestions.value.length - 1) {
    goRelative(1);
  } else {
    toast('Answer saved');
  }
}

async function handleRunSample() {
  if (!currentQuestion.value) return;
  running.value = true;
  execError.value = '';
  try {
    await persistDraft(currentQuestion.value.slug);
    execResult.value = await runSampleTests({
      questionSlug: currentQuestion.value.slug,
      sourceCode: currentCode.value,
      userOverride: currentUser.value,
    });
  } catch (e) {
    execError.value = e.message || 'Could not execute sample tests.';
  } finally {
    running.value = false;
  }
}

async function handleSubmitQuestion() {
  if (!currentQuestion.value) return;
  evaluating.value = true;
  execError.value = '';
  try {
    await persistDraft(currentQuestion.value.slug);
    const res = await evaluateAndSubmitQuestion({
      questionSlug: currentQuestion.value.slug,
      sourceCode: currentCode.value,
      userOverride: currentUser.value,
    });
    execResult.value = res;
    submissions[currentQuestion.value.slug] = {
      ...res,
      is_final: true,
      source_code: currentCode.value,
    };
    if (questionStates[currentQuestion.value.slug] !== 'review') {
      questionStates[currentQuestion.value.slug] = 'answered';
    }
    toast(`Evaluated: ${res.marks_awarded} / ${res.max_marks} marks`);
  } catch (e) {
    execError.value = e.message || 'Could not evaluate submission.';
  } finally {
    evaluating.value = false;
  }
}

async function handleFinalSubmit(autoSubmitted = false) {
  if (finalSubmitting.value) return;
  finalSubmitting.value = true;
  try {
    await persistDraft(activeSlug.value);
    await submitFinalExam({ autoSubmitted, userOverride: currentUser.value });
    confirmModalOpen.value = false;
    toast(autoSubmitted ? 'Time expired — exam auto-submitted' : 'Examination submitted!');
    router.replace('/code-arena/results');
  } catch (e) {
    toast(e.message || 'Submission failed.');
  } finally {
    finalSubmitting.value = false;
  }
}

async function bootExamSession(user) {
  currentUser.value = user;
  needsDetails.value = false;
  gateError.value = '';
  const session = await startExamSession(user);
  if (session?.server_time) {
    serverOffsetMs.value = new Date(session.server_time).getTime() - Date.now();
  }
  if (session?.result || (session?.attempt && session.attempt.status !== 'in_progress')) {
    router.replace('/code-arena/results');
    return;
  }

  examSet.value = session.set;
  attempt.value = session.attempt;

  const savedStates = session.attempt?.question_states || {};
  for (const q of session.set.questions) {
    const sub = session.submissions?.[q.slug];
    if (sub) submissions[q.slug] = sub;
    drafts[q.slug] = sub?.source_code ?? q.starter_code ?? '';
    if (savedStates[q.slug]) {
      questionStates[q.slug] = savedStates[q.slug];
    } else if (sub?.is_final || (sub?.source_code?.trim() && sub.source_code.trim() !== q.starter_code.trim())) {
      questionStates[q.slug] = 'answered';
    } else {
      questionStates[q.slug] = 'not_visited';
    }
  }

  const startSlug = session.attempt?.current_question_slug || session.set.questions[0].slug;
  activeSlug.value = startSlug;
  if (questionStates[startSlug] === 'not_visited') {
    questionStates[startSlug] = 'visited';
  }
}

async function submitParticipantAndStart() {
  entryError.value = '';
  const name = entryName.value.trim();
  const house = entryHouse.value.trim();
  if (!name || !house) {
    entryError.value = 'Please enter both Student Name and House Name.';
    return;
  }
  startingExam.value = true;
  try {
    const user = saveOppeParticipant({ name, house });
    await bootExamSession(user);
  } catch (e) {
    entryError.value = e.message || 'Could not start examination.';
  } finally {
    startingExam.value = false;
  }
}

watch(remainingMs, (ms) => {
  if (
    attempt.value?.status === 'in_progress' &&
    ms <= 0 &&
    !autoSubmitTriggered &&
    !loading.value
  ) {
    autoSubmitTriggered = true;
    handleFinalSubmit(true);
  }
});

onMounted(async () => {
  try {
    const user = await getAuthenticatedOppeUser();
    if (!user) {
      needsDetails.value = true;
      return;
    }
    await bootExamSession(user);
  } catch (e) {
    gateTitle.value = 'Could not open examination';
    gateError.value = e.message || 'Unexpected error while loading exam session.';
  } finally {
    loading.value = false;
  }

  tickTimer = setInterval(() => {
    tickNow.value = Date.now();
  }, 1000);
});

onBeforeUnmount(() => {
  clearInterval(tickTimer);
  clearTimeout(autosaveTimer);
});
</script>

<style scoped>
.exam-root {
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100vh;
  background: var(--ide-bg);
  color: var(--ide-ink);
  overflow: hidden;
}
.gate {
  grid-row: 1 / -1;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--paper);
  color: var(--ink);
}
.gate-card {
  width: min(520px, 100%);
  padding: 28px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 12px;
}
.gate-card h1 {
  margin: 0;
  font-size: 26px;
}
.gate-card p {
  margin: 0;
  color: var(--ink-2);
  line-height: 1.5;
}
.gate-acts {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 6px;
}
.gate-field {
  display: grid;
  gap: 5px;
  font-size: 13px;
  font-weight: 700;
}
.gate-field input {
  height: 42px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1.5px solid var(--line-strong);
  background: var(--paper);
  color: var(--ink);
  font: inherit;
  font-size: 14px;
}
.gate-err {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--verm);
}
.kicker {
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  color: var(--mari-ink);
  letter-spacing: 0.08em;
}
.exam-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 8px 16px;
  border-bottom: 1px solid var(--ide-border);
  background: var(--ide-panel);
}
.hdr-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.brand-mark {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--mari);
  color: var(--on-mari);
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 13px;
  flex-shrink: 0;
}
.hdr-titles strong {
  display: block;
  font-size: 13.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hdr-titles small {
  display: block;
  font-size: 11.5px;
  color: var(--ide-muted);
}
.timer-box {
  padding: 4px 14px;
  border-radius: 10px;
  border: 1px solid var(--ide-border);
  background: var(--ide-panel-alt);
  text-align: center;
}
.timer-box small {
  display: block;
  font-size: 9.5px;
  letter-spacing: 0.08em;
  color: var(--ide-muted);
}
.timer-box b {
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}
.timer-box.warn {
  border-color: var(--ide-med);
  color: var(--ide-med);
}
.timer-box.danger {
  border-color: var(--ide-hard);
  color: var(--ide-hard);
}
.hdr-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.save-indicator {
  font-size: 11.5px;
  color: var(--ide-muted);
}
.save-indicator.busy {
  color: var(--ide-accent);
}
.icon-btn {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--ide-border);
  background: var(--ide-panel-alt);
  color: var(--ide-ink);
  font-size: 12px;
  font-weight: 600;
}
.exam-body {
  display: grid;
  grid-template-columns: 220px minmax(300px, 0.95fr) minmax(360px, 1.15fr);
  min-height: 0;
  overflow: hidden;
}
.palette {
  border-right: 1px solid var(--ide-border);
  background: var(--ide-panel);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-y: auto;
}
.pal-section {
  display: grid;
  gap: 8px;
}
.pal-sec-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 12px;
}
.pal-sec-head span {
  font-size: 10.5px;
  color: var(--ide-muted);
}
.pal-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.pal-btn {
  padding: 8px 4px;
  border-radius: 8px;
  border: 1.5px solid var(--ide-border);
  background: var(--ide-panel-alt);
  color: var(--ide-ink);
  display: grid;
  justify-items: center;
  gap: 2px;
  font-size: 12px;
  font-weight: 700;
}
.pal-btn small {
  font-size: 9.5px;
  opacity: 0.85;
}
.pal-btn.st-answered {
  border-color: var(--ide-ok);
  background: color-mix(in srgb, var(--ide-ok) 18%, var(--ide-panel));
}
.pal-btn.st-unanswered {
  border-color: var(--ide-hard);
  background: color-mix(in srgb, var(--ide-hard) 18%, var(--ide-panel));
}
.pal-btn.st-review {
  border-color: var(--ide-med);
  background: color-mix(in srgb, var(--ide-med) 22%, var(--ide-panel));
}
.pal-btn.active {
  outline: 2px solid var(--ide-accent);
  outline-offset: 1px;
}
.pal-legend {
  display: grid;
  gap: 6px;
  font-size: 11.5px;
  color: var(--ide-muted);
  padding-top: 10px;
  border-top: 1px solid var(--ide-border);
}
.pal-legend div {
  display: flex;
  align-items: center;
  gap: 7px;
}
.lg {
  width: 11px;
  height: 11px;
  border-radius: 3px;
  display: inline-block;
  border: 1px solid var(--ide-border);
}
.lg.answered {
  background: var(--ide-ok);
}
.lg.unanswered {
  background: var(--ide-hard);
}
.lg.review {
  background: var(--ide-med);
}
.lg.not-visited {
  background: var(--ide-panel-alt);
}
.pal-summary {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--ide-border);
  display: grid;
  gap: 2px;
  font-size: 12px;
}
.pal-summary small {
  color: var(--ide-muted);
}
.q-pane {
  border-right: 1px solid var(--ide-border);
  background: var(--ide-panel);
  padding: 18px 20px;
  overflow-y: auto;
  display: grid;
  gap: 14px;
  align-content: start;
}
.q-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.pill {
  padding: 3px 8px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 700;
  border: 1px solid var(--ide-border);
  background: var(--ide-panel-alt);
}
.pill.marks {
  border-color: var(--ide-accent);
  color: var(--ide-accent);
}
.q-title {
  margin: 0;
  font-size: 20px;
  line-height: 1.25;
  letter-spacing: -0.02em;
}
.q-md {
  font-size: 14px;
  line-height: 1.6;
}
.q-md :deep(p) {
  margin: 0 0 10px;
}
.q-md :deep(code) {
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--ide-panel-alt);
  font-family: var(--mono);
  font-size: 12.5px;
}
.q-block {
  display: grid;
  gap: 6px;
}
.q-block h3 {
  margin: 0;
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ide-muted);
}
.q-block p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
}
.pre-line {
  white-space: pre-line;
}
.code-box {
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ide-panel-alt);
  border: 1px solid var(--ide-border);
  font-size: 13px;
}
.constraint-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.5;
}
.ex-card {
  border-radius: 10px;
  border: 1px solid var(--ide-border);
  background: var(--ide-panel-alt);
  padding: 10px;
  display: grid;
  gap: 8px;
}
.ex-head {
  font-size: 11px;
  font-weight: 700;
  color: var(--ide-muted);
}
.ex-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.ex-grid small {
  display: block;
  font-size: 10.5px;
  color: var(--ide-muted);
  margin-bottom: 2px;
}
.ex-grid pre {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--ide-editor);
  border: 1px solid var(--ide-border);
  font-size: 12px;
  white-space: pre-wrap;
  overflow-x: auto;
}
.ex-note {
  margin: 0;
  font-size: 12px;
  color: var(--ide-muted);
}
.editor-pane {
  display: grid;
  grid-template-rows: auto 1fr auto minmax(170px, 32%);
  min-height: 0;
  overflow: hidden;
  background: var(--ide-editor);
}
.editor-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-bottom: 1px solid var(--ide-border);
  background: var(--ide-panel);
}
.tb-left,
.tb-right {
  display: flex;
  align-items: center;
  gap: 6px;
}
.lang-pill {
  padding: 3px 8px;
  border-radius: 6px;
  background: var(--ide-panel-alt);
  border: 1px solid var(--ide-border);
  font-size: 11.5px;
  font-weight: 700;
}
.q-score-pill {
  padding: 3px 8px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 700;
}
.q-score-pill.ok {
  color: var(--ide-ok);
  background: color-mix(in srgb, var(--ide-ok) 15%, transparent);
}
.q-score-pill.warn {
  color: var(--ide-med);
  background: color-mix(in srgb, var(--ide-med) 15%, transparent);
}
.q-score-pill.bad {
  color: var(--ide-hard);
  background: color-mix(in srgb, var(--ide-hard) 15%, transparent);
}
.fs-label {
  font-size: 11.5px;
  color: var(--ide-muted);
}
.sm-btn {
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid var(--ide-border);
  background: var(--ide-panel-alt);
  color: var(--ide-ink);
  font-size: 11.5px;
  font-weight: 600;
}
.monaco-wrap {
  min-height: 0;
  overflow: hidden;
}
.runner-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-top: 1px solid var(--ide-border);
  border-bottom: 1px solid var(--ide-border);
  background: var(--ide-panel);
  flex-wrap: wrap;
}
.runner-acts {
  display: flex;
  gap: 8px;
}
.btn-run {
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--ide-border);
  background: var(--ide-panel-alt);
  color: var(--ide-ink);
  font-size: 12.5px;
  font-weight: 700;
}
.btn-eval {
  height: 34px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: var(--ide-ok);
  color: var(--on-mari);
  font-size: 12.5px;
  font-weight: 700;
}
.run-meta {
  font-size: 11.5px;
  color: var(--ide-muted);
}
.output-drawer {
  background: var(--ide-panel);
  padding: 10px 14px;
  overflow-y: auto;
  display: grid;
  gap: 10px;
  align-content: start;
}
.drawer-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  color: var(--ide-muted);
}
.verdict.ok {
  color: var(--ide-ok);
  font-weight: 700;
}
.verdict.warn {
  color: var(--ide-med);
  font-weight: 700;
}
.verdict.bad {
  color: var(--ide-hard);
  font-weight: 700;
}
.drawer-empty {
  font-size: 13px;
  color: var(--ide-muted);
  line-height: 1.5;
}
.drawer-content {
  display: grid;
  gap: 10px;
}
.hidden-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.hidden-summary > div {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ide-panel-alt);
  border: 1px solid var(--ide-border);
}
.hidden-summary small {
  display: block;
  font-size: 10.5px;
  color: var(--ide-muted);
}
.hidden-summary b {
  font-size: 15px;
}
.case-list {
  display: grid;
  gap: 8px;
}
.case-item {
  border-radius: 8px;
  border: 1px solid var(--ide-border);
  background: var(--ide-panel-alt);
  padding: 8px 10px;
  display: grid;
  gap: 6px;
}
.case-item.pass {
  border-left: 3px solid var(--ide-ok);
}
.case-item.fail {
  border-left: 3px solid var(--ide-hard);
}
.case-head {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
}
.case-io {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.case-io small {
  display: block;
  font-size: 10px;
  color: var(--ide-muted);
}
.case-io pre {
  margin: 2px 0 0;
  padding: 5px 7px;
  border-radius: 6px;
  background: var(--ide-editor);
  font-size: 11.5px;
  white-space: pre-wrap;
}
.err-pre {
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--ide-hard) 14%, var(--ide-editor));
  color: var(--ide-hard);
  font-size: 12px;
  white-space: pre-wrap;
}
.exam-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 16px;
  border-top: 1px solid var(--ide-border);
  background: var(--ide-panel);
  flex-wrap: wrap;
}
.foot-left,
.foot-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.btn-primary {
  height: 36px;
  padding: 0 16px;
  border: 0;
  border-radius: 8px;
  background: var(--mari);
  color: var(--on-mari);
  font-size: 13px;
  font-weight: 700;
}
.btn-ghost {
  height: 36px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--ide-border);
  background: transparent;
  color: var(--ide-ink);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}
.btn-ghost:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.btn-review {
  height: 36px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--ide-med);
  background: color-mix(in srgb, var(--ide-med) 16%, transparent);
  color: var(--ide-med);
  font-size: 13px;
  font-weight: 700;
}
.btn-submit-exam {
  height: 36px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: var(--verm);
  color: var(--paper);
  font-size: 13px;
  font-weight: 700;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: grid;
  place-items: center;
  padding: 16px;
  background: color-mix(in srgb, var(--sunk) 82%, transparent);
  backdrop-filter: blur(4px);
}
.modal-card {
  width: min(480px, 100%);
  padding: 24px;
  border-radius: 16px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  display: grid;
  gap: 14px;
}
.modal-card h2 {
  margin: 0;
  font-size: 22px;
}
.modal-sub {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--ink-2);
}
.modal-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.modal-stats > div {
  padding: 10px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--paper);
  text-align: center;
}
.modal-stats small {
  display: block;
  font-size: 11px;
  color: var(--ink-2);
}
.modal-stats b {
  font-size: 20px;
}
.ok-t {
  color: var(--ide-ok);
}
.err-t {
  color: var(--ide-hard);
}
.warn-t {
  color: var(--ide-med);
}
.modal-acts {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
@media (max-width: 1020px) {
  .exam-root {
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }
  .exam-body {
    grid-template-columns: 1fr;
    overflow: visible;
  }
  .palette,
  .q-pane {
    border-right: 0;
    border-bottom: 1px solid var(--ide-border);
  }
  .editor-pane {
    grid-template-rows: auto 420px auto auto;
  }
}
@media (max-width: 640px) {
  .case-io,
  .ex-grid,
  .modal-stats,
  .hidden-summary {
    grid-template-columns: 1fr;
  }
}
</style>
