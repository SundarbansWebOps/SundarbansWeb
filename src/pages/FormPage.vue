<!-- Member form on its own route, with the questions shared by the Lounge dialogs. -->
<template>
  <div class="lounge-form-shell">
    <header class="lounge-form-nav">
      <RouterLink class="lounge-brand" to="/lounge"
        >Sundarbans House <span>· The Lounge</span></RouterLink
      >
      <div class="lounge-form-nav-actions">
        <RouterLink class="lounge-back" to="/lounge">Back to the Lounge</RouterLink>
        <button class="lounge-theme" type="button" @click="toggleTheme">
          {{ theme === 'dark' ? 'Switch to day' : 'Switch to night' }}
        </button>
      </div>
    </header>
    <main id="main-content" class="wrap">
      <figure v-if="form?.banner_url" class="banner">
        <img :src="form.banner_url" :alt="form.banner_alt || ''" decoding="async" />
      </figure>
      <header v-if="form" class="head">
        <div class="head-top">
          <div>
            <p class="kicker">{{ isRecruitment ? 'Recruitment' : 'House form' }}</p>
            <h1>{{ form.group_label || form.title }}</h1>
          </div>
          <ShareLink :to="formShareTo(form)" :label="form.group_label || form.title" />
        </div>
        <p v-if="form.group_purpose || form.description" class="sub">
          {{ form.group_purpose || form.description }}
        </p>
      </header>

      <p v-if="loadError" class="msg err" role="alert">{{ loadError }}</p>
      <p v-else-if="!ready" class="msg" role="status">Opening the form…</p>
      <section
        v-else-if="!form"
        class="lost rise"
        style="--i: 0"
        aria-labelledby="form-lost-heading"
      >
        <svg class="lost-mark" viewBox="0 0 64 64" aria-hidden="true">
          <circle class="lost-disc" cx="32" cy="32" r="30" />
          <path class="lost-link" d="M16 24h4a8 8 0 0 1 0 16h-4a8 8 0 0 1 0-16z" />
          <path class="lost-link cut" d="M42 24h4a8 8 0 0 1 0 16h-4a8 8 0 0 1 0-16z" />
          <path class="lost-snap" d="M31 13v6M24.5 15.5l2.5 4.5M37.5 15.5l-2.5 4.5" />
        </svg>
        <div class="lost-body">
          <p class="kicker">{{ badLink ? 'Form link' : 'House form' }}</p>
          <h1 id="form-lost-heading" class="lost-h">
            {{ badLink ? 'This form link looks incomplete' : 'Form not found' }}
          </h1>
          <p v-if="badLink" class="lost-text">
            Long messages in WhatsApp and other chats fold behind <em>Read more</em>, and a folded
            message can cut a link in half. Expand the original message and open the full link, or
            find the open forms in the Lounge.
          </p>
          <p v-else class="lost-text">{{ unavailableMessage }}</p>
          <div class="acts">
            <RouterLink class="go" :to="{ path: '/lounge', query: { room: 'recruitment' } }"
              >Browse recruitment</RouterLink
            >
            <RouterLink class="ghost" to="/lounge">Back to the Lounge</RouterLink>
          </div>
        </div>
      </section>

      <form v-else :key="form.id" class="slip" novalidate @submit.prevent="send">
        <p v-if="rejected" class="msg" role="status">
          <strong>Not approved.</strong>
          {{ form.review_reason || 'The admins could not approve this one.' }}
          <template v-if="canSubmit">Fill it in again below and send it for another look.</template>
        </p>
        <p v-else-if="addState" class="msg" role="status">{{ ADD_STATE_TEXT[addState] }}</p>
        <p
          v-else-if="!done && form.review_status === 'approved' && isRecruitment"
          class="msg"
          role="status"
        >
          Approved. The team will reach out.
        </p>
        <p
          v-else-if="
            !done &&
            form.review_status === 'pending' &&
            (form.form_kind === 'group' || isRecruitment)
          "
          class="msg"
          role="status"
        >
          Under review.
        </p>
        <p v-if="locked && !done && !isSuperAdmin && !invite" class="msg" role="status">
          {{
            isRecruitment
              ? 'Your application is saved. The team reviews every response; the result shows in the Lounge.'
              : 'Your application is saved. Sending this form is not WhatsApp admission.'
          }}
        </p>
        <template v-if="canViewFields">
          <FormQuestions
            ref="questions"
            v-model:save-phone="savePhone"
            :form="form"
            :disabled="fieldsDisabled"
          />
        </template>
        <FormSubmittedFiles v-if="locked || done" :form-id="form.id" />
        <p v-if="previewOnly" class="msg" role="status">Preview only. {{ unavailableMessage }}</p>
        <p v-else-if="!canSubmit && !locked" class="msg" role="status">
          {{ unavailableMessage }}
        </p>
        <p v-if="uploadsBusy" class="msg" role="status">Finish the uploads to continue.</p>
        <p v-if="error" class="msg err" role="alert">{{ error }}</p>
        <p v-if="invite && addState !== 'added'" class="next" role="status">
          <strong>Saved. One step left.</strong>
          Open the invite and request to join. An admin adds you after checking.
        </p>
        <p v-else-if="locked && inviteError && addState !== 'added'" class="msg err" role="alert">
          {{ inviteError }}
          <button class="text-action" type="button" @click="loadInvite()">Try again</button>
        </p>
        <p
          v-else-if="locked && form.form_kind === 'group' && addState !== 'added'"
          class="msg"
          role="status"
        >
          No invite link is available for this group yet. Your application remains saved; an
          application does not confirm admission.
        </p>
        <p v-else-if="done" class="msg" role="status">
          {{
            isRecruitment
              ? 'Application sent. The team reviews every response; the result shows in the Lounge.'
              : 'Saved. If this form has a WhatsApp group, the invite appears after the database confirms your response.'
          }}
        </p>
        <div class="acts">
          <button
            v-if="canViewFields && questions?.hasPrevious"
            class="ghost"
            type="button"
            @click="questions.back()"
          >
            Back
          </button>
          <button
            v-if="canViewFields && questions && !questions.isLast"
            class="go"
            type="button"
            :disabled="uploadsBusy"
            @click="questions.next()"
          >
            Next
          </button>
          <button
            v-if="!locked && !done && canSubmit && questions?.isLast"
            class="go"
            type="submit"
            :disabled="submitting || uploadsBusy"
          >
            {{ submitting ? 'Sending…' : rejected ? 'Send again' : 'Send' }}
          </button>
          <a v-if="invite" class="go join" :href="invite" target="_blank" rel="noopener noreferrer"
            >Open WhatsApp invite <span aria-hidden="true">→</span></a
          >
          <RouterLink class="ghost" to="/lounge">Back to the Lounge</RouterLink>
        </div>
      </form>
    </main>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { theme } from '../components/lounge/state.js';
