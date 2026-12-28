<!-- Admin dialogs use the shared card tokens. Centered for forms, `wide` for big forms,
     `fullscreen` for response tables, `side` for a student's profile, and `drop` for the account
     menu, `sheet` for a short list of choices (rises from the bottom edge on a phone). Native <dialog> gives focus trapping, Esc and the backdrop. The title and optional footer
     stay put; only the body scrolls, and the page behind is locked while any sheet is open.
     Leaving a dialog the user has typed in (close button, Esc, backdrop) asks before discarding;
     submitting a form counts as saving it; `close()` is the unconditional way out. -->
<template>
  <dialog
    ref="dlg"
    class="adm-dlg"
    :class="
      side
        ? 'adm-side'
        : fullscreen
          ? 'adm-fullscreen'
          : wide
            ? 'adm-wide'
            : drop
              ? 'adm-menu'
              : sheet
                ? 'adm-sheet'
                : 'adm-center'
    "
    :aria-labelledby="`${uid}-h`"
    @close="gone"
    @cancel.prevent="requestClose"
    @click.self="requestClose"
  >
    <header class="adm-dialog-head">
      <h2 :id="`${uid}-h`" class="head">{{ title }}</h2>
      <div class="adm-dialog-actions">
        <slot name="head" />
        <button type="button" class="adm-dialog-close" aria-label="Close" @click="requestClose">
          <LineIcon name="close" />
        </button>
      </div>
    </header>
    <div class="body" @input="edited" @change="edited" @submit="submitted" @click="pressed">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="foot">
      <slot name="footer" />
    </footer>
  </dialog>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, useId } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import { askConfirm } from '../../lib/admin-confirm.js';
import { holdPage } from '../../lib/admin-dialogs.js';

