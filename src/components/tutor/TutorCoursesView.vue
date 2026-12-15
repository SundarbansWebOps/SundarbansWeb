<template>
  <section class="view" aria-labelledby="courses-h">
    <div class="view-in">
      <header class="view-head">
        <div>
          <span class="kicker mono">Knowledge &amp; PYQ Library</span>
          <h1 id="courses-h">My courses</h1>
          <p class="sub">
            Live courses, week materials, extracted documents, and filtered PYQ question banks from
            the backend API.
          </p>
        </div>

        <div class="toolbar">
          <input
            v-model="query"
            type="search"
            class="search-input"
            placeholder="Filter courses by code or title…"
            aria-label="Filter courses"
          />
          <button
            type="button"
            class="ghost-btn"
            :disabled="tutorState.coursesLoading"
            @click="loadCatalog({ force: true })"
          >
            {{ tutorState.coursesLoading ? 'Refreshing…' : 'Refresh' }}
          </button>
        </div>
      </header>

      <!-- Backend Error or Loading State -->
      <div v-if="tutorState.coursesError" class="err-box" role="alert">
        <p>{{ tutorState.coursesError }}</p>
        <button type="button" class="ghost-btn" @click="loadCatalog({ force: true })">Retry</button>
      </div>

      <div v-else-if="tutorState.coursesLoading && !tutorState.courses.length" class="loading-box">
        Loading courses from `/knowledge/courses`…
      </div>

      <div v-else class="master-detail">
        <!-- Left Course List -->
        <ul class="course-list" aria-label="Available courses">
          <li v-for="c in filteredCourses" :key="c.courseCode">
            <button
              type="button"
              class="course-row"
              :class="{ active: activeCode === c.courseCode }"
              @click="pickCourse(c.courseCode)"
            >
              <span class="c-code mono">{{ c.courseCode }}</span>
              <strong class="c-name">{{ c.courseName }}</strong>
              <span class="c-docs mono">{{ c._count?._all ?? 0 }} resources</span>
            </button>
          </li>
          <li v-if="!filteredCourses.length" class="empty-msg">No courses matched your filter.</li>
        </ul>

        <!-- Right Course Detail -->
        <div class="detail-pane">
          <template v-if="selectedCourse">
            <div class="detail-top">
              <div>
                <span class="c-code mono">{{ selectedCourse.courseCode }}</span>
                <h2>{{ selectedCourse.courseName }}</h2>
              </div>
              <div class="detail-acts">
                <button type="button" class="primary-btn" @click="askInChat">Ask in Chat</button>
              </div>
            </div>

            <!-- Sub-navigation inside Course Workspace -->
            <div class="sub-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                :aria-selected="subTab === 'materials'"
                :class="{ on: subTab === 'materials' }"
                @click="subTab = 'materials'"
              >
                Weeks &amp; Documents ({{ weeksList.length }})
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="subTab === 'pyqs'"
                :class="{ on: subTab === 'pyqs' }"
                @click="openPyqTab"
              >
                PYQ Questions ({{ pyqPagination.total }})
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="subTab === 'prep'"
                :class="{ on: subTab === 'prep' }"
                @click="runPrepAnalysis"
              >
                Prep Analysis
              </button>
            </div>

            <!-- Sub-tab 1: Weeks & Documents + Extracted Reader -->
            <div v-if="subTab === 'materials'" class="sub-body">
              <div v-if="weeksLoading" class="muted">Loading weeks &amp; documents…</div>
              <div v-else-if="!weeksList.length && !courseDocs.length" class="muted">
                No documents indexed for {{ selectedCourse.courseCode }} yet.
              </div>
              <template v-else>
                <div class="doc-list">
                  <button
                    v-for="doc in mergedDocs"
                    :key="doc.id"
                    type="button"
                    class="doc-row"
                    :class="{ selected: openedDoc?.id === doc.id }"
                    @click="openDocument(doc.id)"
                  >
                    <div>
                      <strong>{{ doc.title }}</strong>
                      <small class="mono">
                        {{ doc.documentType || 'DOCUMENT' }}
                        <template v-if="doc.weekNumber != null">
                          · Week {{ doc.weekNumber }}</template
                        >
                        <template v-if="doc.pageCount != null">
                          · {{ doc.pageCount }} pages</template
                        >
                      </small>
                    </div>
                    <span class="read-pill mono">{{
                      docLoadingId === doc.id ? 'Loading…' : 'Inspect'
                    }}</span>
                  </button>
                </div>

                <!-- Extracted Document Content Panel -->
                <div v-if="openedDoc" class="reader-box">
                  <div class="reader-head">
                    <div>
                      <span class="kicker mono">Document Content</span>
                      <h3>{{ openedDoc.title }}</h3>
                    </div>
                    <button type="button" class="ghost-btn" @click="openedDoc = null">Close</button>
                  </div>
                  <div v-if="openedDocError" class="err-box">{{ openedDocError }}</div>
                  <div v-else-if="openedDocPages.length" class="pages-list">
                    <div
                      v-for="(pg, pIdx) in openedDocPages.slice(0, 6)"
                      :key="pIdx"
                      class="page-item"
                    >
                      <span class="mono pg-num">Page {{ pIdx + 1 }}</span>
                      <pre class="pg-text">{{ pg.text }}</pre>
                    </div>
                  </div>
                  <p v-else class="muted">No extracted text pages available for this document.</p>
                </div>
              </template>
            </div>

            <!-- Sub-tab 2: PYQ Questions Bank with Filters & Pagination -->
            <div v-else-if="subTab === 'pyqs'" class="sub-body">
              <form class="pyq-filters" @submit.prevent="loadPyqQuestions(1)">
                <select v-model="pyqFilters.documentId" aria-label="Filter by paper">
                  <option value="">All papers</option>
                  <option v-for="p in pyqPapers" :key="p.id" :value="p.id">{{ p.title }}</option>
                </select>
                <select v-model="pyqFilters.documentType" aria-label="Document type">
                  <option value="">All doc types</option>
                  <option value="NOTES">NOTES</option>
                  <option value="PYQ">PYQ</option>
                  <option value="QUIZ">QUIZ</option>
                  <option value="END_TERM">END_TERM</option>
                </select>
                <select v-model="pyqFilters.questionType" aria-label="Question type">
                  <option value="">All Q types</option>
                  <option value="MCQ">MCQ</option>
                  <option value="MSQ">MSQ</option>
                  <option value="NAT">NAT</option>
                  <option value="SUBJECTIVE">SUBJECTIVE</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
                <select v-model="pyqFilters.difficulty" aria-label="Difficulty">
                  <option value="">All difficulties</option>
                  <option value="EASY">EASY</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HARD">HARD</option>
                </select>
                <select v-model="pyqFilters.topic" aria-label="Topic">
                  <option value="">All topics</option>
                  <option v-for="t in topicsList" :key="t.topic" :value="t.topic">
                    {{ t.topic }} ({{ t.questionCount }})
                  </option>
                </select>
                <button type="submit" class="ghost-btn">Apply filters</button>
              </form>

              <div v-if="pyqError" class="err-box">{{ pyqError }}</div>
              <div v-else-if="pyqLoading" class="muted">Loading PYQ questions…</div>
              <div v-else-if="!pyqQuestions.length" class="muted">
                No questions matched the selected filters for {{ selectedCourse.courseCode }}.
              </div>
              <template v-else>
                <ul class="q-bank-list">
                  <li v-for="q in pyqQuestions" :key="q.id" class="q-item">
                    <div class="q-meta">
                      <span class="mono"
                        >Q{{ q.sourceQuestionNumber || q.questionNumber || '—' }}</span
                      >
                      <span class="pill mono">{{ q.questionType }}</span>
                      <span v-if="q.marks != null" class="pill mono">{{ q.marks }}m</span>
                      <span v-if="q.topic" class="pill mono">{{ q.topic }}</span>
                      <button type="button" class="inspect-btn" @click="inspectQuestion(q.id)">
                        {{ detailQ?.id === q.id ? 'Hide detail' : 'View solution' }}
                      </button>
                    </div>
                    <p class="q-txt">{{ q.questionText }}</p>

                    <div v-if="detailQ?.id === q.id" class="q-detail-box">
                      <p class="mono">
                        Official Answer: <strong>{{ detailQ.officialAnswer ?? 'N/A' }}</strong> ({{
                          detailQ.answerSource || 'UNVERIFIED'
                        }})
                      </p>
                      <p v-if="detailQ.aiExplanation">{{ detailQ.aiExplanation }}</p>
                      <p v-else-if="detailQ.aiSuggestedAnswer">
                        AI Suggested: {{ detailQ.aiSuggestedAnswer }}
                      </p>
                    </div>
                  </li>
                </ul>

                <div class="pager">
                  <button
                    type="button"
                    class="ghost-btn"
                    :disabled="pyqPagination.page <= 1"
                    @click="loadPyqQuestions(pyqPagination.page - 1)"
                  >
                    Previous
                  </button>
                  <span class="mono">
                    Page {{ pyqPagination.page }} · {{ pyqPagination.total }} total questions
                  </span>
                  <button
                    type="button"
                    class="ghost-btn"
                    :disabled="pyqPagination.page * pyqPagination.limit >= pyqPagination.total"
                    @click="loadPyqQuestions(pyqPagination.page + 1)"
                  >
                    Next
                  </button>
                </div>
              </template>
            </div>

            <!-- Sub-tab 3: /pyq/prepare Preparation Analysis -->
            <div v-else class="sub-body">
              <div v-if="prepLoading" class="muted">
                Generating preparation analysis (`/pyq/prepare`)…
              </div>
              <div v-else-if="prepError" class="err-box">{{ prepError }}</div>
              <div v-else-if="prepData" class="prep-grid">
                <div class="prep-kpi">
                  <span class="kicker mono">Indexed PYQs</span>
                  <strong class="mono">{{ prepData.questionCount }}</strong>
                </div>

                <div v-if="prepData.examYearDistribution?.length" class="prep-box">
                  <h3>Exam &amp; Year Distribution</h3>
                  <ul class="dist-list">
                    <li v-for="(d, idx) in prepData.examYearDistribution" :key="idx" class="mono">
                      {{ d.examType }} ({{ d.year }}): {{ d.questionCount }} questions
                    </li>
                  </ul>
                </div>

                <div v-if="prepData.papers?.length" class="prep-box">
                  <h3>Available Papers</h3>
                  <ul class="dist-list">
                    <li v-for="p in prepData.papers" :key="p.id">
                      {{ p.title }}
                      <span v-if="p.totalMarks" class="mono">({{ p.totalMarks }} marks)</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  fetchDocumentContent,
  fetchDocumentDetail,
  fetchPyqDocuments,
  fetchPyqQuestionDetail,
  fetchPyqQuestions,
  fetchPyqTopics,
  generatePyqPrepare,
} from '../../lib/tutorApi.js';
import { loadCatalog, loadCourseWeeks, selectCourse, tutorState } from '../../lib/tutorStore.js';

