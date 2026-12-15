<template>
  <article
    class="msg"
    :class="[`is-${message.role}`, `st-${message.status || 'done'}`]"
    @click="onBodyClick"
  >
    <!-- User message -->
    <template v-if="message.role === 'user'">
      <div class="user-bubble">
        <div v-if="message.contextLabel" class="msg-ctx mono">
          {{ message.contextLabel }}
        </div>
        <p class="user-text">{{ message.content }}</p>
      </div>
    </template>

    <!-- Assistant message -->
    <template v-else>
      <header class="asst-head">
        <span
          class="asst-mark"
          :class="{ 'is-thinking': message.status === 'streaming' }"
          aria-hidden="true"
        >
          <LineIcon name="spark" />
        </span>
        <span class="asst-name">Sundarbans Intelligence</span>
        <span v-if="message.courseCode" class="asst-course mono">{{ message.courseCode }}</span>
        <span v-if="message.mode" class="asst-mode mono">{{ message.mode }}</span>
        <span v-if="message.provider" class="asst-prov mono">{{ message.provider }}</span>
        <span class="asst-time mono">{{ formatClock(message.createdAt) }}</span>
      </header>

      <!-- Loading state while waiting on /tutor/chat -->
      <div
        v-if="message.status === 'streaming' && !message.content"
        class="thinking"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span class="bars" aria-hidden="true"><i /><i /><i /><i /><i /></span>
        <span>Generating IITM AI Tutor response…</span>
      </div>

      <!-- Error state -->
      <div v-else-if="message.status === 'error'" class="err-card" role="alert">
        <p class="err-title">Tutor request failed</p>
        <p class="err-body">{{ message.error || 'An unexpected backend error occurred.' }}</p>
        <button type="button" class="retry-btn" @click="emit('retry', message.id)">
          <LineIcon name="replay" />
          <span>Retry</span>
        </button>
      </div>

      <!-- Rendered Markdown + Math + Code response -->
      <div v-else-if="message.content" class="asst-body" v-html="renderedHtml" />

      <!-- Visuals: Mermaid diagrams or generated images from backend + inline markdown mermaid -->
      <div v-if="allVisuals.length" class="visuals-wrap">
        <TutorMermaidDiagram v-for="(vis, idx) in allVisuals" :key="idx" :visual="vis" />
      </div>

      <!-- Sources & page references returned by backend -->
      <div v-if="message.sources?.length" class="citations">
        <span class="meta-k mono"
          >Sources &amp; Page References ({{ message.sources.length }})</span
        >
        <div class="cite-list">
          <span v-for="(s, i) in message.sources" :key="i" class="cite-pill">
            <span class="cite-sec">{{ s.documentTitle || `Source ${i + 1}` }}</span>
            <span v-if="s.courseCode" class="cite-meta mono">{{ s.courseCode }}</span>
            <span v-if="s.weekNumber != null" class="cite-meta mono">W{{ s.weekNumber }}</span>
            <span v-if="formatPages(s)" class="cite-meta mono">{{ formatPages(s) }}</span>
            <span v-if="typeof s.similarity === 'number'" class="cite-score mono">
              {{ Math.round(s.similarity * 100) }}%
            </span>
          </span>
        </div>
      </div>

      <!-- Actions -->
      <footer v-if="message.content && message.status !== 'streaming'" class="asst-foot">
        <button type="button" class="act-btn" @click="copyResponse">
          <LineIcon :name="copied ? 'check' : 'copy'" />
          <span>{{ copied ? 'Copied' : 'Copy response' }}</span>
        </button>
        <button type="button" class="act-btn" @click="pinResponse">
          <LineIcon name="plus" />
          <span>{{ pinned ? 'Pinned' : 'Pin to Rough Pad' }}</span>
        </button>
      </footer>
    </template>
  </article>
</template>

<script setup>
import { computed, ref } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import TutorMermaidDiagram from './TutorMermaidDiagram.vue';
import { renderTutorMarkdown } from '../../lib/tutorMarkdown.js';
import { pinFormulaOrNote, tutorState } from '../../lib/tutorStore.js';

const props = defineProps({
  message: { type: Object, required: true },
});

const emit = defineEmits(['retry']);

const copied = ref(false);
const pinned = ref(false);

const parsedMarkdownAndMermaid = computed(() => {
  const raw = String(props.message.content || '');
  const inlineDiagrams = [];
  const cleaned = raw.replace(/```mermaid\s*\r?\n([\s\S]*?)```/gi, (_, code) => {
    inlineDiagrams.push({
      type: 'diagram',
      format: 'mermaid',
      title: `Flow Diagram ${inlineDiagrams.length + 1}`,
      code: String(code || '').trim(),
    });
    return '';
  });
  return { cleaned, inlineDiagrams };
});

