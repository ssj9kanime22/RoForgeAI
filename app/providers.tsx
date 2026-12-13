'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Project, ProviderConfig, Task, UserSettings } from '@/lib/types';
import { api } from '@/lib/client';

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export type ProjectSummary = Project & { fileCount: number };

export interface PurposeStatus {
  status: string;
  ready: boolean;
  reason: string;
}

export interface Capabilities {
  text: boolean;
  vision: boolean;
  image: boolean;
  status?: Record<'text' | 'vision' | 'image', PurposeStatus>;
}

interface Toast {
  id: number;
  message: string;
  kind: 'info' | 'success' | 'error';
}

interface AppState {
  user: SafeUser | null;
  loading: boolean;
  projects: ProjectSummary[];
  activeProject: ProjectSummary | null;
  setActiveProjectId: (id: string | null) => void;
  refreshProjects: () => Promise<ProjectSummary[]>;
  settings: UserSettings | null;
  providers: ProviderConfig[];
  capabilities: Capabilities;
  bridgeConfigured: boolean;
  githubConnected: boolean;
  refreshSettings: () => Promise<void>;
  refreshProviders: () => Promise<void>;
  refreshUser: () => Promise<SafeUser | null>;
  tasks: Task[];
  refreshTasks: () => Promise<void>;
  toasts: Toast[];
  toast: (message: string, kind?: Toast['kind']) => void;
  aiOpen: boolean;
  setAiOpen: (open: boolean) => void;
  aiWidth: number;
  setAiWidth: (width: number) => void;
  logout: () => Promise<void>;
}

const Context = createContext<AppState | null>(null);

const ACTIVE_KEY = 'roforge.activeProjectId';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activeProjectId, setActiveProjectIdState] = useState<string | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [capabilities, setCapabilities] = useState<Capabilities>({ text: false, vision: false, image: false });
  const [bridgeConfigured, setBridgeConfigured] = useState(false);
  const [githubConnected, setGithubConnected] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [aiOpen, setAiOpen] = useState(true);
  const [aiWidth, setAiWidth] = useState(400);
  const toastId = useRef(0);

  const toast = useCallback((message: string, kind: Toast['kind'] = 'info') => {
    const id = ++toastId.current;
    setToasts((current) => [...current, { id, message, kind }]);
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 5200);
  }, []);

  const refreshProjects = useCallback(async () => {
    const data = await api<{ projects: ProjectSummary[] }>('/api/projects');
    setProjects(data.projects);
    return data.projects;
  }, []);

  const refreshSettings = useCallback(async () => {
    const data = await api<{
      settings: UserSettings;
      capabilities: Capabilities;
      bridge: boolean;
      github: boolean;
    }>('/api/settings');
    setSettings(data.settings);
    setCapabilities(data.capabilities);
    setBridgeConfigured(data.bridge);
    setGithubConnected(data.github);
  }, []);

  const refreshTasks = useCallback(async () => {
    const data = await api<{ tasks: Task[] }>('/api/tasks');
    setTasks(data.tasks);
  }, []);

  const refreshProviders = useCallback(async () => {
    const data = await api<{ providers: ProviderConfig[] }>('/api/providers');
    setProviders(data.providers);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await api<{ user: SafeUser | null }>('/api/auth/me');
        if (cancelled) return;
        setUser(me.user);
        if (me.user) {
          await Promise.all([refreshProjects(), refreshSettings(), refreshTasks(), refreshProviders()]);
        }
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshProjects, refreshSettings, refreshTasks, refreshProviders]);

  // Re-read the session after sign in / sign up so the shell picks up the new user
  // without a full page reload.
  const refreshUser = useCallback(async () => {
    const me = await api<{ user: SafeUser | null }>('/api/auth/me');
    setUser(me.user);
    if (me.user) {
      await Promise.all([refreshProjects(), refreshSettings(), refreshTasks(), refreshProviders()]);
    }
    return me.user;
  }, [refreshProjects, refreshSettings, refreshTasks, refreshProviders]);

  useEffect(() => {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(ACTIVE_KEY) : null;
    if (stored) setActiveProjectIdState(stored);
  }, []);

  useEffect(() => {
    if (!activeProjectId && projects.length > 0) {
      setActiveProjectIdState(projects[0].id);
      window.localStorage.setItem(ACTIVE_KEY, projects[0].id);
    }
  }, [activeProjectId, projects]);

  const setActiveProjectId = useCallback((id: string | null) => {
    setActiveProjectIdState(id);
    if (typeof window !== 'undefined') {
      if (id) window.localStorage.setItem(ACTIVE_KEY, id);
      else window.localStorage.removeItem(ACTIVE_KEY);
    }
  }, []);

  // Poll tasks while anything is queued or running, and keep tasks in sync.
  useEffect(() => {
    if (!user) return;
    const anyActive = tasks.some((task) => task.status === 'queued' || task.status === 'running');
    if (!anyActive) return;
    const timer = setInterval(() => {
      void refreshTasks().catch(() => undefined);
      void refreshProjects().catch(() => undefined);
    }, 2500);
    return () => clearInterval(timer);
  }, [tasks, user, refreshTasks, refreshProjects]);

  const logout = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
    setProjects([]);
    setTasks([]);
    window.localStorage.removeItem(ACTIVE_KEY);
  }, []);

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );

  const value = useMemo<AppState>(
    () => ({
      user,
      loading,
      projects,
      activeProject,
      setActiveProjectId,
      refreshProjects,
      settings,
      providers,
      capabilities,
      bridgeConfigured,
      githubConnected,
      refreshSettings,
      refreshProviders,
      refreshUser,
      tasks,
      refreshTasks,
      toasts,
      toast,
      aiOpen,
      setAiOpen,
      aiWidth,
      setAiWidth,
      logout,
    }),
    [
      user,
      loading,
      projects,
      activeProject,
      setActiveProjectId,
      refreshProjects,
      settings,
      providers,
      capabilities,
      bridgeConfigured,
      githubConnected,
      refreshSettings,
      refreshProviders,
      refreshUser,
      tasks,
      refreshTasks,
      toasts,
      toast,
      aiOpen,
      aiWidth,
      logout,
    ],
  );

  return (
    <Context.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2">
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto rounded-xl border px-3 py-2 text-xs shadow-2xl backdrop-blur ${
              item.kind === 'error'
                ? 'border-red-400/40 bg-red-950/80 text-red-100'
                : item.kind === 'success'
                  ? 'border-emerald-400/40 bg-emerald-950/80 text-emerald-100'
                  : 'border-sky-400/40 bg-slate-950/85 text-sky-100'
            }`}
          >
            {item.message}
          </div>
        ))}
      </div>
    </Context.Provider>
  );
}

export function useApp(): AppState {
  const value = useContext(Context);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
