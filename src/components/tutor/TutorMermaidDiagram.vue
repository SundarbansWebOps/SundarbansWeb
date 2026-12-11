<template>
  <figure class="vis-card">
    <header class="vis-head">
      <div class="vis-title-wrap">
        <span class="vis-tag mono">{{
          visual.type === 'image' ? 'IMAGE' : 'MERMAID DIAGRAM'
        }}</span>
        <strong class="vis-title">{{ visual.title || 'Generated Visual' }}</strong>
      </div>

      <div v-if="isMermaid" class="vis-acts">
        <button type="button" class="vis-btn" :class="{ on: !showRaw }" @click="showRaw = false">
          Diagram
        </button>
        <button type="button" class="vis-btn" :class="{ on: showRaw }" @click="showRaw = true">
          Code
        </button>
        <button type="button" class="vis-btn" @click="copyCode">
          {{ copied ? 'Copied' : 'Copy' }}
        </button>
      </div>
    </header>

    <!-- Image visual -->
    <div v-if="isImage" class="vis-img-wrap">
      <img
        v-if="!imgFailed && resolvedUrl"
        :src="resolvedUrl"
        :alt="visual.title || 'AI Tutor diagram visual'"
        class="vis-img"
        loading="lazy"
        @error="imgFailed = true"
      />
      <div v-else class="vis-fallback">
        <span>Visual image could not be loaded ({{ resolvedUrl || 'no URL' }}).</span>
      </div>
    </div>

    <!-- CSP-safe Mermaid SVG flowchart renderer -->
    <div v-else-if="isMermaid && !showRaw && parsedGraph.nodes.length" class="vis-svg-wrap">
      <svg
        :viewBox="`0 0 ${parsedGraph.width} ${parsedGraph.height}`"
        class="vis-svg"
        role="img"
        :aria-label="visual.title || 'Mermaid flowchart diagram'"
      >
        <defs>
          <marker
            id="tm-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" class="svg-arrow" />
          </marker>
        </defs>

        <!-- Edges -->
        <g v-for="(edge, idx) in parsedGraph.edges" :key="`e-${idx}`">
          <path :d="edge.d" class="svg-edge" marker-end="url(#tm-arrow)" />
          <g v-if="edge.label" :transform="`translate(${edge.lx}, ${edge.ly})`">
            <rect
              :x="-(edge.lw / 2)"
              y="-9"
              :width="edge.lw"
              height="18"
              rx="5"
              class="svg-lbl-bg"
            />
            <text y="3" text-anchor="middle" class="svg-edge-lbl">{{ edge.label }}</text>
          </g>
        </g>

        <!-- Nodes -->
        <g
          v-for="node in parsedGraph.nodes"
          :key="node.id"
          :transform="`translate(${node.x}, ${node.y})`"
        >
          <polygon
            v-if="node.shape === 'diamond'"
            :points="`0,${-node.h / 2 - 4} ${node.w / 2 + 8},0 0,${node.h / 2 + 4} ${-node.w / 2 - 8},0`"
            class="svg-node is-decision"
          />
          <rect
            v-else
            :x="-node.w / 2"
            :y="-node.h / 2"
            :width="node.w"
            :height="node.h"
            :rx="node.shape === 'pill' ? node.h / 2 : 9"
            class="svg-node"
          />
          <text y="4" text-anchor="middle" class="svg-node-txt">{{ node.shortLabel }}</text>
        </g>
      </svg>
    </div>

    <!-- Raw Mermaid fallback / source tab -->
    <pre
      v-else
      class="vis-code mono"
    ><code>{{ visual.code || JSON.stringify(visual, null, 2) }}</code></pre>
  </figure>
</template>

<script setup>
import { computed, ref } from 'vue';
import { resolveVisualUrl } from '../../lib/tutorApi.js';

const props = defineProps({
  visual: { type: Object, required: true },
});

const showRaw = ref(false);
const copied = ref(false);
const imgFailed = ref(false);

const isMermaid = computed(
  () =>
    props.visual?.format === 'mermaid' || (props.visual?.type === 'diagram' && props.visual?.code)
);
const isImage = computed(
  () =>
    !isMermaid.value &&
    (props.visual?.type === 'image' || props.visual?.url || props.visual?.filename)
);
const resolvedUrl = computed(() => resolveVisualUrl(props.visual));

