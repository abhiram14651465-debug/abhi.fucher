export type Language = "hi" | "en";

export type UserRole = "admin" | "viewer";

export type TabId =
  | "assistant"
  | "tasks"
  | "research"
  | "creative"
  | "projects"
  | "knowledge"
  | "memory"
  | "admin";

export type TaskStatus = "pending" | "completed" | "failed" | "archived";

export type TaskPriority = "normal" | "high" | "urgent";

export type ProjectStatus = "active" | "on_hold" | "completed" | "archived";

export type KnowledgeCategory = "sop" | "note" | "playbook" | "policy";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  model?: string;
  latencyMs?: number;
  error?: boolean;
}

export interface BusinessTask {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string | null;
  dueDate: string; // YYYY-MM-DD or ""
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  failureReason?: string;
}

export type ResearchMode =
  | "deep_analysis"
  | "pros_cons"
  | "fact_check"
  | "simple_summary";

export interface ResearchSource {
  title: string;
  uri: string;
  provider?: "wikipedia" | "openalex" | "web";
  snippet?: string;
}

export interface ResearchEntry {
  id: string;
  query: string;
  mode?: ResearchMode;
  answer: string;
  sources: ResearchSource[];
  searchQueries: string[];
  createdAt: string;
  latencyMs?: number;
  archived: boolean;
}

export interface BusinessProject {
  id: string;
  name: string;
  clientOrUnit: string;
  description: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeItem {
  id: string;
  title: string;
  category: KnowledgeCategory;
  projectId: string | null;
  content: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryCandidate {
  id: string;
  fact: string;
  category: string;
  source: "manual" | "assistant_extract";
  createdAt: string;
}

export interface ApprovedMemoryFact {
  id: string;
  fact: string;
  category: string;
  activeInPrompt: boolean;
  archived: boolean;
  approvedAt: string;
  updatedAt: string;
}

export interface SystemLogEntry {
  id: string;
  timestamp: string;
  level: "info" | "warning" | "error";
  source:
    | "assistant"
    | "research"
    | "creative"
    | "memory"
    | "speech"
    | "storage"
    | "health";
  message: string;
  code?: string;
  latencyMs?: number;
}

export type StoryPreset = "kids_moral" | "short_video" | "bedtime";

export interface StoryScene {
  sceneNumber: number;
  title: string;
  narration: string;
  imagePrompt: string;
}

export interface GeneratedStory {
  id: string;
  topic: string;
  preset: StoryPreset;
  language: Language;
  title: string;
  moral: string;
  scenes: StoryScene[];
  createdAt: string;
  latencyMs?: number;
}

export interface StudioMediaItem {
  id: string;
  label: string;
  dataUrl: string;
  caption: string;
  sourceType: "generated" | "uploaded" | "edited" | "card";
  createdAt: string;
}
