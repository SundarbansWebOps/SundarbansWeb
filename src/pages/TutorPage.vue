<template>
  <div class="tutor-shell">
    <!-- Left Navigation Sidebar -->
    <TutorSidebar
      :collapsed="sidebarCollapsed && !mobileNavOpen"
      :mobile-open="mobileNavOpen"
      :theme="theme"
      @toggle-collapse="sidebarCollapsed = !sidebarCollapsed"
      @close-mobile="mobileNavOpen = false"
      @open-settings="openSettings"
      @toggle-theme="toggleTheme"
    />

    <!-- Main Workspace Column -->
    <div class="ws-main">
      <!-- Header Bar matching reference badges -->
      <header class="ws-bar">
        <div class="bar-left">
          <button
            type="button"
            class="bar-btn mobile-menu-btn"
            aria-label="Open navigation sidebar"
            @click="mobileNavOpen = true"
          >
            <LineIcon name="sidebar" />
          </button>
          <div class="bar-crumb">
            <span class="bar-kicker">Sundarbans AI Tutor</span>
            <span class="sep" aria-hidden="true">/</span>
            <span class="bar-section">{{ sectionTitle }}</span>
          </div>
        </div>

        <div class="bar-right">
          <span class="brand-badge mono">IIT MADRAS · SUNDARBANS INTELLIGENCE</span>

          <button
            type="button"
            class="count-pill"
            title="Browse live backend courses and documents"
            @click="tutorState.activeSection = 'courses'"
          >
            <LineIcon name="book" />
            <span class="mono">
              {{ tutorState.courses.length }} Courses · {{ availableCourseDocsCount }} Docs
            </span>
          </button>

          <button
            v-if="tutorState.activeSection === 'chat'"
            type="button"
            class="pad-pill"
            :class="{ on: tutorState.roughPadOpen }"
            :aria-expanded="tutorState.roughPadOpen"
            @click="tutorState.roughPadOpen = !tutorState.roughPadOpen"
          >
            <LineIcon name="sliders" />
            <span>Pinboard</span>
          </button>
        </div>
      </header>

      <!-- Workspace Body + Collapsible Right Rough Pad -->
      <div class="ws-content-row">
        <main id="main-content" class="ws-body" tabindex="-1">
          <template v-if="tutorState.activeSection === 'chat'">
            <TutorChat
              v-if="tutorState.activeMessages.length || tutorState.historyLoading"
              :messages="tutorState.activeMessages"
              @send="handleSend"
              @stop="abortActiveGeneration"
              @retry="handleRetry"
            />
            <TutorWelcome v-else @send="handleSend" />
          </template>

          <TutorCoursesView v-else-if="tutorState.activeSection === 'courses'" />
          <TutorPracticeView v-else-if="tutorState.activeSection === 'practice'" />
          <TutorMockTestsView v-else-if="tutorState.activeSection === 'mock-tests'" />
          <TutorAnalyticsView v-else-if="tutorState.activeSection === 'analytics'" />
        </main>

        <TutorRoughPad v-if="tutorState.roughPadOpen && tutorState.activeSection === 'chat'" />
      </div>
    </div>

    <!-- Settings Modal -->
    <TutorSettingsModal
      v-if="settingsOpen"
      :theme="theme"
      @close="settingsOpen = false"
      @toggle-theme="toggleTheme"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import LineIcon from '../components/site/LineIcon.vue';
import TutorAnalyticsView from '../components/tutor/TutorAnalyticsView.vue';
import TutorChat from '../components/tutor/TutorChat.vue';
import TutorCoursesView from '../components/tutor/TutorCoursesView.vue';
import TutorMockTestsView from '../components/tutor/TutorMockTestsView.vue';
import TutorPracticeView from '../components/tutor/TutorPracticeView.vue';
import TutorRoughPad from '../components/tutor/TutorRoughPad.vue';
import TutorSettingsModal from '../components/tutor/TutorSettingsModal.vue';
import TutorSidebar from '../components/tutor/TutorSidebar.vue';
import TutorWelcome from '../components/tutor/TutorWelcome.vue';
import { postTutorChat } from '../lib/tutorApi.js';
import {
  abortActiveGeneration,
  activeCourse,
  availableCourseDocsCount,
  loadCatalog,
  loadSessionHistory,
  recordThreadSummary,
  setActiveAbort,
  tutorState,
} from '../lib/tutorStore.js';
import { theme, toggleTheme } from '../lib/theme.js';

const route = useRoute();
const router = useRouter();

const sidebarCollapsed = ref(false);
const mobileNavOpen = ref(false);
const settingsOpen = ref(false);

const SECTION_LABELS = {
  chat: 'Chat',
  courses: 'Courses',
  practice: 'Practice',
  'mock-tests': 'Mock Tests',
  analytics: 'Analytics',
};

const sectionTitle = computed(() => SECTION_LABELS[tutorState.activeSection] || 'Chat');

function openSettings() {
  mobileNavOpen.value = false;
  settingsOpen.value = true;
}

// On the window: Safari doesn't focus a clicked button, so the key may not start in the page.
function onEscape(e) {
  if (e.key !== 'Escape') return;
  if (settingsOpen.value) settingsOpen.value = false;
  else mobileNavOpen.value = false;
}

