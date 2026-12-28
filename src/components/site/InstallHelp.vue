<!-- How to add the site to an iPhone's or iPad's Home Screen, where no install prompt exists.
     Opened by "Install app" (src/lib/pwa.js); shown over any page, the Lounge and Admin included. -->
<template>
  <dialog
    ref="dlg"
    class="ih"
    aria-labelledby="ih-h"
    @close="installHelpOpen = false"
    @click.self="dlg.close()"
  >
    <div class="ih-in">
      <img src="/icons/crest-192.png" alt="" width="64" height="64" />
      <h2 id="ih-h">Add Sundarbans to your phone</h2>
      <ol>
        <li>
          <LineIcon name="share" />
          <span>Tap <b>Share</b> in your browser’s toolbar.</span>
        </li>
        <li>
          <LineIcon name="add" />
          <span>Choose <b>Add to Home Screen</b>.</span>
        </li>
        <li>
          <LineIcon name="check" />
          <span>Tap <b>Add</b>. Open it from the Home Screen like any other app.</span>
        </li>
      </ol>
      <button type="button" autofocus @click="dlg.close()">Got it</button>
    </div>
  </dialog>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import LineIcon from './LineIcon.vue';
import { installHelpOpen } from '../../lib/pwa.js';

const dlg = ref(null);
onMounted(() => dlg.value.showModal());
</script>

<style scoped>
.ih {
  width: min(400px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  margin: auto;
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: var(--r);
  background: var(--card);
  color: var(--ink);
  font-family: var(--font);
  box-shadow: var(--shadow);
}
.ih::backdrop {
  background: color-mix(in srgb, var(--ink) 42%, transparent);
}
:root[data-theme='dark'] .ih::backdrop {
  background: color-mix(in srgb, var(--sunk) 66%, transparent);
}
.ih-in {
  display: grid;
  justify-items: center;
  gap: 14px;
  padding: 26px 22px 20px;
}
h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 750;
  letter-spacing: -0.025em;
  text-align: center;
}
ol {
  display: grid;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 12px 4px;
  border-top: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 15px;
  line-height: 1.4;
}
li b {
  color: var(--ink);
}
li .ic {
  width: 22px;
  height: 22px;
  color: var(--mari-ink);
}
button {
  width: 100%;
  min-height: 46px;
  border: 1px solid var(--mari-ink);
  border-radius: 10px;
  background: var(--mari);
  color: var(--on-mari);
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}
</style>
