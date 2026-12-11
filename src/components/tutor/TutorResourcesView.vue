<template>
  <section class="view" aria-labelledby="res-h">
    <div class="view-in">
      <header class="view-head">
        <div>
          <span class="kicker mono">Study Corner Index</span>
          <h1 id="res-h">Study Resources</h1>
          <p class="sub">
            {{ allStudyNotes.length }} verified notes and official IITM BS portals, handbooks, and
            term {{ termSnapshot.term.label }} exam dates.
          </p>
        </div>
        <div class="filters">
          <select v-model="courseFilter" aria-label="Filter notes by course">
            <option value="ALL">All courses</option>
            <option v-for="c in coursesWithNotes" :key="c.code" :value="c.code">
              {{ c.code }} · {{ c.short }} ({{ c.notes.length }})
            </option>
          </select>
          <input
            v-model="searchText"
            type="search"
            placeholder="Filter by topic, week or author…"
            aria-label="Search study notes"
          />
        </div>
      </header>

      <!-- Official IITM Tools & Term Dates -->
      <section class="tools-sec" aria-labelledby="tools-h">
        <h2 id="tools-h" class="sec-kicker mono">Official Portals & Term Schedule</h2>
        <div class="tools-grid">
          <template v-for="t in termSnapshot.tools" :key="t.id">
            <RouterLink v-if="t.internal" :to="t.href.replace(/^\/?#/, '')" class="tool-card">
              <LineIcon :name="t.icon" />
              <div>
                <strong>{{ t.label }}</strong>
                <small>{{ t.hint }}</small>
              </div>
            </RouterLink>
            <a v-else :href="t.href" target="_blank" rel="noopener noreferrer" class="tool-card">
              <LineIcon :name="t.icon" />
              <div>
                <strong>{{ t.label }}</strong>
                <small>{{ t.hint }}</small>
              </div>
            </a>
          </template>
        </div>
      </section>

      <!-- Notes list -->
      <section class="notes-sec" aria-labelledby="notes-h">
        <h2 id="notes-h" class="sec-kicker mono">
          Course Notes ({{ shownNotes.length }} of {{ filteredNotes.length }})
        </h2>
        <ul v-if="shownNotes.length" class="notes-list">
          <li v-for="n in shownNotes" :key="`${n.courseCode}-${n.link}`" class="note-row">
            <div class="note-copy">
              <div class="note-badges mono">
                <span class="code-pill">{{ n.courseCode }}</span>
                <span v-if="n.week" class="wk-pill">Week {{ n.week }}</span>
                <span v-if="n.author" class="auth-pill">{{ n.author }}</span>
              </div>
              <h3>{{ n.title }}</h3>
            </div>
            <div class="note-acts">
              <button type="button" class="tutor-btn" @click="summarizeNote(n)">
                <LineIcon name="spark" />
                <span>Summarize</span>
              </button>
              <a :href="n.link" target="_blank" rel="noopener noreferrer" class="open-btn">
                <span>Open</span>
                <LineIcon name="external" />
              </a>
            </div>
          </li>
        </ul>
        <p v-else class="empty-msg">No notes matched your filter.</p>

        <div v-if="filteredNotes.length > limit" class="more-wrap">
          <button type="button" class="more-btn" @click="limit += 50">
            Show more ({{ filteredNotes.length - limit }} remaining)
          </button>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import { courses } from '../../lib/courses.js';
import {
  allStudyNotes,
  selectCourse,
  termSnapshot,
  toggleDocAttachment,
  tutorState,
} from '../../lib/tutorStore.js';

const courseFilter = ref('ALL');
const searchText = ref('');
const limit = ref(50);

const coursesWithNotes = computed(() => courses.filter((c) => (c.notes?.length || 0) > 0));

const filteredNotes = computed(() => {
  const q = searchText.value.trim().toLowerCase();
  return allStudyNotes.value.filter((n) => {
    if (courseFilter.value !== 'ALL' && n.courseCode !== courseFilter.value) return false;
    if (!q) return true;
    return (
      n.title.toLowerCase().includes(q) ||
      n.author.toLowerCase().includes(q) ||
      n.courseName.toLowerCase().includes(q) ||
      n.courseCode.toLowerCase().includes(q)
    );
  });
});

const shownNotes = computed(() => filteredNotes.value.slice(0, limit.value));

function summarizeNote(n) {
  selectCourse(n.courseCode, { openInChat: true });
  if (!tutorState.attachedDocLinks.includes(n.link)) {
    toggleDocAttachment(n.link);
  }
  tutorState.selectedMode = 'summarize';
  tutorState.composerDraft = `Summarize "${n.title}" for ${n.courseName} (${n.courseCode}) into key concepts, formulas, and exam pitfalls.`;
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
  gap: 22px;
}

.kicker,
.sec-kicker {
  margin: 0;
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
  min-width: 220px;
  flex: 1;
  max-width: 320px;
}

.tools-sec,
.notes-sec {
  display: grid;
  gap: 10px;
}

.tools-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.tool-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--card);
  text-decoration: none;
  color: var(--ink);
}

.tool-card:hover {
  border-color: var(--mari-ink);
  background: var(--sunk);
}

.tool-card :deep(.ic) {
  width: 18px;
  height: 18px;
  color: var(--mari-ink);
  flex-shrink: 0;
  margin-top: 2px;
}

.tool-card strong {
  display: block;
  font-size: 13.5px;
}

.tool-card small {
  font-size: 12px;
  color: var(--ink-2);
}

.notes-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.note-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 11px;
  border: 1px solid var(--line);
  background: var(--card);
}

.note-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.note-badges {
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

.wk-pill,
.auth-pill {
  padding: 1px 7px;
  border-radius: 99px;
  background: var(--sunk);
  border: 1px solid var(--line);
  color: var(--ink-2);
}

.note-copy h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}

.note-acts {
  display: flex;
  gap: 8px;
}

.tutor-btn,
.open-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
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

.open-btn {
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  background: var(--mari);
  color: var(--on-mari);
}

.tutor-btn :deep(.ic),
.open-btn :deep(.ic) {
  width: 13px;
  height: 13px;
}

.empty-msg {
  margin: 0;
  font-size: 13.5px;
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

@media (max-width: 860px) {
  .tools-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .tools-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
