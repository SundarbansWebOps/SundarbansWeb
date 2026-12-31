// The hero's geometry, shared by Home and the gift page: the plate box, horizon and sun or moon,
// as px CSS variables on .home (HomeWorld.vue lists them).
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { PLATE } from './art.js';

export function useHeroGeo(heroEl) {
  const phone = ref(window.innerWidth <= 760);
  const geo = ref(null);
  function measure() {
    const el = heroEl.value;
    if (!el) return;
    phone.value = window.innerWidth <= 760;
    const hw = el.clientWidth;
    const hh = el.clientHeight;
    const pw = Math.max(hw, hh * 1.5);
    const ph = pw / 1.5;
    const ox = (hw - pw) / 2;
    const hz = ph * PLATE.horizon;
    /* Desktop: the moon hangs in the clear sky the plate leaves for it. Phone: top right of the screen. */
    const ss = phone.value ? 74 : Math.min(150, PLATE.moon.w * pw);
    const sx = phone.value ? hw - 18 - ss / 2 : ox + PLATE.moon.x * pw;
    const sy = phone.value ? 20 + ss / 2 : PLATE.moon.y * ph;
    geo.value = { hw, hh, pw, ph, ox, hz, sx, sy, ss };
  }
  const geoVars = computed(() =>
    Object.fromEntries(
      Object.entries(geo.value ?? {}).map(([k, v]) => [`--${k}`, `${Math.round(v * 10) / 10}px`])
    )
  );
  let ro = null;
  onMounted(() => {
    measure();
    ro = new ResizeObserver(measure);
    ro.observe(heroEl.value);
  });
  onBeforeUnmount(() => ro?.disconnect());
  return { phone, geo, geoVars };
}
