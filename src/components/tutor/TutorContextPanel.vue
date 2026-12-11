<template>
  <div v-if="mobileOpen" class="ctx-scrim" aria-hidden="true" @click="emit('close')" />
  <aside
    v-if="open || mobileOpen"
    class="ctx"
    :class="{ 'mobile-open': mobileOpen }"
    aria-label="Course and document context"
  >
    <header class="ctx-head">
      <div class="ctx-head-copy">
        <span class="ctx-kicker mono">Context Rail</span>
        <h2>Learning Context</h2>
      </div>
      <button
        type="button"
        class="ctx-close"
        aria-label="Close context panel"
        @click="emit('close')"
      >
        <LineIcon name="close" />
      </button>
    </header>

    <div class="ctx-scroll">
      <!-- Active Course -->
      <section v-if="activeCourse" class="ctx-sec" aria-labelledby="ctx-course-h">
        <div class="sec-row">
          <h3 id="ctx-course-h" class="ctx-kicker mono">Active Course</h3>
          <button
            type="button"
            class="pin-btn"
            :class="{ pinned: isCoursePinned }"
            @click="toggleCoursePin(activeCourse.code)"
          >
            {{ isCoursePinned ? 'Pinned' : 'Pin course' }}
          </button>
        </div>

        <div class="course-box">
          <div class="course-box-top">
            <span class="mono c-code">{{ activeCourse.code }}</span>
            <span class="mono c-lvl">{{ activeCourse.track || 'Course' }}</span>
          </div>
          <p class="c-name">{{ activeCourse.name }}</p>
          <p v-if="activeCourse.desc" class="c-desc">{{ activeCourse.desc }}</p>
          <div class="c-stats mono">
            <span>{{ activeCourse.notes?.length || 0 }} notes</span>
            <span>·</span>
            <span>{{ activeCourse.pyqs?.length || 0 }} PYQs</span>
          </div>
          <a
            :href="courseUrl(tutorState.activeBranch, activeCourse.code)"
            target="_blank"
            rel="noopener noreferrer"
            class="c-ext"
          >
            <span>IITM BS Course Page</span>
            <LineIcon name="external" />
          </a>
        </div>
      </section>

      <!-- Course Weeks -->
      <section v-if="activeCourseWeeks.length" class="ctx-sec" aria-labelledby="ctx-weeks-h">
        <div class="sec-row">
          <h3 id="ctx-weeks-h" class="ctx-kicker mono">Course Weeks</h3>
          <button
            v-if="tutorState.selectedWeek != null"
            type="button"
            class="clear-link"
            @click="tutorState.selectedWeek = null"
          >
            All
          </button>
        </div>
        <div class="week-grid">
          <button
            v-for="wk in activeCourseWeeks"
            :key="wk.week"
            type="button"
            class="wk-chip mono"
            :class="{ on: tutorState.selectedWeek === wk.week }"
            :aria-pressed="tutorState.selectedWeek === wk.week"
            @click="toggleWeek(wk.week)"
          >
            W{{ wk.week }} <small>{{ wk.count }}</small>
          </button>
        </div>
      </section>

      <!-- Available Documents -->
      <section v-if="activeCourse" class="ctx-sec" aria-labelledby="ctx-docs-h">
        <div class="sec-row">
          <h3 id="ctx-docs-h" class="ctx-kicker mono">Available Documents</h3>
          <div class="doc-tabs" role="tablist" aria-label="Document type">
            <button
              type="button"
              role="tab"
              :aria-selected="docTab === 'notes'"
              :class="{ on: docTab === 'notes' }"
              @click="docTab = 'notes'"
            >
              Notes ({{ filteredNotes.length }})
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="docTab === 'pyqs'"
              :class="{ on: docTab === 'pyqs' }"
              @click="docTab = 'pyqs'"
            >
              PYQs ({{ activeCourse.pyqs?.length || 0 }})
            </button>
          </div>
        </div>

        <ul v-if="shownDocs.length" class="doc-list">
          <li v-for="doc in shownDocs" :key="doc.link" class="doc-item">
            <label class="doc-check">
              <input
                type="checkbox"
                :checked="tutorState.attachedDocLinks.includes(doc.link)"
                @change="toggleDocAttachment(doc.link)"
              />
              <span class="doc-copy">
                <span class="doc-title">{{ doc.title }}</span>
                <span class="doc-sub mono">
                  <template v-if="doc.week">Week {{ doc.week }}</template>
                  <template v-if="doc.author"> · {{ doc.author }}</template>
                  <template v-if="doc.exam">{{ doc.exam }}</template>
                  <template v-if="doc.term?.label"> · {{ doc.term.label }}</template>
                </span>
              </span>
            </label>
            <a
              :href="doc.link"
              target="_blank"
              rel="noopener noreferrer"
              class="doc-open"
              :aria-label="`Open ${doc.title}`"
              title="Open document"
            >
              <LineIcon name="external" />
            </a>
          </li>
        </ul>
        <p v-else class="ctx-empty">
          No {{ docTab === 'notes' ? 'notes' : 'PYQs' }} indexed for this selection yet.
        </p>
      </section>

      <!-- Upcoming Term Dates -->
      <section class="ctx-sec" aria-labelledby="ctx-term-h">
        <h3 id="ctx-term-h" class="ctx-kicker mono">Term {{ termSnapshot.term.label }} Schedule</h3>
        <ul class="date-list">
          <li v-for="d in termSnapshot.dates" :key="d.id" class="date-row">
            <span class="date-lbl">{{ d.label }}</span>
            <span class="date-val mono">{{ fmtDate(d.at) }}</span>
          </li>
        </ul>
      </section>
    </div>
  </aside>
