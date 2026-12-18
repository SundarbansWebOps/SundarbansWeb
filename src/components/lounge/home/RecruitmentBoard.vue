<!--
  Core team recruitment notices pinned at the ghat, below the moored WhatsApp boats.
  Ghat-paper cards with an inline SVG bamboo-pin/seal motif (no raster art required; Day/Night
  adapt through Lounge CSS tokens), plus an admin/community-owner Copy link button at top right.
-->
<template>
  <section
    v-if="recruitmentSection.show"
    id="recruitment"
    v-loop
    class="rec"
    :class="{ in: shown }"
    aria-labelledby="recruit-h"
  >
    <div class="rec-in">
      <header class="rec-head">
        <p class="rec-kick">
          <svg class="rec-kick-ic" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" />
            <path d="M12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />
          </svg>
          Pinned at the ghat
        </p>
        <h2 id="recruit-h">Core team recruitment</h2>
        <p class="rec-sub">Help run the house. Each team reviews every application.</p>
      </header>

      <ul ref="listEl" class="rec-grid">
        <li v-for="(c, i) in cards" :key="c.id" class="rec-item" :style="{ '--i': i }">
          <article class="rec-card" :class="[c.wingCls, `is-${c.state}`]">
            <span class="rec-pin" aria-hidden="true"></span>

            <div class="rec-top">
              <div class="rec-badges">
                <span class="rec-comm">{{ c.community }}</span>
                <span
                  class="rec-status"
                  :class="{
                    'is-urgent': c.urgent,
                    'is-approved': c.state === 'approved',
                    'is-rejected': c.state === 'rejected-fixable' || c.state === 'rejected-closed',
                    'is-preview': c.isPreview,
                  }"
                >
                  {{ c.kicker }}
                </span>
              </div>
              <ShareLink class="rec-share" compact :to="c.to" :label="c.title" />
            </div>

            <figure v-if="c.banner" class="rec-banner">
              <img :src="c.banner" :alt="c.bannerAlt" loading="lazy" decoding="async" />
            </figure>

            <h3 class="rec-title">
              <a
                v-if="c.clickable"
                class="rec-link"
                :href="c.href"
                @click.prevent="openLoungeForm(c.id)"
              >
                {{ c.title }}
              </a>
              <span v-else>{{ c.title }}</span>
            </h3>

            <p v-if="c.description" class="rec-desc">{{ c.description }}</p>

            <div class="rec-foot">
              <svg class="rec-seal" viewBox="0 0 64 64" aria-hidden="true">
                <path
                  d="M32 6l5.8 4.4 7.3.2 2.2 7 5.8 4.4-2.2 7 2.2 7-5.8 4.4-2.2 7-7.3.2L32 58l-5.8-4.4-7.3-.2-2.2-7-5.8-4.4 2.2-7-2.2-7 5.8-4.4 2.2-7 7.3-.2z"
                />
                <circle cx="32" cy="32" r="16" />
                <path v-if="c.state === 'approved'" d="M25 32.5l4.8 4.8L39.5 27" />
                <path v-else-if="c.state === 'rejected-closed' || c.isPreview" d="M25 32h14" />
                <path v-else d="M22 35c3.5 3.2 16.5 3.2 20 0M26 33l6-9 6 9" />
              </svg>
              <p class="rec-meta" :class="{ 'is-urgent': c.urgent }">{{ c.note }}</p>
              <span
                v-if="c.action"
                class="gp-btn rec-btn"
                :class="{ 'is-ghost': !c.primaryAction }"
                aria-hidden="true"
              >
                {{ c.action }}
              </span>
              <span v-else-if="c.closedLabel" class="rec-closed">{{ c.closedLabel }}</span>
            </div>
          </article>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { bannerCard } from '../../../lib/form-files.js';
import {
  formShareTo,
  formUnavailableMessage,
  recruitmentFormsForMember,
  recruitmentState,
} from '../../../lib/lounge.js';
import { clock, COMMUNITIES } from '../events.js';
import { member } from '../fixtures.js';
import ShareLink from '../ShareLink.vue';
import {
  lounge,
  openLoungeForm,
  recruitmentForms,
  recruitmentSection,
  refreshLounge,
} from '../session.js';
import { reduced, vLoop } from './motion.js';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const URGENT_MS = 48 * HOUR_MS;

