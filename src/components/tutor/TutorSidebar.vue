<template>
  <div v-if="mobileOpen" class="sb-scrim" aria-hidden="true" @click="emit('close-mobile')" />
  <aside
    class="sb"
    :class="{ collapsed, 'mobile-open': mobileOpen }"
    aria-label="AI Tutor navigation"
  >
    <!-- Brand Header -->
    <div class="sb-brand">
      <RouterLink class="brand-link" to="/lounge" title="Back to Member Lounge">
        <span class="brand-tile">
          <img :src="CREST" alt="Sundarbans House" width="24" height="24" class="crest" />
        </span>
        <span v-if="!collapsed" class="brand-copy">
          <strong>AI Tutor</strong>
          <small>Personal learning space</small>
        </span>
      </RouterLink>
      <button
        type="button"
        class="collapse-btn"
        :aria-label="toggleLabel"
        :title="toggleLabel"
        @click="emit(mobileOpen ? 'close-mobile' : 'toggle-collapse')"
      >
        <LineIcon :name="mobileOpen ? 'close' : collapsed ? 'next' : 'prev'" />
      </button>
    </div>

    <!-- Scrollable Navigation & Session Threads -->
    <div class="sb-scroll">
      <div class="nav-group">
        <p v-if="!collapsed" class="sb-kicker">Workspace</p>
        <nav class="sb-nav" aria-label="Main navigation">
          <button
            v-for="item in NAV_ITEMS"
            :key="item.id"
            type="button"
            class="nav-item"
            :class="{ active: tutorState.activeSection === item.id }"
            :aria-current="tutorState.activeSection === item.id ? 'page' : undefined"
            :title="collapsed ? item.label : undefined"
            @click="pickSection(item.id)"
          >
            <LineIcon :name="item.icon" />
            <span v-if="!collapsed" class="nav-label">{{ item.label }}</span>
          </button>
        </nav>

        <button
          type="button"
          class="new-chat-btn"
          :title="collapsed ? 'New chat' : undefined"
          @click="handleNewChat"
        >
          <LineIcon name="plus" />
          <span v-if="!collapsed">New chat</span>
        </button>
      </div>

      <!-- Persistent Sessions History -->
      <section v-if="!collapsed" class="recent-sec" aria-labelledby="recent-chats-h">
        <h2 id="recent-chats-h" class="sb-kicker">Recent sessions</h2>

        <div class="recent-card">
          <ul v-if="tutorState.sessionThreads.length" class="recent-list">
            <li v-for="t in tutorState.sessionThreads" :key="t.id" class="recent-row">
              <button
                type="button"
                class="recent-btn"
                :class="{
                  active: tutorState.sessionId === t.id && tutorState.activeSection === 'chat',
                }"
                @click="pickSession(t.id)"
              >
                <LineIcon name="chat" />
                <span class="recent-title">{{ t.title }}</span>
              </button>
              <button
                type="button"
                class="recent-del"
                :aria-label="`Delete session: ${t.title}`"
                title="Remove from list"
                @click.stop="removeSessionThread(t.id)"
              >
                <LineIcon name="trash" />
              </button>
            </li>
          </ul>
          <div v-else class="recent-current">
            <LineIcon name="chat" />
            <span>Current session · {{ tutorState.sessionId.slice(0, 8) }}</span>
          </div>
        </div>
      </section>
    </div>

    <!-- Bottom Footer -->
    <div class="sb-foot">
      <div v-if="!collapsed" class="appear-row">
        <span class="appear-lbl">Appearance</span>
        <div class="appear-acts">
          <button
            type="button"
            class="theme-btn"
            :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
            @click="(e) => emit('toggle-theme', e)"
          >
            <LineIcon :name="theme === 'dark' ? 'moon' : 'sun'" />
            <span>{{ theme === 'dark' ? 'Dark' : 'Light' }}</span>
          </button>
          <button
            type="button"
            class="gear-btn"
            aria-label="Settings"
            title="Settings"
            @click="emit('open-settings')"
          >
            <LineIcon name="sliders" />
          </button>
        </div>
      </div>

      <div class="session-card" :class="{ compact: collapsed }">
        <span class="status-dot" aria-hidden="true" />
        <div v-if="!collapsed" class="session-copy">
          <strong>{{ displayName }}</strong>
          <small class="mono">{{ memberMeta }}</small>
        </div>
        <RouterLink
          v-if="!collapsed"
          to="/lounge"
          class="lounge-pill"
          title="Return to Member Lounge"
        >
          Lounge
        </RouterLink>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { computed } from 'vue';
