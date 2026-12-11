<template>
  <div class="tfl-wrap">
    <Transition name="tfl-pop">
      <section
        v-if="open"
        class="tfl-card"
        role="dialog"
        aria-label="AI Tutor quick launcher"
        @keydown.esc="open = false"
      >
        <header class="tfl-head">
          <div class="tfl-title">
            <span class="tfl-mark" aria-hidden="true">
              <LineIcon name="spark" />
            </span>
            <div>
              <strong>Sundarbans AI Tutor</strong>
              <small>Personal Learning Companion</small>
            </div>
          </div>
          <button
            type="button"
            class="tfl-close"
            aria-label="Minimize AI Tutor launcher"
            @click="open = false"
          >
            <LineIcon name="close" />
          </button>
        </header>

        <p class="tfl-copy">
          Ask about a concept, browse IITM BS courses, or walk through Previous Year Questions in
          the full-screen study workspace.
        </p>

        <form class="tfl-form" @submit.prevent="launchWithQuery">
          <input
            v-model="quickPrompt"
            type="text"
            class="tfl-input"
            placeholder="Ask a quick question…"
            aria-label="Quick question for AI Tutor"
          />
          <button type="submit" class="tfl-send" aria-label="Ask in AI Tutor">
            <LineIcon name="arrow" />
          </button>
        </form>

        <div class="tfl-links">
          <button type="button" class="tfl-chip" @click="goSection('courses')">Courses</button>
          <button type="button" class="tfl-chip" @click="goSection('practice')">Practice</button>
          <button type="button" class="tfl-chip" @click="goSection('mock-tests')">
            Mock Tests
          </button>
        </div>

        <RouterLink to="/lounge/tutor" class="tfl-cta" @click="open = false">
          <LineIcon name="spark" />
          <span>Open Full AI Workspace</span>
        </RouterLink>
      </section>
    </Transition>

    <button
      type="button"
      class="tfl-fab"
      :class="{ active: open }"
      :aria-expanded="open"
      aria-label="Open Sundarbans AI Tutor"
      @click="open = !open"
    >
      <span class="tfl-fab-icon" aria-hidden="true">
        <LineIcon :name="open ? 'close' : 'spark'" />
      </span>
      <span class="tfl-fab-label">AI Tutor</span>
    </button>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import LineIcon from '../site/LineIcon.vue';
import { setSection, tutorState } from '../../lib/tutorStore.js';

const router = useRouter();
const open = ref(false);
const quickPrompt = ref('');

function launchWithQuery() {
  const q = quickPrompt.value.trim();
  open.value = false;
  setSection('chat');
  if (q) {
    tutorState.composerDraft = q;
    quickPrompt.value = '';
    router.push({ path: '/lounge/tutor', query: { ask: '1' } });
  } else {
    router.push('/lounge/tutor');
  }
}

function goSection(sec) {
  open.value = false;
  setSection(sec);
  router.push('/lounge/tutor');
}
</script>

<style scoped>
.tfl-wrap {
  position: fixed;
  right: 22px;
  bottom: 22px;
  z-index: 35;
  display: grid;
  justify-items: end;
  gap: 12px;
}

.tfl-fab {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 10px 16px 10px 12px;
  border-radius: 99px;
  border: 1.5px solid var(--keyline, var(--line-strong));
  background: var(--paper, var(--card));
  color: var(--t-1, var(--ink));
  box-shadow: var(--sheet-shadow, var(--shadow));
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.01em;
  transition:
    transform 0.25s var(--ease-spring),
    background 0.2s,
    border-color 0.2s;
}

.tfl-fab:hover {
  transform: translateY(-2px);
  border-color: var(--mari-ink);
}

.tfl-fab.active {
  background: var(--mari);
  color: var(--on-mari);
}

.tfl-fab-icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--mari);
  color: var(--on-mari);
}

.tfl-fab.active .tfl-fab-icon {
  background: var(--on-mari);
  color: var(--mari);
}

.tfl-fab-icon :deep(.ic) {
  width: 15px;
  height: 15px;
}

.tfl-card {
  width: min(330px, calc(100vw - 28px));
  padding: 16px;
  border-radius: 14px;
  border: 1.5px solid var(--keyline, var(--line-strong));
  background: var(--paper, var(--card));
  color: var(--t-1, var(--ink));
  box-shadow: var(--sheet-shadow, var(--shadow));
  display: grid;
  gap: 12px;
}

.tfl-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.tfl-title {
  display: flex;
  align-items: center;
  gap: 9px;
}

.tfl-mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  border: 1px solid color-mix(in srgb, var(--mari-ink) 30%, transparent);
}

.tfl-mark :deep(.ic) {
  width: 16px;
  height: 16px;
}

.tfl-title strong {
  display: block;
  font-size: 14.5px;
  font-weight: 750;
  line-height: 1.15;
}

.tfl-title small {
  display: block;
  font-size: 11px;
  color: var(--t-3, var(--ink-3));
}

.tfl-close {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--t-2, var(--ink-2));
}

.tfl-close :deep(.ic) {
  width: 14px;
  height: 14px;
}

.tfl-copy {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--t-2, var(--ink-2));
}

.tfl-form {
  display: flex;
  gap: 6px;
}

.tfl-input {
  flex: 1;
  min-width: 0;
  padding: 8px 11px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--t-1, var(--ink));
  font: inherit;
  font-size: 13px;
}

.tfl-send {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--t-1, var(--ink));
}

.tfl-send:hover {
  background: var(--mari-soft);
  color: var(--mari-ink);
}

.tfl-send :deep(.ic) {
  width: 15px;
  height: 15px;
}

.tfl-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tfl-chip {
  padding: 4px 10px;
  border-radius: 99px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--t-2, var(--ink-2));
  font-size: 11.5px;
  font-weight: 650;
}

.tfl-chip:hover {
  border-color: var(--mari-ink);
  color: var(--t-1, var(--ink));
}

.tfl-cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 9px 14px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  background: var(--mari);
  color: var(--on-mari);
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}

.tfl-cta :deep(.ic) {
  width: 15px;
  height: 15px;
}

.tfl-pop-enter-active,
.tfl-pop-leave-active {
  transition:
    opacity 0.2s var(--ease-out),
    transform 0.25s var(--ease-spring);
}

.tfl-pop-enter-from,
.tfl-pop-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.97);
}

@media (max-width: 760px) {
  .tfl-wrap {
    right: 14px;
    bottom: calc(var(--tab-h, 64px) + 14px + env(safe-area-inset-bottom));
  }
}

@media (max-width: 900px) {
  /* Below 16px, iOS zooms the page when a field is focused. */
  .tfl-input {
    font-size: 16px;
  }

  .tfl-close,
  .tfl-send {
    width: 40px;
    height: 40px;
  }

  .tfl-chip {
    min-height: 36px;
  }
}
</style>