const COMMUNITY_BY_ID = {
  1: { label: 'E-Sports', cls: COMMUNITIES.esports.cls },
  2: { label: 'Technical', cls: COMMUNITIES.technical.cls },
  3: { label: 'Cultural', cls: COMMUNITIES.cultural.cls },
  7: { label: 'Girls', cls: COMMUNITIES.girls.cls },
};

const router = useRouter();
const listEl = ref(null);
const shown = ref(false);

function formatStamp(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function closingCountdown(closesAt, now) {
  const diff = Date.parse(closesAt) - now;
  if (!Number.isFinite(diff) || diff <= 0) return '';
  if (diff < HOUR_MS) {
    const mins = Math.max(1, Math.ceil(diff / 60_000));
    return `Closes in ${mins} min`;
  }
  if (diff < URGENT_MS) {
    const hrs = Math.floor(diff / HOUR_MS);
    const mins = Math.floor((diff % HOUR_MS) / 60_000);
    return mins ? `Closes in ${hrs} h ${String(mins).padStart(2, '0')} min` : `Closes in ${hrs} h`;
  }
  return '';
}

function communityMeta(f) {
  if (f.community_code && COMMUNITIES[f.community_code]) {
    const c = COMMUNITIES[f.community_code];
    return { label: f.community_name || c.label, cls: c.cls };
  }
  if (f.community_id && COMMUNITY_BY_ID[f.community_id]) {
    const c = COMMUNITY_BY_ID[f.community_id];
    return { label: f.community_name || c.label, cls: c.cls };
  }
  if (f.community_name) return { label: f.community_name, cls: COMMUNITIES.house.cls };
  return { label: COMMUNITIES.house.label, cls: COMMUNITIES.house.cls };
}

const cards = computed(() => {
  const now = clock.value;
  return recruitmentForms.value.map((f) => {
    const state = recruitmentState(f, now);
    const comm = communityMeta(f);
    const title = f.group_label || f.title;
    const description = f.group_purpose || f.description || '';
    const isPreview = state === 'preview-draft' || state === 'preview-closed';
    let kicker = 'Now recruiting';
    let note = '';
    let urgent = false;
    let action = '';
    let primaryAction = false;
    let closedLabel = '';
    let clickable = true;

    if (state === 'open') {
      const soon = f.closes_at ? closingCountdown(f.closes_at, now) : '';
      if (soon) {
        note = soon;
        urgent = true;
      } else if (f.closes_at) {
        const diff = Date.parse(f.closes_at) - now;
        note =
          diff > 0 && diff <= DAY_MS * 14
            ? `Closes ${formatStamp(f.closes_at)}`
            : `Closes ${formatStamp(f.closes_at)}`;
      } else {
        note = 'Open until the team closes it';
      }
      action = 'Apply';
      primaryAction = true;
    } else if (state === 'opens-later') {
      const opensAt = Date.parse(f.opens_at);
      kicker = 'Opens soon';
      note =
        Number.isFinite(opensAt) && opensAt <= now
          ? 'Opening shortly'
          : `Opens ${formatStamp(f.opens_at)}`;
      clickable = false;
    } else if (state === 'pending') {
      kicker = 'Applied';
      note = 'Under review. The result shows here.';
      action = 'View';
    } else if (state === 'approved') {
      kicker = 'Approved';
      note = 'The team will reach out.';
      action = 'View';
    } else if (state === 'rejected-fixable') {
      kicker = 'Not approved';
      note = f.review_reason || 'The team could not approve this one.';
      action = 'Fill again';
      primaryAction = true;
    } else if (state === 'rejected-closed') {
      kicker = 'Not approved';
      note = f.review_reason || 'The team could not approve this one.';
      closedLabel = 'Form closed';
    } else {
      kicker = state === 'preview-draft' ? 'Draft preview' : 'Preview only';
      note = formUnavailableMessage(f, member.region_id, member.cohort);
      action = 'Preview';
    }

    return {
      id: f.id,
      title,
      description,
      community: comm.label,
      wingCls: comm.cls,
      banner: bannerCard(f.banner_url),
      bannerAlt: f.banner_alt || '',
      to: formShareTo(f),
      href: router.resolve(formShareTo(f)).href,
      state,
      isPreview,
      kicker,
      note,
      urgent,
      action,
      primaryAction,
      closedLabel,
      clickable,
    };
  });
});

const openRefreshState = new Map();
let openRefreshBusy = false;
watch(
  () => [clock.value, lounge.forms],
  async ([now, forms]) => {
    if (openRefreshBusy) return;
    const due = recruitmentFormsForMember(forms).filter((f) => {
      if ((f.submitted && f.review_status !== 'rejected') || f.accepting_responses) return false;
      if (f.is_open === false || !f.opens_at) return false;
      const pub = f.published_at ? Date.parse(f.published_at) : NaN;
      if (!Number.isFinite(pub) || pub > now) return false;
      const opens = Date.parse(f.opens_at);
      const closes = f.closes_at ? Date.parse(f.closes_at) : Infinity;
      if (!Number.isFinite(opens) || opens > now || now >= closes) return false;
      const prev = openRefreshState.get(`${f.id}:${f.opens_at}`);
      return !prev || (prev.attempts < 5 && now >= prev.retryAfter);
    });
    if (!due.length) return;
    openRefreshBusy = true;
    try {
      await refreshLounge();
    } finally {
      openRefreshBusy = false;
      const latest = new Map(lounge.forms.map((f) => [f.id, f]));
      const tickNow = clock.value;
      for (const f of due) {
        const key = `${f.id}:${f.opens_at}`;
        const current = latest.get(f.id);
        if (!lounge.error && current?.accepting_responses) {
          openRefreshState.delete(key);
        } else {
          const prev = openRefreshState.get(key);
          openRefreshState.set(key, {
            attempts: (prev?.attempts ?? 0) + 1,
            retryAfter: tickNow + 60_000,
          });
        }
      }
    }
  },
  { immediate: true, deep: true }
);

let io = null;
watch(
  listEl,
  (el) => {
    io?.disconnect();
    io = null;
    if (reduced()) {
      shown.value = true;
      return;
    }
    if (!el || shown.value) return;
    // Reveal on first contact, including when cards mount after region selection or refresh.
    io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        shown.value = true;
        io?.disconnect();
      }
    });
    io.observe(el);
  },
  { immediate: true }
);
onBeforeUnmount(() => io?.disconnect());
</script>

