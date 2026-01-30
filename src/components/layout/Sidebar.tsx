import {
  FileText,
  Github,
  History,
  PanelLeft,
  SlidersHorizontal,
  Sparkles,
  UploadCloud
} from "lucide-react";
import type { MouseEvent } from "react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";

const navItems = [
  { id: "import", label: "导入", icon: UploadCloud },
  { id: "params", label: "调参", icon: SlidersHorizontal },
  { id: "queue", label: "队列", icon: Sparkles },
  { id: "history", label: "历史", icon: History },
  { id: "logs", label: "日志", icon: FileText }
] as const;

const githubUrl = "https://github.com/xiaoqi72665";

export function Sidebar() {
  const { sidebarOpen, toggleSidebar, activeTab, setActiveTab } = useAppStore();

  const handleExternal = (event: MouseEvent<HTMLAnchorElement>) => {
    if (window.cv2gif?.openExternal) {
      event.preventDefault();
      window.cv2gif.openExternal(githubUrl);
    }
  };

  return (
    <aside
      className={cn(
        "flex h-full flex-col gap-4 border-r border-border/70 p-4 transition-all",
        sidebarOpen ? "w-64" : "w-16"
      )}
    >
      <div
        className={cn(
          "flex items-center",
          sidebarOpen ? "justify-between" : "justify-center"
        )}
      >
        {sidebarOpen && (
          <span className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
            Workspace
          </span>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={toggleSidebar}
        >
          <PanelLeft className="h-4 w-4" />
        </Button>
      </div>

      <nav className="flex flex-1 flex-col gap-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition",
                isActive
                  ? "bg-primary text-primary-foreground shadow-soft"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !sidebarOpen && "justify-center px-0"
              )}
            >
              <Icon className="h-5 w-5" />
              {sidebarOpen && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {sidebarOpen && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-border/70 p-3 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">本地转换</p>
            <p className="mt-1">视频/动画本地处理，不上传。</p>
          </div>
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            onClick={handleExternal}
            className="flex items-center gap-2 rounded-2xl border border-border/70 px-3 py-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <Github className="h-4 w-4" />
            <span className="font-semibold text-foreground">不鹤</span>
          </a>
        </div>
      )}
      {!sidebarOpen && (
        <a
          href={githubUrl}
          target="_blank"
          rel="noreferrer"
          onClick={handleExternal}
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-border/70 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <Github className="h-4 w-4" />
        </a>
      )}
    </aside>
  );
}