import CREST from '../../assets/crest.webp';
import LineIcon from '../site/LineIcon.vue';
import { auth } from '../../lib/auth.js';
import {
  removeSessionThread,
  setSection,
  startNewChat,
  switchSession,
  tutorState,
} from '../../lib/tutorStore.js';

const props = defineProps({
  collapsed: Boolean,
  mobileOpen: Boolean,
  theme: { type: String, default: 'light' },
});

const emit = defineEmits(['toggle-collapse', 'close-mobile', 'open-settings', 'toggle-theme']);

const NAV_ITEMS = [
  { id: 'chat', label: 'Chat', icon: 'chat' },
  { id: 'courses', label: 'Courses', icon: 'book' },
  { id: 'practice', label: 'Practice', icon: 'file-text' },
  { id: 'mock-tests', label: 'Mock Tests', icon: 'target' },
  { id: 'analytics', label: 'Analytics', icon: 'history' },
];

// The header button collapses the desktop rail, but closes the phone drawer.
const toggleLabel = computed(() => {
  if (props.mobileOpen) return 'Close navigation sidebar';
  return props.collapsed ? 'Expand sidebar' : 'Collapse sidebar';
});

const preferredName = computed(() => (auth.profile?.preferred_name || '').trim());
const displayName = computed(() => preferredName.value || 'Member session');
const memberMeta = computed(() => {
  const cohort = auth.profile?.cohort || 'IITM BS';
  const region = auth.profile?.region?.name;
  return region ? `${cohort} · ${region}` : cohort;
});

function handleNewChat() {
  startNewChat({ newSession: true });
  emit('close-mobile');
}

function pickSection(id) {
  setSection(id);
  emit('close-mobile');
}

async function pickSession(id) {
  emit('close-mobile');
  await switchSession(id);
}
</script>

<style scoped>
.sb-scrim {
  display: none;
}

.sb {
  width: 248px;
  flex-shrink: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--line);
  background: var(--sunk);
  transition: width 0.22s var(--ease-out);
}

.sb.collapsed {
  width: 72px;
}

.sb-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 12px;
  border-bottom: 1px solid var(--line);
}

.brand-link {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  text-decoration: none;
  color: inherit;
}

.brand-tile {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--mari);
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  flex-shrink: 0;
}

.crest {
  width: 22px;
  height: 22px;
  object-fit: contain;
}

.brand-copy {
  display: grid;
  line-height: 1.15;
  min-width: 0;
}

.brand-copy strong {
  font-size: 14px;
  font-weight: 750;
  color: var(--ink);
}

.brand-copy small {
  font-size: 11px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.collapse-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  flex-shrink: 0;
}

.collapse-btn :deep(.ic) {
  width: 13px;
  height: 13px;
}

.sb-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 10px;
  display: grid;
  gap: 16px;
  align-content: start;
}

.nav-group {
  display: grid;
  gap: 6px;
}

.sb-kicker {
  margin: 0 8px 2px;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: var(--ink-3);
}

.sb-nav {
  display: grid;
  gap: 3px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-2);
  font-size: 13px;
  font-weight: 600;
  text-align: left;
  transition:
    background 0.16s var(--ease-out),
    border-color 0.16s var(--ease-out),
    color 0.16s var(--ease-out);
}

.sb.collapsed .nav-item,
.sb.collapsed .new-chat-btn {
  justify-content: center;
  padding-inline: 0;
}

.nav-item:hover {
  background: var(--card);
  color: var(--ink);
}

