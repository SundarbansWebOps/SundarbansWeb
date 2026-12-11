<template>
  <section class="chat" aria-label="AI Tutor conversation">
    <header class="chat-head">
      <div class="chat-left">
        <button type="button" class="mini-new-btn" @click="startNewChat({ newSession: true })">
          <LineIcon name="plus" />
          <span>New session</span>
        </button>
        <span v-if="tutorState.selectedCourseCode" class="course-tag mono">
          {{ tutorState.selectedCourseCode }}
        </span>
        <h2 class="chat-title">{{ conversationTitle }}</h2>
      </div>
      <span class="sess-pill mono" :title="`Session ID: ${tutorState.sessionId}`">
        Session · {{ tutorState.sessionId.slice(0, 8) }}
      </span>
    </header>

    <div v-if="tutorState.historyError" class="hist-err" role="alert">
      <span>{{ tutorState.historyError }}</span>
      <button type="button" class="retry-hist" @click="loadSessionHistory()">Retry</button>
    </div>

    <!-- Scrollable message timeline -->
    <div ref="feedEl" class="chat-feed" @scroll.passive="onScroll">
      <div class="feed-in">
        <TutorMessage
          v-for="msg in messages"
          :key="msg.id"
          :message="msg"
          @retry="(id) => emit('retry', id)"
        />
      </div>
    </div>

    <div class="chat-dock">
      <button
        v-if="showJumpBottom"
        type="button"
        class="jump-btn"
        aria-label="Scroll to latest message"
        @click="scrollToBottom('smooth')"
      >
        <LineIcon name="chevron-down" />
        <span>Latest</span>
      </button>
      <TutorComposer @send="(t) => emit('send', t)" @stop="emit('stop')" />
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import TutorComposer from './TutorComposer.vue';
import TutorMessage from './TutorMessage.vue';
import { loadSessionHistory, startNewChat, tutorState } from '../../lib/tutorStore.js';

const props = defineProps({
  messages: { type: Array, required: true },
});

const emit = defineEmits(['send', 'stop', 'retry']);

const feedEl = ref(null);
const showJumpBottom = ref(false);

const conversationTitle = computed(() => {
  const firstUser = props.messages.find((m) => m.role === 'user')?.content || '';
  if (!firstUser) return 'AI Tutor Conversation';
  return firstUser.length > 56 ? `${firstUser.slice(0, 56)}…` : firstUser;
});

function scrollToBottom(behavior = 'auto') {
  const el = feedEl.value;
  if (!el) return;
  el.scrollTo({ top: el.scrollHeight, behavior });
}

function onScroll() {
  const el = feedEl.value;
  if (!el) return;
  const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
  showJumpBottom.value = distFromBottom > 120;
}

watch(
  () => [props.messages.length, props.messages[props.messages.length - 1]?.status],
  async () => {
    await nextTick();
    if (!showJumpBottom.value) {
      scrollToBottom('smooth');
    }
  }
);

onMounted(() => scrollToBottom('auto'));
</script>

<style scoped>
.chat {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 24px;
  border-bottom: 1px solid var(--line);
  background: color-mix(in srgb, var(--paper) 90%, transparent);
  backdrop-filter: blur(8px);
}

.chat-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.mini-new-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 600;
  flex-shrink: 0;
}

.mini-new-btn:hover {
  border-color: var(--mari-ink);
  background: var(--mari-soft);
}

.mini-new-btn :deep(.ic) {
  width: 14px;
  height: 14px;
}

.course-tag {
  padding: 2px 8px;
  border-radius: 99px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}

.chat-title {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sess-pill {
  padding: 3px 8px;
  border-radius: 99px;
  border: 1px solid var(--line);
  background: var(--sunk);
  font-size: 10.5px;
  color: var(--ink-3);
  flex-shrink: 0;
}

.hist-err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 24px;
  background: var(--verm-soft);
  border-bottom: 1px solid var(--verm);
  font-size: 12.5px;
}

.retry-hist {
  padding: 3px 9px;
  border-radius: 6px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  font-size: 12px;
  font-weight: 600;
}

.chat-feed {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 24px 20px 28px;
}

.feed-in {
  max-width: 780px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;
}

.jump-btn {
  position: absolute;
  left: 50%;
  bottom: 100%;
  transform: translateX(-50%);
  z-index: 15;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 99px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font-size: 12px;
  font-weight: 650;
  box-shadow: var(--shadow);
}

.jump-btn :deep(.ic) {
  width: 14px;
  height: 14px;
}

.chat-dock {
  position: relative;
  padding: 10px 20px calc(18px + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--paper) 65%, transparent);
}

@media (max-width: 640px) {
  .chat-head,
  .chat-feed,
  .chat-dock {
    padding-inline: 12px;
  }

  .sess-pill {
    display: none;
  }
}

/* Keyboard open on a phone: leave the room to the conversation. */
@media (max-width: 900px) and (max-height: 520px) {
  .chat-head {
    display: none;
  }

  .chat-dock {
    padding-block: 6px;
  }
}
</style>