const query = ref('');
const activeCode = ref(tutorState.selectedCourseCode || 'BSCCS2003');
const subTab = ref('materials');

const weeksLoading = ref(false);
const docLoadingId = ref('');
const openedDoc = ref(null);
const openedDocPages = ref([]);
const openedDocError = ref('');

const pyqPapers = ref([]);
const topicsList = ref([]);
const pyqQuestions = ref([]);
const pyqLoading = ref(false);
const pyqError = ref('');
const pyqPagination = reactive({ page: 1, limit: 20, total: 0 });
const pyqFilters = reactive({
  documentId: '',
  documentType: '',
  questionType: '',
  difficulty: '',
  topic: '',
});
const detailQ = ref(null);

const prepData = ref(null);
const prepLoading = ref(false);
const prepError = ref('');

const filteredCourses = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return tutorState.courses;
  return tutorState.courses.filter(
    (c) => c.courseCode.toLowerCase().includes(q) || (c.courseName || '').toLowerCase().includes(q)
  );
});

watch(
  () => tutorState.courses,
  (list) => {
    if (list.length && !list.some((c) => c.courseCode === activeCode.value)) {
      activeCode.value = list[0].courseCode;
    }
  },
  { immediate: true }
);

const selectedCourse = computed(
  () => tutorState.courses.find((c) => c.courseCode === activeCode.value) || null
);

