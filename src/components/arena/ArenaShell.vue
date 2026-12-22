<template>
  <div class="arena-shell">
    <div class="subnav-wrap">
      <div class="subnav">
        <div class="tabs" role="navigation" aria-label="Code Arena sections">
          <RouterLink to="/code-arena" exact-active-class="on">Exam Lobby</RouterLink>
          <RouterLink to="/code-arena/exam" active-class="on">Take Exam</RouterLink>
          <RouterLink to="/code-arena/results" active-class="on">Results &amp; Standings</RouterLink>
          <RouterLink v-if="canManageOppe" to="/code-arena/admin" active-class="on" class="adm">
            Admin
          </RouterLink>
        </div>

        <div class="right">
          <span class="ist-pill mono">OPPE · 100 MARKS · 120 MIN</span>
          <RouterLink
            v-if="participant"
            to="/code-arena/results"
            class="user-pill"
            title="Active OPPE Participant"
          >
            <span class="av">{{ initials }}</span>
            <span class="nm">{{ participant.name }} · {{ participant.house }}</span>
          </RouterLink>
          <RouterLink v-else to="/code-arena" class="signin">Start Exam</RouterLink>
        </div>
      </div>
    </div>

    <div class="arena-body" :class="{ wide }">
      <slot />
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { authReady, isHead, isSuperAdmin } from '../../lib/auth.js';
import { getSavedOppeParticipant } from '../../services/oppeApiClient.js';

defineProps({ wide: Boolean });

const participant = ref(getSavedOppeParticipant());
const canManageOppe = computed(() => isSuperAdmin.value || isHead.value);
const initials = computed(() =>
  (participant.value?.name || 'S')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
);

let timer;
onMounted(() => {
  authReady().catch(() => {});
  participant.value = getSavedOppeParticipant();
  timer = setInterval(() => {
    participant.value = getSavedOppeParticipant();
  }, 1000);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<style scoped>
.arena-shell {
  min-height: calc(100vh - var(--nav-h));
}
.subnav-wrap {
  border-bottom: 1px solid var(--line);
  background: color-mix(in srgb, var(--sunk) 72%, var(--paper));
}
.subnav {
  max-width: 1380px;
  margin: 0 auto;
  padding: 10px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.tabs a {
  padding: 7px 12px;
  border-radius: 9px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink-2);
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.2s,
    color 0.2s;
}
.tabs a:hover {
  background: var(--card);
  color: var(--ink);
}
.tabs a.on {
  background: var(--ink);
  color: var(--paper);
}
.tabs a.adm {
  color: var(--mari-ink);
}
.tabs a.adm.on {
  background: var(--mari);
  color: var(--on-mari);
}
.right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.ist-pill {
  font-size: 12px;
  padding: 5px 10px;
  border-radius: 99px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}
.user-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px 4px 4px;
  border-radius: 99px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  text-decoration: none;
  font-size: 13px;
}
.av {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--mari);
  color: var(--on-mari);
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 800;
}
.nm {
  font-weight: 600;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.signin {
  padding: 7px 14px;
  border-radius: 99px;
  border: 0;
  background: var(--mari);
  color: var(--on-mari);
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}
.arena-body {
  max-width: 1280px;
  margin: 0 auto;
  padding: 22px 24px 80px;
}
.arena-body.wide {
  max-width: 1520px;
  padding: 14px 18px 40px;
}
@media (max-width: 760px) {
  .subnav {
    padding: 8px 14px;
  }
  .arena-body {
    padding: 16px 14px 100px;
  }
  .arena-body.wide {
    padding: 10px 10px 96px;
  }
}
</style>
