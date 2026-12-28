<!-- Notices for the house, a region or a community, with optional cohort targeting.
     Starts-at in the future keeps a notice off student banners until that time.
     Group applications belong on Forms (invite after submit). Web Ops drafts house notices; a
     Super Admin publishes them here (there is no notice request). -->
<template>
  <div>
    <div class="adm-toolbar between">
      <p class="adm-note">{{ rows.length }} notice{{ rows.length === 1 ? '' : 's' }}.</p>
      <button type="button" class="adm-btn mari" @click="edit()">New notice</button>
    </div>
    <p v-if="error" class="adm-msg err" role="alert">{{ error }}</p>
    <p v-if="notice" class="adm-msg ok" role="status">{{ notice }}</p>
    <ul v-if="rows.length" class="adm-list">
      <li v-for="n in rows" :key="n.id" class="adm-row">
        <div>
          <b>{{ n.title }}</b>
          <div class="adm-meta">
            <span>{{ scopeOf(n) }}</span>
            <span class="mono">{{ day(n.starts_at) }}</span>
            <span v-if="n.ends_at" class="mono">until {{ day(n.ends_at) }}</span>
            <span v-if="n.audience_cohorts?.length" class="mono">{{
              n.audience_cohorts.join(', ')
            }}</span>
            <span class="adm-badge" :class="n.published_at ? 'mari' : ''">{{
              noticeState(n)
            }}</span>
          </div>
        </div>
        <div v-if="canEdit(n)" class="adm-chips">
          <button type="button" class="adm-btn ghost small" @click="edit(n)">Edit</button>
          <button
            v-if="!isWebOps && !n.published_at"
            type="button"
            class="adm-btn small mari"
            :disabled="busy"
            @click="togglePublished(n)"
          >
            Publish
          </button>
          <AdminMore :title="n.title">
            <button
              v-if="!isWebOps && n.published_at"
              type="button"
              class="adm-btn small danger"
              :disabled="busy"
              @click="togglePublished(n)"
            >
              Unpublish
            </button>
            <button type="button" class="adm-btn danger small" :disabled="busy" @click="remove(n)">
              Delete
            </button>
          </AdminMore>
        </div>
      </li>
    </ul>
    <p v-else-if="!loading" class="adm-empty">No notices yet.</p>
    <div v-if="hasMore" class="row-end">
      <button type="button" class="adm-btn ghost" :disabled="loading" @click="loadMore">
        {{ loading ? 'Loading…' : 'Load older notices' }}
      </button>
    </div>

    <AdminDialog
      v-if="form"
      ref="dlg"
      wide
      :title="form.id ? 'Edit notice' : 'New notice'"
      @close="form = null"
    >
      <form class="adm-form" @submit.prevent="save">
        <label class="adm-field wide">
          <span>Title</span>
          <input v-model.trim="form.title" class="adm-input" required maxlength="200" />
        </label>
        <label class="adm-field wide">
          <span>Body</span>
          <textarea v-model.trim="form.body" class="adm-input" required maxlength="4000" />
        </label>
        <label class="adm-field">
          <span>Scope</span>
          <AdminSelect v-model="form.scope" :options="scopeOptions" @change="onScope" />
        </label>
        <label v-if="form.scope === 'region'" class="adm-field">
          <span>Region</span>
          <AdminSelect
            v-model="form.region_id"
            :options="lookups.regions"
            value-key="id"
            label-key="name"
            :disabled="isRc"
          />
        </label>
        <label v-if="form.scope === 'community'" class="adm-field">
          <span>Community</span>
          <AdminSelect
            v-model="form.community_id"
            :options="lookups.communities"
            value-key="id"
            label-key="name"
            :disabled="isHead"
          />
          <small v-if="membersOnlyAudience(lookups, form.community_id)"
            >{{ membersOnlyAudience(lookups, form.community_id) }} see it.</small
          >
        </label>
        <div class="wide">
          <p class="adm-kicker">Cohorts</p>
          <AdminCohortSelect v-if="cohorts" v-model="form.audience_cohorts" :cohorts="cohorts" />
        </div>
        <label class="adm-field">
          <span>Starts</span>
          <input v-model="form.starts" class="adm-input" type="datetime-local" required />
        </label>
        <label class="adm-field">
          <span>Ends (optional)</span>
          <input v-model="form.ends" class="adm-input" type="datetime-local" />
        </label>
        <label class="adm-field wide">
          <span>Link (optional)</span>
          <input v-model.trim="form.link" class="adm-input" type="url" placeholder="https://…" />
        </label>
        <p v-if="formError" class="adm-msg err wide" role="alert">{{ formError }}</p>
        <p v-if="form.published_at" class="adm-note wide">
          Saving changes updates this published record immediately.
        </p>
        <p v-if="isWebOps" class="adm-note wide">
          Saved as a draft. A Super Admin publishes it from Notices.
        </p>
        <div v-if="isWebOps" class="wide adm-actions">
          <button type="button" class="adm-btn mari" :disabled="busy" @click="saveFuture">
            Save draft
          </button>
        </div>
        <div v-else class="wide adm-actions">
          <button type="button" class="adm-btn ghost" :disabled="busy" @click="saveFuture">
            Save scheduled
          </button>
          <button type="submit" class="adm-btn mari" :disabled="busy">Publish now</button>
        </div>
      </form>
    </AdminDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import AdminDialog from './AdminDialog.vue';
import AdminMore from './AdminMore.vue';
import AdminSelect from './AdminSelect.vue';
import { askConfirm } from '../../lib/admin-confirm.js';
import AdminCohortSelect from './AdminCohortSelect.vue';
import { auth, errorText, isRc, isSuperAdmin, isWebOps } from '../../lib/auth.js';
import {
  deleteNotice,
  getAvailableCohorts,
  isMyHouseDraft,
  listNoticesAdmin,
  membersOnlyAudience,
  saveNotice,
  setNoticePublished,
} from '../../lib/admin.js';