import { setTheme, theme as siteTheme } from '../lib/theme.js';
import '../components/lounge/lounge.css';
import '../components/lounge/panels.css';
import '../components/lounge/tokens.css';
import FormQuestions from '../components/lounge/FormQuestions.vue';
import FormSubmittedFiles from '../components/lounge/FormSubmittedFiles.vue';
import ShareLink from '../components/lounge/ShareLink.vue';
import {
  fetchInvite,
  formById,
  hydrateLounge,
  lounge,
  submitLoungeForm,
} from '../components/lounge/session.js';
import { auth, errorText, isSuperAdmin } from '../lib/auth.js';
import {
  ADD_STATE_TEXT,
  formShareTo,
  formUnavailableMessage,
  groupAddState,
  isFormUuid,
  isLocked,
  reviewOf,
} from '../lib/lounge.js';
import { member } from '../components/lounge/fixtures.js';

const route = useRoute();
const root = document.documentElement;
root.classList.add('lounge-active');
root.dataset.theme = theme.value;
const ready = ref(false);
const loadError = ref('');
const savePhone = ref(false);
const submitting = ref(false);
const error = ref('');
const done = ref(false);
const invite = ref('');
const inviteError = ref('');
const questions = ref(null);
const uploadsBusy = computed(() => questions.value?.uploadsBusy ?? false);

/* A link cut short (a folded chat message) or with no id never names a form: it gets recovery
   help straight away, with no Lounge load and no guess at which form the prefix meant. */
const formId = computed(() =>
  typeof route.params.id === 'string' ? route.params.id.trim().toLowerCase() : ''
);
const badLink = computed(() => !isFormUuid(formId.value));
const form = computed(() => (badLink.value ? null : formById(formId.value)));
const isRecruitment = computed(() => form.value?.form_kind === 'recruitment');
/* Submitted and not rejected: final. A rejected response can be filled in again. */
const locked = computed(() => isLocked(form.value));
const addState = computed(() => groupAddState(form.value));
const rejected = computed(() => !done.value && reviewOf(form.value) === 'rejected');
const canSubmit = computed(
  () => !!form.value && (form.value.accepting_responses ?? form.value.is_open ?? false)
);
const previewOnly = computed(() => isSuperAdmin.value && !canSubmit.value);
const canViewFields = computed(
  () => !locked.value && !done.value && (canSubmit.value || isSuperAdmin.value)
);
const fieldsDisabled = computed(
  () => previewOnly.value || locked.value || (rejected.value && !canSubmit.value)
);
const unavailableMessage = computed(() =>
  formUnavailableMessage(form.value, member.region_id, member.cohort)
);

function toggleTheme() {
  setTheme(theme.value === 'dark' ? 'light' : 'dark');
}

