<template>
  <div class="dlg-wrap" @keydown.esc="emit('close')">
    <div class="dlg-scrim" @click="emit('close')" />
    <section
      class="dlg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutor-settings-h"
      tabindex="-1"
    >
      <header class="dlg-head">
        <div>
          <span class="kicker mono">Workspace Preferences</span>
          <h2 id="tutor-settings-h">AI Tutor Settings</h2>
        </div>
        <button type="button" class="x-btn" aria-label="Close settings" @click="emit('close')">
          <LineIcon name="close" />
        </button>
      </header>

      <div class="dlg-body">
        <label class="setting-row check-row">
          <div>
            <strong>Render mathematical expressions</strong>
            <p>Format LaTeX tokens (`$...$` and `$$...$$`) in AI Tutor answers.</p>
          </div>
          <input v-model="tutorState.prefs.renderMath" type="checkbox" />
        </label>

        <div class="setting-row">
          <div>
            <strong>Appearance theme</strong>
            <p>Synced with the Sundarbans House light and dark palette.</p>
          </div>
          <button type="button" class="pill-btn" @click="(e) => emit('toggle-theme', e)">
            {{ theme === 'dark' ? 'Switch to Day' : 'Switch to Night' }}
          </button>
        </div>

        <div class="status-box">
          <span class="kicker mono">Backend Gateway &amp; Session</span>
          <dl class="status-grid">
            <div>
              <dt>Configured API Base (`NEXT_PUBLIC_API_BASE_URL`)</dt>
              <dd class="mono">{{ CONFIGURED_API_BASE_URL }}</dd>
            </div>
            <div>
              <dt>Active Session ID (reused across Chat, Practice, Mock, Analytics)</dt>
              <dd class="mono">{{ tutorState.sessionId }}</dd>
            </div>
            <div>
              <dt>Supabase Member Auth</dt>
              <dd class="mono">{{ auth.session ? 'Authenticated' : 'Not signed in' }}</dd>
            </div>
          </dl>
        </div>

        <div class="danger-row">
          <div>
            <strong>Start fresh anonymous session</strong>
            <p>Generates a clean `sessionId` for new chat, practice, and mock test tracking.</p>
          </div>
          <button type="button" class="danger-btn" @click="resetSession">New Session</button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import LineIcon from '../site/LineIcon.vue';
import { auth } from '../../lib/auth.js';
import { CONFIGURED_API_BASE_URL } from '../../lib/tutorApi.js';
import { startNewChat, tutorState } from '../../lib/tutorStore.js';

defineProps({
  theme: { type: String, default: 'light' },
});

const emit = defineEmits(['close', 'toggle-theme']);

function resetSession() {
  startNewChat({ newSession: true });
  emit('close');
}
</script>

<style scoped>
.dlg-wrap {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-items: center;
  padding: 16px;
}

.dlg-scrim {
  position: fixed;
  inset: 0;
  background: color-mix(in srgb, var(--ink) 45%, transparent);
}

.dlg {
  position: relative;
  z-index: 1;
  width: min(540px, 100%);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  border-radius: var(--r);
  border: 1px solid var(--line-strong);
  background: var(--card);
  box-shadow: var(--shadow);
  padding: 20px;
  display: grid;
  gap: 18px;
}

.dlg-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.kicker {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: var(--mari-ink);
}

.dlg-head h2 {
  margin: 2px 0 0;
  font-size: 19px;
  font-weight: 750;
  color: var(--ink);
}

.x-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--ink-2);
}

.x-btn :deep(.ic) {
  width: 15px;
  height: 15px;
}

.dlg-body {
  display: grid;
  gap: 14px;
}

.setting-row,
.danger-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--sunk);
}

.setting-row strong,
.danger-row strong {
  display: block;
  font-size: 13.5px;
  color: var(--ink);
}

.setting-row p,
.danger-row p {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--ink-2);
}

.check-row {
  cursor: pointer;
}

.pill-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
  flex-shrink: 0;
}

.status-box {
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  background: var(--paper);
  display: grid;
  gap: 10px;
}

.status-grid {
  margin: 0;
  display: grid;
  gap: 8px;
}

.status-grid dt {
  font-size: 11px;
  color: var(--ink-3);
}

.status-grid dd {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--ink);
  word-break: break-all;
}

.danger-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  color: var(--verm);
  font-size: 12.5px;
  font-weight: 700;
  flex-shrink: 0;
}

@media (max-width: 900px) {
  .check-row input {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
  }

  .x-btn {
    width: 40px;
    height: 40px;
  }

  .pill-btn,
  .danger-btn {
    min-height: 40px;
  }
}
</style>