function parseNodeToken(raw) {
  const token = raw.trim();
  const m =
    token.match(/^([A-Za-z0-9_-]+)\s*\{\s*"?(.+?)"?\s*\}$/) ||
    token.match(/^([A-Za-z0-9_-]+)\s*\[\s*"?(.+?)"?\s*\]$/) ||
    token.match(/^([A-Za-z0-9_-]+)\s*\(\s*"?(.+?)"?\s*\)$/) ||
    token.match(/^([A-Za-z0-9_-]+)$/);
  if (!m) return null;
  const id = m[1];
  const label = (m[2] || id)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/^["']|["']$/g, '')
    .trim();
  const shape = token.includes('{') ? 'diamond' : token.includes('(') ? 'pill' : 'rect';
  return { id, label, shape };
}

function parseMermaidFlowchart(code) {
  const raw = String(code || '').trim();
  if (!raw) return { nodes: [], edges: [], width: 520, height: 220 };

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));
  const dirMatch = lines[0]?.match(/^(?:flowchart|graph)\s+(TD|TB|LR)/i);
  const horizontal = dirMatch?.[1]?.toUpperCase() === 'LR';

  const nodeMap = new Map();
  const rawEdges = [];

  const ensureNode = (token) => {
    const parsed = parseNodeToken(token);
    if (!parsed) return null;
    const prev = nodeMap.get(parsed.id);
    if (!prev || (prev.label === prev.id && parsed.label !== parsed.id)) {
      nodeMap.set(parsed.id, {
        ...parsed,
        shortLabel: parsed.label.length > 34 ? `${parsed.label.slice(0, 33)}…` : parsed.label,
      });
    }
    return parsed.id;
  };

  for (const line of lines.slice(dirMatch ? 1 : 0)) {
    if (/^(style|classDef|class|linkStyle|subgraph|end)\b/i.test(line)) continue;
    // Match A -- Label --> B OR A -->|Label| B OR A --> B
    const edgeMatch =
      line.match(/^(.+?)\s*--\s*([^->]+?)\s*-->\s*(.+)$/) ||
      line.match(/^(.+?)\s*-->\|([^|]+)\|\s*(.+)$/) ||
      line.match(/^(.+?)\s*[-=.]+>\s*(.+)$/);

    if (edgeMatch) {
      const fromTok = edgeMatch[1];
      const lbl = edgeMatch.length === 4 ? edgeMatch[2].trim() : '';
      const toTok = edgeMatch[edgeMatch.length - 1];
      const from = ensureNode(fromTok);
      const to = ensureNode(toTok);
      if (from && to) rawEdges.push({ from, to, label: lbl });
    } else if (/^([A-Za-z0-9_-]+)\s*[[{(]/.test(line)) {
      ensureNode(line);
    }
  }

  const ids = [...nodeMap.keys()];
  if (!ids.length) return { nodes: [], edges: [], width: 520, height: 200 };

  // Topological layer assignment (BFS from in-degree 0 or first node)
  const level = new Map(ids.map((id) => [id, 0]));
  for (let pass = 0; pass < ids.length; pass++) {
    for (const e of rawEdges) {
      const nextLv = (level.get(e.from) ?? 0) + 1;
      if (nextLv > (level.get(e.to) ?? 0) && nextLv < ids.length + 2) {
        level.set(e.to, nextLv);
      }
    }
  }

  const buckets = new Map();
  for (const id of ids) {
    const lv = level.get(id) ?? 0;
    if (!buckets.has(lv)) buckets.set(lv, []);
    buckets.get(lv).push(nodeMap.get(id));
  }

  const sortedLevels = [...buckets.keys()].sort((a, b) => a - b);
  const maxPerRow = Math.max(1, ...sortedLevels.map((lv) => buckets.get(lv).length));
  const boxW = 196;
  const boxH = 38;
  const gapX = 34;
  const gapY = 44;

  const width = horizontal
    ? Math.max(480, sortedLevels.length * (boxW + gapX) + 40)
    : Math.max(480, maxPerRow * (boxW + gapX) + 40);
  const height = horizontal
    ? Math.max(220, maxPerRow * (boxH + gapY) + 40)
    : Math.max(220, sortedLevels.length * (boxH + gapY) + 30);

  const positioned = [];
  const posById = new Map();
  sortedLevels.forEach((lv, rowIdx) => {
    const row = buckets.get(lv);
    row.forEach((n, colIdx) => {
      const span = row.length;
      const x = horizontal
        ? 30 + boxW / 2 + rowIdx * (boxW + gapX)
        : width / 2 + (colIdx - (span - 1) / 2) * (boxW + gapX);
      const y = horizontal
        ? height / 2 + (colIdx - (span - 1) / 2) * (boxH + gapY)
        : 32 + boxH / 2 + rowIdx * (boxH + gapY);
      const placed = { ...n, x, y, w: boxW, h: boxH };
      positioned.push(placed);
      posById.set(n.id, placed);
    });
  });

  const edges = rawEdges
    .map((e) => {
      const a = posById.get(e.from);
      const b = posById.get(e.to);
      if (!a || !b) return null;
      const startX = horizontal ? a.x + a.w / 2 : a.x;
      const startY = horizontal ? a.y : a.y + a.h / 2;
      const endX = horizontal ? b.x - b.w / 2 - 4 : b.x;
      const endY = horizontal ? b.y : b.y - b.h / 2 - 4;
      const midX = (startX + endX) / 2;
      const midY = (startY + endY) / 2;
      const d = horizontal
        ? `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`
        : `M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`;
      return {
        d,
        label: e.label,
        lx: midX,
        ly: midY,
        lw: Math.max(36, e.label.length * 7.5 + 14),
      };
    })
    .filter(Boolean);

  return { nodes: positioned, edges, width, height };
}

const parsedGraph = computed(() =>
  isMermaid.value
    ? parseMermaidFlowchart(props.visual?.code)
    : { nodes: [], edges: [], width: 0, height: 0 }
);

async function copyCode() {
  if (!props.visual?.code) return;
  try {
    await navigator.clipboard.writeText(props.visual.code);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    /* Clipboard unavailable */
  }
}
</script>

<style scoped>
.vis-card {
  margin: 8px 0 0;
  border-radius: 12px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  overflow: hidden;
  display: grid;
}

.vis-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  background: var(--sunk);
}

.vis-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.vis-tag {
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--mari-soft);
  color: var(--mari-ink);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.vis-title {
  font-size: 12.5px;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.vis-acts {
  display: flex;
  gap: 4px;
}

.vis-btn {
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink-2);
  font-size: 11px;
  font-weight: 650;
}

.vis-btn.on,
.vis-btn:hover {
  border-color: var(--mari-ink);
  background: var(--mari-soft);
  color: var(--ink);
}

.vis-svg-wrap {
  padding: 12px;
  overflow-x: auto;
  background: var(--paper);
}

.vis-svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 440px;
}

