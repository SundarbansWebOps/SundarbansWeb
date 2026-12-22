<template>
  <span class="badge" :class="diff">{{ label }}</span>
</template>

<script setup>
import { computed } from 'vue';
const props = defineProps({ difficulty: { type: String, default: 'easy' } });
const diff = computed(() => (props.difficulty || 'easy').toLowerCase());
const label = computed(() => diff.value.charAt(0).toUpperCase() + diff.value.slice(1));
</script>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.01em;
}
.badge.easy {
  background: color-mix(in srgb, var(--w-tech) 14%, transparent);
  color: var(--w-tech);
}
.badge.medium {
  background: var(--mari-soft);
  color: var(--mari-ink);
}
.badge.hard {
  background: var(--verm-soft);
  color: var(--verm);
}
</style>