<style scoped>
.rec {
  position: relative;
  scroll-margin-top: calc(var(--nav-h) + var(--banner-h));
  padding: 28px 20px 56px;
  background: var(--bg);
  color: var(--t-1);
}
.rec-in {
  max-width: 1180px;
  margin: 0 auto;
}
.rec-head {
  max-width: 52ch;
}
.rec-kick {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  font-stretch: 112%;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
}
.rec-kick-ic {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.rec h2 {
  margin: 4px 0 2px;
  font-size: 26px;
  line-height: 1.1;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--t-1);
}
.rec-sub {
  margin: 0;
  font-size: 15px;
  color: var(--t-2);
}

.rec-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 310px), 1fr));
  column-gap: 18px;
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Share the header, optional banner, title, description and footer tracks within each row. */
.rec-item,
.rec-card {
  display: grid;
  grid-row: span 5;
  grid-template-rows: subgrid;
  min-width: 0;
}
.rec-card {
  position: relative;
  padding: 30px 20px 18px;
  color: var(--t-1);
  background: var(--paper);
  border: var(--kw) solid var(--keyline);
  border-radius: var(--r-sheet);
  box-shadow: var(--sheet-shadow);
  overflow-wrap: anywhere;
  transition: transform var(--t-hover) var(--ease-out);
}
.rec-card::before {
  content: '';
  position: absolute;
  inset: 5px;
  border: 1px solid color-mix(in srgb, var(--t-3) 32%, transparent);
  border-radius: 3px;
  pointer-events: none;
}
.rec-card:has(.rec-link):hover,
.rec-card:has(.rec-link):focus-within {
  transform: translate3d(0, -2px, 0);
}

.rec-pin {
  position: absolute;
  left: 50%;
  top: 11px;
  width: 10px;
  height: 10px;
  transform: translateX(-50%);
  border: 1px solid var(--pat-ink);
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, var(--on-verm) 1px, var(--lamp) 2px);
  box-shadow: 0 2px 0 var(--pat-ink);
}