const props = defineProps({
  lookups: { type: Object, required: true },
  initialId: { type: String, default: null },
});
const emit = defineEmits(['changed']);

const isHead = computed(
  () => auth.dashboard?.position === 'head' || auth.dashboard?.position === 'co_head'
);
const scopeOptions = computed(() =>
  [
    (isSuperAdmin.value || isWebOps.value) && {
      value: 'house',
      label: 'House (all Sundarbans members)',
    },
    (isSuperAdmin.value || isRc.value) && { value: 'region', label: 'Region' },
    (isSuperAdmin.value || isHead.value) && { value: 'community', label: 'Community' },
  ].filter(Boolean)
);
const rows = ref([]);
const page = ref(0);
const hasMore = ref(false);
const cohorts = ref(null);
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const form = ref(null);
const formError = ref('');
const dlg = ref(null);

const regionOf = (id) => props.lookups.regions.find((r) => r.id === id)?.name ?? 'region';
const communityOf = (id) => props.lookups.communities.find((c) => c.id === id)?.name ?? 'community';
const scopeOf = (n) => {
  if (n.community_id) {
    const only = membersOnlyAudience(props.lookups, n.community_id);
    return `${communityOf(n.community_id)} publisher · ${only || 'all matching house members'}`;
  }
  if (n.region_id) return `${regionOf(n.region_id)} members`;
  return 'All Sundarbans members';
};
const day = (iso) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
const noticeState = (n) => {
  if (!n.published_at) return 'unpublished';
  if (new Date(n.starts_at) > new Date()) return 'scheduled';
  if (n.ends_at && new Date(n.ends_at) <= new Date()) return 'ended';
  return 'published';
};
const toLocal = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocal = (v) => (v ? new Date(v).toISOString() : null);

async function load(more = false) {
  loading.value = true;
  error.value = '';
  try {
    const nextPage = more ? page.value + 1 : 0;
    const [list, coh] = await Promise.all([
      listNoticesAdmin({ page: nextPage }),
      getAvailableCohorts(),
    ]);
    rows.value = more ? [...rows.value, ...list] : list;
    page.value = nextPage;
    hasMore.value = list.length === 50;
    cohorts.value = coh;
  } catch (e) {
    error.value = errorText(e);
  } finally {
    loading.value = false;
  }
}
const loadMore = () => load(true);
onMounted(async () => {
  await load();
  const row = rows.value.find((r) => r.id === props.initialId);
  if (row) edit(row);
});

// Web Ops sees every notice but edits only their own unpublished house drafts.
const canEdit = (n) => !isWebOps.value || isMyHouseDraft(n);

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
    const row = rows.value.find((r) => r.id === id);
    if (row) edit(row);
  },
});

function edit(n) {
  if (n && !canEdit(n)) return;
  formError.value = '';
  const start = new Date();
  start.setMinutes(0, 0, 0);
  if (n) {
    form.value = {
      ...n,
      starts: toLocal(n.starts_at),
      ends: toLocal(n.ends_at),
      link: n.link ?? '',
      audience_cohorts: n.audience_cohorts ?? [],
      scope: n.community_id ? 'community' : n.region_id ? 'region' : 'house',
    };
  } else {
    form.value = {
      title: '',
      body: '',
      link: '',
      audience_cohorts: [],
      starts: toLocal(start),
      ends: '',
      ...defaultScope(),
    };
  }
}

function onScope() {
  if (form.value.scope === 'house') {
    form.value.region_id = null;
    form.value.community_id = null;
  } else if (form.value.scope === 'region') {
    form.value.community_id = null;
    form.value.region_id = isRc.value
      ? auth.dashboard.region_id
      : (form.value.region_id ?? props.lookups.regions[0]?.id);
  } else {
    form.value.region_id = null;
    form.value.community_id = isHead.value
      ? auth.dashboard.community_id
      : (form.value.community_id ?? props.lookups.communities[0]?.id);
  }
}

async function write(startsAt) {
  busy.value = true;
  formError.value = '';
  try {
    const scope = isSuperAdmin.value ? form.value : { ...form.value, ...defaultScope() };
    await saveNotice({
      id: form.value.id,
      title: form.value.title,
      body: form.value.body,
      link: form.value.link || null,
      region_id: scope.scope === 'region' ? scope.region_id : null,
      community_id: scope.scope === 'community' ? scope.community_id : null,
      audience_cohorts: form.value.audience_cohorts ?? [],
      starts_at: startsAt,
      ends_at: fromLocal(form.value.ends),
    });
    dlg.value?.close();
    notice.value = isWebOps.value ? 'Saved as a draft. A Super Admin publishes it.' : 'Saved.';
    await load();
    emit('changed');
  } catch (e) {
    formError.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
async function remove(n) {
  const yes = await askConfirm({
    title: `Delete “${n.title}”?`,
    message: 'Members will no longer see this notice.',
    confirmLabel: 'Delete notice',
    danger: true,
  });
  if (!yes) return;
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    await deleteNotice(n.id);
    notice.value = 'Deleted.';
    await load();
    emit('changed');
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
const save = () => write(new Date().toISOString());
const saveFuture = () => write(fromLocal(form.value.starts) || new Date().toISOString());

async function togglePublished(n) {
  const published = !n.published_at;
  busy.value = true;
  error.value = '';
  try {
    await setNoticePublished(n.id, published);
    notice.value = published ? 'Notice published.' : 'Notice unpublished.';
    await load();
    emit('changed');
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.between {
  justify-content: space-between;
  align-items: center;
}
.row-end {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
