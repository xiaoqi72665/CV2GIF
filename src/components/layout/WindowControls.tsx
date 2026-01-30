import { Minus, Square, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const getWindowApi = () => {
  const globalAny = window as typeof window & {
    cv2gif?: {
      window?: {
        minimize?: () => void;
        maximize?: () => void;
        close?: () => void;
      };
    };
    __TAURI__?: {
      window?: {
        appWindow?: {
          minimize?: () => void;
          toggleMaximize?: () => void;
          close?: () => void;
        };
      };
    };
  };

  return {
    electron: globalAny.cv2gif?.window,
    tauri: globalAny.__TAURI__?.window?.appWindow
  };
};

const buttonBase =
  "app-no-drag inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground";

export function WindowControls({ className }: { className?: string }) {
  const { electron, tauri } = getWindowApi();

  const handleMinimize = () => {
    electron?.minimize?.();
    tauri?.minimize?.();
  };

  const handleMaximize = () => {
    if (electron?.maximize) {
      electron.maximize();
      return;
    }
    tauri?.toggleMaximize?.();
  };

  const handleClose = () => {
    electron?.close?.();
    tauri?.close?.();
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button className={buttonBase} onClick={handleMinimize} type="button">
            <Minus className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent>最小化</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <button className={buttonBase} onClick={handleMaximize} type="button">
            <Square className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent>最大化</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            className={cn(buttonBase, "hover:bg-red-500/20 hover:text-red-400")}
            onClick={handleClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent>关闭</TooltipContent>
      </Tooltip>
    </div>
  );
}
