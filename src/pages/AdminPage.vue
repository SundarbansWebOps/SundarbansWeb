<template>
  <div class="admin-page">
    <AdminNav
      :members-visible="membersVisible"
      :can-add-students="!isWebOps"
      :theme="theme"
      :avatar-url="avatarUrl"
      :avatar-failed="avatarFailed"
      :profile-open="profileOpen"
      @add-students="create('students')"
      @create="createOpen = true"
      @profile="profileOpen = true"
      @search="paletteOpen = true"
      @toggle-theme="toggleTheme"
    />
    <div class="command-desk">
      <aside class="sidebar" aria-label="Admin navigation">
        <nav class="desk-nav" aria-label="Admin sections">
          <template v-for="item in tabs" :key="item.id">
            <p v-if="item.id === 'directory'" class="nav-label">Administration</p>
            <button :aria-current="tab === item.id ? 'page' : undefined" @click="navigate(item.id)">
              <LineIcon :name="item.icon" />{{ item.label
              }}<span
                v-if="item.id === 'requests' && overview?.queue?.for_you"
                class="queue-count"
                >{{ overview.queue.for_you }}</span
              >
            </button>
          </template>
        </nav>
      </aside>
      <div class="desk-main">
        <main id="main-content" class="content" tabindex="-1">
          <header v-if="tab !== 'overview'" class="page-head">
            <h1>{{ current.label }}</h1>
            <p>{{ current.description }}</p>
          </header>
          <p v-if="isWebOps" class="adm-msg" role="note">
            Web Ops: you see the whole house. What you create stays a draft until a Super Admin
            publishes it, and your requests need a Super Admin to approve them.
          </p>
          <p v-if="loadError" class="adm-msg err" role="alert">
            {{ loadError }} <button class="retry" @click="refresh">Try again</button>
          </p>
          <AdminOverview v-if="tab === 'overview'" :data="overview" @navigate="navigate" />
          <component
            v-else-if="lookups"
            :is="current.component"
            :key="tab"
            ref="panel"
            :lookups="lookups"
            :initial-id="record.tab === tab ? record.id : null"
            @changed="refresh"
            @navigate="navigate"
            @edit-form="openEventForm"
          />
          <p v-else-if="!loadError" class="adm-note" role="status">Loading admin data...</p>
        </main>
      </div>
      <nav class="bottom-nav" aria-label="Admin phone navigation">
        <button
          v-for="item in phoneTabs"
          :key="item.id"
          :aria-current="tab === item.id ? 'page' : undefined"
          @click="navigate(item.id)"
        >
          <span class="ico"
            ><LineIcon :name="item.icon" /><b
              v-if="item.id === 'requests' && overview?.queue?.for_you"
              >{{ overview.queue.for_you }}</b
            ></span
          >{{ item.label }}</button
        ><button
          :aria-current="!phoneTabs.some((t) => t.id === tab) ? 'page' : undefined"
          @click="moreOpen = true"
        >
          <span class="ico"><LineIcon name="portal" /></span>More
        </button>
      </nav>
      <AdminCommands
        v-if="paletteOpen"
        :tabs="tabs"
        :members-visible="membersVisible"
        :can-add-students="!isWebOps"
        @close="paletteOpen = false"
        @navigate="navigate"
        @student="openStudent"
        @create="create"
      />
      <AdminConfirmHost />
      <!-- What the bottom bar has no room for; everything else is one tap away already. -->
      <AdminDialog v-if="moreOpen" sheet title="More" @close="moreOpen = false"
        ><div class="menu-list pairs">
          <button
            v-for="item in moreTabs"
            :key="item.id"
            :aria-current="tab === item.id ? 'page' : undefined"
            @click="navigate(item.id)"
          >
            <LineIcon :name="item.icon" />{{ item.label }}
          </button>
        </div></AdminDialog
      >
      <AdminDialog v-if="createOpen" sheet title="Create" @close="createOpen = false"
        ><div class="menu-list">
          <button @click="create('events')"><LineIcon name="cal" />New event</button
          ><button @click="create('forms')"><LineIcon name="book" />New form</button
          ><button v-if="noticesVisible" @click="create('notices')">
            <LineIcon name="chat" />New notice</button
          ><button
            v-if="membersVisible && !isWebOps"
            class="phone-only"
            @click="create('students')"
          >
            <LineIcon name="people" />Add students
          </button>
        </div></AdminDialog
      >
      <AdminDialog v-if="profileOpen" title="Your account" drop @close="profileOpen = false">
        <section class="adm-profile" aria-labelledby="admin-profile-heading">
          <div class="adm-profile-identity">
            <span class="adm-profile-avatar" aria-hidden="true">
              <img
                v-if="avatarUrl"
                :src="avatarUrl"
                alt=""
                referrerpolicy="no-referrer"
                @error="avatarFailed"
              />
              <img v-else :src="CREST" alt="" />
            </span>
            <div class="adm-profile-person">
              <p class="adm-kicker">Admin profile</p>
              <h3 id="admin-profile-heading">{{ profileName }}</h3>
              <p class="adm-profile-email">{{ auth.profile?.email || 'Signed-in admin' }}</p>
            </div>
          </div>
          <div class="adm-profile-scope" aria-label="Administrator scope">
            <span><LineIcon name="seal" />{{ roleLabel }}</span>
            <span><LineIcon name="pin" />{{ scope }}</span>
          </div>
          <nav class="adm-profile-actions" aria-label="Account actions">
            <button
              type="button"
              class="adm-profile-action phone-only"
              @click="toggleTheme($event)"
            >
              <span class="adm-profile-action-icon">
                <LineIcon :name="theme === 'dark' ? 'sun' : 'moon'" />
              </span>
              <span>{{ theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme' }}</span>
            </button>
            <RouterLink class="adm-profile-action phone-only" to="/lounge">
              <span class="adm-profile-action-icon"><LineIcon name="door" /></span>
              <span>Lounge</span>
              <LineIcon name="next" />
            </RouterLink>
            <RouterLink class="adm-profile-action phone-only" to="/">
              <span class="adm-profile-action-icon"><LineIcon name="external" /></span>
              <span>Website</span>
              <LineIcon name="next" />
            </RouterLink>
            <button v-if="canInstall" type="button" class="adm-profile-action" @click="installApp">
              <span class="adm-profile-action-icon"><LineIcon name="install" /></span>
              <span>Install app</span>
            </button>
            <button
              type="button"
              class="adm-profile-action keys-only"
              @click="
                helpOpen = true;
                profileOpen = false;
              "
            >
              <span class="adm-profile-action-icon">
                <LineIcon name="keyboard" />
              </span>
              <span>Keyboard shortcuts</span>
              <kbd>?</kbd>
            </button>
            <button type="button" class="adm-profile-action" @click="leave">
              <span class="adm-profile-action-icon">
                <LineIcon name="logout" />
              </span>
              <span>Sign out</span>
              <LineIcon name="next" />
            </button>
          </nav>
        </section>
      </AdminDialog>
      <AdminDialog v-if="helpOpen" title="Keyboard shortcuts" @close="helpOpen = false"
        ><dl class="shortcuts">
          <dt>Search and commands</dt>
          <dd><kbd>Ctrl K</kbd> or <kbd>/</kbd></dd>
          <dt>Overview / requests / students / events</dt>
          <dd><kbd>G</kbd> then <kbd>O / R / S / E</kbd></dd>
          <dt>Next / previous request</dt>
          <dd><kbd>J / K</kbd></dd>
          <dt>Review decision</dt>
          <dd><kbd>A</kbd> approve, <kbd>R</kbd> focus rejection note</dd>
          <dt>Close drawer or menu</dt>
          <dd><kbd>Esc</kbd></dd>
          <dt>Keyboard shortcuts</dt>
          <dd><kbd>?</kbd></dd>
        </dl></AdminDialog
      >
    </div>
  </div>
</template>
<script setup>
import {
  computed,
  defineAsyncComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import AdminNav from '../components/admin/AdminNav.vue';
import LineIcon from '../components/site/LineIcon.vue';
import AdminDialog from '../components/admin/AdminDialog.vue';
import AdminConfirmHost from '../components/admin/AdminConfirmHost.vue';
import AdminCommands from '../components/admin/AdminCommands.vue';
import AdminOverview from '../components/admin/AdminOverview.vue';
import AdminStudents from '../components/admin/AdminStudents.vue';
import AdminEvents from '../components/admin/AdminEvents.vue';
import AdminForms from '../components/admin/AdminForms.vue';
import AdminNotices from '../components/admin/AdminNotices.vue';
import AdminRequests from '../components/admin/AdminRequests.vue';
import AdminPositions from '../components/admin/AdminPositions.vue';
import AdminAudit from '../components/admin/AdminAudit.vue';
import AdminLookup from '../components/admin/AdminLookup.vue';
import AdminDirectory from '../components/admin/AdminDirectory.vue';
import '../components/admin/admin.css';
import CREST from '../assets/crest.webp';
import {
  auth,
  avatarFailed,
  avatarUrl,
  errorText,
  isHead,
  isRc,
  isSuperAdmin,
  isWebOps,
  seesHouse,
  signOut,
} from '../lib/auth.js';
import { loadAdminOverview, loadLookups } from '../lib/admin.js';
import { closeTopDialog } from '../lib/admin-dialogs.js';
import { usePhone } from '../lib/media.js';
import { reloadOnce } from '../lib/reload-once.js';
import { canInstall, installApp } from '../lib/pwa.js';
import { theme, toggleTheme } from '../lib/theme.js';
// It carries the certificate art, so it loads when opened.
const AdminCertificates = defineAsyncComponent({
  loader: () =>
    reloadOnce('certificates', () => import('../components/admin/AdminCertificates.vue')),
  errorComponent: () =>
    h(
      'p',
      { class: 'adm-msg err', role: 'alert' },
      'This section did not load. Check your connection, then reload the page.'
    ),
});
const route = useRoute();
const router = useRouter();
const phone = usePhone();
// Back with a dialog open closes the dialog, asking first if something was typed in it.
let popped = null;
const stopListening = router.options.history.listen((_to, _from, { delta }) => {
  // Links in Admin go through the router, so this is Back or Forward.
  popped = { delta };
});
const closeDialogFirst = (_to, from) => {
  const back = popped;
  popped = null;
  if (!back || !closeTopDialog()) return true;
  // The router steps forward again by itself, except between pages it counts as one (delta 0,
  // after a plain # link): there only the address needs putting back.
  if (!back.delta) router.options.history.replace(from.fullPath);
  return false;
};
onBeforeRouteUpdate(closeDialogFirst);
onBeforeRouteLeave(closeDialogFirst);
onBeforeUnmount(stopListening);
// Super Admins and RCs manage student records; a Head or Co-Head also sees Students (their
// community's tagged students) and Requests (to ask for a tag removal). Web Ops sees what a Super
// Admin sees except the house-upload Directory, drafts house-wide records and files RC requests.
const membersVisible = computed(() => seesHouse.value || isRc.value);
const studentsVisible = computed(() => membersVisible.value || isHead.value);
const profileName = computed(() => {
  const metadata = auth.session?.user?.user_metadata ?? {};
  return (
    metadata.full_name?.trim() ||
    metadata.name?.trim() ||
    auth.profile?.full_name?.trim() ||
    auth.profile?.preferred_name?.trim() ||
    'Admin'
  );
});
const allTabs = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  {
    id: 'requests',
    label: 'Requests',
    icon: 'door',
    component: AdminRequests,
    students: true,
    description:
      'Review student corrections and admin changes. Your own changes need a different Super Admin.',
  },
  {
    id: 'students',
    label: 'Students',
    icon: 'people',
    component: AdminStudents,
    students: true,
    description:
      'Everyone in the house, signed in or not yet, with their communities. Open a student to see or change their record.',
  },
  {
    id: 'events',
    label: 'Events',
    icon: 'cal',
    component: AdminEvents,
    description: 'Manage events, posters, attendance and certificates in your scope.',
  },
  {
    id: 'forms',
    label: 'Forms',
    icon: 'book',
    component: AdminForms,
    description: 'Build forms, manage registration and export responses.',
  },
  {
    id: 'notices',
    label: 'Notices',
    icon: 'chat',
    component: AdminNotices,
    notices: true,
    description: 'Publish notices for your audience.',
  },
  {
    id: 'certificates',
    label: 'Certificates',
    icon: 'cert',
    component: AdminCertificates,
    sa: true,
    description:
      'Give Winner and Participation certificates by email, and see who still has to claim theirs.',
  },
  {
    id: 'lookup',
    label: 'Find email',
    icon: 'search',
    component: AdminLookup,
    description:
      'Check one exact email against the whole house. Every lookup is recorded in the activity log.',
  },
  {
    id: 'directory',
    label: 'Directory',
    icon: 'lock',
    component: AdminDirectory,
    sa: true,
    description:
      'Search every student in the house upload by name, email or phone. Every search is recorded in the activity log.',
  },
  {
    id: 'positions',
    label: 'Positions',
    icon: 'seal',
    component: AdminPositions,
    house: true,
    description: 'Coordinator and community positions. Changes need another Super Admin.',
  },
  {
    id: 'audit',
    label: 'Activity',
    icon: 'chart',
    component: AdminAudit,
    house: true,
    description: 'Every admin action: who did it, to whom, and what changed.',
  },
];
const ownCommunity = computed(() =>
  lookups.value?.communities.find((c) => c.id === auth.dashboard?.community_id)
);
const membersOnlyHead = computed(() => isHead.value && !!ownCommunity.value?.members_only);
// Other community heads publish only events and forms; a members-only community's notices reach
// just its own list, so its Head/Co-Head may publish them too.
const noticesVisible = computed(() => membersVisible.value || membersOnlyHead.value);
const tabs = computed(() =>
  allTabs
    .filter(
      (t) =>
        (!t.students || studentsVisible.value) &&
        (!t.notices || noticesVisible.value) &&
        (!t.sa || isSuperAdmin.value) &&
        (!t.house || seesHouse.value)
    )
    .map((t) =>
      t.id === 'students' && !membersVisible.value
        ? {
            ...t,
            description: `Students in ${ownCommunity.value?.name ?? 'your'} Community. Approving a response on its join form adds a student; a Super Admin removes one.`,
          }
        : t
    )
);
const tab = computed(() =>
  tabs.value.some((t) => t.id === route.query.tab) ? route.query.tab : 'overview'
);
const current = computed(() => tabs.value.find((t) => t.id === tab.value));
// The bottom bar: four sections and More. Who decides requests has them there; a Head or Co-Head
// runs events and forms.
const phoneTabs = computed(() =>
  tabs.value.filter((t) =>
    [
      'overview',
      'students',
      'events',
      ...(membersVisible.value ? ['requests'] : ['forms']),
    ].includes(t.id)
  )
);
const moreTabs = computed(() => tabs.value.filter((t) => !phoneTabs.value.includes(t)));
const lookups = ref(null);
const overview = ref({});
const loadError = ref('');
const panel = ref(null);
const record = ref({}); // the record a section was asked to open: { tab, id }
const paletteOpen = ref(false);
const moreOpen = ref(false);
const createOpen = ref(false);
const profileOpen = ref(false);
const helpOpen = ref(false);
const scope = computed(() =>
  seesHouse.value
    ? 'All regions'
    : isRc.value
      ? lookups.value?.regions.find((r) => r.id === auth.dashboard?.region_id)?.name ||
        'Your region'
      : lookups.value?.communities.find((c) => c.id === auth.dashboard?.community_id)?.name ||
        'Your community'
);
const roleLabel = computed(() =>
  isSuperAdmin.value
    ? 'Super Admin'
    : isWebOps.value
      ? 'Web Ops'
      : isRc.value
        ? 'Regional Coordinator'
        : auth.dashboard?.position === 'co_head'
          ? 'Co-Head'
          : 'Head'
);
async function navigate(id, recordId = null) {
  if (!tabs.value.some((t) => t.id === id)) return;
  const same = tab.value === id;
  record.value = { tab: id, id: recordId };
  paletteOpen.value = moreOpen.value = createOpen.value = false;
  // On a phone a new section is a step in the history, so Back returns to the last one.
  if (!same) {
    // An open request is its own screen on a phone, kept in the address (AdminRequests).
    const open = phone.value && id === 'requests' && recordId ? recordId : undefined;
    await router[phone.value ? 'push' : 'replace']({ query: { tab: id, open } });
  }
  await nextTick();
  // The menu that was tapped is gone; carry on from the new section, not the top of the page.
  if (document.activeElement === document.body)
    document.getElementById('main-content')?.focus({ preventScroll: true });
  if (same && recordId) panel.value?.openRecord?.(recordId);
  else if (same) panel.value?.showQueue?.();
  window.scrollTo({ top: 0 });
}
watch(tab, () => window.scrollTo({ top: 0 }));
async function openStudent(id) {
  await navigate('students');
  panel.value?.openRecord?.(id);
}
async function create(id) {
  await navigate(id);
  panel.value?.create?.();
}
async function openEventForm({ event, formId }) {
  await navigate('forms');
  await nextTick();
  await panel.value?.openForEvent?.(event, formId);
}
async function refresh() {
  loadError.value = '';
  try {
    if (!lookups.value) lookups.value = await loadLookups();
    overview.value = await loadAdminOverview();
  } catch (error) {
    loadError.value = errorText(error);
  }
}
let gAt = 0;
function shortcuts(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    // Not over an open dialog: going elsewhere from there would drop what was typed in it.
    if (paletteOpen.value) paletteOpen.value = false;
    else if (!document.querySelector('dialog[open]')) paletteOpen.value = true;
    return;
  }
  if (
    document.querySelector('dialog[open]') ||
    /INPUT|TEXTAREA|SELECT/.test(event.target.tagName) ||
    event.target.isContentEditable ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  )
    return;
  const key = event.key.toLowerCase();
  if (key === '?' || key === '/') {
    event.preventDefault();
    if (key === '?') helpOpen.value = true;
    else paletteOpen.value = true;
    return;
  }
  if (Date.now() - gAt < 900) {
    gAt = 0;
    const id = { o: 'overview', r: 'requests', s: 'students', e: 'events', a: 'audit' }[key];
    if (id) {
      event.preventDefault();
      navigate(id);
      return;
    }
  }
  if (key === 'g') gAt = Date.now();
  if (tab.value === 'requests') panel.value?.shortcut?.(key, event);
}
onMounted(async () => {
  window.addEventListener('keydown', shortcuts);
  await refresh();
});
onBeforeUnmount(() => window.removeEventListener('keydown', shortcuts));
async function leave() {
  await signOut();
  router.push('/login');
}
</script>
<style scoped src="../components/admin/desk.css"></style>