</template>

<script setup>
import { computed, ref } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import { courseUrl } from '../../data/branches.js';
import { fmtDate } from '../../lib/courses.js';
import { isMine } from '../../lib/store.js';
import {
  activeCourse,
  activeCourseWeeks,
  termSnapshot,
  toggleCoursePin,
  toggleDocAttachment,
  tutorState,
} from '../../lib/tutorStore.js';

defineProps({
  open: Boolean,
  mobileOpen: Boolean,
});

const emit = defineEmits(['close']);
const docTab = ref('notes');

const isCoursePinned = computed(() =>
  activeCourse.value ? isMine(activeCourse.value.code) : false
);

const filteredNotes = computed(() => {
  const list = activeCourse.value?.notes || [];
  if (tutorState.selectedWeek == null) return list;
  return list.filter((n) => n.week === tutorState.selectedWeek);
});

const shownDocs = computed(() => {
  if (docTab.value === 'notes') return filteredNotes.value.slice(0, 30);
  return (activeCourse.value?.pyqs || []).slice(0, 30);
});

function toggleWeek(wk) {
  tutorState.selectedWeek = tutorState.selectedWeek === wk ? null : wk;
}
</script>

<style scoped>
.ctx-scrim {
  display: none;
}

.ctx {
  width: 316px;
  flex-shrink: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--sunk);
  border-left: 1px solid var(--line);
}

.ctx-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 16px;
  border-bottom: 1px solid var(--line);
}

.ctx-head-copy {
  display: grid;
  gap: 1px;
}

.ctx-kicker {
  margin: 0;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: var(--ink-3);
}

.ctx-head h2 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 750;
  color: var(--ink);
}

.ctx-close {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
}

.ctx-close :deep(.ic) {
  width: 14px;
  height: 14px;
}

.ctx-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px 24px;
  display: grid;
  align-content: start;
  gap: 20px;
}

.ctx-sec {
  display: grid;
  gap: 8px;
}

.sec-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pin-btn,
.clear-link {
  padding: 2px 8px;
  border-radius: 99px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink-2);
  font-size: 11px;
  font-weight: 650;
}

.pin-btn.pinned {
  background: var(--mari-soft);
  color: var(--mari-ink);
  border-color: color-mix(in srgb, var(--mari-ink) 35%, transparent);
}

.course-box {
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 6px;
}

.course-box-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
}

.c-code {
  font-weight: 700;
  color: var(--mari-ink);
}

.c-lvl {
  text-transform: uppercase;
  color: var(--ink-3);
}

.c-name {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}

.c-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--ink-2);
}

.c-stats {
  display: flex;
  gap: 6px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.c-ext {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 2px;
  font-size: 12px;
  font-weight: 650;
  color: var(--mari-ink);
  text-decoration: none;
}

.c-ext:hover {
  text-decoration: underline;
}

.c-ext :deep(.ic) {
  width: 12px;
  height: 12px;
}

.week-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.wk-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 11.5px;
  font-weight: 650;
}

.wk-chip small {
  color: var(--ink-3);
}

.wk-chip.on {
  background: var(--mari-soft);
  color: var(--mari-ink);
  border-color: var(--mari-ink);
}

.doc-tabs {
  display: inline-flex;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--card);
  padding: 2px;
}

.doc-tabs button {
  padding: 3px 8px;
  border-radius: 6px;
  border: 0;
  background: transparent;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-2);
}

.doc-tabs button.on {
  background: var(--mari-soft);
  color: var(--mari-ink);
}

.doc-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 5px;
}

.doc-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--card);
}

.doc-check {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  cursor: pointer;
}

.doc-check input {
  margin-top: 3px;
  accent-color: var(--mari);
}

.doc-copy {
  display: grid;
  min-width: 0;
  gap: 1px;
}

.doc-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.doc-sub {
  font-size: 10.5px;
  color: var(--ink-3);
}

.doc-open {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  border-radius: 6px;
  color: var(--ink-3);
}

.doc-open:hover {
  background: var(--sunk);
  color: var(--ink);
}

.doc-open :deep(.ic) {
  width: 13px;
  height: 13px;
}

.ctx-empty {
  margin: 0;
  font-size: 12.5px;
  color: var(--ink-3);
}

.date-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
}

.date-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--card);
  font-size: 12px;
}

.date-lbl {
  font-weight: 600;
  color: var(--ink);
}

.date-val {
  color: var(--ink-2);
}

@media (max-width: 1020px) {
  .ctx-scrim {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 39;
    background: color-mix(in srgb, var(--ink) 35%, transparent);
  }

  .ctx {
    position: fixed;
    inset: 0 0 0 auto;
    z-index: 40;
    width: min(330px, 88vw);
    box-shadow: var(--shadow);
  }

  .ctx:not(.mobile-open) {
    display: none;
  }
}
</style>
