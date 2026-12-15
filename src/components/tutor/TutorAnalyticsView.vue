<template>
  <section class="view" aria-labelledby="analytics-h">
    <div class="view-in">
      <header class="view-head">
        <div>
          <span class="kicker mono">Learning Progress</span>
          <h1 id="analytics-h">Analytics</h1>
          <p class="sub">
            Live session analytics (`GET /pyq/analytics/{{ tutorState.sessionId.slice(0, 8) }}`).
          </p>
        </div>
        <button type="button" class="ghost-btn" :disabled="loading" @click="loadAnalytics">
          {{ loading ? 'Refreshing…' : 'Refresh' }}
        </button>
      </header>

      <div v-if="errorMsg" class="err-box" role="alert">
        <p>{{ errorMsg }}</p>
        <button type="button" class="ghost-btn" @click="loadAnalytics">Retry</button>
      </div>

      <!-- 4 KPI Cards -->
      <div class="kpi-grid">
        <article class="kpi-card">
          <span class="kpi-lbl">Attempts</span>
          <strong class="kpi-val mono">{{ analytics?.attempts ?? 0 }}</strong>
          <small class="kpi-sub">practice submissions</small>
        </article>
        <article class="kpi-card">
          <span class="kpi-lbl">Evaluated</span>
          <strong class="kpi-val mono">{{ analytics?.evaluatedAttempts ?? 0 }}</strong>
          <small class="kpi-sub">verified answers</small>
        </article>
        <article class="kpi-card">
          <span class="kpi-lbl">Accuracy</span>
          <strong class="kpi-val mono">{{
            analytics?.accuracy != null ? `${Math.round(analytics.accuracy * 100)}%` : 'N/A'
          }}</strong>
          <small class="kpi-sub">evaluated accuracy</small>
        </article>
        <article class="kpi-card">
          <span class="kpi-lbl">Mock tests</span>
          <strong class="kpi-val mono">{{ analytics?.mockTests?.length ?? 0 }}</strong>
          <small class="kpi-sub">session history</small>
        </article>
      </div>

      <div
        v-if="analytics && !analytics.attempts && !analytics.mockTests?.length"
        class="empty-card"
      >
        <h2>More practice is needed</h2>
        <p>
          Submit a question in Practice or complete a Mock Test to view backend performance metrics
          for this session.
        </p>
        <div class="empty-acts">
          <button type="button" class="primary-btn" @click="setSection('practice')">
            Go to Practice
          </button>
          <button type="button" class="ghost-btn" @click="setSection('mock-tests')">
            Start Mock Test
          </button>
        </div>
      </div>

      <template v-else-if="analytics">
        <section v-if="analytics.topics?.length" class="panel">
          <h2 class="panel-h">Topic Performance</h2>
          <div class="bar-list">
            <div v-for="t in analytics.topics" :key="t.topic" class="bar-row">
              <div class="bar-meta">
                <strong>{{ t.topic }}</strong>
                <span class="mono">
                  {{ t.attempts }} attempts ·
                  {{ t.accuracy != null ? `${Math.round(t.accuracy * 100)}%` : 'unverified' }}
                </span>
              </div>
              <div class="track">
                <div class="fill" :style="{ width: `${Math.round((t.accuracy ?? 0) * 100)}%` }" />
              </div>
            </div>
          </div>
        </section>

        <section v-if="analytics.mockTests?.length" class="panel">
          <h2 class="panel-h">Mock Test History</h2>
          <ul class="hist-list">
            <li v-for="m in analytics.mockTests" :key="m.id" class="hist-row">
              <div>
                <strong>{{ m.title }}</strong>
                <small class="mono"
                  >{{ m.courseCode }} · {{ m.status }} · {{ m.durationMinutes }}m</small
                >
              </div>
              <span class="score-pill mono"> {{ m.score ?? 0 }} / {{ m.totalMarks ?? '—' }} </span>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { fetchPyqAnalytics } from '../../lib/tutorApi.js';
import { setSection, tutorState } from '../../lib/tutorStore.js';

const analytics = ref(null);
const loading = ref(false);
const errorMsg = ref('');

async function loadAnalytics() {
  loading.value = true;
  errorMsg.value = '';
  try {
    analytics.value = await fetchPyqAnalytics(tutorState.sessionId);
  } catch (err) {
    errorMsg.value = err?.message || 'Unable to fetch analytics.';
  } finally {
    loading.value = false;
  }
}

onMounted(loadAnalytics);
</script>

<style scoped>
.view {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: clamp(20px, 3vw, 36px);
}

.view-in {
  max-width: 980px;
  margin: 0 auto;
  display: grid;
  gap: 22px;
}

.view-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mari-ink);
}

.view-head h1 {
  margin: 4px 0 6px;
  font-size: clamp(26px, 3.2vw, 34px);
  font-weight: 750;
  color: var(--ink);
}

.sub {
  margin: 0;
  font-size: 14px;
  color: var(--ink-2);
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.kpi-card,
.panel {
  padding: 18px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--card);
  display: grid;
  gap: 6px;
}

.kpi-lbl {
  font-size: 12px;
  font-weight: 650;
  color: var(--ink-2);
}

.kpi-val {
  font-size: 28px;
  font-weight: 750;
  color: var(--ink);
}

.kpi-sub {
  font-size: 11.5px;
  color: var(--ink-3);
}

.empty-card {
  padding: 26px 22px;
  border-radius: var(--r);
  border: 1px solid var(--line);
  background: var(--sunk);
  display: grid;
  gap: 10px;
}

.empty-card h2,
.panel-h {
  margin: 0;
  font-size: 16px;
  font-weight: 750;
}

.empty-card p {
  margin: 0;
  font-size: 13.5px;
  color: var(--ink-2);
}

.empty-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.primary-btn {
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--mari-ink) 35%, transparent);
  background: var(--mari);
  color: var(--on-mari);
  font-size: 13px;
  font-weight: 700;
}

.ghost-btn {
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: var(--sunk);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
}

.bar-list,
.hist-list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bar-row {
  display: grid;
  gap: 5px;
}

.bar-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
}

.track {
  height: 8px;
  border-radius: 99px;
  background: var(--sunk);
  overflow: hidden;
}

.fill {
  height: 100%;
  border-radius: 99px;
  background: var(--mari);
}

.hist-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--sunk);
  border: 1px solid var(--line);
}

.hist-row > div {
  display: grid;
  gap: 2px;
}

.hist-row small {
  font-size: 11.5px;
  color: var(--ink-3);
}

.score-pill {
  padding: 3px 9px;
  border-radius: 99px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  font-size: 12px;
  font-weight: 700;
}

.err-box {
  padding: 12px 14px;
  border-radius: 9px;
  border: 1px solid var(--verm);
  background: var(--verm-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

@media (max-width: 900px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .kpi-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
