// Reactive workspace state for Sundarbans IITM AI Tutor.
// Persists a consistent UUID sessionId across Chat, Practice, Mock Tests, and Analytics,
// hydrates backend courses/documents via tutorApi.js, and maintains Rough Pad state.
import { computed, reactive, ref, watch } from 'vue';
import { auth } from './auth.js';
import {
  fetchCourseWeeks,
  fetchDocuments,
  fetchKnowledgeCourses,
  fetchTutorSessionHistory,
} from './tutorApi.js';
import { store as siteStore } from './store.js';

export const COMPOSER_MODES = [
  { id: 'LEARN', label: 'Learn' },
  { id: 'QUICK_REVISION', label: 'Quick revision' },
  { id: 'PYQ', label: 'PYQ' },
  { id: 'DOUBT', label: 'Doubt' },
];

export const WELCOME_ACTIONS = [
  {
    id: 'explain',
    mode: 'LEARN',
    tag: 'CONCEPT',
    kind: 'math',
    title: 'Explain a Concept',
    prompt: 'Explain a core concept step by step with intuition, formula, and an IITM BS example: ',
  },
  {
    id: 'pyq',
    mode: 'PYQ',
    tag: 'PYQ',
    kind: 'paper',
    title: 'Solve a PYQ',
    prompt: 'Walk me through solving a Previous Year Question step by step: ',
  },
  {
    id: 'quiz',
    mode: 'QUICK_REVISION',
    tag: 'REVISION',
    kind: 'flashcard',
    title: 'Prepare for a Quiz',
    prompt: 'Create a high-yield quiz revision plan and key formula checklist for: ',
  },
  {
    id: 'practice',
    mode: 'PYQ',
    tag: 'PRACTICE',
    kind: 'bars',
    title: 'Generate a Practice Test',
    prompt: 'Walk through high-frequency IITM BS practice problem patterns for: ',
  },
  {
    id: 'summarize',
    mode: 'QUICK_REVISION',
    tag: 'NOTES',
    kind: 'notes',
    title: 'Summarize Study Material',
    prompt: 'Summarize the key takeaways and exam traps from: ',
  },
  {
    id: 'test',
    mode: 'DOUBT',
    tag: 'CHECK',
    kind: 'gauge',
    title: 'Test My Knowledge',
    prompt: 'Ask me targeted diagnostic questions to check my understanding of: ',
  },
];

const DEFAULT_PREFS = {
  renderMath: true,
  showRoughPadByDefault: true,
};

const DEFAULT_STICKIES = [
  { id: 'st-1', text: 'Re-check boundary conditions (`n=0`, `<=`) on MSQ/NAT problems.' },
  {
    id: 'st-2',
    text: 'Verify normal forms: BCNF requires every LHS determinant to be a superkey.',
  },
];

function createUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function storageKeyFor(memberId) {
  return memberId ? `sundarbans_iitm_tutor_v2:${memberId}` : 'sundarbans_iitm_tutor_v2:anon';
}

