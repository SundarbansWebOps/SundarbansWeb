// Shared TypeScript contract definitions for IITM AI Tutor Frontend API Integration Report.

export type TutorMode = 'LEARN' | 'QUICK_REVISION' | 'PYQ' | 'DOUBT';

export type QuestionType = 'MCQ' | 'MSQ' | 'NAT' | 'SUBJECTIVE' | 'UNKNOWN';
export type DocumentType = 'NOTES' | 'PYQ' | 'QUIZ' | 'END_TERM';
export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: ApiErrorDetail;
}

export interface KnowledgeCourse {
  courseCode: string;
  courseName: string;
  _count?: { _all: number };
}

export interface CourseWeekItem {
  id: string;
  title: string;
  weekNumber: number | null;
  pageCount: number | null;
  chunkCount: number | null;
}

export interface TutorVisual {
  type: 'diagram' | 'image' | string;
  format?: 'mermaid' | string;
  title?: string;
  code?: string;
  url?: string;
  filename?: string;
}

export interface TutorSourceRef {
  documentTitle: string;
  courseCode?: string | null;
  weekNumber?: number | null;
  pageStart?: number | null;
  pageEnd?: number | null;
  similarity?: number | null;
}

export interface TutorChatRequest {
  sessionId: string;
  message: string;
  mode: TutorMode;
  courseCode?: string;
  weekNumber?: number;
}

export interface TutorChatResponse {
  sessionId: string;
  answer: string;
  provider?: string;
  visuals?: TutorVisual[] | null;
  sources?: TutorSourceRef[] | null;
}

export interface SessionHistoryMessage {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  provider?: string | null;
  visuals?: TutorVisual[] | null;
  sources?: TutorSourceRef[] | null;
  createdAt: string;
}

export interface SessionHistoryData {
  id: string;
  sessionId: string;
  courseCode?: string | null;
  createdAt: string;
  updatedAt: string;
  messages: SessionHistoryMessage[];
}

export interface StudyDocumentSummary {
  id: string;
  title: string;
  fileName?: string;
  mimeType?: string;
  courseCode?: string | null;
  courseName?: string | null;
  weekNumber?: number | null;
  documentType?: DocumentType | string;
  examType?: string | null;
  examDate?: string | null;
  totalMarks?: number | null;
  durationMinutes?: number | null;
  pageCount?: number | null;
  _count?: { questions?: number };
}

export interface PyqQuestionOption {
  label: string;
  text: string;
}

export interface PyqQuestion {
  id: string;
  questionNumber: number | null;
  sourceQuestionNumber?: string | null;
  questionText: string;
  questionType: QuestionType;
  marks?: number | null;
  options?: PyqQuestionOption[];
  officialAnswer?: string | string[] | null;
  answerSource?: string | null;
  aiSuggestedAnswer?: string | null;
  aiExplanation?: string | null;
  topic?: string | null;
  difficulty?: DifficultyLevel | string | null;
}

export interface PyqTopicStat {
  topic: string;
  questionCount: number;
}

export interface PyqAnalyticsData {
  sessionId: string;
  attempts: number;
  evaluatedAttempts: number;
  accuracy: number | null;
  topics: Array<{
    topic: string;
    attempts: number;
    evaluated: number;
    correct: number;
    accuracy: number | null;
  }>;
  mockTests: Array<{
    id: string;
    sessionId: string;
    courseCode: string;
    title: string;
    totalMarks: number | null;
    durationMinutes: number | null;
    startedAt: string;
    submittedAt: string | null;
    score: number | null;
    status: string;
  }>;
  recentAttempts?: unknown[];
}
