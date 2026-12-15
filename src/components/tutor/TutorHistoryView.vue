<template>
  <section class="view" aria-labelledby="hist-h">
    <div class="view-in">
      <header class="view-head">
        <div>
          <span class="kicker mono">Member Activity</span>
          <h1 id="hist-h">Learning History</h1>
          <p class="sub">
            Your AI Tutor sessions saved locally on this device for your Sundarbans member account.
            Server-side conversation sync is not yet connected in the backend.
          </p>
        </div>
        <button
          v-if="tutorState.conversations.length"
          type="button"
          class="clear-btn"
          @click="clearAllConversations"
        >
          Clear All History
        </button>
      </header>

      <div v-if="tutorState.conversations.length" class="hist-list">
        <article v-for="conv in tutorState.conversations" :key="conv.id" class="hist-card">
          <div class="hist-meta mono">
            <span v-if="conv.courseCode" class="code-pill">{{ conv.courseCode }}</span>
            <span>{{ conv.mode || 'general' }}</span>
            <span>·</span>
            <span>{{ conv.messages.length }} message(s)</span>
            <span>·</span>
            <span>{{ formatDate(conv.updatedAt) }}</span>
          </div>
          <h2>{{ conv.title }}</h2>
          <div class="hist-acts">
            <button type="button" class="open-btn" @click="openConversation(conv.id)">
              Resume Session
            </button>
            <button type="button" class="del-btn" @click="deleteConversation(conv.id)">
              Delete
            </button>
          </div>
        </article>
      </div>

      <div v-else class="empty-card">
        <h2>No recorded sessions yet</h2>
        <p>
          Start a new chat or pick a course workspace to ask questions, inspect PYQs, and build your
          learning log.
        </p>
        <button type="button" class="open-btn" @click="startNewChat()">Start New Chat</button>
      </div>
    </div>
  </section>
</template>

<script setup>
import {
  clearAllConversations,
  deleteConversation,
  openConversation,
  startNewChat,
  tutorState,
} from '../../lib/tutorStore.js';

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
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
  max-width: 920px;
  margin: 0 auto;
  display: grid;
  gap: 20px;
}

.view-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
}

.kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--mari-ink);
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
  max-width: 60ch;
  font-size: 14px;
  color: var(--ink-2);
}

.clear-btn,
.del-btn {
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  color: var(--verm);
  font-size: 12.5px;
  font-weight: 650;
}

.hist-list {
  display: grid;
  gap: 10px;
}

.hist-card,
.empty-card {
  padding: 16px 18px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 8px;
  justify-items: start;
}

.hist-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--ink-3);
}

.code-pill {
  padding: 1px 7px;
  border-radius: 99px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  font-weight: 700;
}

.hist-card h2,
.empty-card h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
}

.empty-card p {
  margin: 0;
  font-size: 13.5px;
  color: var(--ink-2);
}

.hist-acts {
  display: flex;
  gap: 8px;
  padding-top: 4px;
}

.open-btn {
  padding: 7px 14px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  background: var(--mari);
  color: var(--on-mari);
  font-size: 12.5px;
  font-weight: 700;
}
</style>