const renderedHtml = computed(() =>
  renderTutorMarkdown(parsedMarkdownAndMermaid.value.cleaned, {
    renderMath: tutorState.prefs.renderMath,
  })
);

const allVisuals = computed(() => {
  const fromApi = Array.isArray(props.message.visuals) ? props.message.visuals : [];
  if (fromApi.length) return fromApi;
  return parsedMarkdownAndMermaid.value.inlineDiagrams;
});

function formatPages(s) {
  if (s?.pageStart == null && s?.pageEnd == null) return '';
  if (s.pageStart != null && s.pageEnd != null && s.pageEnd !== s.pageStart) {
    return `pp.${s.pageStart}-${s.pageEnd}`;
  }
  return `p.${s.pageStart ?? s.pageEnd}`;
}

function formatClock(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

async function copyResponse() {
  try {
    await navigator.clipboard.writeText(props.message.content || '');
    copied.value = true;
    setTimeout(() => (copied.value = false), 1800);
  } catch {
    /* Clipboard unavailable */
  }
}

function pinResponse() {
  const firstHeading = String(props.message.content || '')
    .split(/\r?\n/)
    .find((l) => l.trim().length > 0)
    ?.replace(/^#+\s*/, '')
    .slice(0, 48);
  pinFormulaOrNote({
    title: firstHeading || 'Tutor Note',
    content: String(props.message.content || '').slice(0, 420),
    courseCode: props.message.courseCode,
  });
  pinned.value = true;
  setTimeout(() => (pinned.value = false), 1800);
}

async function onBodyClick(e) {
  const btn = e.target?.closest?.('[data-copy-code]');
  if (!btn) return;
  const codeEl = btn.closest('.tm-code')?.querySelector('pre code');
  if (!codeEl) return;
  try {
    await navigator.clipboard.writeText(codeEl.textContent || '');
    btn.textContent = 'Copied';
    setTimeout(() => {
      if (btn.isConnected) btn.textContent = 'Copy';
    }, 1500);
  } catch {
    /* Clipboard unavailable */
  }
}
</script>

<style scoped>
.msg {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  animation: msg-in 0.25s var(--ease-out) both;
}

@keyframes msg-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

.msg.is-user {
  justify-items: end;
}

.user-bubble {
  max-width: min(640px, 88%);
  padding: 12px 16px;
  border-radius: 12px 12px 4px 12px;
  background: var(--sunk);
  border: 1px solid var(--line-strong);
  box-shadow: inset 3px 0 0 var(--mari);
  display: grid;
  gap: 5px;
}

.msg-ctx {
  font-size: 11px;
  font-weight: 700;
  color: var(--mari-ink);
}

.user-text {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.5;
  color: var(--ink);
  white-space: pre-wrap;
  word-break: break-word;
}

.asst-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}

.asst-mark {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  border: 1px solid color-mix(in srgb, var(--mari-ink) 30%, transparent);
}

.asst-mark.is-thinking {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--mari) 24%, transparent);
}

.asst-mark :deep(.ic) {
  width: 14px;
  height: 14px;
}

.asst-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
}

.asst-course,
.asst-mode,
.asst-prov {
  padding: 1px 7px;
  border-radius: 99px;
  background: var(--sunk);
  border: 1px solid var(--line);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-2);
  text-transform: uppercase;
}

.asst-course {
  background: var(--mari-soft);
  border-color: color-mix(in srgb, var(--mari-ink) 30%, transparent);
  color: var(--mari-ink);
}

.asst-time {
  margin-left: auto;
  font-size: 11px;
  color: var(--ink-3);
}

.thinking {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  padding: 11px 15px;
  border-radius: 11px;
  background: color-mix(in srgb, var(--card) 88%, var(--sunk));
  border: 1px solid var(--line-strong);
  box-shadow: inset 3px 0 0 var(--mari);
  font-size: 13.5px;
  color: var(--ink-2);
}

.bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 3px;
  height: 15px;
}

.bars i {
  display: block;
  width: 3px;
  height: 100%;
  border-radius: 2px;
  background: var(--mari-ink);
  animation: pulse-bar 0.85s var(--ease-out) infinite alternate;
}

.bars i:nth-child(2) {
  animation-delay: 0.14s;
}
.bars i:nth-child(3) {
  animation-delay: 0.28s;
}
.bars i:nth-child(4) {
  animation-delay: 0.42s;
}
.bars i:nth-child(5) {
  animation-delay: 0.56s;
}

@keyframes pulse-bar {
  from {
    transform: scaleY(0.35);
    opacity: 0.5;
  }
  to {
    transform: scaleY(1);
    opacity: 1;
  }
}

