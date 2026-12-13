export type ID = string;

export interface User {
  id: ID;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

export interface Session {
  id: ID;
  userId: ID;
  createdAt: string;
  expiresAt: string;
}

export type FileKind = 'folder' | 'script' | 'json' | 'asset' | 'ui' | 'model' | 'animation';
export type ScriptType = 'ServerScript' | 'LocalScript' | 'ModuleScript';

export interface ProjectFile {
  id: ID;
  projectId: ID;
  path: string;
  kind: FileKind;
  scriptType?: ScriptType;
  content: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface FileVersion {
  id: ID;
  fileId: ID;
  projectId: ID;
  content: string;
  label: string;
  createdAt: string;
}

export interface Project {
  id: ID;
  userId: ID;
  name: string;
  description: string;
  genre: string;
  color: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export type ChatMode = 'plan' | 'build';

export interface Chat {
  id: ID;
  userId: ID;
  projectId: ID;
  title: string;
  mode: ChatMode;
  createdAt: string;
  updatedAt: string;
}

export interface ChatImage {
  name: string;
  mime: string;
  data: string; // base64, no data-url prefix
  dataUrl?: string; // optional preview data-url kept in the browser only
}

export interface ChatMessage {
  id: ID;
  chatId: ID;
  role: 'user' | 'assistant' | 'system';
  content: string;
  images?: ChatImage[];
  taskId?: ID;
  createdAt: string;
}

export type TaskStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted';

export interface TaskLog {
  at: string;
  message: string;
  level: 'info' | 'warn' | 'error' | 'tool';
}

export interface Task {
  id: ID;
  userId: ID;
  projectId: ID;
  chatId?: ID;
  type: 'agent' | 'export' | 'github-push';
  title: string;
  status: TaskStatus;
  progress: number;
  logs: TaskLog[];
  result?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
  payload: {
    prompt?: string;
    mode?: ChatMode;
    images?: ChatImage[];
    messageId?: ID;
    filesChanged?: string[];
    skillsUsed?: string[];
  };
}

export interface Skill {
  id: ID;
  userId: ID | null;
  slug: string;
  name: string;
  category: string;
  description: string;
  content: string;
  keywords?: string[];
  enabled: boolean;
  builtIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MemoryKind = 'architecture' | 'decision' | 'bug' | 'task' | 'preference' | 'reference' | 'note';

export interface MemoryEntry {
  id: ID;
  projectId: ID;
  kind: MemoryKind;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface Asset {
  id: ID;
  userId: ID;
  projectId: ID | null;
  name: string;
  category: string;
  mime: string;
  size: number;
  fileName: string;
  storageName?: string;
  favorite: boolean;
  tags?: string[];
  createdAt: string;
  meta: Record<string, string | number>;
}

export type ProviderKind = 'openai' | 'anthropic' | 'ollama';

export interface ProviderConfig {
  id: ID;
  userId: ID;
  providerId: string;
  label: string;
  kind: ProviderKind;
  baseUrl: string;
  model: string;
  visionModel: string;
  imageModel: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  /** Present only on the server-side resolved copy. */
  apiKey?: string;
  /** Returned to the browser instead of the key. */
  hasKey?: boolean;
}

export interface UserSettings {
  userId: ID;
  theme: 'navy' | 'midnight' | 'steel';
  activeProviderId: string | null;
  visionProviderId: string | null;
  imageProviderId: string | null;
  autoApproveStudio: boolean;
  bridgeUrl: string;
  githubRepo: string;
  githubBranch: string;
  githubFolder: string;
  githubUser: string;
  aiPanelWidth: number;
  aiPanelOpen: boolean;
  reducedMotion: boolean;
  offlineMode: boolean;
  maxImages: number;
  maxFileSizeMb: number;
  updatedAt: string;
  hasBridgeToken?: boolean;
  hasGithubToken?: boolean;
}

export interface Secret {
  id: ID;
  userId: ID;
  kind: 'provider' | 'bridge' | 'github';
  ref: string;
  cipher: string;
  updatedAt: string;
}

export interface NormalizedMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  images?: ChatImage[];
  toolCalls?: { id: string; name: string; args: Record<string, unknown> }[];
  toolCallId?: string;
  toolName?: string;
}

export interface ToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}
