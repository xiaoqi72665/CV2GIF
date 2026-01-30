import { Monitor, Moon, Sun } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { WindowControls } from "@/components/layout/WindowControls";

export function TitleBar() {
  const { theme, setTheme } = useAppStore();

  return (
    <div className="app-drag flex h-12 items-center justify-between border-b border-border/70 px-4">
      <div className="flex items-center gap-3">
        <div className="h-2.5 w-2.5 rounded-full bg-primary shadow-soft" />
        <span className="text-sm font-semibold tracking-wide text-muted-foreground">
          本地转换
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={theme === "light" ? "secondary" : "ghost"}
              size="sm"
              className="app-no-drag h-8 px-3"
              onClick={() => setTheme("light")}
            >
              <Sun className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>浅色</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={theme === "dark" ? "secondary" : "ghost"}
              size="sm"
              className="app-no-drag h-8 px-3"
              onClick={() => setTheme("dark")}
            >
              <Moon className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>深色</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={theme === "system" ? "secondary" : "ghost"}
              size="sm"
              className="app-no-drag h-8 px-3"
              onClick={() => setTheme("system")}
            >
              <Monitor className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>跟随系统</TooltipContent>
        </Tooltip>
      </div>
      <WindowControls className="ml-4" />
    </div>
  );
}
