<!-- Events in the organizer's scope. RCs own their region and Heads/Co-Heads their community, whose
     events reach the whole house unless it is members-only (Girls). RCs, Web Ops and the Heads of a
     members-only community also draft house-wide events, which a Super Admin publishes (event_publish
     request). Super Admins manage house, any region, and any community. Save keeps a draft; Publish sets published_at.
     Published events are listed on the public Events page, except a members-only community's. Posters upload to Cloudinary. -->
<template>
  <div>
    <div class="adm-toolbar between">
      <div class="adm-chips" role="group" aria-label="Which events">
        <button
          type="button"
          class="adm-chip"
          :class="{ on: view === 'upcoming' }"
          @click="show('upcoming')"
        >
          Upcoming
        </button>
        <button
          type="button"
          class="adm-chip"
          :class="{ on: view === 'drafts' }"
          @click="show('drafts')"
        >
          Drafts
        </button>
        <button
          type="button"
          class="adm-chip"
          :class="{ on: view === 'past' }"
          @click="show('past')"
        >
          Past
        </button>
      </div>
      <button type="button" class="adm-btn mari" @click="edit()">New event</button>
    </div>

    <AdminFilters
      v-if="events.length"
      class="filters"
      role="search"
      aria-label="Filter events"
      :count="eventFilterCount"
    >
      <template #search>
        <label class="adm-field grow">
          <span>Search</span>
          <input
            ref="eventSearchInput"
            v-model.trim="eventQuery"
            class="adm-input"
            type="search"
            maxlength="100"
            placeholder="Search event name, location, or scope"
            @keydown.esc.prevent="eventQuery = ''"
          />
        </label>
      </template>
      <label class="adm-field">
        <span>Type</span>
        <AdminSelect v-model="typeFilter" :options="eventTypeFilters" />
      </label>
      <label v-if="showEventScopeFilter" class="adm-field">
        <span>Scope</span>
        <AdminSelect
          v-model="eventScopeFilter"
          :options="eventScopeFilters"
          @change="onEventScopeFilter"
        />
      </label>
      <label v-if="seesAllEventScopes && eventScopeFilter === 'region'" class="adm-field">
        <span>Region</span>
        <AdminSelect
          v-model="eventRegionFilter"
          :options="[{ id: null, name: 'All regions' }, ...lookups.regions]"
          value-key="id"
          label-key="name"
        />
      </label>
      <label v-if="seesAllEventScopes && eventScopeFilter === 'community'" class="adm-field">
        <span>Community</span>
        <AdminSelect
          v-model="eventCommunityFilter"
          :options="[{ id: null, name: 'All communities' }, ...lookups.communities]"
          value-key="id"
          label-key="name"
        />
      </label>
      <label class="adm-field">
        <span>Sort</span>
        <AdminSelect v-model="eventSort" :options="eventSortFilters" />
      </label>
      <button v-if="hasEventFilters" type="button" class="adm-btn ghost" @click="clearEventFilters">
        Clear
      </button>
    </AdminFilters>

    <p v-if="events.length && hasEventFilters" class="adm-note count" role="status">
      Showing {{ filteredEvents.length }} of {{ events.length }}
      {{ events.length === 1 ? 'event' : 'events' }}.
    </p>
    <p v-if="error" class="adm-msg err" role="alert">{{ error }}</p>
    <p v-if="notice" class="adm-msg ok" role="status">{{ notice }}</p>

    <ul v-if="filteredEvents.length" class="adm-list">
      <li v-for="e in filteredEvents" :key="e.id" class="adm-row">
        <div>
          <b>{{ e.name }}</b>
          <div class="adm-meta">
            <span class="mono">{{ when(e) }}</span>
            <span>{{ scopeOf(e) }}</span>
            <span v-if="e.pending_request_id" class="adm-badge mari">waiting for approval</span>
            <span v-else-if="!e.published_at" class="adm-badge">draft</span>
            <span v-else-if="e.archive" class="adm-badge">archive</span>
            <span v-else-if="e.cancelled_at" class="adm-badge verm">cancelled</span>
            <span v-else-if="isLive(e)" class="adm-badge mari">live now</span>
            <span v-if="e.certificates_released_at" class="adm-badge mari">certificates</span>
            <span v-if="e.panbs" class="adm-badge mari">PAN BS</span>
            <span v-if="e.entry_mode === 'open'" class="adm-badge">open to all</span>
            <span
              v-else-if="e.registration_count != null"
              class="reg-count"
              :class="{ zero: !e.registration_count }"
            >
              {{ e.registration_count }} registered
            </span>
          </div>
        </div>
        <div class="adm-chips row-acts">
          <button
            v-if="e.pending_request_mine"
            type="button"
            class="adm-btn danger small"
            :disabled="busy"
            @click="cancelPublish(e)"
          >
            Cancel request
          </button>
          <template v-else-if="canManageEvent(e)">
            <button type="button" class="adm-btn ghost small" @click="edit(e)">Edit</button>
            <button type="button" class="adm-btn ghost small" @click="openOps(e)">
              Attendance
            </button>
            <AdminMore :title="e.name">
              <button
                type="button"
                :class="['adm-btn', 'small', e.cancelled_at ? 'ghost' : 'danger']"
                :disabled="busy"
                @click="toggleCancel(e)"
              >
                {{ e.cancelled_at ? 'Restore' : 'Cancel' }}
              </button>
              <button
                type="button"
                class="adm-btn danger small"
                :disabled="busy"
                @click="remove(e)"
              >
                Remove
              </button>
            </AdminMore>
          </template>
        </div>
      </li>
    </ul>
    <p v-else-if="!loading && events.length && hasEventFilters" class="adm-empty">
      No events match these filters.
      <button type="button" class="adm-btn ghost small" @click="clearEventFilters">
        Clear filters
      </button>
    </p>
    <p v-else-if="!loading" class="adm-empty">
      {{
        view === 'drafts'
          ? 'No drafts.'
          : view === 'past'
            ? 'No past events yet.'
            : 'Nothing planned. Add the next event.'
      }}
    </p>

    <AdminDialog
      v-if="form"
      ref="dlg"
      wide
      :title="form.id ? 'Edit event' : 'New event'"
      @close="form = null"
    >
      <form class="adm-form" @submit.prevent="save(false)">
        <label class="adm-field wide">
          <span>Name</span>
          <input
            ref="nameInput"
            v-model.trim="form.name"
            class="adm-input"
            required
            maxlength="200"
          />
        </label>
        <label v-if="isSuperAdmin" class="adm-field">
          <span>Scope</span>
          <AdminSelect v-model="form.scope" :options="saScopes" @change="onScope" />
          <small v-if="form.panbs">{{ PANBS_NOTE }}</small>
        </label>
        <label v-if="isSuperAdmin && form.scope === 'region'" class="adm-field">
          <span>Region</span>
          <AdminSelect
            v-model="form.region_id"
            :options="lookups.regions"
            value-key="id"
            label-key="name"
          />
        </label>
        <label v-if="isSuperAdmin && form.scope === 'community'" class="adm-field">
          <span>Community</span>
          <AdminSelect
            v-model="form.community_id"
            :options="lookups.communities"
            value-key="id"
            label-key="name"
          />
          <small>{{ whoSees(form.community_id) }}</small>
        </label>
        <label v-else-if="isRc && !form.published_at" class="adm-field">
          <span>Scope</span>
          <AdminSelect v-model="form.scope" :options="rcScopes" @change="onScope" />
          <small v-if="form.panbs">{{ PANBS_NOTE }} A Super Admin approves it.</small>
          <small v-else-if="form.scope === 'house'"
            >A Super Admin approves house-wide events.</small
          >
        </label>
        <label v-else-if="headPicksScope" class="adm-field">
          <span>Scope</span>
          <AdminSelect v-model="form.scope" :options="headScopes" @change="onScope" />
          <small v-if="form.scope === 'house'">A Super Admin approves house-wide events.</small>
          <small v-else>{{ lockedScope }}</small>
        </label>
        <p v-else-if="!isSuperAdmin && !form.panbs" class="adm-note wide">{{ lockedScope }}</p>
        <div v-for="part in WHEN" :key="part.date" class="adm-field">
          <span>{{ part.label }}</span>
          <div class="when">
            <input
              v-model="form[part.date]"
              class="adm-input"
              type="date"
              :aria-label="`${part.name} date`"
              :required="!form.archive"
              @change="part.date === 'startDate' && fixEnd()"
            />
            <input
              v-model="form[part.time]"
              class="adm-input"
              type="time"
              :aria-label="`${part.name} time`"
              :required="!form.archive"
              @change="part.time === 'startTime' && fixEnd()"
            />
          </div>
        </div>
        <label
          v-if="isSuperAdmin && !form.panbs"
          class="adm-check wide"
          :class="{ danger: form.archive }"
        >
          <input v-model="form.archive" type="checkbox" />
          <span>Archive (dateless historical record)</span>
        </label>
        <div v-if="!form.panbs" class="wide">
          <p class="adm-kicker">Audience</p>
          <AdminCohortSelect v-if="cohorts" v-model="form.audience_cohorts" :cohorts="cohorts" />
        </div>
        <label v-if="!form.panbs" class="adm-field wide">
          <span>Registration</span>
          <AdminSelect v-model="form.entry_mode" :options="ENTRY_MODES" />
          <small v-if="form.entry_mode === 'open'">
            Members see Open to all. No Register button. The Meet link stays in the Lounge.
          </small>
          <small v-else>Members register on a form. Create or edit it below.</small>
        </label>
        <div class="adm-field wide">
          <span>Poster</span>
          <div class="poster">
            <img
              v-if="form.image_url"
              :src="posterPreview(form.image_url)"
              alt="Event poster"
              width="96"
              height="96"
            />
            <div class="poster-acts">
              <label
                class="adm-drop"
                :class="{ over: dragging, busy: posterBusy }"
                @dragenter.prevent="dragging = true"
                @dragover.prevent
                @dragleave="dragging = false"
                @drop.prevent="onPosterDrop"
              >
                <input
                  class="adm-pick-input"
                  type="file"
                  :accept="POSTER_TYPES.join(',')"
                  aria-label="Upload poster"
                  :disabled="busy"
                  @click="needName"
                  @change="onPoster"
                />
                <LineIcon name="upload" class="adm-drop-icon" />
                <span class="adm-drop-title">{{
                  form.image_url ? 'Replace poster' : 'Choose a poster image'
                }}</span>
                <span class="adm-drop-sub">{{ posterStatus }}</span>
              </label>
              <small>
                JPG, PNG or WebP, up to 10 MB. You can also drop the file onto the box.<template
                  v-if="!form.id"
                >
                  Adding one saves this event as a draft.</template
                >
              </small>
              <p v-if="posterBusy" class="adm-note" role="status">Uploading the poster…</p>
              <button
                v-if="form.image_url"
                type="button"
                class="adm-btn danger small"
                @click="clearPoster"
              >
                Remove poster
              </button>
            </div>
          </div>
        </div>
        <label class="adm-field wide">
          <span>Description</span>
          <textarea v-model.trim="form.description" class="adm-input" maxlength="4000" />
        </label>
        <p v-if="form.entry_mode === 'open'" class="adm-note wide">
          Open sessions have no registration form, so they don't issue certificates.
        </p>
        <p v-else class="adm-kicker wide certs-h">Certificates (optional)</p>
        <label v-if="form.entry_mode !== 'open'" class="adm-field">
          <span>Attendance</span>
          <AdminSelect
            v-model="form.attendance_mode"
            :options="ATTENDANCE_MODES"
            :disabled="!!form.certificates_released_at"
          />
        </label>
        <label v-if="form.entry_mode !== 'open'" class="adm-field wide">
          <span>Certificate template URL</span>
          <input
            v-model.trim="form.certificate_template_url"
            class="adm-input"
            type="url"
            placeholder="https://…"
            :disabled="!!form.certificates_released_at"
          />
          <small>
            The blank, signed certificate design used for participation certificates. Not the event
            poster.
          </small>
        </label>
        <div
          v-if="form.entry_mode !== 'open' && form.id && !form.certificates_released_at"
          class="adm-field wide"
        >
          <span>Or upload a certificate template (not the poster)</span>
          <label
            class="adm-drop"
            :class="{ over: templateDragging, busy: templateBusy }"
            @dragenter.prevent="templateDragging = true"
            @dragover.prevent
            @dragleave="templateDragging = false"
            @drop.prevent="onTemplateDrop"
          >
            <input
              class="adm-pick-input"
              type="file"
              :accept="TEMPLATE_TYPES.join(',')"
              aria-label="Upload certificate template"
              :disabled="busy"
              @change="onTemplate"
            />
            <LineIcon name="upload" class="adm-drop-icon" />
            <span class="adm-drop-title">{{
              form.certificate_template_url ? 'Replace template' : 'Choose a template image'
            }}</span>
            <span class="adm-drop-sub">{{ templateStatus }}</span>
          </label>
          <small>PNG, JPG or WebP, up to 10 MB. You can also drop the file onto the box.</small>
        </div>
        <label class="adm-field wide">
          <span>{{
            form.panbs
              ? 'Meeting link'
              : form.entry_mode === 'open'
                ? "Members' meeting link"
                : "Members' meeting link (optional)"
          }}</span>
          <input
            v-model.trim="form.gmail_link"
            class="adm-input"
            type="url"
            placeholder="https://meet.google.com/…"
          />
          <small v-if="form.panbs">
            PAN BS: shown as a Join button on the public event page from 10 minutes before the
            start, when registration closes.
          </small>
          <small v-else-if="form.entry_mode === 'open'">
            Members see this in the Lounge when the session goes live. Public visitors do not.
          </small>
        </label>
        <div v-if="form.entry_mode === 'register'" class="adm-field wide">
          <span>Registration form</span>
          <p v-if="boundForm" class="adm-note">
            {{ boundForm.title }} · {{ boundForm.published_at ? 'published' : 'draft' }} ·
            {{ formQuestionCount(boundForm) }} question{{
              formQuestionCount(boundForm) === 1 ? '' : 's'
            }}
          </p>
          <p v-else class="adm-note">No form yet.</p>
          <p v-if="boundForm?.pending_request_type === 'form_delete'" class="adm-note">
            Waiting for a Super Admin to remove this form.
          </p>
          <p v-else-if="boundForm?.pending_request_type === 'form_publish'" class="adm-note">
            Waiting for a Super Admin to publish this form.
          </p>
          <button
            type="button"
            class="adm-btn ghost"
            :disabled="busy || !form.name || !!boundForm?.pending_request_id"
            @click="openFormEditor"
          >
            {{ boundForm ? 'Edit form' : 'Create form' }}
          </button>
          <button
            v-if="boundForm?.pending_request_mine"
            type="button"
            class="adm-btn danger"
            :disabled="busy"
            @click="cancelFormRequest"
          >
            Cancel request
          </button>
          <button
            v-else-if="boundForm && isSuperAdmin"
            type="button"
            class="adm-btn danger"
            :disabled="busy"
            @click="removeBoundForm"
          >
            Remove form
          </button>
          <button
            v-else-if="boundForm && !boundForm.pending_request_id"
            type="button"
            class="adm-btn danger"
            :disabled="busy"
            @click="askRemoveBoundForm"
          >
            Ask Super Admin to remove
          </button>
          <small v-if="!form.name">Name the event first.</small>
        </div>
        <template v-if="isSuperAdmin && form.archive">
          <label class="adm-field">
            <span>Display date</span>
            <input v-model.trim="form.display_date" class="adm-input" maxlength="200" />
          </label>
          <label class="adm-field">
            <span>Location</span>
            <input v-model.trim="form.location" class="adm-input" maxlength="500" />
          </label>
        </template>
        <p v-if="formError" class="adm-msg err wide" role="alert">{{ formError }}</p>
        <p v-if="form.published_at" class="adm-note wide">
          Saving changes updates this published record immediately.
        </p>
        <div class="wide adm-actions">
          <button type="submit" class="adm-btn ghost" :disabled="busy">
            {{ form.published_at ? 'Save changes' : 'Save draft' }}
          </button>
          <button
            v-if="form.published_at"
            type="button"
            class="adm-btn danger"
            :disabled="busy"
            @click="save('unpublish')"
          >
            Unpublish
          </button>
          <button type="button" class="adm-btn mari" :disabled="busy" @click="save('publish')">
            {{ needsApproval ? 'Ask a Super Admin to publish' : 'Publish' }}
          </button>
        </div>
      </form>
    </AdminDialog>

    <AdminDialog
      v-if="ops"
      ref="opsDlg"
      wide
      title="Attendance and certificates"
      @close="ops = null"
    >
      <div class="adm-stack">
        <p class="adm-note">
          {{ ops.name }} · {{ ops.attendance_mode === 'meet' ? 'Google Meet' : 'Reviewed' }}
        </p>
        <div class="adm-field">
          <span>Attendance CSV</span>
          <label
            class="adm-drop"
            :class="{ over: attendDragging }"
            @dragenter.prevent="attendDragging = true"
            @dragover.prevent
            @dragleave="attendDragging = false"
            @drop.prevent="onAttendDrop"
          >
            <input
              class="adm-pick-input"
              type="file"
              accept=".csv,text/csv"
              aria-label="Upload attendance CSV"
              @change="onAttendFile"
            />
            <LineIcon name="upload" class="adm-drop-icon" />
            <span class="adm-drop-title">{{
              attendFile ? 'Replace CSV' : 'Choose a CSV file'
            }}</span>
            <span class="adm-drop-sub">{{ attendFile || 'No file chosen' }}</span>
          </label>
          <small>
            Google Meet headers: First name, Last name, Email, Duration. Masked emails stay
            unresolved. Save only after you have reviewed the lists.
          </small>
        </div>
        <label class="adm-field">
          <span>Import behavior</span>
          <AdminSelect v-model="attendanceMode" :options="IMPORT_MODES" />
        </label>
        <label class="adm-field">
          <span>Source name</span>
          <input v-model.trim="attendanceSource" class="adm-input" maxlength="120" />
          <small>Replace affects only rows previously imported under this exact name.</small>
        </label>
        <template v-if="attend.headers.length">
          <label class="adm-field">
            <span>Email column</span>
            <AdminSelect v-model="attend.mapping.email" :options="columnOptions" />
          </label>
          <label v-if="ops.attendance_mode === 'meet'" class="adm-field">
            <span>Duration column</span>
            <AdminSelect v-model="attend.mapping.duration" :options="columnOptions" />
          </label>
        </template>
        <p v-if="preview" class="adm-note">
          {{ preview.registered.length }} registered and attended ·
          {{ preview.unregistered.length }} unregistered · {{ preview.absent.length }} registered
          absent · {{ preview.unresolved.length }} unresolved
        </p>
        <p v-if="preview && attendanceMode === 'replace'" class="adm-note">
          Preview: {{ replaceDelta }} omitted row{{ replaceDelta === 1 ? '' : 's' }} will lose this
          source's ownership. Rows owned by another source remain.
        </p>
        <div v-if="preview" class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Email</th>
                <th>Duration</th>
                <th v-if="ops.attendance_mode === 'reviewed'">Eligible</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in previewRows" :key="row.email + row.cat + (row.source_row_id || '')">
                <td>{{ row.cat }}</td>
                <td class="mono">{{ row.email || '–' }}</td>
                <td class="mono">{{ row.duration_seconds ?? '–' }}</td>
                <td v-if="ops.attendance_mode === 'reviewed'">
                  <input
                    type="checkbox"
                    :checked="row.eligible"
                    :disabled="row.cat !== 'registered'"
                    @change="markEligible(row.email, $event.target.checked)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="opsError" class="adm-msg err" role="alert">{{ opsError }}</p>
        <p v-if="opsNotice" class="adm-msg ok" role="status">{{ opsNotice }}</p>
        <div class="adm-actions">
          <button
            type="button"
            class="adm-btn ghost"
            :disabled="busy || !preview"
            @click="saveAttendance"
          >
            Save attendance
          </button>
          <button type="button" class="adm-btn ghost" :disabled="busy" @click="downloadRecords">
            Download records
          </button>
          <button
            v-if="isSuperAdmin && ops.entry_mode !== 'open'"
            type="button"
            class="adm-btn mari"
            :disabled="busy"
            @click="release"
          >
            Release certificates
          </button>
        </div>
      </div>
    </AdminDialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import AdminDialog from './AdminDialog.vue';