onBeforeRouteLeave((to) => {
  if (to.name === 'Lounge' || to.name === 'LoungeForm') return;
  root.classList.remove('lounge-active');
  root.dataset.theme = siteTheme.value;
});

onBeforeUnmount(() => {
  if (route.name === 'Lounge' || route.name === 'LoungeForm') return;
  root.classList.remove('lounge-active');
  root.dataset.theme = siteTheme.value;
});

let loadToken = 0;

/* Rerun when the id changes in place: pasting the full link over a cut one in the same tab is a
   same-page hash change, so the page is not mounted again. */
watch(formId, load, { immediate: true });

async function load() {
  const token = ++loadToken;
  savePhone.value = false;
  submitting.value = false;
  error.value = '';
  done.value = false;
  invite.value = '';
  inviteError.value = '';
  loadError.value = '';
  if (badLink.value) {
    ready.value = true;
    return;
  }
  if (!auth.session || !auth.profile) return;
  ready.value = false;
  try {
    // Also refresh a cached Lounge that predates this form opening (say, arriving from Register
    // on the Events page after visiting the Lounge earlier).
    if (!lounge.ready || !canSubmit.value) await hydrateLounge();
    if (token !== loadToken) return;
    if (locked.value) await loadInvite(token);
  } catch (err) {
    if (token !== loadToken) return;
    loadError.value = errorText(err);
  } finally {
    if (token === loadToken) ready.value = true;
  }
}

watch(locked, (nowLocked, wasLocked) => {
  if (
    nowLocked &&
    !wasLocked &&
    ready.value &&
    !submitting.value &&
    !badLink.value &&
    !invite.value
  ) {
    loadInvite();
  }
});

async function loadInvite(token = loadToken) {
  if (!locked.value || !form.value) return;
  inviteError.value = '';
  try {
    const next = (await fetchInvite(form.value.id)) || '';
    if (token !== loadToken) return;
    invite.value = next;
  } catch (err) {
    if (token !== loadToken) return;
    inviteError.value = errorText(err) || 'The invite could not be loaded.';
  }
}

let submitSeq = 0;
const latestSubmitByForm = new Map();

async function send() {
  if (submitting.value || uploadsBusy.value || !form.value || locked.value || !canSubmit.value)
    return;
  if (!questions.value?.isLast) return questions.value?.next();
  const token = loadToken;
  const targetId = form.value.id;
  const key = targetId.toLowerCase();
  const seq = ++submitSeq;
  latestSubmitByForm.set(key, seq);
  if (!(await questions.value.validate()) || token !== loadToken) return;
  submitting.value = true;
  error.value = '';
  try {
    const result = await submitLoungeForm(targetId, questions.value.answers(), savePhone.value);
    if (formId.value !== key || latestSubmitByForm.get(key) !== seq) return;
    done.value = true;
    invite.value = result?.invite_url || '';
    if (!invite.value && result?.response_id) {
      await loadInvite(loadToken);
    }
  } catch (err) {
    if (formId.value === key && latestSubmitByForm.get(key) === seq) {
      error.value = errorText(err);
    }
  } finally {
    if (token === loadToken) submitting.value = false;
  }
}
</script>