async function dispatchTurn(questionText, assistantMsg) {
  const controller = new AbortController();
  setActiveAbort(controller);
  tutorState.isGenerating = true;

  try {
    const data = await postTutorChat(
      {
        sessionId: tutorState.sessionId,
        message: questionText,
        mode: tutorState.selectedMode || 'LEARN',
        courseCode: activeCourse.value?.courseCode || tutorState.selectedCourseCode || undefined,
        weekNumber: tutorState.selectedWeek ?? undefined,
      },
      controller.signal
    );

    if (data?.sessionId) {
      tutorState.sessionId = data.sessionId;
    }
    assistantMsg.content = data?.answer || '';
    assistantMsg.provider = data?.provider || null;
    assistantMsg.visuals = Array.isArray(data?.visuals) ? data.visuals : [];
    assistantMsg.sources = Array.isArray(data?.sources) ? data.sources : [];
    assistantMsg.status = 'done';
    recordThreadSummary(
      tutorState.sessionId,
      questionText,
      activeCourse.value?.courseCode || tutorState.selectedCourseCode || null
    );
  } catch (err) {
    if (err?.name === 'AbortError') {
      assistantMsg.status = 'error';
      assistantMsg.error = 'Request cancelled.';
    } else {
      assistantMsg.status = 'error';
      assistantMsg.error = err?.message || 'Unable to reach AI Tutor gateway.';
    }
  } finally {
    tutorState.isGenerating = false;
    setActiveAbort(null);
  }
}

async function handleSend(text) {
  const clean = String(text || '').trim();
  if (!clean || tutorState.isGenerating) return;

  const ctxParts = [];
  if (tutorState.selectedCourseCode) ctxParts.push(tutorState.selectedCourseCode);
  if (tutorState.selectedWeek != null) ctxParts.push(`Week ${tutorState.selectedWeek}`);
  if (tutorState.selectedMode) ctxParts.push(tutorState.selectedMode);

  const userMsg = {
    id: crypto.randomUUID(),
    role: 'user',
    content: clean,
    contextLabel: ctxParts.join(' · '),
    createdAt: new Date().toISOString(),
  };

  const assistantMsg = reactive({
    id: crypto.randomUUID(),
    role: 'assistant',
    content: '',
    courseCode: tutorState.selectedCourseCode || null,
    mode: tutorState.selectedMode,
    status: 'streaming',
    visuals: [],
    sources: [],
    createdAt: new Date().toISOString(),
    retryPrompt: clean,
  });

  tutorState.activeMessages.push(userMsg, assistantMsg);
  tutorState.composerDraft = '';

  await dispatchTurn(clean, assistantMsg);
}

async function handleRetry(msgId) {
  if (tutorState.isGenerating) return;
  const idx = tutorState.activeMessages.findIndex((m) => m.id === msgId);
  if (idx === -1) return;
  const target = tutorState.activeMessages[idx];
  const prevUser = [...tutorState.activeMessages.slice(0, idx)]
    .reverse()
    .find((m) => m.role === 'user');
  const prompt = target.retryPrompt || prevUser?.content;
  if (!prompt) return;

  target.content = '';
  target.error = '';
  target.visuals = [];
  target.sources = [];
  target.status = 'streaming';
  await dispatchTurn(prompt, target);
}

onBeforeUnmount(() => window.removeEventListener('keydown', onEscape));

onMounted(async () => {
  window.addEventListener('keydown', onEscape);
  await Promise.allSettled([loadCatalog(), loadSessionHistory(tutorState.sessionId)]);
  if (route.query.ask === '1' && tutorState.composerDraft.trim()) {
    const draft = tutorState.composerDraft.trim();
    router.replace({ path: '/lounge/tutor' });
    handleSend(draft);
  }
});
</script>

<style scoped>
.tutor-shell {
  display: flex;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);
}

.ws-main {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.ws-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 48px;
  flex-shrink: 0;
  padding: 0 20px;
  border-bottom: 1px solid var(--line);
  background: var(--paper);
}

.bar-left,
.bar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.bar-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--ink);
}

.mobile-menu-btn {
  display: none;
}

.bar-btn :deep(.ic) {
  width: 16px;
  height: 16px;
}

.bar-crumb {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  font-size: 13.5px;
}

.bar-kicker {
  color: var(--ink-3);
  font-weight: 550;
  white-space: nowrap;
}

.sep {
  color: var(--ink-3);
}

.bar-section {
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}

.brand-badge {
  padding: 4px 10px;
  border-radius: 99px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--ink-2);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  white-space: nowrap;
}

.count-pill,
.pad-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 99px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 11.5px;
  font-weight: 650;
  white-space: nowrap;
}

.count-pill:hover,
.pad-pill:hover,
.pad-pill.on {
  border-color: var(--mari-ink);
  background: var(--mari-soft);
  color: var(--ink);
}

.count-pill :deep(.ic),
.pad-pill :deep(.ic) {
  width: 13px;
  height: 13px;
}

.ws-content-row {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
}

.ws-body {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  outline: none;
}

@media (max-width: 900px) {
  .mobile-menu-btn {
    display: grid;
  }

  .ws-bar {
    padding: 0 14px;
  }

  .bar-kicker,
  .sep,
  .brand-badge {
    display: none;
  }
}

@media (max-width: 560px) {
  .count-pill {
    display: none;
  }
}

@media (max-width: 900px) {
  .bar-btn {
    width: 40px;
    height: 40px;
  }

  .count-pill,
  .pad-pill {
    min-height: 36px;
  }
}
</style>