.rec-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.rec-top:has(.rec-share) {
  margin-block: -6px 6px;
}
.rec-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-width: 0;
}
.rec-comm {
  font-size: 11px;
  font-weight: 700;
  font-stretch: 112%;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--w, var(--accent));
}
.rec-status {
  display: inline-flex;
  align-items: center;
  min-height: 23px;
  line-height: 1.2;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--paper-2);
  border: 1px solid color-mix(in srgb, var(--keyline) 35%, transparent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--t-2);
}
.rec-status.is-urgent {
  background: var(--verm);
  border-color: var(--verm);
  color: var(--on-verm);
}
.rec-status.is-approved {
  background: color-mix(in srgb, var(--lamp) 18%, var(--paper));
  border-color: color-mix(in srgb, var(--accent) 48%, transparent);
  color: var(--accent);
}
.rec-status.is-rejected {
  color: var(--live);
  border-color: color-mix(in srgb, var(--live) 45%, transparent);
}
.rec-status.is-preview {
  border-style: dashed;
}

.rec-share {
  position: relative;
  z-index: 2;
  margin-left: auto;
  flex: none;
}
.rec-top:has(.failed) {
  flex-wrap: wrap;
}

.rec-banner {
  grid-row: 2;
  width: 100%;
  margin: 0 0 10px;
  overflow: hidden;
  aspect-ratio: 3 / 1;
  border-radius: 4px;
  border: 1px solid color-mix(in srgb, var(--keyline) 35%, transparent);
  background: var(--paper-2);
}
.rec-banner img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.rec-title {
  grid-row: 3;
  margin: 0;
  font-size: 18px;
  line-height: 1.25;
  font-weight: 750;
  color: var(--t-1);
}
.rec-link {
  color: inherit;
  text-decoration: none;
}
.rec-link::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
}
.rec-link:focus-visible {
  outline: none;
}
.rec-card:has(.rec-link:focus-visible) {
  outline: 2px solid var(--focus);
  outline-offset: 3px;
}

.rec-desc {
  grid-row: 4;
  margin: 5px 0 0;
  font-size: 14px;
  line-height: 1.45;
  color: var(--t-2);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.rec-foot {
  grid-row: 5;
  margin-top: 14px;
  padding-top: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-top: 1px dashed var(--rule);
}
.rec-meta {
  margin: 0;
  flex: 1;
  min-width: 0;
  font-size: var(--fs-meta);
  line-height: 1.3;
  color: var(--t-2);
  font-variant-numeric: tabular-nums;
}
.rec-meta.is-urgent {
  color: var(--live);
  font-weight: 700;
}
.rec-btn,
.rec-closed {
  flex: none;
}
.rec-btn {
  min-height: 36px;
  min-width: 72px;
  padding: 0 16px;
  font-size: 14px;
}
.rec-closed {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--t-3);
}

.rec-seal {
  flex: none;
  width: 36px;
  height: 36px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  color: var(--accent);
  opacity: 0.7;
  transform: rotate(-8deg);
}

/* Reveal: paper settles once into view. */
.rec-item {
  margin-top: 18px;
  opacity: 0;
  transform: translate3d(0, 12px, 0);
}
.rec.in .rec-item {
  animation: rec-in 480ms calc(var(--i) * 70ms) var(--ease-out) forwards;
}
.rec.in .rec-seal {
  animation: rec-stamp 420ms calc(160ms + var(--i) * 70ms) var(--ease-out) backwards;
}
@keyframes rec-in {
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes rec-stamp {
  from {
    opacity: 0;
    transform: rotate(-14deg) scale(1.16);
  }
}

@media (max-width: 760px) {
  .rec {
    padding: 24px 16px 48px;
  }
  .rec h2 {
    font-size: 22px;
  }
  .rec-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .rec-card {
    padding-inline: 16px;
  }
  .rec-link,
  .rec-share {
    scroll-margin-bottom: calc(var(--tab-h) + env(safe-area-inset-bottom));
  }
}

@media (prefers-reduced-motion: reduce) {
  .rec-item {
    opacity: 1;
    transform: none;
  }
  .rec.in .rec-item,
  .rec.in .rec-seal {
    animation: none;
  }
  .rec-card {
    transition: none;
  }
}
</style>
