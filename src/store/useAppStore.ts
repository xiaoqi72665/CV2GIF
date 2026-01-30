import { create } from "zustand";

export type ThemeMode = "light" | "dark" | "system";

export type ConvertSettings = {
  scaleMode: "ratio" | "custom";
  scale: number;
  customWidth: number | null;
  customHeight: number | null;
  fps: number;
  loopCount: number;
  colors: number;
  lossy: number;
  antialias: boolean;
  speed: number;
};

export type LogLevel = "info" | "warn" | "error";

export type LogEntry = {
  id: string;
  level: LogLevel;
  message: string;
  timestamp: string;
};

type AppState = {
  theme: ThemeMode;
  sidebarOpen: boolean;
  activeTab: "convert" | "queue" | "history";
  settings: ConvertSettings;
  status: string;
  logs: LogEntry[];
  setTheme: (theme: ThemeMode) => void;
  toggleSidebar: () => void;
  setActiveTab: (tab: AppState["activeTab"]) => void;
  updateSettings: (patch: Partial<ConvertSettings>) => void;
  setStatus: (status: string) => void;
  addLog: (level: LogLevel, message: string) => void;
  clearLogs: () => void;
};

const defaultSettings: ConvertSettings = {
  scaleMode: "ratio",
  scale: 1,
  customWidth: null,
  customHeight: null,
  fps: 24,
  loopCount: 0,
  colors: 256,
  lossy: 20,
  antialias: true,
  speed: 1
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
  activeTab: "convert",
  settings: defaultSettings,
  status: "等待中",
  logs: [],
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
  clearLogs: () => set({ logs: [] })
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