import AdminFilters from './AdminFilters.vue';
import AdminMore from './AdminMore.vue';
import AdminSelect from './AdminSelect.vue';
import { askConfirm } from '../../lib/admin-confirm.js';
import AdminCohortSelect from './AdminCohortSelect.vue';
import { auth, errorText, isHead, isRc, isSuperAdmin, isWebOps } from '../../lib/auth.js';
import {
  applyReviewedEligibility,
  POSTER_MAX_BYTES,
  POSTER_TYPES,
  TEMPLATE_MAX_BYTES,
  TEMPLATE_TYPES,
  boundFormForEvent,
  canManageEvent,
  cancelRequest,
  deleteEvent,
  deleteLoungeForm,
  downloadCsv,
  eventsOnSameDay,
  exportEventRecords,
  flattenExportRows,
  formQuestionCount,
  getAvailableCohorts,
  importAttendance,
  isMaskedEmail,
  listEventRegistrations,
  listAttendance,
  listEvents,
  listForms,
  membersOnlyAudience,
  normalizeEmail,
  parseCsv,
  previewAttendance,
  releaseCertificates,
  saveEvent,
  requestEventPublish,
  requestFormDelete,
  setEventCancelled,
  suggestMeetMapping,
  syncBoundEventForm,
  uploadCertificateTemplate,
  uploadEventPoster,
} from '../../lib/admin.js';
import { img } from '../../lib/events.js';

