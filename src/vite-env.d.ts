/// <reference types="vite/client" />

type ConvertPayload = {
  inputPath: string;
  outputPath: string;
  settings: {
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
};

type MediaProbeResult = {
  width: number | null;
  height: number | null;
  frameRate: number | null;
  frames: number | null;
  duration: number | null;
  bitRate: number | null;
  loop: number | null;
  formatName: string | null;
  tags?: Record<string, string>;
  error?: string;
};

declare global {
  interface Window {
    cv2gif?: {
      getFilePath?: (file: File) => string;
      window?: {
        minimize?: () => void;
        maximize?: () => void;
        close?: () => void;
      };
      convertToGif?: (payload: ConvertPayload) => Promise<{ outputPath: string }>;
      probeMedia?: (inputPath: string) => Promise<MediaProbeResult>;
      openExternal?: (url: string) => Promise<boolean>;
      onConvertLog?: (callback: (data: { level: string; message: string }) => void) =>
        | (() => void)
        | void;
      onConvertDone?: (callback: (data: { outputPath: string }) => void) =>
        | (() => void)
        | void;
    };
  }
}

export {};
