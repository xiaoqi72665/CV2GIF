import { History, SlidersHorizontal, Sparkles, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";

const navItems = [
  { id: "convert", label: "转换", icon: UploadCloud },
  { id: "queue", label: "队列", icon: Sparkles },
  { id: "history", label: "历史", icon: History }
] as const;

export function Sidebar() {
  const { sidebarOpen, toggleSidebar, activeTab, setActiveTab } = useAppStore();

  return (
    <aside
      className={cn(
        "flex h-full flex-col gap-4 border-r border-border/70 p-4 transition-all",
        sidebarOpen ? "w-64" : "w-20"
      )}
    >
      <div className="flex items-center justify-between">
        <span
          className={cn(
            "text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground transition-all",
            sidebarOpen ? "opacity-100" : "opacity-0"
          )}
        >
          Workspace
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={toggleSidebar}
        >
          <SlidersHorizontal className="h-4 w-4" />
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
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className={cn("transition-all", sidebarOpen ? "opacity-100" : "opacity-0")}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="rounded-2xl border border-border/70 p-3 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">本地转换</p>
        <p className="mt-1">视频/动画本地处理，不上传。</p>
      </div>
    </aside>
  );
}