const weeksList = computed(() => tutorState.weeksByCourse[activeCode.value] || []);
const courseDocs = computed(() =>
  tutorState.documents.filter((d) => d.courseCode === activeCode.value)
);

const mergedDocs = computed(() => {
  const map = new Map();
  for (const w of weeksList.value) map.set(w.id, w);
  for (const d of courseDocs.value) map.set(d.id, { ...(map.get(d.id) || {}), ...d });
  return [...map.values()];
});

async function pickCourse(code) {
  activeCode.value = code;
  openedDoc.value = null;
  detailQ.value = null;
  prepData.value = null;
  weeksLoading.value = true;
  await loadCourseWeeks(code);
  weeksLoading.value = false;
  if (subTab.value === 'pyqs') await loadPyqQuestions(1);
  if (subTab.value === 'prep') await runPrepAnalysis();
}

async function openDocument(id) {
  docLoadingId.value = id;
  openedDocError.value = '';
  try {
    const [meta, contentData] = await Promise.all([
      fetchDocumentDetail(id),
      fetchDocumentContent(id),
    ]);
    openedDoc.value = meta || contentData;
    openedDocPages.value = contentData?.contentJson?.pages || [];
  } catch (err) {
    openedDoc.value = { id, title: 'Document Content' };
    openedDocError.value = err?.message || 'Unable to load extracted document content.';
  } finally {
    docLoadingId.value = '';
  }
}

