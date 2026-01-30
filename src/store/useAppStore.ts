import { create } from "zustand";

export type ThemeMode = "light" | "dark" | "system";

export type ConvertSettings = {
  scaleMode: "ratio" | "custom";
  scale: number;
  customWidth: number | null;
  customHeight: number | null;
  fps: number;
  followSourceFps: boolean;
  loopCount: number;
  colors: number;
  lossy: number;
  antialias: boolean;
  speed: number;
  parallel: number;
};

export type LogLevel = "info" | "warn" | "error";

export type LogEntry = {
  id: string;
  level: LogLevel;
  message: string;
  timestamp: string;
};

export type QueueStatus = "pending" | "processing" | "done" | "error";

export type QueueItem = {
  id: string;
  name: string;
  path: string;
  size: number;
  status: QueueStatus;
  outputPath?: string;
  error?: string;
};

export type HistoryItem = {
  id: string;
  name: string;
  inputPath: string;
  outputPath: string;
  size: number;
  completedAt: string;
};

type AppState = {
  theme: ThemeMode;
  sidebarOpen: boolean;
  activeTab: "import" | "params" | "queue" | "history" | "logs";
  settings: ConvertSettings;
  status: string;
  logs: LogEntry[];
  queue: QueueItem[];
  history: HistoryItem[];
  setTheme: (theme: ThemeMode) => void;
  toggleSidebar: () => void;
  setActiveTab: (tab: AppState["activeTab"]) => void;
  updateSettings: (patch: Partial<ConvertSettings>) => void;
  setStatus: (status: string) => void;
  addLog: (level: LogLevel, message: string) => void;
  clearLogs: () => void;
  addToQueue: (items: QueueItem[]) => void;
  updateQueueItem: (id: string, patch: Partial<QueueItem>) => void;
  removeQueueItem: (id: string) => void;
  clearQueue: () => void;
  addHistory: (item: HistoryItem) => void;
  clearHistory: () => void;
};

const defaultSettings: ConvertSettings = {
  scaleMode: "ratio",
  scale: 1,
  customWidth: null,
  customHeight: null,
  fps: 24,
  followSourceFps: false,
  loopCount: 0,
  colors: 256,
  lossy: 20,
  antialias: true,
  speed: 1,
  parallel: 2
};

function applyTheme(theme: ThemeMode) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const resolved = theme === "system" ? (prefersDark ? "dark" : "light") : theme;
  root.classList.toggle("dark", resolved === "dark");
}

export const useAppStore = create<AppState>((set) => ({
  theme: "system",
  sidebarOpen: true,
  activeTab: "import",
  settings: defaultSettings,
  status: "等待中",
  logs: [],
  queue: [],
  history: [],
  setTheme: (theme) => {
    set({ theme });
    applyTheme(theme);
  },
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setActiveTab: (tab) => set({ activeTab: tab }),
  updateSettings: (patch) =>
    set((state) => ({ settings: { ...state.settings, ...patch } })),
  setStatus: (status) => set({ status }),
  addLog: (level, message) =>
    set((state) => ({
      logs: [
        {
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          level,
          message,
          timestamp: new Date().toLocaleTimeString()
        },
        ...state.logs
      ].slice(0, 200)
    })),
  clearLogs: () => set({ logs: [] }),
  addToQueue: (items) =>
    set((state) => {
      const existing = new Set(state.queue.map((item) => item.path));
      const next = items.filter((item) => !existing.has(item.path));
      return { queue: [...state.queue, ...next] };
    }),
  updateQueueItem: (id, patch) =>
    set((state) => ({
      queue: state.queue.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      )
    })),
  removeQueueItem: (id) =>
    set((state) => ({
      queue: state.queue.filter((item) => item.id !== id)
    })),
  clearQueue: () => set({ queue: [] }),
  addHistory: (item) =>
    set((state) => ({
      history: [item, ...state.history].slice(0, 200)
    })),
  clearHistory: () => set({ history: [] })
}));

export function initializeTheme(theme: ThemeMode) {
  applyTheme(theme);
  const listener = (event: MediaQueryListEvent) => {
    if (theme === "system") {
      document.documentElement.classList.toggle("dark", event.matches);
    }
  };
  const matcher = window.matchMedia?.("(prefers-color-scheme: dark)");
  matcher?.addEventListener?.("change", listener);
  return () => matcher?.removeEventListener?.("change", listener);
}