const props = defineProps({
  lookups: { type: Object, required: true },
  initialId: { type: String, default: null },
});
const emit = defineEmits(['changed', 'edit-form']);

const view = ref('upcoming');
const events = ref([]);
const seesAllEventScopes = computed(() => isSuperAdmin.value || isWebOps.value);
// RCs and Heads manage house-wide events only as their own unpublished drafts; Upcoming and Past
// are already restricted to their region or community.
const showEventScopeFilter = computed(
  () => seesAllEventScopes.value || (isRc.value && view.value === 'drafts')
);
const canSeeEventApprovalFilter = computed(
  () => seesAllEventScopes.value || isRc.value || isHead.value
);
const eventTypeFilters = computed(() => [
  { value: 'all', label: 'All types' },
  ...(view.value === 'upcoming' ? [{ value: 'live', label: 'Live now' }] : []),
  ...(view.value === 'drafts' && canSeeEventApprovalFilter.value
    ? [{ value: 'pending', label: 'Waiting for approval' }]
    : []),
  { value: 'register', label: 'With form' },
  { value: 'open', label: 'No form' },
  ...(view.value !== 'drafts'
    ? [
        { value: 'certs', label: 'Certificates' },
        { value: 'cancelled', label: 'Cancelled' },
      ]
    : []),
]);
const eventSortFilters = computed(() => [
  {
    value: 'default',
    label:
      view.value === 'upcoming'
        ? 'Tab order (soonest)'
        : view.value === 'drafts'
          ? 'Tab order (updated)'
          : 'Tab order (latest)',
  },
  { value: 'oldest', label: 'Earliest start' },
  { value: 'newest', label: 'Latest start' },
  { value: 'name', label: 'A–Z' },
]);
const eventScopeFilters = computed(() =>
  seesAllEventScopes.value
    ? [
        { value: 'all', label: 'All scopes' },
        { value: 'house', label: 'House' },
        { value: 'panbs', label: 'PAN BS' },
        { value: 'region', label: 'Regions' },
        { value: 'community', label: 'Communities' },
      ]
    : [
        { value: 'all', label: 'All scopes' },
        { value: 'region', label: 'My region' },
        { value: 'house', label: 'House' },
        { value: 'panbs', label: 'PAN BS' },
      ]
);
const eventSearchInput = ref(null);
const eventQuery = ref('');
const typeFilter = ref('all');
const eventScopeFilter = ref('all');
const eventRegionFilter = ref(null);
const eventCommunityFilter = ref(null);
const eventSort = ref('default');
// What the phone's Filters button counts: only what narrows the list (a region is part of its scope).
const eventFilterCount = computed(
  () => (typeFilter.value !== 'all') + (eventScopeFilter.value !== 'all')
);
const hasEventFilters = computed(
  () =>
    !!eventQuery.value ||
    typeFilter.value !== 'all' ||
    eventScopeFilter.value !== 'all' ||
    eventRegionFilter.value !== null ||
    eventCommunityFilter.value !== null ||
    eventSort.value !== 'default'
);
function onEventScopeFilter() {
  if (eventScopeFilter.value !== 'region') eventRegionFilter.value = null;
  if (eventScopeFilter.value !== 'community') eventCommunityFilter.value = null;
}
function clearEventFilters() {
  eventQuery.value = '';
  typeFilter.value = 'all';
  eventScopeFilter.value = 'all';
  eventRegionFilter.value = null;
  eventCommunityFilter.value = null;
  eventSort.value = 'default';
  nextTick(() => eventSearchInput.value?.focus());
}
const filteredEvents = computed(() => {
  const q = eventQuery.value.toLowerCase();
  const list = events.value.filter((e) => {
    if (typeFilter.value !== 'all') {
      if (typeFilter.value === 'live' && !isLive(e)) return false;
      if (typeFilter.value === 'pending' && !e.pending_request_id) return false;
      if (typeFilter.value === 'register' && e.entry_mode === 'open') return false;
      if (typeFilter.value === 'open' && e.entry_mode !== 'open') return false;
      if (typeFilter.value === 'certs' && !e.certificates_released_at) return false;
      if (typeFilter.value === 'cancelled' && !e.cancelled_at) return false;
    }
    if (showEventScopeFilter.value && eventScopeFilter.value !== 'all') {
      if (eventScopeFilter.value === 'house' && (e.panbs || e.region_id || e.community_id))
        return false;
      if (eventScopeFilter.value === 'panbs' && !e.panbs) return false;
      if (eventScopeFilter.value === 'region') {
        if (!e.region_id) return false;
        if (
          seesAllEventScopes.value &&
          eventRegionFilter.value !== null &&
          e.region_id !== eventRegionFilter.value
        )
          return false;
      }
      if (eventScopeFilter.value === 'community') {
        if (!e.community_id) return false;
        if (
          seesAllEventScopes.value &&
          eventCommunityFilter.value !== null &&
          e.community_id !== eventCommunityFilter.value
        )
          return false;
      }
    }
    if (q) {
      const hay = [e.name, e.description, e.location, scopeOf(e), e.id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (eventSort.value === 'name') {
    return [...list].sort(
      (a, b) => (a.name || '').localeCompare(b.name || '') || (a.id || '').localeCompare(b.id || '')
    );
  }
  if (eventSort.value === 'newest') {
    return [...list].sort(
      (a, b) =>
        new Date(b.starts_at || 0) - new Date(a.starts_at || 0) ||
        (a.id || '').localeCompare(b.id || '')
    );
  }
  if (eventSort.value === 'oldest') {
    return [...list].sort(
      (a, b) =>
        new Date(a.starts_at || 0) - new Date(b.starts_at || 0) ||
        (a.id || '').localeCompare(b.id || '')
    );
  }
  return list;
});
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const form = ref(null);
const boundForm = ref(null);
const formError = ref('');
const dlg = ref(null);
const opsDlg = ref(null);
const cohorts = ref(null);
const ops = ref(null);
const opsError = ref('');
const opsNotice = ref('');
const preview = ref(null);
const existingAttendance = ref([]);
const attendanceMode = ref('merge');
const attendanceSource = ref('attendance-sheet-1');
const replaceDelta = computed(() => {
  const sourceId = attendanceSource.value.trim();
  const keys = new Set(
    (preview.value?.importRows ?? []).map((row) =>
      row.email && !isMaskedEmail(normalizeEmail(row.email))
        ? normalizeEmail(row.email)
        : `unresolved:${sourceId}:${row.source_row_id}`
    )
  );
  return existingAttendance.value.filter(
    (row) =>
      (row.import_sources ?? [row.import_source]).includes(sourceId) && !keys.has(row.row_key)
  ).length;
});
const attendFile = ref('');
const attendDragging = ref(false);
const attend = reactive({
  headers: [],
  rows: [],
  mapping: { email: -1, duration: -1, first: -1, last: -1 },
});

const whoSees = (communityId) =>
  `${membersOnlyAudience(props.lookups, communityId) ?? 'All Sundarbans members'} see it.`;
const lockedScope = computed(() => {
  if (isWebOps.value) return 'Web Ops drafts house-wide events. A Super Admin publishes them.';
  if (isRc.value) {
    const name = props.lookups.regions.find((r) => r.id === auth.dashboard?.region_id)?.name;
    return `This event belongs to ${name || 'your region'}.`;
  }
  const name = props.lookups.communities.find((c) => c.id === auth.dashboard?.community_id)?.name;
  const only = membersOnlyAudience(props.lookups, auth.dashboard?.community_id);
  const reopen =
    only && form.value?.published_at
      ? ' To open it to the whole house, unpublish it, then change its scope.'
      : '';
  return `This event belongs to the ${name || 'your'} community. ${whoSees(auth.dashboard?.community_id)}${reopen}`;
});

const myRegionName = computed(
  () => props.lookups.regions.find((r) => r.id === auth.dashboard?.region_id)?.name ?? 'your region'
);
// PAN BS ("pan" as in pan-India; BS as in the degree) is a scope of its own: open to every IITM BS
// student, not just the house.
const PANBS_SCOPE = { value: 'panbs', label: 'PAN BS (every IITM BS student)' };
const PANBS_NOTE =
  'On the public Events page. Anyone with an IITM student email registers on the event page.';
const saScopes = computed(() => [
  { value: 'house', label: 'House (all Sundarbans members)' },
  { value: 'region', label: 'A region' },
  { value: 'community', label: 'A community' },
  ...(canPanbs.value ? [PANBS_SCOPE] : []),
]);
const rcScopes = computed(() => [
  { value: 'region', label: `My region (${myRegionName.value})` },
  { value: 'house', label: 'House (all Sundarbans members)' },
  ...(canPanbs.value ? [PANBS_SCOPE] : []),
]);
// Other communities' events already reach the whole house, so only a members-only community's Head
// has a choice. Only the person who drafted an event may move it (the database checks both).
const headPicksScope = computed(
  () =>
    isHead.value &&
    !!membersOnlyAudience(props.lookups, auth.dashboard?.community_id) &&
    !form.value?.published_at &&
    (!form.value?.created_by || form.value.created_by === auth.profile?.id)
);
const headScopes = computed(() => [
  {
    value: 'community',
    label: `My community (${props.lookups.communities.find((c) => c.id === auth.dashboard?.community_id)?.name ?? 'your community'})`,
  },
  { value: 'house', label: 'House (all Sundarbans members)' },
]);
const ATTENDANCE_MODES = [
  { value: 'meet', label: 'Google Meet (≥20 minutes)' },
  { value: 'reviewed', label: 'Reviewed list' },
];
const ENTRY_MODES = [
  { value: 'register', label: 'Form' },
  { value: 'open', label: 'No form' },
];
const IMPORT_MODES = [
  { value: 'merge', label: 'Merge; keep omitted rows' },
  { value: 'replace', label: 'Replace one named source' },
];
// Which file column holds a field: -1 means the file has none.
const columnOptions = computed(() => [
  { value: -1, label: 'Not in this file' },
  ...attend.headers.map((h, i) => ({ value: i, label: h })),
]);
// An RC or Head publishing a house-wide event (PAN BS too, for an RC), or Web Ops publishing anything, files a request.
const needsApproval = computed(
  () =>
    !isSuperAdmin.value &&
    (isWebOps.value ||
      ((isRc.value || isHead.value) && ['house', 'panbs'].includes(form.value?.scope))) &&
    !form.value?.published_at
);
const posterPreview = (url) => img.thumb(url) ?? url;

const scopeOf = (e) => {
  if (e.panbs) return 'Every IITM BS student';
  if (e.community_id)
    return `${props.lookups.communities.find((c) => c.id === e.community_id)?.name ?? ''} community · ${membersOnlyAudience(props.lookups, e.community_id) ? 'members only' : 'all Sundarbans members'}`;
  if (e.region_id) return props.lookups.regions.find((r) => r.id === e.region_id)?.name ?? 'Region';
  return 'All Sundarbans members';
};
const isLive = (e) =>
  !!e.published_at &&
  !e.archive &&
  !e.cancelled_at &&
  e.starts_at &&
  e.ends_at &&
  new Date(e.starts_at) <= new Date() &&
  new Date() < new Date(e.ends_at);
const fmt = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '–';
const when = (e) =>
  e.archive && e.display_date ? e.display_date : `${fmt(e.starts_at)} – ${fmt(e.ends_at)}`;
const toLocal = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const toIso = (date, time) => (date && time ? new Date(`${date}T${time}`).toISOString() : null);
const WHEN = [
  { label: 'Starts', name: 'Start', date: 'startDate', time: 'startTime' },
  { label: 'Ends', name: 'End', date: 'endDate', time: 'endTime' },
];
// Picking the start sets the end's day too, and an end that is no longer after the start moves to
// one hour later.
let lastStartDate = '';
function fixEnd() {
  const f = form.value;
  if (!f.endDate || f.endDate === lastStartDate) f.endDate = f.startDate;
  lastStartDate = f.startDate;
  if (!f.startTime) return;
  const day = f.startDate || '2000-01-01';
  const start = new Date(`${day}T${f.startTime}`);
  if (f.endTime && new Date(`${f.endDate || day}T${f.endTime}`) > start) return;
  const end = toLocal(start.getTime() + 36e5);
  f.endTime = end.slice(11);
  if (f.startDate) f.endDate = end.slice(0, 10);
}
// The database saves an event, even as a draft, only with its times.
const hasTimes = () => {
  const { starts_at, ends_at } = payload();
  return form.value.archive || (!!starts_at && !!ends_at);
};

const previewRows = computed(() => {
  if (!preview.value) return [];
  return [
    ...preview.value.registered.map((r) => ({ ...r, cat: 'registered' })),
    ...preview.value.unregistered.map((r) => ({ ...r, cat: 'unregistered' })),
    ...preview.value.absent.map((r) => ({ ...r, cat: 'absent' })),
    ...preview.value.unresolved.map((r) => ({ ...r, cat: 'unresolved' })),
  ];
});

async function load() {
  loading.value = true;
  error.value = '';
  try {
    // Web Ops reads every event; only their own drafts have actions (canManageEvent).
    events.value = (await listEvents({ view: view.value })).filter(
      (e) => isWebOps.value || canManageEvent(e)
    );
  } catch (e) {
    error.value = errorText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(async () => {
  try {
    cohorts.value = await getAvailableCohorts();
  } catch (e) {
    error.value = errorText(e);
  }
  await load();
  const row = events.value.find((r) => r.id === props.initialId);
  if (row) await edit(row);
});

function show(v) {
  view.value = v;
  // Reset filters that don't exist on the new tab while keeping search and valid scopes.
  if (!eventTypeFilters.value.some((o) => o.value === typeFilter.value)) {
    typeFilter.value = 'all';
  }
  if (!showEventScopeFilter.value) {
    eventScopeFilter.value = 'all';
    eventRegionFilter.value = null;
    eventCommunityFilter.value = null;
  }
  load();
}

function defaultScope() {
  if (isSuperAdmin.value || isWebOps.value)
    return { scope: 'house', region_id: null, community_id: null };
  if (isRc.value)
    return { scope: 'region', region_id: auth.dashboard.region_id, community_id: null };
  return { scope: 'community', region_id: null, community_id: auth.dashboard.community_id };
}

defineExpose({
  create: () => edit(),
  openRecord: async (id) => {
    await load();
    const row = events.value.find((r) => r.id === id);
    if (row) await edit(row);
  },
});

async function edit(e) {
  lastStartDate = toLocal(e?.starts_at).slice(0, 10);
  // Web Ops lists every event (deep links too) but edits only their own drafts.
  if (e && !canManageEvent(e)) return;
  formError.value = '';
  boundForm.value = null;
  if (e) {
    form.value = {
      ...e,
      startDate: toLocal(e.starts_at).slice(0, 10),
      startTime: toLocal(e.starts_at).slice(11),
      endDate: toLocal(e.ends_at).slice(0, 10),
      endTime: toLocal(e.ends_at).slice(11),
      description: e.description ?? '',
      audience_cohorts: e.audience_cohorts ?? [],
      attendance_mode: e.attendance_mode || 'meet',
      certificate_template_url: e.certificate_template_url ?? '',
      scope: e.panbs ? 'panbs' : e.community_id ? 'community' : e.region_id ? 'region' : 'house',
      archive: !!e.archive,
      is_public: !!e.is_public,
      panbs: !!e.panbs,
      entry_mode: e.entry_mode === 'open' ? 'open' : 'register',
    };
    boundForm.value = boundFormForEvent(await listForms().catch(() => []), e.id);
  } else {
    form.value = {
      name: '',
      description: '',
      // Most events run 7 to 8 pm. The day is left for the person to pick, so it is never a guess.
      startDate: '',
      startTime: '19:00',
      endDate: '',
      endTime: '20:00',
      audience_cohorts: [],
      attendance_mode: 'meet',
      entry_mode: 'register',
      certificate_template_url: '',
      archive: false,
      is_public: false,
      panbs: false,
      gmail_link: '',
      registration_link: '',
      ...defaultScope(),
    };
  }
}

function onScope() {
  form.value.panbs = form.value.scope === 'panbs';
  if (form.value.panbs) onPanbs();
  else if (form.value.scope === 'house') {
    form.value.region_id = null;
    form.value.community_id = null;
  } else if (form.value.scope === 'region') {
    form.value.community_id = null;
    form.value.region_id ??= props.lookups.regions[0]?.id;
  } else {
    form.value.region_id = null;
    form.value.community_id ??= isHead.value
      ? auth.dashboard.community_id
      : props.lookups.communities[0]?.id;
  }
}

// PANBS is only for house-wide events: a Super Admin, or an RC drafting one for approval.
const canPanbs = computed(
  () => !form.value?.archive && (isSuperAdmin.value || (isRc.value && !form.value?.published_at))
);

// PAN BS events are house-wide, public and for every cohort (the database enforces it).
function onPanbs() {
  Object.assign(form.value, {
    region_id: null,
    community_id: null,
    audience_cohorts: [],
    is_public: true,
    entry_mode: 'register',
  });
}

function payload() {
  if (form.value.panbs) {
    return {
      ...form.value,
      starts_at: toIso(form.value.startDate, form.value.startTime),
      ends_at: toIso(form.value.endDate, form.value.endTime),
      scope: 'house',
      region_id: null,
      community_id: null,
      audience_cohorts: [],
      is_public: true,
      entry_mode: 'register',
      archive: false,
    };
  }
  const houseDraft = (isRc.value || isHead.value) && form.value.scope === 'house';
  const scope =
    isSuperAdmin.value || houseDraft ? form.value : { ...form.value, ...defaultScope() };
  const communityId = scope.scope === 'community' ? scope.community_id : null;
  return {
    ...scope,
    starts_at: toIso(form.value.startDate, form.value.startTime),
    ends_at: toIso(form.value.endDate, form.value.endTime),
    region_id: scope.scope === 'region' ? scope.region_id : null,
    community_id: communityId,
    // Every event is public except a members-only community's (the database rejects those). An
    // archive record is public already, so its stored value is left alone.
    is_public:
      (!scope.archive || !!scope.is_public) && !membersOnlyAudience(props.lookups, communityId),
  };
}

function friendly(e) {
  const m = e?.message ?? '';
  if (/events_period/.test(m)) return 'The event has to end after it starts.';
  if (/_https/.test(m)) return 'Links must start with https://';
  if (/events_name_length/.test(m)) return 'Give the event a name (up to 200 characters).';
  if (/cohort/.test(m))
    return 'Choose only available cohorts, including at most the next future one.';
  if (/events_image_cloudinary/.test(m)) return 'Posters must be uploaded here.';
  if (/Open sessions do not take a registration form/.test(m))
    return 'Open sessions do not take a registration form.';
  if (/Remove the registration form before making this an open session/.test(m))
    return 'Remove the registration form before making this an open session.';
  // Form conflicts name the form and are written for the reader; show those as they are.
  if (/waiting for/.test(m) && !/form/.test(m))
    return 'This event is waiting for a Super Admin; cancel the request to edit it.';
  if (e?.code === '42501') return 'You cannot change this event.';
  return errorText(e);
}

const timeSpan = (e) => {
  const start = new Date(e.starts_at);
  const end = new Date(e.ends_at);
  const date = { weekday: 'short', day: 'numeric', month: 'short' };
  const time = { hour: 'numeric', minute: '2-digit' };
  const sameDay = start.toDateString() === end.toDateString();
  return `${start.toLocaleString('en-IN', { ...date, ...time })} to ${end.toLocaleString('en-IN', sameDay ? time : { ...date, ...time })}`;
};

// Before an event goes out: read back its time and audience, and name whatever else is on that day,
// so a prefilled time or a second copy of the same event is noticed.
async function confirmPublish() {
  const event = payload();
  if (event.archive) return true;
  const asking = needsApproval.value;
  let others = null;
  try {
    others = await eventsOnSameDay({ ...event, id: form.value.id });
  } catch {
    // Not knowing must not block publishing; the message says the check did not run.
  }
  const lines = [
    timeSpan(event),
    `For: ${scopeOf(event)}`,
    event.is_public
      ? 'Everyone can see it on the public Events page.'
      : 'It is not shown publicly.',
  ];
  if (!others) lines.push('', 'Could not check for other events on this day.');
  else if (others.length)
    lines.push(
      '',
      'Already on this day. Make sure yours is not a second copy:',
      ...others.map(
        (e) =>
          `• ${e.name}, ${timeSpan(e)} (${scopeOf(e)}, ${e.published_at ? 'published' : 'draft'})`
      )
    );
  const anyway = others?.length ? ' anyway' : '';
  return askConfirm({
    title: others?.length
      ? 'There is another event on this day'
      : asking
        ? 'Send this event for approval?'
        : 'Publish this event?',
    message: lines.join('\n'),
    confirmLabel: `${asking ? 'Send' : 'Publish'}${anyway}`,
  });
}

async function save(mode) {
  const meet = (form.value.gmail_link || '').trim();
  if (
    form.value.entry_mode === 'open' &&
    (mode === 'publish' || (form.value.published_at && mode !== 'unpublish')) &&
    !/^https:\/\//i.test(meet)
  ) {
    formError.value = 'Open sessions need a meeting link that starts with https://';
    return;
  }
  if (form.value.entry_mode === 'register' && mode === 'publish') {
    const bound =
      boundForm.value || boundFormForEvent(await listForms().catch(() => []), form.value.id);
    if (!bound || formQuestionCount(bound) < 1) {
      formError.value = 'Add at least one question to the form before publishing.';
      return;
    }
  }
  if (
    mode === 'unpublish' &&
    !(await askConfirm({
      title: 'Unpublish this event?',
      message: boundForm.value
        ? 'It goes back to a draft and disappears for members until you publish it again. Its registration form is unpublished too.'
        : 'It goes back to a draft and disappears for members until you publish it again.',
      confirmLabel: 'Unpublish',
      danger: true,
    }))
  )
    return;
  if (!hasTimes()) {
    formError.value = 'Pick the event date and time first.';
    return;
  }
  if (mode === 'publish' && !(await confirmPublish())) return;
  busy.value = true;
  formError.value = '';
  let saved = false;
  try {
    const asking = mode === 'publish' && needsApproval.value;
    const id = await saveEvent(
      payload(),
      asking ? undefined : { publish: mode === 'publish', unpublish: mode === 'unpublish' }
    );
    form.value.id = id;
    saved = true;
    // Sync the form before asking: a pending event request freezes its forms, and approving the
    // event publishes them as they stand.
    if (form.value.entry_mode === 'register') {
      await syncBoundEventForm(
        { ...payload(), id, name: form.value.name, description: form.value.description },
        { publish: mode === 'publish' && !asking, unpublish: mode === 'unpublish' }
      );
    }
    if (asking) {
      await requestEventPublish(id);
      notice.value = 'Sent to a Super Admin. The event goes live once they approve it.';
    }
    dlg.value?.close();
    await load();
    emit('changed');
  } catch (e) {
    // The event write commits on its own; say so when a later step (its form, the request) fails.
    formError.value = saved ? `The event was saved, but: ${errorText(e)}` : friendly(e);
    if (saved)
      load().then(
        () => emit('changed'),
        () => {}
      );
  } finally {
    busy.value = false;
  }
}

async function openFormEditor() {
  if (!form.value?.name) {
    formError.value = 'Name the event first.';
    nameInput.value?.focus();
    return;
  }
  if (!hasTimes()) {
    formError.value = 'Pick the event date and time first.';
    return;
  }
  busy.value = true;
  formError.value = '';
  try {
    const id = await saveEvent(payload());
    form.value.id = id;
    emit('changed');
    emit('edit-form', {
      event: { ...payload(), id, name: form.value.name, description: form.value.description },
      formId: boundForm.value?.id ?? null,
    });
  } catch (e) {
    formError.value = friendly(e);
  } finally {
    busy.value = false;
  }
}

const posterBusy = ref(false);
const posterName = ref('');
const dragging = ref(false);
const nameInput = ref(null);
const posterStatus = computed(() => {
  if (posterBusy.value) return `Uploading ${posterName.value}…`;
  if (!form.value?.name) return 'Add the event name first, then choose a file.';
  if (!hasTimes()) return 'Pick the event date first, then choose a file.';
  if (form.value?.image_url) return posterName.value || 'Poster saved';
  return 'No file chosen';
});
// Without a name and date the poster cannot be saved yet: ask for them instead of opening a file
// dialog that would then do nothing.
function needName(ev) {
  if (form.value?.name && hasTimes()) return;
  ev.preventDefault();
  if (!form.value?.name) nameInput.value?.focus();
  else formError.value = 'Pick the event date and time first.';
}
async function onPoster(ev) {
  const file = ev.target.files?.[0];
  ev.target.value = '';
  await sendPoster(file);
}
function onPosterDrop(ev) {
  dragging.value = false;
  if (!form.value?.name) {
    nameInput.value?.focus();
    return;
  }
  sendPoster(ev.dataTransfer?.files?.[0]);
}
async function sendPoster(file) {
  if (!file || !form.value) return;
  if (!hasTimes()) {
    formError.value = 'Pick the event date and time first.';
    return;
  }
  if (!POSTER_TYPES.includes(file.type)) {
    formError.value = 'Use a JPG, PNG or WebP image.';
    return;
  }
  if (file.size > POSTER_MAX_BYTES) {
    formError.value = 'The image is larger than 10 MB.';
    return;
  }
  posterName.value = file.name;
  formError.value = '';
  busy.value = posterBusy.value = true;
  try {
    // A poster belongs to a saved event: save the draft first if this is a new one.
    if (!form.value.id) form.value.id = await saveEvent(payload());
    Object.assign(form.value, await uploadEventPoster(form.value.id, file));
    await saveEvent(payload());
  } catch (e) {
    formError.value = friendly(e);
  } finally {
    busy.value = posterBusy.value = false;
  }
}

function clearPoster() {
  Object.assign(form.value, { image_url: null, image_width: null, image_height: null });
}

const cancelPublish = (e) => act(() => cancelRequest(e.pending_request_id));

async function refreshBoundForm() {
  if (!form.value?.id) {
    boundForm.value = null;
    return;
  }
  boundForm.value = boundFormForEvent(await listForms().catch(() => []), form.value.id);
}

async function runBoundForm(run) {
  busy.value = true;
  formError.value = '';
  try {
    await run();
    emit('changed');
  } catch (e) {
    formError.value = friendly(e);
  } finally {
    busy.value = false;
  }
}

const cancelFormRequest = () =>
  runBoundForm(async () => {
    await cancelRequest(boundForm.value.pending_request_id);
    await refreshBoundForm();
  });

async function removeBoundForm() {
  const yes = await askConfirm({
    title: `Remove “${boundForm.value.title}”?`,
    message:
      'This deletes the form and every response forever. You can then set this event to No form.',
    confirmLabel: 'Remove form',
    danger: true,
  });
  if (!yes) return;
  runBoundForm(async () => {
    await deleteLoungeForm(boundForm.value.id);
    boundForm.value = null;
  });
}

async function askRemoveBoundForm() {
  const yes = await askConfirm({
    title: `Ask Super Admin to remove “${boundForm.value.title}”?`,
    message: 'A Super Admin has to delete it. That cannot be undone after they approve.',
    confirmLabel: 'Ask Super Admin',
    danger: true,
  });
  if (!yes) return;
  runBoundForm(async () => {
    await requestFormDelete(boundForm.value.id);
    await refreshBoundForm();
  });
}

const templateBusy = ref(false);
const templateDragging = ref(false);
const templateStatus = computed(() => {
  if (templateBusy.value) return 'Uploading…';
  return form.value?.certificate_template_url ? 'Template saved' : 'No file chosen';
});
function onTemplate(ev) {
  const file = ev.target.files?.[0];
  ev.target.value = '';
  sendTemplate(file);
}
function onTemplateDrop(ev) {
  templateDragging.value = false;
  sendTemplate(ev.dataTransfer?.files?.[0]);
}
async function sendTemplate(file) {
  if (!file || !form.value?.id) return;
  if (!TEMPLATE_TYPES.includes(file.type)) {
    formError.value = 'Use a PNG, JPG or WebP image.';
    return;
  }
  if (file.size > TEMPLATE_MAX_BYTES) {
    formError.value = 'The image is larger than 10 MB.';
    return;
  }
  formError.value = '';
  busy.value = templateBusy.value = true;
  try {
    form.value.certificate_template_url = await uploadCertificateTemplate(form.value.id, file);
  } catch (e) {
    formError.value = errorText(e);
  } finally {
    busy.value = templateBusy.value = false;
  }
}

async function act(run) {
  busy.value = true;
  error.value = '';
  try {
    await run();
    await load();
    emit('changed');
  } catch (e) {
    error.value = friendly(e);
  } finally {
    busy.value = false;
  }
}
const toggleCancel = (e) => act(() => setEventCancelled(e.id, !e.cancelled_at));
const remove = async (e) => {
  const yes = await askConfirm({
    title: `Remove “${e.name}”?`,
    message: 'Members will no longer see this event.',
    confirmLabel: 'Remove event',
    danger: true,
  });
  if (yes) act(() => deleteEvent(e.id));
};

async function openOps(e) {
  ops.value = e;
  opsError.value = '';
  opsNotice.value = '';
  preview.value = null;
  attend.headers = [];
  attend.rows = [];
  attendFile.value = '';
  try {
    existingAttendance.value = await listAttendance(e.id);
  } catch (error) {
    existingAttendance.value = [];
    opsError.value = errorText(error);
  }
}

function onAttendFile(ev) {
  const file = ev.target.files?.[0];
  ev.target.value = '';
  readAttendance(file);
}
function onAttendDrop(ev) {
  attendDragging.value = false;
  readAttendance(ev.dataTransfer?.files?.[0]);
}
function readAttendance(file) {
  preview.value = null;
  if (!file || !ops.value) return;
  if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
    opsError.value = 'Use a CSV file.';
    return;
  }
  opsError.value = '';
  attendFile.value = file.name;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const rows = parseCsv(String(reader.result || ''));
      attend.rows = rows;
      attend.headers = rows[0] ?? [];
      attendanceSource.value =
        file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'attendance-upload';
      Object.assign(attend.mapping, suggestMeetMapping(attend.headers));
      const registrations = await listEventRegistrations(ops.value.id);
      preview.value = previewAttendance({
        rows,
        mapping: attend.mapping,
        registrations,
        mode: ops.value.attendance_mode,
      });
    } catch (e) {
      opsError.value = errorText(e);
    }
  };
  reader.readAsText(file);
}

function markEligible(email, eligible) {
  if (!preview.value) return;
  applyReviewedEligibility(preview.value, email, eligible);
}

async function saveAttendance() {
  if (!preview.value || !ops.value) return;
  if (!attendanceSource.value.trim()) {
    opsError.value = 'Enter a source name before importing.';
    return;
  }
  if (
    attendanceMode.value === 'replace' &&
    !(await askConfirm({
      title: `Replace “${attendanceSource.value.trim()}”?`,
      message: `${replaceDelta.value} omitted row${replaceDelta.value === 1 ? '' : 's'} will lose this source's ownership. Rows owned by other sources stay.`,
      confirmLabel: 'Replace',
    }))
  )
    return;
  busy.value = true;
  opsError.value = '';
  opsNotice.value = '';
  try {
    const result = await importAttendance(ops.value.id, preview.value.importRows, {
      mode: attendanceMode.value,
      sourceId: attendanceSource.value.trim(),
    });
    opsNotice.value = `Saved. ${result.matched ?? 0} registered, ${result.unregistered ?? 0} unregistered, ${result.unresolved ?? 0} unresolved.`;
  } catch (e) {
    opsError.value = errorText(e);
  } finally {
    busy.value = false;
  }
}

async function downloadRecords() {
  if (!ops.value) return;
  busy.value = true;
  opsError.value = '';
  try {
    const data = await exportEventRecords(ops.value.id);
    downloadCsv(`${ops.value.name}-records.csv`, flattenExportRows(data));
  } catch (e) {
    opsError.value = errorText(e);
  } finally {
    busy.value = false;
  }
}

async function release() {
  if (!ops.value || ops.value.entry_mode === 'open') return;
  const yes = await askConfirm({
    title: 'Release certificates?',
    message:
      'Certificates are issued to every student the saved attendance marks as eligible. Save the attendance first if you have a newer list.',
    confirmLabel: 'Release',
  });
  if (!yes) return;
  busy.value = true;
  opsError.value = '';
  opsNotice.value = '';
  try {
    const result = await releaseCertificates(ops.value.id);
    opsNotice.value = `Released ${result.issued ?? 0} certificate${result.issued === 1 ? '' : 's'}. ${result.pending_names ?? 0} still need to confirm a certificate name.`;
    emit('changed');
  } catch (e) {
    opsError.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.when {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 8px;
}
.certs-h {
  margin: 10px 0 -4px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.poster {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.poster img {
  width: 96px;
  height: 96px;
  border-radius: 12px;
  object-fit: cover;
  background: var(--sunk);
  border: 1px solid var(--line);
}
.poster-acts {
  display: grid;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  justify-items: start;
}
.between {
  justify-content: space-between;
  align-items: center;
}
.filters .grow {
  flex: 1 1 240px;
}
.count {
  margin: -6px 0 12px;
}
.reg-count {
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink-2);
}
.reg-count.zero {
  color: var(--ink-3);
  font-weight: 500;
}
.adm-empty .adm-btn {
  margin-left: 8px;
}
</style>
