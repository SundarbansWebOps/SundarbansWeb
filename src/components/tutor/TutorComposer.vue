<template>
  <div class="comp-shell">
    <!-- Slash Command Palette -->
    <div v-if="showSlashMenu" class="slash-pop" role="listbox" aria-label="Slash commands">
      <button
        v-for="cmd in matchedCommands"
        :key="cmd.cmd"
        type="button"
        class="slash-item"
        @click="applySlashCommand(cmd)"
      >
        <span class="mono slash-key">{{ cmd.cmd }}</span>
        <span class="slash-desc">{{ cmd.desc }}</span>
      </button>
    </div>

    <div class="comp" :class="{ focused, busy: tutorState.isGenerating }">
      <!-- Multiline input matching reference placeholder -->
      <textarea
        ref="inputEl"
        v-model="tutorState.composerDraft"
        class="comp-input"
        rows="1"
        placeholder="Ask the tutor anything... (or press '/' for commands)"
        aria-label="Ask Sundarbans AI Tutor"
        :disabled="tutorState.isGenerating"
        @focus="focused = true"
        @blur="focused = false"
        @input="autoResize"
        @keydown="onKeydown"
      />

      <!-- Bottom control bar matching reference -->
      <div class="comp-foot">
        <div class="ctx-controls">
          <label class="ctx-select-chip">
            <span class="ctx-lbl">Mode:</span>
            <select v-model="tutorState.selectedMode" aria-label="Learning mode">
              <option v-for="m in COMPOSER_MODES" :key="m.id" :value="m.id">
                {{ m.label }}
              </option>
            </select>
          </label>

          <label class="ctx-select-chip">
            <span class="ctx-lbl">Course:</span>
            <select v-model="selectedCourseModel" aria-label="Course context">
              <option value="">General</option>
              <option v-for="c in tutorState.courses" :key="c.courseCode" :value="c.courseCode">
                {{ c.courseCode }} - {{ c.courseName }}
              </option>
            </select>
          </label>

          <label v-if="tutorState.selectedCourseCode && weekOptions.length" class="ctx-select-chip">
            <span class="ctx-lbl">Week:</span>
            <select v-model="tutorState.selectedWeek" aria-label="Week context">
              <option :value="null">All</option>
              <option v-for="w in weekOptions" :key="w.value" :value="w.value">
                {{ w.label }}
              </option>
            </select>
          </label>

          <button
            type="button"
            class="attach-btn"
            :class="{ on: tutorState.roughPadOpen }"
            title="Toggle Rough Pad / Formula Pinboard"
            aria-label="Toggle Rough Pad / Formula Pinboard"
            @click="tutorState.roughPadOpen = !tutorState.roughPadOpen"
          >
            <LineIcon name="paperclip" />
          </button>
        </div>

        <div class="send-controls">
          <button
            v-if="tutorState.isGenerating"
            type="button"
            class="stop-btn"
            aria-label="Stop generating"
            @click="emit('stop')"
          >
            <LineIcon name="pause" />
            <span>Stop</span>
          </button>
          <button
            v-else
            type="button"
            class="ask-cta"
            :disabled="!canSend"
            aria-label="Ask Tutor"
            @click="submit"
          >
            <LineIcon name="spark" />
            <span>Ask Tutor</span>
            <span class="mono enter-k" aria-hidden="true">↵</span>
          </button>
        </div>
      </div>
    </div>

    <p class="disclaimer">
      The tutor can make mistakes. Check important answers against your course materials.
    </p>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import {
  activeCourseWeeks,
  COMPOSER_MODES,
  loadCourseWeeks,
  startNewChat,
  tutorState,
} from '../../lib/tutorStore.js';

const emit = defineEmits(['send', 'stop']);

const focused = ref(false);
const inputEl = ref(null);

const SLASH_COMMANDS = [
  { cmd: '/learn', desc: 'Switch to Learn mode for step-by-step concepts', mode: 'LEARN' },
  {
    cmd: '/revision',
    desc: 'Switch to Quick Revision summaries & checklists',
    mode: 'QUICK_REVISION',
  },
  { cmd: '/pyq', desc: 'Switch to PYQ problem solving & exam pattern analysis', mode: 'PYQ' },
  { cmd: '/doubt', desc: 'Switch to Doubt resolution mode', mode: 'DOUBT' },
  { cmd: '/pinboard', desc: 'Open or close the Rough Pad / Formula Pinboard', action: 'pinboard' },
  { cmd: '/new', desc: 'Start a fresh tutor session', action: 'new' },
];

const canSend = computed(
  () => tutorState.composerDraft.trim().length > 0 && !tutorState.isGenerating
);

const selectedCourseModel = computed({
  get: () => tutorState.selectedCourseCode,
  set: (val) => {
    tutorState.selectedCourseCode = val;
    tutorState.selectedWeek = null;
    if (val) loadCourseWeeks(val);
  },
});

const weekOptions = computed(() => {
  const nums = new Set();
  for (const w of activeCourseWeeks.value) {
    if (w.weekNumber != null) nums.add(w.weekNumber);
  }
  return [...nums].sort((a, b) => a - b).map((n) => ({ value: n, label: `Week ${n}` }));
});

