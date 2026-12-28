// A media query as a ref, for the few places where a phone needs different markup, not only CSS.
import { onScopeDispose, ref } from 'vue';

export function useMedia(query) {
  const media = matchMedia(query);
  const matches = ref(media.matches);
  const update = () => (matches.value = media.matches);
  media.addEventListener('change', update);
  onScopeDispose(() => media.removeEventListener('change', update));
  return matches;
}

/** Admin's phone layout: the width where the sidebar gives way to the bottom bar. */
export const usePhone = () => useMedia('(max-width: 760px)');