.err-card {
  padding: 14px 16px;
  border-radius: var(--r);
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  display: grid;
  gap: 8px;
}

.err-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 700;
  color: var(--ink);
}

.err-body {
  margin: 0;
  font-size: 13px;
  color: var(--ink-2);
}

.retry-btn {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
}

.retry-btn :deep(.ic) {
  width: 13px;
  height: 13px;
}

.asst-body {
  margin-left: 11px;
  padding-left: 21px;
  border-left: 2px solid color-mix(in srgb, var(--mari) 24%, var(--line));
  font-size: 14.5px;
  line-height: 1.62;
  color: var(--ink);
  max-width: 72ch;
  overflow-wrap: break-word;
}

.asst-body :deep(p) {
  margin: 0 0 10px;
}

.asst-body :deep(h3),
.asst-body :deep(h4),
.asst-body :deep(h5) {
  margin: 14px 0 6px;
  font-weight: 750;
  color: var(--ink);
}

.asst-body :deep(ul),
.asst-body :deep(ol) {
  margin: 0 0 10px;
  padding-left: 20px;
}

.asst-body :deep(blockquote) {
  margin: 10px 0;
  padding: 8px 14px;
  border-left: 3px solid var(--mari);
  background: var(--sunk);
  color: var(--ink-2);
  border-radius: 0 8px 8px 0;
}

.asst-body :deep(code) {
  font-family: var(--mono);
  font-size: 0.88em;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--sunk);
  border: 1px solid var(--line);
}

.asst-body :deep(.tm-code) {
  margin: 10px 0;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  overflow: hidden;
}

.asst-body :deep(.tm-code-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line);
  font-size: 11px;
  color: var(--ink-3);
}

.asst-body :deep(.tm-code-copy) {
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 11px;
  font-weight: 600;
}

.asst-body :deep(.tm-code pre) {
  margin: 0;
  padding: 12px;
  overflow-x: auto;
  font-family: var(--mono);
  font-size: 13px;
  line-height: 1.5;
}

.asst-body :deep(.tm-code pre code) {
  padding: 0;
  border: 0;
  background: transparent;
}

.asst-body :deep(.tok-k) {
  color: var(--mari-ink);
  font-weight: 650;
}

.asst-body :deep(.tok-s) {
  color: var(--w-tech);
}

.asst-body :deep(.tok-c) {
  color: var(--ink-3);
  font-style: italic;
}

.asst-body :deep(.tok-n) {
  color: var(--verm);
}

.asst-body :deep(.tm-math) {
  font-family: var(--mono);
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--mari-soft);
  color: var(--mari-ink);
}

.asst-body :deep(.tm-math-block) {
  margin: 10px 0;
  padding: 12px 16px;
  border-radius: 10px;
  background: var(--sunk);
  border: 1px solid var(--line);
  font-family: var(--mono);
  font-size: 14px;
  overflow-x: auto;
  text-align: center;
}

.asst-body :deep(.tm-table-wrap) {
  overflow-x: auto;
  margin: 10px 0;
}

.asst-body :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.asst-body :deep(th),
.asst-body :deep(td) {
  padding: 7px 10px;
  border: 1px solid var(--line);
  text-align: left;
}

.asst-body :deep(th) {
  background: var(--sunk);
  font-weight: 700;
}

.visuals-wrap {
  padding-left: 32px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  max-width: 720px;
}

.citations {
  padding-left: 32px;
  display: grid;
  gap: 6px;
}

.meta-k {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-3);
}

.cite-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.cite-pill {
  display: inline-flex;
  flex-wrap: wrap;
  max-width: 100%;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 99px;
  border: 1px solid var(--line);
  background: var(--sunk);
  font-size: 12px;
  color: var(--ink);
}

.cite-sec {
  font-weight: 600;
}

.cite-meta {
  font-size: 10.5px;
  color: var(--ink-3);
}

.cite-score {
  padding: 1px 5px;
  border-radius: 99px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  font-size: 10px;
  font-weight: 700;
}

.asst-foot {
  padding-left: 32px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-3);
  font-size: 12px;
  font-weight: 600;
}

.act-btn:hover {
  background: var(--sunk);
  color: var(--ink);
  border-color: var(--line);
}

.act-btn :deep(.ic) {
  width: 13px;
  height: 13px;
}

@media (max-width: 640px) {
  .asst-body {
    margin-left: 0;
    padding-left: 12px;
  }

  .asst-foot,
  .citations,
  .visuals-wrap {
    padding-left: 0;
  }
}

@media (max-width: 900px) {
  .act-btn,
  .asst-body :deep(.tm-code-copy) {
    min-height: 36px;
  }
}
</style>
