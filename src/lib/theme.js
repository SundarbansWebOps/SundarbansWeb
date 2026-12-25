// Light / dark theme. A reader's explicit choice is remembered; until they make one, the site is
// light (the launch film ends on the light home page). index.html applies the same rule before
// first paint so there is no flash of the wrong theme.
import { nextTick, ref, watch } from 'vue';

const KEY = 'sundarbans-theme';
const BAR = { light: '#f7f2e8', dark: '#15120e' }; // --paper in each theme

function stored() {
  try {
    const saved = localStorage.getItem(KEY);
    const v =
      saved === 'light' || saved === 'dark' ? saved : localStorage.getItem('lounge-e-theme');
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

export const theme = ref(stored() ?? 'light');

watch(
  theme,
  (t) => {
    document.documentElement.dataset.theme = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[t]);
  },
  { immediate: true }
);

// The new theme ripples out of the toggle: a view transition snapshots the page before and
// after, then the new snapshot is clipped in as a circle growing from the button's centre, so
// the old theme stays fully painted until the edge sweeps over it. Without the View Transitions
// API, or with reduced motion, the theme simply switches.
const RIPPLE_MS = 700; // time for the edge to reach the farthest corner

export function setTheme(t) {
  theme.value = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* storage blocked: the choice lasts for this visit only */
  }
}

// For a scene that changes the theme by itself for a moment (the Lounge's New Year show). Call it
// before the change; the function it returns puts back what the reader had saved.
export function holdTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* nothing to keep */
  }
  return () => {
    try {
      if (saved === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, saved);
    } catch {
      /* storage blocked */
    }
  };
}

export function toggleTheme(event) {
  const next = theme.value === 'dark' ? 'light' : 'dark';
  const root = document.documentElement;
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setTheme(next);
    return;
  }

  const box = event?.currentTarget?.getBoundingClientRect?.();
  const x = box ? box.left + box.width / 2 : innerWidth / 2;
  const y = box ? box.top + box.height / 2 : 0;
  // Reach the farthest corner, or the circle stops while a corner still shows the old theme.
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  root.classList.add('theme-ripple');
  const transition = document.startViewTransition(async () => {
    setTheme(next);
    await nextTick();
  });
  transition.ready
    .then(() =>
      root.animate(
        {
          clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
        },
        {
          duration: RIPPLE_MS,
          easing: 'ease-in-out',
          pseudoElement: '::view-transition-new(root)',
        }
      )
    )
    .catch(() => {}); // skipped (a quick second click, a hidden tab): the theme still switched
  transition.finished.finally(() => root.classList.remove('theme-ripple'));
}