.nav-item.active {
  background: var(--card);
  border-color: var(--line-strong);
  box-shadow: inset 3px 0 0 var(--mari);
  color: var(--ink);
  font-weight: 700;
}

.nav-item :deep(.ic) {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.new-chat-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  width: 100%;
  margin-top: 6px;
  padding: 8px 12px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
}

.new-chat-btn:hover {
  border-color: var(--mari-ink);
  background: var(--mari-soft);
}

.new-chat-btn :deep(.ic) {
  width: 14px;
  height: 14px;
}

.recent-sec {
  display: grid;
  gap: 6px;
}

.recent-card {
  padding: 6px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: color-mix(in srgb, var(--card) 72%, transparent);
}

.recent-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 3px;
  min-width: 0;
}

.recent-row {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
}

.recent-btn {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  border-radius: 7px;
  border: 0;
  background: transparent;
  color: var(--ink-2);
  font-size: 12px;
  text-align: left;
}

.recent-btn:hover,
.recent-btn.active {
  background: var(--mari-soft);
  color: var(--ink);
  font-weight: 650;
}

.recent-btn :deep(.ic) {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
}

.recent-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recent-del {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 0;
  background: transparent;
  color: var(--ink-3);
  flex-shrink: 0;
}

.recent-del:hover {
  color: var(--verm);
  background: var(--verm-soft);
}

.recent-del :deep(.ic) {
  width: 12px;
  height: 12px;
}

.recent-current {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.recent-current :deep(.ic) {
  width: 13px;
  height: 13px;
}

.sb-foot {
  padding: 10px;
  border-top: 1px solid var(--line);
  display: grid;
  gap: 8px;
}

.appear-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 0 4px;
}

.appear-lbl {
  font-size: 11.5px;
  color: var(--ink-3);
}

.appear-acts {
  display: flex;
  align-items: center;
  gap: 5px;
}

.theme-btn,
.gear-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 11.5px;
  font-weight: 600;
}

.theme-btn :deep(.ic),
.gear-btn :deep(.ic) {
  width: 13px;
  height: 13px;
}

.session-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--card);
}

.session-card.compact {
  justify-content: center;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 99px;
  background: var(--w-tech);
  flex-shrink: 0;
}

.session-copy {
  flex: 1 1 auto;
  min-width: 0;
  display: grid;
}

.session-copy strong {
  font-size: 12.5px;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-copy small {
  font-size: 10.5px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lounge-pill {
  padding: 3px 8px;
  border-radius: 99px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--ink-2);
  font-size: 11px;
  font-weight: 650;
  text-decoration: none;
  flex-shrink: 0;
}

@media (max-width: 900px) {
  .sb-scrim {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 49;
    background: color-mix(in srgb, var(--ink) 45%, transparent);
  }

  .sb {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 50;
    transform: translateX(-100%);
    transition: transform 0.24s var(--ease-out);
  }

  .sb.mobile-open {
    transform: translateX(0);
  }
}

@media (max-width: 900px) {
  /* Closed, the drawer is out of sight and out of the tab order. */
  .sb,
  .sb.collapsed {
    width: 248px;
    visibility: hidden;
    transition:
      transform 0.24s var(--ease-out),
      visibility 0.24s;
  }

  .sb.mobile-open {
    visibility: visible;
  }

  .nav-item,
  .new-chat-btn,
  .recent-btn {
    min-height: 44px;
  }

  .collapse-btn,
  .recent-del {
    width: 40px;
    height: 40px;
  }

  .theme-btn,
  .gear-btn,
  .lounge-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 40px;
    min-width: 40px;
  }

  .sb-foot {
    padding-bottom: calc(10px + env(safe-area-inset-bottom));
  }
}

@media (max-width: 900px) and (max-height: 520px) {
  /* Short (landscape) phones: the whole drawer scrolls, so the footer can't crowd out the nav. */
  .sb {
    overflow-y: auto;
  }

  .sb-scroll {
    flex: none;
    overflow: visible;
  }
}
</style>
