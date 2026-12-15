<template>
  <aside class="rp-card" aria-label="Rough Pad and Formula Pinboard">
    <header class="rp-head">
      <div class="rp-title">
        <strong>Rough Pad / Formula Pinboard</strong>
      </div>
      <button
        type="button"
        class="rp-x"
        aria-label="Close Rough Pad"
        @click="tutorState.roughPadOpen = false"
      >
        <LineIcon name="close" />
      </button>
    </header>

    <div class="rp-body">
      <!-- Pinned Notes & Formulas -->
      <section class="rp-sec">
        <div class="rp-sec-h">
          <span class="rp-kicker mono">
            Pinned Notes &amp; Formulas{{
              tutorState.selectedCourseCode ? ` (${tutorState.selectedCourseCode})` : ''
            }}
          </span>
          <button type="button" class="mini-add" @click="addingPin = !addingPin">
            {{ addingPin ? 'Cancel' : '+ Pin' }}
          </button>
        </div>

        <form v-if="addingPin" class="pin-form" @submit.prevent="savePin">
          <input v-model="pinTitle" type="text" placeholder="Formula or insight title" />
          <textarea
            v-model="pinBody"
            rows="2"
            placeholder="Write formula (supports $...$) or note…"
          />
          <button type="submit" class="save-pin" :disabled="!pinBody.trim()">Save Pin</button>
        </form>

        <div v-if="tutorState.pinnedNotes.length" class="pin-list">
          <article v-for="p in tutorState.pinnedNotes" :key="p.id" class="pin-item">
            <div class="pin-top">
              <strong>{{ p.title }}</strong>
              <button
                type="button"
                class="unpin-btn"
                aria-label="Unpin note"
                @click="unpinNote(p.id)"
              >
                <LineIcon name="trash" />
              </button>
            </div>
            <div class="pin-html" v-html="renderMd(p.content)" />
          </article>
        </div>
        <p v-else class="rp-empty">
          Click <strong>Pin</strong> on any AI answer or <strong>+ Pin</strong> above to save key
          formulas.
        </p>
      </section>

      <!-- Recent Scratchpad -->
      <section class="rp-sec">
        <span class="rp-kicker mono">Recent Scratchpad</span>
        <textarea
          v-model="tutorState.scratchpadText"
          class="scratch-box"
          rows="3"
          placeholder="Jot down rough working steps, eigenvalues, SQL clauses…"
          aria-label="Scratchpad notes"
        />
      </section>

      <!-- Sticky Notes -->
      <section class="rp-sec">
        <div class="rp-sec-h">
          <span class="rp-kicker mono">Sticky Notes</span>
          <button type="button" class="mini-add" @click="addStickyPrompt">+ Note</button>
        </div>
        <form v-if="addingSticky" class="pin-form" @submit.prevent="saveSticky">
          <input v-model="stickyDraft" type="text" placeholder="Short exam reminder…" />
          <button type="submit" class="save-pin" :disabled="!stickyDraft.trim()">Add</button>
        </form>
        <div class="sticky-grid">
          <div v-for="st in tutorState.stickyNotes" :key="st.id" class="sticky-tile">
            <p>{{ st.text }}</p>
            <button
              type="button"
              class="sticky-del"
              aria-label="Delete sticky note"
              @click="deleteStickyNote(st.id)"
            >
              ×
            </button>
          </div>
        </div>
      </section>
    </div>
  </aside>
</template>

<script setup>
import { ref } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import { renderTutorMarkdown } from '../../lib/tutorMarkdown.js';
import {
  addStickyNote,
  deleteStickyNote,
  pinFormulaOrNote,
  tutorState,
  unpinNote,
} from '../../lib/tutorStore.js';

const addingPin = ref(false);
const pinTitle = ref('');
const pinBody = ref('');

const addingSticky = ref(false);
const stickyDraft = ref('');

function renderMd(txt) {
  return renderTutorMarkdown(txt, { renderMath: tutorState.prefs.renderMath });
}

