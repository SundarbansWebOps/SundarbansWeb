<!-- A row's less-used and destructive actions. On a wide screen they stay in the row; on a phone
     they wait behind one "More" button, so a thumb scrolling the list cannot land on Remove. -->
<template>
  <slot v-if="!phone" />
  <template v-else>
    <button
      type="button"
      class="adm-btn ghost small more"
      :aria-label="`More actions for ${title}`"
      aria-haspopup="dialog"
      @click="open = true"
    >
      <LineIcon name="more" />
    </button>
    <AdminDialog v-if="open" ref="dlg" sheet :title="title" @close="open = false">
      <div class="menu-list more-list" @click="picked"><slot /></div>
    </AdminDialog>
  </template>
</template>

<script setup>
import { ref } from 'vue';
import AdminDialog from './AdminDialog.vue';
import LineIcon from '../site/LineIcon.vue';
import { usePhone } from '../../lib/media.js';

defineProps({ title: { type: String, required: true } });
const phone = usePhone();
const open = ref(false);
const dlg = ref(null);
function picked(event) {
  if (event.target.closest('button')) dlg.value?.close();
}
</script>

<style scoped>
.more {
  width: 44px;
  margin-left: auto;
  padding: 0;
}
.more svg {
  width: 22px;
  height: 22px;
  stroke-width: 3;
}
.more-list {
  display: grid;
  gap: 8px;
}
.more-list :slotted(.adm-btn) {
  width: 100%;
  height: 48px;
  font-size: 15px;
}
</style>