async function openPyqTab() {
  subTab.value = 'pyqs';
  if (!topicsList.value.length) {
    fetchPyqTopics()
      .then((res) => (topicsList.value = Array.isArray(res) ? res : []))
      .catch(() => {});
  }
  if (activeCode.value) {
    fetchPyqDocuments({ courseCode: activeCode.value })
      .then((res) => (pyqPapers.value = Array.isArray(res) ? res : []))
      .catch(() => {});
  }
  await loadPyqQuestions(1);
}

async function loadPyqQuestions(page = 1) {
  if (!activeCode.value) return;
  pyqLoading.value = true;
  pyqError.value = '';
  try {
    const data = await fetchPyqQuestions({
      courseCode: activeCode.value,
      page,
      limit: 20,
      ...(pyqFilters.documentId ? { documentId: pyqFilters.documentId } : {}),
      ...(pyqFilters.documentType ? { documentType: pyqFilters.documentType } : {}),
      ...(pyqFilters.questionType ? { questionType: pyqFilters.questionType } : {}),
      ...(pyqFilters.difficulty ? { difficulty: pyqFilters.difficulty } : {}),
      ...(pyqFilters.topic ? { topic: pyqFilters.topic } : {}),
    });
    pyqQuestions.value = Array.isArray(data?.questions) ? data.questions : [];
    Object.assign(
      pyqPagination,
      data?.pagination || { page, limit: 20, total: pyqQuestions.value.length }
    );
  } catch (err) {
    pyqError.value = err?.message || 'Unable to fetch PYQ questions.';
  } finally {
    pyqLoading.value = false;
  }
}

async function inspectQuestion(id) {
  if (detailQ.value?.id === id) {
    detailQ.value = null;
    return;
  }
  try {
    detailQ.value = await fetchPyqQuestionDetail(id);
  } catch (err) {
    pyqError.value = err?.message || 'Failed to load question detail.';
  }
}

async function runPrepAnalysis() {
  subTab.value = 'prep';
  if (!activeCode.value) return;
  prepLoading.value = true;
  prepError.value = '';
  try {
    prepData.value = await generatePyqPrepare({
      courseCode: activeCode.value,
      sessionId: tutorState.sessionId,
    });
  } catch (err) {
    prepError.value = err?.message || 'Could not generate preparation analysis.';
  } finally {
    prepLoading.value = false;
  }
}

async function askInChat() {
  if (!activeCode.value) return;
  await selectCourse(activeCode.value, { openInChat: true });
}

onMounted(async () => {
  await loadCatalog();
  if (activeCode.value) {
    await pickCourse(activeCode.value);
  }
});
</script>

<style scoped>
.view {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: clamp(20px, 3vw, 36px);
}

.view-in {
  max-width: 1120px;
  margin: 0 auto;
  display: grid;
  gap: 20px;
}

.view-head {
  display: grid;
  gap: 12px;
}

.kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mari-ink);
}

.view-head h1 {
  margin: 4px 0 6px;
  font-size: clamp(26px, 3.2vw, 34px);
  font-weight: 750;
  color: var(--ink);
}

.sub {
  margin: 0;
  font-size: 14px;
  color: var(--ink-2);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.search-input {
  flex: 1 1 240px;
  max-width: 340px;
  padding: 8px 12px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font: inherit;
  font-size: 13.5px;
}

.master-detail {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.course-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.course-row {
  width: 100%;
  padding: 12px 14px;
  border-radius: 11px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 3px;
  text-align: left;
}

.course-row.active,
.course-row:hover {
  border-color: var(--mari-ink);
  background: var(--sunk);
  box-shadow: inset 3px 0 0 var(--mari);
}

.c-code {
  font-size: 11px;
  font-weight: 700;
  color: var(--mari-ink);
}

.c-name {
  font-size: 14px;
  color: var(--ink);
}

.c-docs {
  font-size: 11px;
  color: var(--ink-3);
}

.detail-pane {
  padding: 20px;
  border-radius: var(--r);
  border: 1px solid var(--line-strong);
  background: var(--card);
  display: grid;
  gap: 16px;
}

.detail-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.detail-top h2 {
  margin: 2px 0 0;
  font-size: 20px;
}

.primary-btn {
  padding: 8px 14px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  background: var(--mari);
  color: var(--on-mari);
  font-size: 13px;
  font-weight: 700;
}

.ghost-btn,
.inspect-btn {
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

.sub-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.sub-tabs button {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--ink-2);
  font-size: 12.5px;
  font-weight: 650;
}

.sub-tabs button.on {
  border-color: var(--mari-ink);
  background: var(--mari-soft);
  color: var(--ink);
}

.doc-list,
.q-bank-list,
.pages-list,
.prep-grid {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.doc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 13px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--sunk);
  text-align: left;
  color: var(--ink);
}

.doc-row.selected,
.doc-row:hover {
  border-color: var(--mari-ink);
  background: var(--paper);
}

.doc-row > div {
  display: grid;
  gap: 2px;
}

.doc-row small {
  font-size: 11px;
  color: var(--ink-3);
}

.read-pill,
.pill {
  padding: 2px 8px;
  border-radius: 99px;
  border: 1px solid var(--line);
  background: var(--card);
  font-size: 10.5px;
  font-weight: 700;
}

.reader-box,
.q-detail-box,
.prep-box {
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  background: var(--paper);
  display: grid;
  gap: 10px;
}

.reader-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.reader-head h3,
.prep-box h3 {
  margin: 0;
  font-size: 15px;
}

.page-item {
  padding: 10px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sunk);
}

.pg-num {
  font-size: 10.5px;
  color: var(--mari-ink);
  font-weight: 700;
}

.pg-text {
  margin: 6px 0 0;
  white-space: pre-wrap;
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.45;
  color: var(--ink);
}

.pyq-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.pyq-filters select {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--ink);
  font: inherit;
  font-size: 12.5px;
}

.q-item {
  padding: 13px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--sunk);
  display: grid;
  gap: 8px;
}

.q-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.inspect-btn {
  margin-left: auto;
}

.q-txt {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  white-space: pre-wrap;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  font-size: 12px;
}

.prep-kpi {
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--sunk);
  display: grid;
  gap: 3px;
}

.prep-kpi strong {
  font-size: 24px;
}

.dist-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: var(--ink-2);
}

.err-box,
.loading-box {
  padding: 16px;
  border-radius: 10px;
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.loading-box {
  border-color: var(--line-strong);
  background: var(--sunk);
}

.muted,
.empty-msg {
  font-size: 13.5px;
  color: var(--ink-3);
}

@media (max-width: 900px) {
  .master-detail {
    grid-template-columns: minmax(0, 1fr);
  }
}

.q-txt,
.q-detail-box,
.pg-text {
  overflow-wrap: anywhere;
}

@media (max-width: 900px) {
  /* Below 16px, iOS zooms the page when a field is focused. */
  .search-input,
  .pyq-filters select {
    font-size: 16px;
  }

  .pyq-filters select {
    max-width: 100%;
  }
}
</style>