defineProps({
  title: { type: String, required: true },
  wide: { type: Boolean, default: false },
  fullscreen: { type: Boolean, default: false },
  side: { type: Boolean, default: false },
  drop: { type: Boolean, default: false },
  sheet: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);
const dlg = ref(null);
const uid = useId();
const dirty = ref(false);
let sent = false;
function edited() {
  dirty.value = true;
}
// Chips, selects and add/remove buttons change a form without an input event.
function pressed(event) {
  const control = event.target.closest('button[type="button"], [role="option"]');
  if (control?.closest('form') && !control.matches('[aria-haspopup], [aria-expanded]')) edited();
}
function submitted() {
  sent = true;
  dirty.value = false;
}
// A save that failed says so in the dialog, and what was typed is still only here.
const unsaved = () =>
  dirty.value || (sent && !!dlg.value?.querySelector('.adm-msg.err, [role="alert"]'));

let release;
onMounted(() => {
  dlg.value?.showModal();
  release = holdPage(requestClose, unsaved);
});
onBeforeUnmount(() => release?.());

// The browser reports a close a moment later. Saying so at once means a Back pressed in between
// reaches the page or dialog underneath, not this one.
let told = false;
function gone() {
  if (told) return;
  told = true;
  emit('close');
}
function close() {
  dlg.value?.close();
  gone();
}
async function requestClose() {
  if (
    unsaved() &&
    !(await askConfirm({
      title: 'Discard your changes?',
      message: 'You have typed in this form. Closing it now loses what you entered.',
      confirmLabel: 'Discard',
      danger: true,
    }))
  )
    return;
  close();
}
defineExpose({ close });
</script>

<style scoped>
.adm-dlg {
  position: fixed;
  width: min(540px, calc(100vw - 32px));
  max-width: none; /* the browser's own dialog max-width would otherwise clip the full-screen sheets */
  max-height: calc(100dvh - 48px);
  margin: auto;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--card);
  color: var(--ink);
  color-scheme: inherit;
  box-shadow: var(--shadow);
  font-family: var(--font);
  outline: none;
}
.adm-dlg[open] {
  display: flex;
  flex-direction: column;
}
.adm-dlg::backdrop {
  background: color-mix(in srgb, var(--ink) 42%, transparent);
}
:root[data-theme='dark'] .adm-dlg::backdrop {
  background: color-mix(in srgb, var(--sunk) 66%, transparent);
}
.adm-dlg.adm-wide {
  width: min(920px, calc(100vw - 32px));
}
.adm-dlg.adm-menu {
  inset: calc(var(--nav-h) + 8px) var(--admin-gutter, 16px) auto auto;
  width: min(360px, calc(100vw - 32px));
  max-height: calc(100dvh - var(--nav-h) - 24px);
  margin: 0;
  border-color: var(--line-strong);
  border-radius: 16px;
  box-shadow:
    0 3px 0 color-mix(in srgb, var(--line-strong) 35%, transparent),
    var(--shadow);
}
.adm-dlg.adm-menu::before {
  position: absolute;
  inset: 0 0 auto;
  z-index: 1;
  height: 12px;
  border-bottom: 1px solid var(--line);
  background: url('../../assets/pat/band.webp') 0 0 / auto 12px repeat-x;
  content: '';
  opacity: 0.82;
  pointer-events: none;
}
.adm-dlg.adm-menu[open] {
  transform-origin: top right;
  animation: adm-drop-in 180ms var(--ease-out) both;
}
@keyframes adm-drop-in {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.adm-dlg.adm-fullscreen {
  width: min(1680px, calc(100vw - 48px));
  height: calc(100dvh - 48px);
  max-height: calc(100dvh - 48px);
}
.adm-dlg.adm-side {
  width: min(620px, 100vw);
  height: 100dvh;
  max-height: 100dvh;
  margin: 0 0 0 auto;
  border-radius: 0;
}
.adm-dialog-head {
  display: flex;
  flex: none;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--line);
}
.adm-dialog-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}
.adm-menu .adm-dialog-head {
  padding-top: 10px;
}
.adm-dialog-close {
  display: grid;
  flex: none;
  width: 40px;
  height: 40px;
  margin: 0 12px 0 0;
  padding: 0;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--card);
  color: var(--ink-2);
}
.adm-dialog-close:hover {
  background: var(--sunk);
  color: var(--ink);
}
.adm-dialog-close:focus-visible {
  outline: 2px solid var(--mari-ink);
  outline-offset: 2px;
}
.adm-dialog-close svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
.head {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  padding: 14px 0 14px 24px;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.2;
}
.body {
  --dlg-px: 24px;
  --dlg-pb: 24px;
  flex: 1 1 auto;
  min-height: 0;
  padding: 18px var(--dlg-px) var(--dlg-pb);
  overflow-y: auto;
  overscroll-behavior: contain;
}
.adm-menu .body {
  --dlg-px: 18px;
  --dlg-pb: 16px;
}
.adm-menu .head {
  font-size: 16px;
}
.foot {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 24px;
  border-top: 1px solid var(--line);
  background: var(--card);
}
/* A student's profile needs more room than a form dialog. */
@media (min-width: 761px) {
  .adm-dlg.adm-side {
    width: min(620px, 100vw);
  }
}
@media (max-width: 760px) {
  .adm-dlg,
  .adm-dlg.adm-wide {
    width: min(540px, calc(100vw - 24px));
    max-height: calc(100dvh - 24px);
  }
  .adm-dlg.adm-side {
    width: 100vw;
    max-height: 100dvh;
  }
  .adm-dlg.adm-menu {
    inset: calc(var(--nav-h) + 8px) var(--admin-gutter, 12px) auto auto;
    width: min(360px, calc(100vw - 28px));
  }
  .adm-dlg.adm-fullscreen {
    width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    border-radius: 0;
  }
  .head {
    padding: 14px 0 14px 16px;
  }
  .adm-dialog-close {
    margin-right: 8px;
  }
  .body {
    --dlg-px: 16px;
    --dlg-pb: 20px;
  }
  .foot {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  }
}
/* A short list of choices rises from the bottom edge, within reach of a thumb. */
@media (max-width: 760px) {
  .adm-dlg.adm-sheet {
    width: 100vw;
    margin: auto 0 0;
    border-width: 1px 0 0;
    border-radius: 18px 18px 0 0;
  }
  .adm-dlg.adm-sheet[open] {
    animation: adm-sheet-in 220ms var(--ease-out) both;
  }
  .adm-sheet .body {
    --dlg-pb: calc(16px + env(safe-area-inset-bottom));
    padding-top: 14px;
  }
  .adm-side .body,
  .adm-fullscreen .body {
    --dlg-pb: calc(20px + env(safe-area-inset-bottom));
  }
  .adm-dialog-close {
    width: 44px;
    height: 44px;
  }
  /* The title of a full-screen list is the form's own name, which can be long. */
  .adm-fullscreen .head {
    display: -webkit-box;
    max-height: 2.4em;
    margin: 12px 0;
    padding-block: 0;
    overflow: hidden;
    font-size: 16px;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
}
@keyframes adm-sheet-in {
  from {
    transform: translateY(24px);
    opacity: 0;
  }
}
/* A big form takes the whole screen on a phone rather than floating in a 12px frame. */
@media (max-width: 560px) {
  .adm-dlg.adm-wide {
    width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    border: 0;
    border-radius: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .adm-dlg.adm-menu[open],
  .adm-dlg.adm-sheet[open] {
    animation: none;
  }
}
</style>