function savePin() {
  if (!pinBody.value.trim()) return;
  pinFormulaOrNote({
    title: pinTitle.value || 'Pinned note',
    content: pinBody.value,
    courseCode: tutorState.selectedCourseCode,
  });
  pinTitle.value = '';
  pinBody.value = '';
  addingPin.value = false;
}

function addStickyPrompt() {
  addingSticky.value = !addingSticky.value;
}

function saveSticky() {
  if (!stickyDraft.value.trim()) return;
  addStickyNote(stickyDraft.value);
  stickyDraft.value = '';
  addingSticky.value = false;
}
</script>

<style scoped>
.rp-card {
  width: 310px;
  flex-shrink: 0;
  border-left: 1px solid var(--line-strong);
  background: var(--sunk);
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.rp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line);
  background: var(--card);
}

.rp-title strong {
  font-size: 13.5px;
  font-weight: 750;
  color: var(--ink);
}

.rp-x {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--sunk);
  color: var(--ink-2);
}

.rp-x :deep(.ic) {
  width: 13px;
  height: 13px;
}

.rp-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 14px;
  display: grid;
  gap: 16px;
  align-content: start;
}

.rp-sec {
  display: grid;
  gap: 8px;
}

.rp-sec-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rp-kicker {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-3);
}

.mini-add {
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--mari-ink);
  font-size: 11px;
  font-weight: 700;
}

.pin-form {
  display: grid;
  gap: 6px;
  padding: 10px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--card);
}

.pin-form input,
.pin-form textarea,
.scratch-box {
  width: 100%;
  padding: 7px 9px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink);
  font: inherit;
  font-size: 12.5px;
}

.scratch-box {
  resize: vertical;
  background: var(--card);
}

.save-pin {
  justify-self: start;
  padding: 5px 11px;
  border-radius: 7px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  background: var(--mari);
  color: var(--on-mari);
  font-size: 11.5px;
  font-weight: 700;
}

.pin-list {
  display: grid;
  gap: 8px;
}

.pin-item {
  padding: 10px 11px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  border-left: 3px solid var(--mari);
  background: var(--card);
  display: grid;
  gap: 5px;
}

.pin-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.pin-top strong {
  font-size: 12.5px;
  color: var(--ink);
}

.unpin-btn {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 0;
  background: transparent;
  color: var(--ink-3);
}

.unpin-btn :deep(.ic) {
  width: 12px;
  height: 12px;
}

.pin-html {
  font-size: 12px;
  line-height: 1.45;
  color: var(--ink-2);
}

.pin-html :deep(p) {
  margin: 0;
}

.rp-empty {
  margin: 0;
  padding: 10px;
  border-radius: 8px;
  border: 1px dashed var(--line-strong);
  font-size: 12px;
  line-height: 1.45;
  color: var(--ink-3);
}

.sticky-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.sticky-tile {
  position: relative;
  min-height: 68px;
  padding: 9px 10px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 26%, transparent);
  background: var(--mari-soft);
  color: var(--ink);
}

.sticky-tile p {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.4;
  padding-right: 12px;
}

.sticky-del {
  position: absolute;
  top: 4px;
  right: 5px;
  width: 18px;
  height: 18px;
  border: 0;
  background: transparent;
  color: var(--ink-3);
  font-size: 13px;
  line-height: 1;
}

@media (max-width: 1020px) {
  .rp-card {
    position: fixed;
    top: 48px;
    right: 0;
    bottom: 0;
    z-index: 45;
    box-shadow: var(--shadow);
  }
}

@media (max-width: 900px) {
  /* Below 16px, iOS zooms the page when a field is focused. */
  .pin-form input,
  .pin-form textarea,
  .scratch-box {
    font-size: 16px;
  }

  .rp-x,
  .unpin-btn {
    width: 40px;
    height: 40px;
  }

  .mini-add,
  .save-pin {
    min-height: 36px;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .sticky-tile p {
    padding-right: 24px;
  }

  .sticky-del {
    top: 0;
    right: 0;
    width: 32px;
    height: 32px;
  }

  .rp-body {
    padding-bottom: calc(14px + env(safe-area-inset-bottom));
  }
}

@media (max-width: 560px) {
  .rp-card {
    width: 100%;
  }
}
</style>
