// Installing the site as an app. Chrome, Edge and Samsung Internet hand the page an install prompt
// to show later; iPhones and iPads have none, so there the reader is shown the steps. Nothing ever
// pops up by itself: "Install app" sits in the footer and in the account menus.
import { computed, ref } from 'vue';

const standalone = matchMedia('(display-mode: standalone)');
const installed = ref(standalone.matches || navigator.standalone === true);
const promptEvent = ref(null);
// iPadOS calls itself a Mac; a Mac has no touch screen.
const isApple =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const installHelpOpen = ref(false);
export const canInstall = computed(() => !installed.value && (!!promptEvent.value || isApple));

export async function installApp() {
  const event = promptEvent.value;
  if (!event) {
    installHelpOpen.value = true;
    return;
  }
  // A prompt works once. If it is dismissed, the browser sends a new one when it is ready.
  promptEvent.value = null;
  await event.prompt();
}

// An installed app keeps every student page on the phone, so they open without a connection.
async function keepPages() {
  if (navigator.connection?.saveData) return;
  const registration = await navigator.serviceWorker?.ready;
  registration?.active?.postMessage('keep-pages');
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  promptEvent.value = event;
});
window.addEventListener('appinstalled', () => {
  installed.value = true;
  keepPages();
});

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('/sw.js');
      if (installed.value) await keepPages();
      // A new version took over while the app was open: ask it too.
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (installed.value) keepPages();
      });
    } catch {
      /* The site works the same without it, only not offline. */
    }
  });