.svg-edge {
  fill: none;
  stroke: var(--ink-3);
  stroke-width: 1.5;
}

.svg-arrow {
  fill: var(--ink-3);
}

.svg-node {
  fill: var(--card);
  stroke: var(--mari-ink);
  stroke-width: 1.4;
}

.svg-node.is-decision {
  fill: var(--mari-soft);
}

.svg-node-txt {
  fill: var(--ink);
  font-size: 11px;
  font-weight: 600;
}

.svg-lbl-bg {
  fill: var(--sunk);
  stroke: var(--line);
  stroke-width: 1;
}

.svg-edge-lbl {
  fill: var(--mari-ink);
  font-size: 10px;
  font-weight: 700;
}

.vis-img-wrap {
  padding: 10px;
  background: var(--paper);
}

.vis-img {
  display: block;
  max-width: 100%;
  border-radius: 8px;
}

.vis-fallback {
  padding: 14px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.vis-code {
  margin: 0;
  padding: 12px;
  overflow-x: auto;
  font-size: 12px;
  line-height: 1.5;
  color: var(--ink);
  background: var(--paper);
}

@media (max-width: 640px) {
  /* Shrunk to a phone's width the labels are unreadable; the diagram scrolls sideways instead. */
  .vis-svg {
    width: 640px;
    max-height: none;
  }

  .vis-head,
  .vis-title-wrap {
    flex-wrap: wrap;
  }

  .vis-btn {
    min-height: 36px;
  }
}
</style>
