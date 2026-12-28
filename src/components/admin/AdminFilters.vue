<!-- A list's search and filters. On a wide screen: one row. On a phone: the search and a Filters
     button share the row, and the rest opens under them, so the list starts near the top.
     `count` is how many filters are set; without a search slot only the button shows. -->
<template>
  <div class="adm-toolbar filter-bar">
    <slot name="search" />
    <button
      type="button"
      class="adm-btn ghost toggle"
      :class="{ set: count }"
      :aria-expanded="open"
      :aria-controls="id"
      @click="open = !open"
    >
      <LineIcon name="filter" />{{ count ? `Filters (${count})` : 'Filters' }}
    </button>
    <div :id="id" class="set-row" :class="{ shown: open }"><slot /></div>
  </div>
</template>

<script setup>
import { ref, useId } from 'vue';
import LineIcon from '../site/LineIcon.vue';

defineProps({ count: { type: Number, default: 0 } });
const id = useId();
const open = ref(false);
</script>

<style scoped>
.toggle {
  display: none;
}
.set-row {
  display: contents;
}
@media (max-width: 760px) {
  .toggle {
    display: inline-flex;
    padding: 0 12px;
  }
  .toggle.set {
    border-color: var(--mari-ink);
    background: var(--mari-soft);
    color: var(--mari-ink);
  }
  .toggle svg {
    width: 18px;
    height: 18px;
  }
  .set-row {
    display: none;
  }
  .set-row.shown {
    display: grid;
    flex: 1 0 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: end;
    gap: 12px 10px;
    padding: 14px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--card);
  }
}
</style>
