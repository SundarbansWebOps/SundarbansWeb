<template>
  <section class="view" aria-labelledby="pyqs-h">
    <div class="view-in">
      <header class="view-head">
        <div>
          <span class="kicker mono">Exam Archive</span>
          <h1 id="pyqs-h">Previous Year Questions</h1>
          <p class="sub">
            {{ allPyqs.length }} verified past papers across IITM BS courses. Filter by course or
            exam stage, open the paper, or send it directly to AI Tutor.
          </p>
        </div>

        <div class="filters">
          <select v-model="courseFilter" aria-label="Filter by course">
            <option value="ALL">All courses ({{ coursesWithPyqs.length }})</option>
            <option v-for="c in coursesWithPyqs" :key="c.code" :value="c.code">
              {{ c.code }} · {{ c.short }} ({{ c.pyqs.length }})
            </option>
          </select>

          <select v-model="examFilter" aria-label="Filter by exam">
            <option v-for="ex in EXAM_OPTIONS" :key="ex" :value="ex">{{ ex }}</option>
          </select>

          <input
            v-model="searchText"
            type="search"
            placeholder="Search term or title…"
            aria-label="Search PYQs"
          />
        </div>
      </header>

      <p class="count-line mono">
        Showing {{ shownPyqs.length }} of {{ filteredPyqs.length }} matching papers
      </p>

      <ul v-if="shownPyqs.length" class="pyq-list">
        <li v-for="p in shownPyqs" :key="`${p.courseCode}-${p.link}-${p.title}`" class="pyq-row">
          <div class="pyq-info">
            <div class="pyq-badges mono">
              <span class="code-pill">{{ p.courseCode }}</span>
              <span class="exam-pill">{{ p.exam }}</span>
              <span v-if="p.term?.label" class="term-pill">{{ p.term.label }}</span>
              <span v-if="p.set" class="set-pill">{{ p.set }}</span>
            </div>
            <h3>{{ p.title }}</h3>
            <p class="course-sub">{{ p.courseName }}</p>
          </div>
          <div class="pyq-acts">
            <button type="button" class="tutor-btn" @click="solveInTutor(p)">
              <LineIcon name="spark" />
              <span>Ask Tutor</span>
            </button>
            <a :href="p.link" target="_blank" rel="noopener noreferrer" class="paper-btn">
              <span>Open Paper</span>
              <LineIcon name="external" />
            </a>
          </div>
        </li>
      </ul>
      <p v-else class="empty-msg">No PYQs matched your filters.</p>

      <div v-if="filteredPyqs.length > limit" class="more-wrap">
        <button type="button" class="more-btn" @click="limit += 60">
          Show more ({{ filteredPyqs.length - limit }} remaining)
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import { courses } from '../../lib/courses.js';
import { allPyqs, selectCourse, toggleDocAttachment, tutorState } from '../../lib/tutorStore.js';

const EXAM_OPTIONS = ['All Exams', 'Quiz 1', 'Quiz 2', 'End term', 'OPPE'];

const courseFilter = ref('ALL');
const examFilter = ref('All Exams');
const searchText = ref('');
const limit = ref(60);

const coursesWithPyqs = computed(() => courses.filter((c) => (c.pyqs?.length || 0) > 0));

const filteredPyqs = computed(() => {
  const q = searchText.value.trim().toLowerCase();
  return allPyqs.value.filter((p) => {
    if (courseFilter.value !== 'ALL' && p.courseCode !== courseFilter.value) return false;
    if (examFilter.value !== 'All Exams' && p.exam !== examFilter.value) return false;
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.courseName.toLowerCase().includes(q) ||
      p.courseCode.toLowerCase().includes(q)
    );
  });
});

const shownPyqs = computed(() => filteredPyqs.value.slice(0, limit.value));

function solveInTutor(p) {
  selectCourse(p.courseCode, { openInChat: true });
  if (!tutorState.attachedDocLinks.includes(p.link)) {
    toggleDocAttachment(p.link);
  }
  tutorState.selectedMode = 'pyq';
  tutorState.composerDraft = `Help me prepare for and solve "${p.title}" in ${p.courseName} (${p.courseCode}).`;
}
</script>

<style scoped>
.view {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: clamp(18px, 3vw, 32px);
}

.view-in {
  max-width: 1040px;
  margin: 0 auto;
  display: grid;
  gap: 18px;
}

.kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--mari-ink);
}

.view-head {
  display: grid;
  gap: 14px;
}

.view-head h1 {
  margin: 4px 0 6px;
  font-size: clamp(26px, 3.2vw, 34px);
  font-weight: 750;
  letter-spacing: -0.03em;
  color: var(--ink);
}

.sub {
  margin: 0;
  max-width: 62ch;
  font-size: 14px;
  color: var(--ink-2);
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.filters select,
.filters input {
  padding: 8px 12px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font: inherit;
  font-size: 13px;
}

.filters input {
  min-width: 210px;
  flex: 1;
  max-width: 300px;
}

.count-line {
  margin: 0;
  font-size: 11.5px;
  color: var(--ink-3);
}

.pyq-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.pyq-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--card);
}

.pyq-info {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.pyq-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 700;
}

.code-pill {
  padding: 1px 7px;
  border-radius: 99px;
  background: var(--mari-soft);
  color: var(--mari-ink);
}

.exam-pill,
.term-pill,
.set-pill {
  padding: 1px 7px;
  border-radius: 99px;
  background: var(--sunk);
  border: 1px solid var(--line);
  color: var(--ink-2);
}

.pyq-info h3 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 700;
  color: var(--ink);
}

.course-sub {
  margin: 0;
  font-size: 12.5px;
  color: var(--ink-2);
}

.pyq-acts {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tutor-btn,
.paper-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 650;
  text-decoration: none;
}

.tutor-btn {
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--ink);
}

.paper-btn {
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  background: var(--mari);
  color: var(--on-mari);
}

.tutor-btn :deep(.ic),
.paper-btn :deep(.ic) {
  width: 13px;
  height: 13px;
}

.empty-msg {
  margin: 0;
  font-size: 14px;
  color: var(--ink-3);
}

.more-wrap {
  display: flex;
  justify-content: center;
}

.more-btn {
  padding: 8px 16px;
  border-radius: 99px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font-size: 13px;
  font-weight: 650;
}
</style>