<style scoped>
.lounge-form-shell {
  min-height: 100vh;
  background: var(--bg);
  color: var(--t-1);
  font-family: var(--font);
  --r: var(--r-sheet);
}
.lounge-form-nav {
  position: relative;
  z-index: 2;
  min-height: 72px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px clamp(16px, 4vw, 48px);
  background: var(--bg);
  border-bottom: var(--kw) solid var(--keyline);
}
.lounge-brand,
.lounge-back {
  color: var(--t-1);
  font-weight: 700;
  text-decoration: none;
}
.lounge-brand span {
  color: var(--t-2);
  font-weight: 500;
}
.lounge-form-nav-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}
.lounge-theme {
  min-height: 44px;
  padding: 0 14px;
  border: var(--kw) solid var(--keyline);
  border-radius: 999px;
  background: var(--paper);
  color: var(--t-1);
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}
.lounge-form-shell a:focus-visible,
.lounge-form-shell button:focus-visible,
.lounge-form-shell input:focus-visible,
.lounge-form-shell select:focus-visible,
.lounge-form-shell textarea:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}
.wrap {
  max-width: 760px;
  margin: 0 auto;
  padding: 40px 24px 72px;
  display: grid;
  gap: 22px;
}
.banner {
  margin: 0;
  overflow: hidden;
  aspect-ratio: 3 / 1;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--paper);
}
.banner img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.head-top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 16px;
}
.head-top > div {
  flex: 1 1 18rem;
  min-width: 0;
}
.kicker {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--mari-ink);
}
h1 {
  margin: 0;
  font-size: clamp(34px, 4.4vw, 48px);
  font-weight: 750;
  letter-spacing: -0.04em;
  line-height: 0.95;
}
.sub {
  margin: 12px 0 0;
  max-width: 62ch;
  color: var(--ink-2);
  font-size: 17px;
  line-height: 1.45;
  white-space: pre-line;
}
.lost {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 18px 22px;
  align-items: start;
  padding: 26px 28px 24px;
  border: var(--kw) solid var(--keyline);
  border-radius: var(--r);
  background: var(--paper);
  color: var(--t-1);
  box-shadow: var(--sheet-shadow);
}
.lost-mark {
  width: 64px;
  height: 64px;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.lost-disc {
  fill: var(--paper-2);
  stroke: var(--keyline);
  stroke-width: 1.5;
}
.lost-link {
  stroke: var(--accent);
  stroke-width: 3;
}
.lost-link.cut {
  stroke: var(--t-3);
  stroke-dasharray: 4 4;
}
.lost-snap {
  stroke: var(--accent);
  stroke-width: 2;
}
.lost-body {
  display: grid;
  gap: 10px;
  min-width: 0;
}
.lost-body .kicker {
  margin: 0;
  color: var(--accent);
}
.lost-h {
  font-size: clamp(26px, 3vw, 32px);
  letter-spacing: -0.035em;
  line-height: 1.05;
}
.lost-text {
  margin: 0;
  max-width: 62ch;
  color: var(--t-2);
  font-size: 16px;
  line-height: 1.5;
}
.lost-text em {
  font-style: normal;
  font-weight: 650;
  color: var(--t-1);
}
.lost .acts {
  margin-top: 6px;
}
.lost .ghost {
  border-color: var(--keyline);
  color: var(--t-1);
}
.slip {
  display: grid;
  gap: 14px;
  padding: 22px 24px 18px;
  border-radius: var(--r);
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow);
}
.msg {
  margin: 0;
  color: var(--ink-2);
  font-size: 15px;
  line-height: 1.45;
  white-space: pre-line;
}
.msg.err {
  color: var(--verm);
}
.text-action {
  margin-left: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 650;
  text-decoration: underline;
  cursor: pointer;
}
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
.go,
.ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 18px;
  border-radius: 99px;
  font: inherit;
  font-size: 15px;
  font-weight: 650;
  text-decoration: none;
  cursor: pointer;
}
.go {
  border: 0;
  background: var(--mari);
  color: var(--on-mari);
}
.join {
  gap: 10px;
  border: 1.5px solid var(--pat-ink);
  box-shadow: 0 3px 0 var(--pat-ink);
  transition:
    transform 120ms var(--ease-out),
    box-shadow 120ms var(--ease-out);
}
.join:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 var(--pat-ink);
}
.next {
  margin: 0;
  color: var(--ink-2);
  font-size: 16px;
  line-height: 1.45;
}
.next strong {
  display: block;
  color: var(--ink);
  font-size: 19px;
}
.go:disabled {
  opacity: 0.55;
  cursor: default;
}
.ghost {
  border: 1.5px solid var(--line-strong);
  background: transparent;
  color: var(--ink);
}
:deep(.ff) {
  display: grid;
  gap: 14px;
}
:deep(.ff-field),
:deep(.ff-multi legend) {
  display: grid;
  gap: 6px;
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--ink-2);
}
:deep(.ff-field input),
:deep(.ff-field select),
:deep(.ff-field textarea),
:deep(.ff-other input[type='text']) {
  width: 100%;
  min-height: 44px;
  padding: 10px 14px;
  border: 1.5px solid var(--line-strong);
  border-radius: 12px;
  background-color: var(--paper);
  color: var(--ink);
  font: inherit;
  font-size: 16px;
  /* Not the label's 650: at that weight the dot of "i" fuses into the stem and reads as "l". */
  font-weight: 450;
  text-transform: none;
  letter-spacing: 0;
}
:deep(.ff-multi) {
  margin: 0;
  padding: 0;
  border: 0;
  display: grid;
  gap: 8px;
}
:deep(.ff-check),
:deep(.ff-other) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  text-transform: none;
  letter-spacing: 0;
  font-size: 15px;
  font-weight: 500;
  color: var(--ink);
}
@media (max-width: 760px) {
  .lounge-form-nav {
    align-items: flex-start;
    flex-direction: column;
  }
  .lounge-form-nav-actions {
    width: 100%;
    justify-content: space-between;
  }
  .wrap {
    padding: 24px 16px 40px;
  }
}
@media (max-width: 560px) {
  .banner {
    aspect-ratio: 16 / 9;
  }
  .lost {
    grid-template-columns: minmax(0, 1fr);
    padding: 22px 18px 20px;
  }
  .lost-mark {
    width: 52px;
    height: 52px;
  }
}
</style>
