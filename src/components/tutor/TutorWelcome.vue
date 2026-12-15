<template>
  <section class="welcome-wrap" aria-labelledby="welcome-h">
    <!-- Top action strip -->
    <div class="top-strip">
      <button type="button" class="mini-new-btn" @click="startNewChat({ newSession: true })">
        <LineIcon name="plus" />
        <span>New chat</span>
      </button>

      <div class="strip-right">
        <span v-if="activeCourse" class="ctx-pill mono">
          Active: {{ activeCourse.courseCode }} · {{ activeCourse.courseName }}
          <template v-if="tutorState.selectedWeek != null">
            · W{{ tutorState.selectedWeek }}</template
          >
        </span>
      </div>
    </div>

    <!-- Centered Sundarbans Intelligence Stage matching reference -->
    <div class="welcome-center">
      <div class="welcome-inner">
        <div class="intel-emblem" aria-hidden="true">
          <span class="emblem-halo" />
          <span class="spark-badge">
            <svg
              viewBox="0 0 24 24"
              class="compass-svg"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
            >
              <circle cx="12" cy="12" r="9" />
              <polygon points="12,5 14.5,11.5 12,19 9.5,11.5" />
              <circle cx="12" cy="12" r="1.5" />
            </svg>
          </span>
        </div>

        <p class="eyebrow mono">IIT Madras · Sundarbans Intelligence</p>
        <h1 id="welcome-h">Let's make learning click.</h1>
        <p class="welcome-sub">
          Your personal AI learning companion for understanding concepts, solving problems and
          preparing for IITM BS examinations.
        </p>

        <!-- 6 Editorial Prompt Cards with Mini Visual Preview Tiles -->
        <div class="prompt-grid" role="group" aria-label="Suggested learning actions">
          <button
            v-for="act in WELCOME_ACTIONS"
            :key="act.id"
            type="button"
            class="prompt-card"
            :class="{ selected: tutorState.selectedMode === act.mode && activeId === act.id }"
            :aria-label="act.title"
            @click="pickAction(act)"
          >
            <div class="p-copy">
              <span class="p-meta mono" aria-hidden="true">{{ act.tag }}</span>
              <span class="p-title">{{ act.title }}</span>
            </div>

            <!-- Reference Mini Visual Graphic per Card -->
            <div class="p-viz" aria-hidden="true">
              <svg v-if="act.kind === 'math'" viewBox="0 0 64 38" class="viz-svg">
                <line x1="6" y1="30" x2="34" y2="30" class="v-axis" />
                <line x1="12" y1="6" x2="12" y2="34" class="v-axis" />
                <path d="M12 28 Q22 10 34 26" class="v-curve" />
                <text x="38" y="16" class="v-txt">f(x)</text>
                <text x="38" y="28" class="v-txt">Σ dx</text>
              </svg>

              <div v-else-if="act.kind === 'paper'" class="v-mini-box">
                <span class="v-lbl mono">Exam question</span>
                <i class="v-line" />
                <i class="v-line short" />
              </div>

              <div v-else-if="act.kind === 'flashcard'" class="v-mini-box">
                <span class="v-lbl mono">Flashcard ✓</span>
                <div class="v-prog"><span class="v-prog-fill" /></div>
              </div>

              <div v-else-if="act.kind === 'bars'" class="v-mini-box">
                <span class="v-lbl mono">Difficulty</span>
                <div class="v-bars"><i /><i /><i class="hi" /><i class="hi" /><i /></div>
              </div>

              <svg v-else-if="act.kind === 'notes'" viewBox="0 0 64 38" class="viz-svg">
                <rect x="18" y="5" width="28" height="28" rx="4" class="v-sheet" />
                <line x1="23" y1="13" x2="41" y2="13" class="v-curve" />
                <line x1="23" y1="19" x2="39" y2="19" class="v-axis" />
                <line x1="23" y1="25" x2="34" y2="25" class="v-axis" />
              </svg>

              <div v-else class="v-mini-box">
                <span class="v-lbl mono">Score 50%</span>
                <svg viewBox="0 0 54 22" class="v-gauge">
                  <path d="M6 20 A21 21 0 0 1 48 20" class="v-axis" />
                  <path d="M6 20 A21 21 0 0 1 27 4" class="v-curve" />
                </svg>
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- Docked Bottom Composer -->
    <div class="welcome-dock">
      <TutorComposer ref="composerRef" @send="(text) => emit('send', text)" />
    </div>
  </section>
</template>

<script setup>
import { ref } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import TutorComposer from './TutorComposer.vue';
import { activeCourse, startNewChat, tutorState, WELCOME_ACTIONS } from '../../lib/tutorStore.js';

const emit = defineEmits(['send']);
const composerRef = ref(null);
const activeId = ref('');

function pickAction(act) {
  activeId.value = act.id;
  tutorState.selectedMode = act.mode;
  const courseText = activeCourse.value
    ? `${activeCourse.value.courseName} (${activeCourse.value.courseCode})`
    : 'my IITM BS course';
  tutorState.composerDraft = `${act.prompt}${courseText}`;
  composerRef.value?.focusInput?.();
}
</script>

