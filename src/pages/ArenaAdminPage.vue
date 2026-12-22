<template>
  <ArenaShell>
    <div v-if="!canManageOppe" class="gate">
      <h1>Admin Access Required</h1>
      <p>
        Only authorized Sundarbans Super Admins or Technical Community Heads can manage OPPE exam
        sets, student assignments, and results.
      </p>
      <RouterLink to="/code-arena" class="btn-ghost">Return to Code Arena</RouterLink>
    </div>

    <div v-else class="adm-page">
      <header class="head">
        <div>
          <p class="eyebrow">Sundarbans Code Arena · Administration</p>
          <h1>OPPE Examination Admin</h1>
        </div>
      </header>
      <OppeAdminPanel />
    </div>
  </ArenaShell>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import ArenaShell from '../components/arena/ArenaShell.vue';
import OppeAdminPanel from '../components/oppe/OppeAdminPanel.vue';
import { authReady, isHead, isSuperAdmin } from '../lib/auth.js';

const canManageOppe = computed(() => isSuperAdmin.value || isHead.value);

onMounted(() => {
  authReady().catch(() => {});
});
</script>

<style scoped>
.adm-page {
  display: grid;
  gap: 20px;
}
.gate {
  padding: 40px 24px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--card);
  text-align: center;
  display: grid;
  justify-items: center;
  gap: 12px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 14px;
  flex-wrap: wrap;
}
.eyebrow {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--mari-ink);
}
h1 {
  margin: 0;
  font-size: clamp(28px, 3.6vw, 38px);
}
.btn-ghost {
  height: 40px;
  padding: 0 16px;
  border-radius: 10px;
  border: 1.5px solid var(--line-strong);
  background: transparent;
  font-weight: 650;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}
</style>