const matchedCommands = computed(() => {
  const d = tutorState.composerDraft.trim().toLowerCase();
  if (!d.startsWith('/')) return [];
  return SLASH_COMMANDS.filter((c) => c.cmd.startsWith(d) || d === '/');
});

const showSlashMenu = computed(
  () => matchedCommands.value.length > 0 && !tutorState.composerDraft.includes(' ')
);

function applySlashCommand(cmd) {
  if (cmd.mode) tutorState.selectedMode = cmd.mode;
  if (cmd.action === 'pinboard') tutorState.roughPadOpen = !tutorState.roughPadOpen;
  if (cmd.action === 'new') startNewChat({ newSession: true });
  tutorState.composerDraft = '';
  nextTick(() => focusInput());
}

function autoResize() {
  const el = inputEl.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
}

watch(
  () => tutorState.composerDraft,
  () => nextTick(autoResize)
);

function onKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    if (showSlashMenu.value && matchedCommands.value.length) {
      e.preventDefault();
      applySlashCommand(matchedCommands.value[0]);
      return;
    }
    e.preventDefault();
    if (canSend.value) submit();
  }
}

function submit() {
  const text = tutorState.composerDraft.trim();
  if (!text || tutorState.isGenerating) return;
  emit('send', text);
}

function focusInput() {
  inputEl.value?.focus();
}

defineExpose({ focusInput });
</script>

<style scoped>
.comp-shell {
  position: relative;
  width: 100%;
  max-width: 780px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

.slash-pop {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(100% + 6px);
  z-index: 25;
  padding: 6px;
  border-radius: 11px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  box-shadow: var(--shadow);
  display: grid;
  gap: 3px;
}

.slash-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: var(--ink);
  text-align: left;
  font-size: 13px;
}

.slash-item:hover {
  background: var(--mari-soft);
}

.slash-key {
  font-weight: 700;
  color: var(--mari-ink);
}

.slash-desc {
  color: var(--ink-2);
}

.comp {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  padding: 13px 15px;
  border-radius: calc(var(--r) + 2px);
  border: 1px solid var(--line-strong);
  background: color-mix(in srgb, var(--card) 94%, transparent);
  backdrop-filter: blur(12px);
  box-shadow: var(--shadow);
  transition:
    border-color 0.2s var(--ease-out),
    box-shadow 0.2s var(--ease-out),
    background 0.2s var(--ease-out);
}

.comp.focused {
  border-color: var(--mari-ink);
  background: var(--card);
  box-shadow:
    0 0 0 3px var(--mari-soft),
    var(--shadow);
}

.comp-input {
  width: 100%;
  min-height: 26px;
  max-height: 180px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 14.5px;
  line-height: 1.5;
  resize: none;
  outline: none;
}

.comp-input::placeholder {
  color: var(--ink-3);
}

.comp-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ctx-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.ctx-select-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sunk);
  cursor: pointer;
}

.ctx-lbl {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.ctx-select-chip select {
  max-width: 175px;
  border: 0;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  outline: none;
}

.attach-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--ink-2);
}

.attach-btn.on,
.attach-btn:hover {
  border-color: var(--mari-ink);
  background: var(--mari-soft);
  color: var(--mari-ink);
}

.attach-btn :deep(.ic) {
  width: 14px;
  height: 14px;
}

.send-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.ask-cta,
.stop-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 700;
  transition:
    transform 0.2s var(--ease-spring),
    opacity 0.15s;
}

.ask-cta {
  border: 1px solid color-mix(in srgb, var(--mari-ink) 40%, transparent);
  background: var(--mari);
  color: var(--on-mari);
}

.ask-cta:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ask-cta:not(:disabled):hover {
  transform: translateY(-1px);
}

.stop-btn {
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  color: var(--verm);
}

.ask-cta :deep(.ic),
.stop-btn :deep(.ic) {
  width: 14px;
  height: 14px;
}

.enter-k {
  font-size: 11px;
  opacity: 0.78;
}

.disclaimer {
  margin: 0;
  text-align: center;
  font-size: 11.5px;
  color: var(--ink-3);
}

@media (max-width: 760px) {
  .ctx-select-chip select {
    max-width: 115px;
  }
}

@media (max-width: 900px) {
  /* Below 16px, iOS zooms the page when a field is focused. */
  .comp-input,
  .ctx-select-chip select {
    font-size: 16px;
  }

  .ctx-select-chip select {
    min-height: 28px;
  }

  .attach-btn {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
  }

  .ask-cta,
  .stop-btn {
    min-height: 40px;
  }

  .slash-pop {
    max-height: 45dvh;
    overflow-y: auto;
  }
}

@media (max-width: 560px) {
  /* One row: the context chips scroll sideways beside the send button. */
  .comp-foot {
    flex-wrap: nowrap;
  }

  .ctx-controls {
    flex: 1 1 auto;
    min-width: 0;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .ctx-select-chip {
    flex-shrink: 0;
  }

  .ctx-select-chip:nth-child(-n + 2) .ctx-lbl,
  .ask-cta :deep(.ic),
  .enter-k {
    display: none;
  }

  .ask-cta {
    white-space: nowrap;
  }

  .send-controls {
    flex-shrink: 0;
  }
}

@media (max-width: 900px) and (max-height: 520px) {
  .disclaimer {
    display: none;
  }

  .comp-input {
    max-height: 72px;
  }
}
</style>