<style scoped>
.welcome-wrap {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background-image:
    radial-gradient(
      circle at 50% 24%,
      color-mix(in srgb, var(--mari) 10%, transparent),
      transparent 68%
    ),
    radial-gradient(var(--line) 1px, transparent 1px);
  background-size:
    100% 100%,
    22px 22px;
}

.top-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 24px;
  border-bottom: 1px solid var(--line);
  background: color-mix(in srgb, var(--paper) 90%, transparent);
  backdrop-filter: blur(8px);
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
  white-space: nowrap;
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

.strip-right {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.ctx-pill {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 4px 10px;
  border-radius: 99px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 30%, transparent);
  background: var(--mari-soft);
  color: var(--mari-ink);
  font-size: 11px;
  font-weight: 700;
}

.welcome-center {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  place-items: center;
  padding: 26px 20px;
}

.welcome-inner {
  width: 100%;
  max-width: 720px;
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 12px;
}

.intel-emblem {
  position: relative;
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
}

.emblem-halo {
  position: absolute;
  inset: 0;
  border-radius: 19px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 30%, transparent);
  background: color-mix(in srgb, var(--mari) 14%, transparent);
}

.spark-badge {
  position: relative;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--mari-ink);
  box-shadow: var(--shadow);
}

.compass-svg {
  width: 24px;
  height: 24px;
}

.eyebrow {
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mari-ink);
}

.welcome-inner h1 {
  margin: 0;
  font-size: clamp(32px, 4.2vw, 44px);
  font-weight: 750;
  letter-spacing: -0.04em;
  line-height: 1.02;
  color: var(--ink);
}

.welcome-sub {
  margin: 0;
  max-width: 52ch;
  font-size: 14.5px;
  line-height: 1.5;
  color: var(--ink-2);
}

.prompt-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
  margin-top: 12px;
}

.prompt-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--line-strong);
  background: color-mix(in srgb, var(--card) 94%, transparent);
  color: var(--ink);
  text-align: left;
  transition:
    border-color 0.2s var(--ease-out),
    background 0.2s var(--ease-out),
    box-shadow 0.2s var(--ease-out),
    transform 0.2s var(--ease-spring);
}

.prompt-card:hover {
  border-color: var(--mari-ink);
  background: var(--card);
  box-shadow:
    inset 3px 0 0 var(--mari),
    var(--shadow);
  transform: translateY(-2px);
}

.prompt-card.selected {
  border-color: var(--mari-ink);
  background: var(--mari-soft);
  box-shadow: inset 3px 0 0 var(--mari);
}

.p-copy {
  display: grid;
  gap: 3px;
  min-width: 0;
}

.p-meta {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.11em;
  color: var(--ink-3);
}

.prompt-card:hover .p-meta,
.prompt-card.selected .p-meta {
  color: var(--mari-ink);
}

.p-title {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--ink);
}

.p-viz {
  width: 78px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sunk);
  display: grid;
  place-items: center;
  padding: 4px 6px;
}

.viz-svg {
  width: 100%;
  height: 100%;
}

.v-axis {
  fill: none;
  stroke: var(--ink-3);
  stroke-width: 1.4;
}

.v-curve {
  fill: none;
  stroke: var(--mari-ink);
  stroke-width: 1.8;
}

.v-sheet {
  fill: var(--card);
  stroke: var(--line-strong);
  stroke-width: 1.2;
}

.v-txt {
  fill: var(--ink-2);
  font-size: 8px;
  font-family: var(--mono);
}

.v-mini-box {
  width: 100%;
  display: grid;
  gap: 4px;
}

.v-lbl {
  font-size: 7.5px;
  font-weight: 700;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
}

.v-line {
  display: block;
  height: 4px;
  border-radius: 3px;
  background: var(--line-strong);
}

.v-line.short {
  width: 66%;
  background: var(--mari);
}

.v-prog {
  height: 6px;
  border-radius: 99px;
  background: var(--line);
  overflow: hidden;
}

.v-prog-fill {
  display: block;
  width: 68%;
  height: 100%;
  background: var(--mari);
}

.v-bars {
  display: flex;
  gap: 3px;
  align-items: center;
}

.v-bars i {
  flex: 1 1 0;
  height: 7px;
  border-radius: 2px;
  background: var(--line-strong);
}

.v-bars i.hi {
  background: var(--mari);
}

.v-gauge {
  width: 100%;
  height: 18px;
  fill: none;
}

.welcome-dock {
  padding: 8px 20px calc(18px + env(safe-area-inset-bottom));
}

@media (max-width: 640px) {
  .top-strip {
    padding: 10px 14px;
  }

  .prompt-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .welcome-dock {
    padding: 8px 12px calc(14px + env(safe-area-inset-bottom));
  }
}

@media (max-width: 900px) and (max-height: 520px) {
  .top-strip,
  .intel-emblem,
  .eyebrow {
    display: none;
  }

  .welcome-center {
    padding-block: 12px;
  }

  .welcome-dock {
    padding-block: 6px;
  }
}
</style>