function readPersisted(memberId) {
  try {
    const raw = localStorage.getItem(storageKeyFor(memberId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writePersisted(memberId, payload) {
  try {
    localStorage.setItem(storageKeyFor(memberId), JSON.stringify(payload));
  } catch {
    /* Storage unavailable */
  }
}

export const tutorState = reactive({
  activeSection: 'chat', // 'chat' | 'courses' | 'practice' | 'mock-tests' | 'analytics' | 'admin'
  sessionId: createUuid(),
  sessionThreads: [], // list of known { id, title, courseCode, updatedAt }
  activeMessages: [],
  historyLoading: false,
  historyError: '',

  selectedCourseCode: '',
  selectedWeek: null,
  selectedMode: 'LEARN',
  composerDraft: '',
  isGenerating: false,

  // Backend Knowledge / Document catalog state
  courses: [],
  coursesLoading: false,
  coursesError: '',
  weeksByCourse: {},
  documents: [],
  documentsLoading: false,
  documentsError: '',

  // Right Floating Rough Pad / Formula Pinboard state
  roughPadOpen: false,
  pinnedNotes: [],
  scratchpadText: '',
  stickyNotes: [...DEFAULT_STICKIES],

  // Shared Mock Test active state so Analytics / Practice can coordinate cleanly
  activeMockId: null,

  prefs: { ...DEFAULT_PREFS },
});

let activeAbort = null;

function hydrateForMember(memberId) {
  const saved = readPersisted(memberId);
  tutorState.sessionId = saved?.sessionId || createUuid();
  tutorState.sessionThreads = Array.isArray(saved?.sessionThreads) ? saved.sessionThreads : [];
  tutorState.selectedCourseCode = saved?.selectedCourseCode || '';
  tutorState.selectedWeek = saved?.selectedWeek ?? null;
  tutorState.selectedMode = saved?.selectedMode || 'LEARN';
  tutorState.pinnedNotes = Array.isArray(saved?.pinnedNotes) ? saved.pinnedNotes : [];
  tutorState.scratchpadText = typeof saved?.scratchpadText === 'string' ? saved.scratchpadText : '';
  tutorState.stickyNotes =
    Array.isArray(saved?.stickyNotes) && saved.stickyNotes.length
      ? saved.stickyNotes
      : [...DEFAULT_STICKIES];
  tutorState.activeMockId = saved?.activeMockId || null;
  tutorState.prefs = { ...DEFAULT_PREFS, ...(saved?.prefs || {}) };
  tutorState.activeMessages = [];
}

let currentMemberId = auth.profile?.id ?? auth.session?.user?.id ?? null;
hydrateForMember(currentMemberId);

watch(
  () => auth.profile?.id ?? auth.session?.user?.id ?? null,
  (nextId) => {
    if (nextId === currentMemberId) return;
    currentMemberId = nextId;
    hydrateForMember(nextId);
  }
);

function persist() {
  writePersisted(currentMemberId, {
    sessionId: tutorState.sessionId,
    sessionThreads: tutorState.sessionThreads.slice(0, 30),
    selectedCourseCode: tutorState.selectedCourseCode,
    selectedWeek: tutorState.selectedWeek,
    selectedMode: tutorState.selectedMode,
    pinnedNotes: tutorState.pinnedNotes.slice(0, 30),
    scratchpadText: tutorState.scratchpadText,
    stickyNotes: tutorState.stickyNotes.slice(0, 12),
    activeMockId: tutorState.activeMockId,
    prefs: tutorState.prefs,
  });
}

watch(
  () => [
    tutorState.sessionId,
    tutorState.sessionThreads,
    tutorState.selectedCourseCode,
    tutorState.selectedWeek,
    tutorState.selectedMode,
    tutorState.pinnedNotes,
    tutorState.scratchpadText,
    tutorState.stickyNotes,
    tutorState.activeMockId,
    tutorState.prefs,
  ],
  persist,
  { deep: true }
);

export const activeCourse = computed(
  () => tutorState.courses.find((c) => c.courseCode === tutorState.selectedCourseCode) || null
);

export const activeCourseWeeks = computed(() =>
  tutorState.selectedCourseCode ? tutorState.weeksByCourse[tutorState.selectedCourseCode] || [] : []
);

export const availableCourseDocsCount = computed(() => {
  const fromCourses = tutorState.courses.reduce((s, c) => s + (c._count?._all || 0), 0);
  return Math.max(tutorState.documents.length, fromCourses);
});

export async function loadCatalog({ force = false } = {}) {
  if (tutorState.courses.length && tutorState.documents.length && !force) return;
  tutorState.coursesLoading = true;
  tutorState.documentsLoading = true;
  tutorState.coursesError = '';
  tutorState.documentsError = '';

  const [cRes, dRes] = await Promise.allSettled([fetchKnowledgeCourses(), fetchDocuments()]);
  if (cRes.status === 'fulfilled') {
    tutorState.courses = Array.isArray(cRes.value) ? cRes.value : [];
  } else {
    tutorState.coursesError = cRes.reason?.message || 'Unable to load courses from backend.';
  }

  if (dRes.status === 'fulfilled') {
    tutorState.documents = Array.isArray(dRes.value) ? dRes.value : [];
  } else {
    tutorState.documentsError = dRes.reason?.message || 'Unable to load study documents.';
  }

  tutorState.coursesLoading = false;
  tutorState.documentsLoading = false;
}

export async function loadCourseWeeks(courseCode) {
  if (!courseCode) return [];
  if (Array.isArray(tutorState.weeksByCourse[courseCode])) {
    return tutorState.weeksByCourse[courseCode];
  }
  try {
    const list = await fetchCourseWeeks(courseCode);
    tutorState.weeksByCourse[courseCode] = Array.isArray(list) ? list : [];
    return tutorState.weeksByCourse[courseCode];
  } catch {
    tutorState.weeksByCourse[courseCode] = [];
    return [];
  }
}

export async function loadSessionHistory(sid = tutorState.sessionId) {
  if (!sid) return;
  tutorState.historyLoading = true;
  tutorState.historyError = '';
  try {
    const data = await fetchTutorSessionHistory(sid);
    if (!data || !Array.isArray(data.messages)) {
      tutorState.activeMessages = [];
    } else {
      tutorState.activeMessages = data.messages.map((m) => ({
        id: m.id,
        role: m.role === 'USER' ? 'user' : 'assistant',
        content: m.content,
        provider: m.provider || null,
        visuals: Array.isArray(m.visuals) ? m.visuals : [],
        sources: Array.isArray(m.sources) ? m.sources : [],
        courseCode: data.courseCode || null,
        status: 'done',
        createdAt: m.createdAt,
      }));
      recordThreadSummary(
        sid,
        data.messages[0]?.content || 'Session conversation',
        data.courseCode
      );
    }
  } catch (err) {
    tutorState.historyError = err?.message || 'Could not load conversation history.';
  } finally {
    tutorState.historyLoading = false;
  }
}

export function recordThreadSummary(sessionId, titleText, courseCode = null) {
  const clean = String(titleText || '').trim();
  const title = clean.length > 48 ? `${clean.slice(0, 48)}…` : clean || 'Tutor conversation';
  const existingIdx = tutorState.sessionThreads.findIndex((t) => t.id === sessionId);
  const item = {
    id: sessionId,
    title,
    courseCode,
    updatedAt: new Date().toISOString(),
  };
  if (existingIdx !== -1) {
    tutorState.sessionThreads[existingIdx] = {
      ...tutorState.sessionThreads[existingIdx],
      updatedAt: item.updatedAt,
      ...(courseCode ? { courseCode } : {}),
    };
  } else {
    tutorState.sessionThreads.unshift(item);
  }
}

export function setSection(section) {
  tutorState.activeSection = section;
}

export async function selectCourse(code, { openInChat = false } = {}) {
  tutorState.selectedCourseCode = code || '';
  tutorState.selectedWeek = null;
  if (code) {
    await loadCourseWeeks(code);
  }
  if (openInChat) {
    tutorState.activeSection = 'chat';
  }
}

export function startNewChat({ newSession = false } = {}) {
  abortActiveGeneration();
  if (newSession) {
    tutorState.sessionId = createUuid();
  }
  tutorState.activeMessages = [];
  tutorState.historyError = '';
  tutorState.activeSection = 'chat';
}

export async function switchSession(id) {
  if (!id) return;
  abortActiveGeneration();
  tutorState.sessionId = id;
  tutorState.activeSection = 'chat';
  await loadSessionHistory(id);
}

export function removeSessionThread(id) {
  const idx = tutorState.sessionThreads.findIndex((t) => t.id === id);
  if (idx !== -1) tutorState.sessionThreads.splice(idx, 1);
  if (tutorState.sessionId === id) {
    startNewChat({ newSession: true });
  }
}

export function pinFormulaOrNote({ title, content, courseCode }) {
  tutorState.pinnedNotes.unshift({
    id: createUuid(),
    title: String(title || 'Pinned insight').trim(),
    content: String(content || '').trim(),
    courseCode: courseCode || tutorState.selectedCourseCode || '',
    createdAt: new Date().toISOString(),
  });
  tutorState.roughPadOpen = true;
}

export function unpinNote(id) {
  const idx = tutorState.pinnedNotes.findIndex((p) => p.id === id);
  if (idx !== -1) tutorState.pinnedNotes.splice(idx, 1);
}

export function addStickyNote(text) {
  const clean = String(text || '').trim();
  if (!clean) return;
  tutorState.stickyNotes.unshift({ id: createUuid(), text: clean });
}

export function deleteStickyNote(id) {
  const idx = tutorState.stickyNotes.findIndex((s) => s.id === id);
  if (idx !== -1) tutorState.stickyNotes.splice(idx, 1);
}

export function abortActiveGeneration() {
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  tutorState.isGenerating = false;
}

export function setActiveAbort(controller) {
  activeAbort = controller;
}

export function pinnedCount() {
  return (siteStore.mine || []).length;
}

export const selectedCourseDetailCode = ref('BSCCS2003');
