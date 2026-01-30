import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  FileText,
  FileVideo,
  History,
  Image,
  Info,
  Sparkles
} from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { TitleBar } from "@/components/layout/TitleBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { TooltipProvider } from "@/components/ui/tooltip";
import { initializeTheme, useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/utils";

const stagger = {
  hidden: { opacity: 0, y: 16 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut", delay }
  })
};

const dropHintBase =
  "flex min-h-[320px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed p-6 text-center transition";

const fileAccept =
  ".apng,.png,.gif,.mp4,.mov,.webm,.mkv,.avi,image/apng,image/gif,image/png,video/*";

type MediaInfo = {
  width: number | null;
  height: number | null;
  frameRate: number | null;
  frames: number | null;
  duration: number | null;
  loop: number | null;
  colorTable: number | null;
  avgFrameSize: number | null;
  avgFrameDelay: number | null;
};

const formatNumber = (value: number | null, digits = 2) => {
  if (value === null || Number.isNaN(value)) return "--";
  return value.toFixed(digits);
};

function formatBytes(bytes: number | null) {
  if (!bytes || Number.isNaN(bytes)) return "--";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[i]}`;
}

function buildOutputPath(inputPath: string) {
  const separator = inputPath.includes("\\") ? "\\" : "/";
  const parts = inputPath.split(separator);
  const file = parts.pop() ?? "output";
  const dotIndex = file.lastIndexOf(".");
  const baseName = dotIndex > 0 ? file.slice(0, dotIndex) : file;
  const outputFile = file.toLowerCase().endsWith(".gif")
    ? `${baseName}_converted.gif`
    : `${baseName}.gif`;
  return [...parts, outputFile].join(separator);
}

const metricRow = "flex items-center justify-between gap-4 text-xs";

const parseCustomSize = (value: string) => {
  const cleaned = value.toLowerCase().replace(/\s/g, "");
  const match = cleaned.match(/^(\d+)(?:x|\*|×)(\d+)$/);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
  if (width <= 0 || height <= 0) return null;
  return { width, height };
};

const getFilePath = (file: File) =>
  (file as File & { path?: string }).path ?? null;

export default function App() {
  const {
    settings,
    updateSettings,
    theme,
    activeTab,
    setActiveTab,
    setStatus,
    addLog,
    queue,
    addToQueue,
    updateQueueItem,
    removeQueueItem,
    clearQueue,
    history,
    addHistory,
    clearHistory,
    logs,
    clearLogs
  } = useAppStore();
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [fileType, setFileType] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState("auto");
  const [isDragging, setIsDragging] = useState(false);
  const [outputPath, setOutputPath] = useState<string | null>(null);
  const [customSizeInput, setCustomSizeInput] = useState("");
  const [isBatching, setIsBatching] = useState(false);
  const [mediaInfo, setMediaInfo] = useState<MediaInfo>({
    width: null,
    height: null,
    frameRate: null,
    frames: null,
    duration: null,
    loop: null,
    colorTable: null,
    avgFrameSize: null,
    avgFrameDelay: null
  });

  useEffect(() => {
    const cleanup = initializeTheme(theme);
    return () => cleanup?.();
  }, [theme]);

  useEffect(() => {
    const unsubscribeLog = window.cv2gif?.onConvertLog?.((data) => {
      addLog(data.level === "warn" || data.level === "error" ? data.level : "info", data.message);
    });
    const unsubscribeDone = window.cv2gif?.onConvertDone?.((data) => {
      setStatus("完成");
      setOutputPath(data.outputPath);
      addLog("info", `输出完成：${data.outputPath}`);
    });

    return () => {
      if (typeof unsubscribeLog === "function") unsubscribeLog();
      if (typeof unsubscribeDone === "function") unsubscribeDone();
    };
  }, [addLog, setStatus]);

  const sliderItems = useMemo(
    () => [
      {
        label: "帧率 (FPS)",
        value: settings.fps,
        min: 1,
        max: 60,
        step: 1,
        disabled: settings.followSourceFps,
        onChange: (value: number) => updateSettings({ fps: value })
      },
      {
        label: "播放速度 (1x-10x)",
        value: settings.speed,
        min: 1,
        max: 10,
        step: 0.5,
        onChange: (value: number) => updateSettings({ speed: value })
      },
      {
        label: "循环次数",
        value: settings.loopCount,
        min: 0,
        max: 10,
        step: 1,
        onChange: (value: number) => updateSettings({ loopCount: value })
      },
      {
        label: "颜色数",
        value: settings.colors,
        min: 2,
        max: 256,
        step: 8,
        onChange: (value: number) => updateSettings({ colors: value })
      },
      {
        label: "有损压缩阈值",
        value: settings.lossy,
        min: 0,
        max: 80,
        step: 1,
        onChange: (value: number) => updateSettings({ lossy: value })
      },
      {
        label: "并行任务数",
        value: settings.parallel,
        min: 1,
        max: 8,
        step: 1,
        onChange: (value: number) => updateSettings({ parallel: value })
      }
    ],
    [settings, updateSettings]
  );

  const enqueueFiles = (files: File[]) => {
    const items = files
      .map((file) => {
        const path = getFilePath(file);
        if (!path) {
          addLog("warn", `无法读取文件路径：${file.name}`);
          return null;
        }
        return {
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          name: file.name,
          path,
          size: file.size,
          status: "pending" as const
        };
      })
      .filter(Boolean) as Array<{
      id: string;
      name: string;
      path: string;
      size: number;
      status: "pending";
    }>;

    if (items.length > 0) {
      addToQueue(items);
      addLog("info", `已加入队列：${items.length} 个文件`);
    }
  };

  const handleFile = async (file: File | null | undefined) => {
    if (!file) {
      setFileName(null);
      setFileSize(null);
      setFileType(null);
      setMediaInfo({
        width: null,
        height: null,
        frameRate: null,
        frames: null,
        duration: null,
        loop: null,
        colorTable: null,
        avgFrameSize: null,
        avgFrameDelay: null
      });
      addLog("warn", "未检测到文件，请重新选择。");
      setStatus("缺少输入");
      return;
    }
    const path = getFilePath(file);
    setFileName(file.name);
    setFileSize(file.size);
    setFileType(file.type || "unknown");
    setOutputPath(path ? buildOutputPath(path) : null);
    addLog("info", `已导入文件：${file.name} (${formatBytes(file.size)})`);
    if (!path) {
      addLog("warn", "无法读取文件路径（仅 Electron 支持本地转换）。");
    }

    if (path && window.cv2gif?.probeMedia) {
      const probe = await window.cv2gif.probeMedia(path);
      if (!probe.error) {
        const avgFrameDelay =
          probe.frames && probe.duration
            ? (probe.duration / probe.frames) * 1000
            : null;
        const avgFrameSize = probe.frames && file.size ? file.size / probe.frames : null;
        setMediaInfo({
          width: probe.width,
          height: probe.height,
          frameRate: probe.frameRate,
          frames: probe.frames,
          duration: probe.duration,
          loop: probe.loop,
          colorTable: null,
          avgFrameSize,
          avgFrameDelay
        });
      }
    }
    setStatus("已就绪");
  };

  const handleFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) {
      await handleFile(null);
      return;
    }
    enqueueFiles(list);
    await handleFile(list[0]);
  };

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const files = event.dataTransfer.files;
    if (files && files.length > 0) {
      handleFiles(files);
    }
  };

  const handleProcessQueue = async () => {
    const converter = window.cv2gif?.convertToGif;
    if (!converter) {
      addLog("error", "当前环境不支持本地转换，请使用 Electron 运行。");
      return;
    }
    const pending = queue.filter((item) => item.status === "pending");
    if (pending.length === 0) {
      addLog("warn", "队列中没有待处理任务。");
      return;
    }
    if (isBatching) return;
    setIsBatching(true);
    const parallel = Math.max(1, Math.min(8, Math.round(settings.parallel || 1)));
    addLog("info", `开始批量转换：${pending.length} 个任务（并行 ${parallel}）`);

    let cursor = 0;
    const worker = async () => {
      while (cursor < pending.length) {
        const item = pending[cursor];
        cursor += 1;
        updateQueueItem(item.id, { status: "processing", error: undefined });
        addLog("info", `处理中：${item.name}`);
        try {
          const output = buildOutputPath(item.path);
          await converter({
            inputPath: item.path,
            outputPath: output,
            settings
          });
          updateQueueItem(item.id, { status: "done", outputPath: output });
          addHistory({
            id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
            name: item.name,
            inputPath: item.path,
            outputPath: output,
            size: item.size,
            completedAt: new Date().toLocaleString()
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "转换失败";
          updateQueueItem(item.id, { status: "error", error: message });
          addLog("error", `${item.name} 转换失败：${message}`);
        }
      }
    };

    const workers = Array.from({ length: parallel }, () => worker());
    await Promise.all(workers);

    setIsBatching(false);
    addLog("info", "批量任务已完成。");
  };

  const baseFps =
    settings.followSourceFps && mediaInfo.frameRate
      ? mediaInfo.frameRate
      : settings.fps;
  const outputDuration =
    mediaInfo.duration && settings.speed
      ? mediaInfo.duration / settings.speed
      : null;

  const outputWidth =
    settings.scaleMode === "custom" && settings.customWidth && settings.customHeight
      ? settings.customWidth
      : mediaInfo.width
      ? Math.round(mediaInfo.width * settings.scale)
      : null;

  const outputHeight =
    settings.scaleMode === "custom" && settings.customWidth && settings.customHeight
      ? settings.customHeight
      : mediaInfo.height
      ? Math.round(mediaInfo.height * settings.scale)
      : null;

  const scaleSummary =
    settings.scaleMode === "custom" && settings.customWidth && settings.customHeight
      ? `${settings.customWidth} x ${settings.customHeight}`
      : `${formatNumber(settings.scale, 2)}x`;

  return (
    <TooltipProvider>
      <div className="flex h-screen overflow-hidden">
        <Sidebar />
        <div className="flex flex-1 flex-col">
          <TitleBar />
          <main className="flex-1 overflow-y-auto p-6 scrollbar-thin">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
              <motion.div
                initial="hidden"
                animate="show"
                variants={stagger}
                custom={0}
                className="flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight">
                    {activeTab === "import" && "资源导入"}
                    {activeTab === "params" && "参数调节"}
                    {activeTab === "queue" && "任务队列"}
                    {activeTab === "history" && "转换历史"}
                    {activeTab === "logs" && "运行日志"}
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    支持 APNG 与主流视频格式，生成高质量 GIF，参数随时可调。
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-primary/10 text-primary">
                    Material You
                  </Badge>
                  <Badge className="bg-secondary">本地处理</Badge>
                </div>
              </motion.div>

                            {activeTab === "import" && (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={stagger}
                  custom={0.1}
                >
                  <div className="grid gap-6">
                    <Card className="blur-bg">
                      <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2">
                          <Sparkles className="h-5 w-5 text-primary" />
                          资源导入
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <label
                          htmlFor="file-input"
                          className={cn(
                            dropHintBase,
                            isDragging
                              ? "border-primary/70 bg-primary/10"
                              : "border-border/80 bg-background/60"
                          )}
                          onDragOver={(event) => {
                            event.preventDefault();
                            event.dataTransfer.dropEffect = "copy";
                          }}
                          onDragEnter={() => setIsDragging(true)}
                          onDragLeave={() => setIsDragging(false)}
                          onDrop={handleDrop}
                        >
                          <input
                            id="file-input"
                            type="file"
                            accept={fileAccept}
                            multiple
                            className="hidden"
                            onChange={(event) => {
                              const files = event.target.files;
                              if (files && files.length > 0) {
                                handleFiles(files);
                              }
                            }}
                          />
                          <div className="flex items-center gap-3 text-primary">
                            <FileVideo className="h-6 w-6" />
                            <Image className="h-6 w-6" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold">
                              拖拽或点击上传 APNG / MP4 / MOV / WebM / GIF
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {fileName ?? "未选择文件"}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              文件导入后将自动加入队列
                            </p>
                          </div>
                        </label>

                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label>输入类型</Label>
                            <Select value={sourceType} onValueChange={setSourceType}>
                              <SelectTrigger>
                                <SelectValue placeholder="自动识别" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="auto">自动识别</SelectItem>
                                <SelectItem value="apng">APNG 动画</SelectItem>
                                <SelectItem value="video">视频文件</SelectItem>
                                <SelectItem value="gif">GIF 动画</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>输出格式</Label>
                            <Select defaultValue="gif">
                              <SelectTrigger>
                                <SelectValue placeholder="GIF" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="gif">GIF (默认)</SelectItem>
                                <SelectItem value="gif-optimized">
                                  GIF (高压缩)
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="rounded-2xl border border-border/70 bg-background/60 p-3 text-xs text-muted-foreground">
                          <div className="flex items-center justify-between">
                            <span>文件类型</span>
                            <span className="text-foreground">
                              {fileType ?? "--"}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <span>文件大小</span>
                            <span className="text-foreground">
                              {formatBytes(fileSize)}
                            </span>
                          </div>
                          <div className="mt-2 space-y-1">
                            <span>输出路径</span>
                            <span className="block break-all rounded-lg bg-background/80 px-2 py-1 font-mono text-[11px] text-foreground">
                              {outputPath ?? "--"}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="blur-bg">
                      <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5 text-primary" />
                          已加入文件
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {queue.length === 0 ? (
                          <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
                            暂无文件。拖拽或点击导入后会自动加入队列。
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {queue.map((item) => (
                              <div
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/60 p-4 text-sm"
                              >
                                <div>
                                  <p className="font-medium text-foreground">
                                    {item.name}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {formatBytes(item.size)}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={cn(
                                      "rounded-full px-3 py-1 text-xs font-medium",
                                      item.status === "pending" &&
                                        "bg-secondary text-secondary-foreground",
                                      item.status === "processing" &&
                                        "bg-primary/20 text-primary",
                                      item.status === "done" &&
                                        "bg-emerald-500/20 text-emerald-500",
                                      item.status === "error" &&
                                        "bg-red-500/20 text-red-500"
                                    )}
                                  >
                                    {item.status === "pending" && "等待中"}
                                    {item.status === "processing" && "处理中"}
                                    {item.status === "done" && "完成"}
                                    {item.status === "error" && "失败"}
                                  </span>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => removeQueueItem(item.id)}
                                  >
                                    移除
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </motion.div>
              )}

              {activeTab === "params" && (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={stagger}
                  custom={0.1}
                >
                  <div className="grid gap-6">
                    <Card className="blur-bg">
                      <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2">
                          <Info className="h-5 w-5 text-primary" />
                          参数对比
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 text-muted-foreground">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2 rounded-2xl border border-border/70 bg-background/60 p-4">
                            <p className="text-xs font-semibold text-foreground">基本信息</p>
                            <div className={metricRow}>
                              <span>文件名</span>
                              <span className="text-foreground">
                                {fileName ?? "--"}
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>文件大小</span>
                              <span className="text-foreground">
                                {formatBytes(fileSize)}
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>尺寸</span>
                              <span className="text-foreground">
                                {mediaInfo.width && mediaInfo.height
                                  ? `${mediaInfo.width} x ${mediaInfo.height}`
                                  : "--"}
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>帧数</span>
                              <span className="text-foreground">
                                {mediaInfo.frames ?? "--"}
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>总时长</span>
                              <span className="text-foreground">
                                {mediaInfo.duration
                                  ? `${formatNumber(mediaInfo.duration, 2)} s`
                                  : "--"}
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>平均帧率</span>
                              <span className="text-foreground">
                                {mediaInfo.frameRate
                                  ? `${formatNumber(mediaInfo.frameRate, 2)} fps`
                                  : "--"}
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>平均帧延迟</span>
                              <span className="text-foreground">
                                {mediaInfo.avgFrameDelay
                                  ? `${formatNumber(mediaInfo.avgFrameDelay, 1)} ms`
                                  : "--"}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-2 rounded-2xl border border-border/70 bg-background/60 p-4">
                            <p className="text-xs font-semibold text-foreground">技术信息</p>
                            <div className={metricRow}>
                              <span>颜色表大小</span>
                              <span className="text-foreground">
                                {mediaInfo.colorTable ?? "--"}
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>循环次数</span>
                              <span className="text-foreground">
                                {mediaInfo.loop ?? "--"}
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>每帧平均大小</span>
                              <span className="text-foreground">
                                {mediaInfo.avgFrameSize
                                  ? formatBytes(mediaInfo.avgFrameSize)
                                  : "--"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2 rounded-2xl border border-border/70 bg-background/60 p-4">
                            <p className="text-xs font-semibold text-foreground">转换后参数</p>
                            <div className={metricRow}>
                              <span>输出尺寸</span>
                              <span className="text-foreground">
                                {outputWidth && outputHeight
                                  ? `${outputWidth} x ${outputHeight}`
                                  : "--"}
                              </span>
                            </div>
                          <div className={metricRow}>
                            <span>输出帧率</span>
                            <span className="text-foreground">
                              {formatNumber(baseFps * settings.speed, 2)} fps
                            </span>
                          </div>
                            <div className={metricRow}>
                              <span>播放速度</span>
                              <span className="text-foreground">
                                {formatNumber(settings.speed, 1)} x
                              </span>
                            </div>
                            <div className={metricRow}>
                              <span>预计时长</span>
                              <span className="text-foreground">
                                {outputDuration
                                  ? `${formatNumber(outputDuration, 2)} s`
                                  : "--"}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-2 rounded-2xl border border-border/70 bg-background/60 p-4">
                            <p className="text-xs font-semibold text-foreground">输出压缩</p>
                            <div className={metricRow}>
                              <span>颜色数</span>
                              <span className="text-foreground">{settings.colors}</span>
                            </div>
                            <div className={metricRow}>
                              <span>循环次数</span>
                              <span className="text-foreground">{settings.loopCount}</span>
                            </div>
                            <div className={metricRow}>
                              <span>抗锯齿</span>
                              <span className="text-foreground">
                                {settings.antialias ? "开启" : "关闭"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="blur-bg min-h-[520px]">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          参数调节
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-4 rounded-2xl border border-border/70 bg-background/60 p-4">
                          <div className="flex items-center justify-between">
                            <Label>缩放模式</Label>
                            <Select
                              value={settings.scaleMode}
                              onValueChange={(value) =>
                                updateSettings({
                                  scaleMode: value as "ratio" | "custom"
                                })
                              }
                            >
                              <SelectTrigger className="w-32">
                                <SelectValue placeholder="模式" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="ratio">比例缩放</SelectItem>
                                <SelectItem value="custom">自定义尺寸</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          {settings.scaleMode === "ratio" ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <Label>缩放比例</Label>
                                <Input
                                  className="h-9 w-24"
                                  type="number"
                                  value={settings.scale}
                                  min={0.1}
                                  max={3}
                                  step={0.05}
                                  onChange={(event) =>
                                    updateSettings({ scale: Number(event.target.value) })
                                  }
                                />
                              </div>
                              <Slider
                                value={[settings.scale]}
                                min={0.1}
                                max={3}
                                step={0.05}
                                onValueChange={(values) =>
                                  updateSettings({ scale: values[0] })
                                }
                              />
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <Label>自定义尺寸 (如 240x240)</Label>
                              <Input
                                placeholder="240x240"
                                value={customSizeInput}
                                onChange={(event) => setCustomSizeInput(event.target.value)}
                                onBlur={() => {
                                  const parsed = parseCustomSize(customSizeInput);
                                  if (!parsed) return;
                                  updateSettings({
                                    scaleMode: "custom",
                                    customWidth: parsed.width,
                                    customHeight: parsed.height
                                  });
                                }}
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <Input
                                  type="number"
                                  placeholder="宽"
                                  value={settings.customWidth ?? ""}
                                  onChange={(event) =>
                                    updateSettings({
                                      scaleMode: "custom",
                                      customWidth: Number(event.target.value)
                                    })
                                  }
                                />
                                <Input
                                  type="number"
                                  placeholder="高"
                                  value={settings.customHeight ?? ""}
                                  onChange={(event) =>
                                    updateSettings({
                                      scaleMode: "custom",
                                      customHeight: Number(event.target.value)
                                    })
                                  }
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        {sliderItems.slice(0, 1).map((item) => (
                          <div
                            key={item.label}
                            className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4"
                          >
                            <div className="flex items-center justify-between">
                              <Label>{item.label}</Label>
                              <Input
                                className="h-9 w-24"
                                type="number"
                                value={item.value}
                                min={item.min}
                                max={item.max}
                                step={item.step}
                                disabled={item.disabled}
                                onChange={(event) =>
                                  item.onChange(Number(event.target.value))
                                }
                              />
                            </div>
                            <Slider
                              value={[item.value]}
                              min={item.min}
                              max={item.max}
                              step={item.step}
                              disabled={item.disabled}
                              onValueChange={(values) => item.onChange(values[0])}
                            />
                            <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                              <span>跟随原图帧率</span>
                              <Switch
                                checked={settings.followSourceFps}
                                onCheckedChange={(checked) =>
                                  updateSettings({ followSourceFps: checked })
                                }
                              />
                            </div>
                          </div>
                        ))}

                        {sliderItems.slice(1, 2).map((item) => (
                          <div
                            key={item.label}
                            className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4"
                          >
                            <div className="flex items-center justify-between">
                              <Label>{item.label}</Label>
                              <Input
                                className="h-9 w-24"
                                type="number"
                                value={item.value}
                                min={item.min}
                                max={item.max}
                                step={item.step}
                                onChange={(event) =>
                                  item.onChange(Number(event.target.value))
                                }
                              />
                            </div>
                            <Slider
                              value={[item.value]}
                              min={item.min}
                              max={item.max}
                              step={item.step}
                              onValueChange={(values) => item.onChange(values[0])}
                            />
                          </div>
                        ))}

                        {sliderItems.slice(2, 3).map((item) => (
                          <div
                            key={item.label}
                            className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4"
                          >
                            <div className="flex items-center justify-between">
                              <Label>{item.label}</Label>
                              <Input
                                className="h-9 w-24"
                                type="number"
                                value={item.value}
                                min={item.min}
                                max={item.max}
                                step={item.step}
                                onChange={(event) =>
                                  item.onChange(Number(event.target.value))
                                }
                              />
                            </div>
                            <Slider
                              value={[item.value]}
                              min={item.min}
                              max={item.max}
                              step={item.step}
                              onValueChange={(values) => item.onChange(values[0])}
                            />
                          </div>
                        ))}

                        {sliderItems.slice(3, 4).map((item) => (
                          <div
                            key={item.label}
                            className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4"
                          >
                            <div className="flex items-center justify-between">
                              <Label>{item.label}</Label>
                              <Input
                                className="h-9 w-24"
                                type="number"
                                value={item.value}
                                min={item.min}
                                max={item.max}
                                step={item.step}
                                onChange={(event) =>
                                  item.onChange(Number(event.target.value))
                                }
                              />
                            </div>
                            <Slider
                              value={[item.value]}
                              min={item.min}
                              max={item.max}
                              step={item.step}
                              onValueChange={(values) => item.onChange(values[0])}
                            />
                          </div>
                        ))}

                        {sliderItems.slice(4, 6).map((item) => (
                          <div
                            key={item.label}
                            className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4"
                          >
                            <div className="flex items-center justify-between">
                              <Label>{item.label}</Label>
                              <Input
                                className="h-9 w-24"
                                type="number"
                                value={item.value}
                                min={item.min}
                                max={item.max}
                                step={item.step}
                                onChange={(event) =>
                                  item.onChange(Number(event.target.value))
                                }
                              />
                            </div>
                            <Slider
                              value={[item.value]}
                              min={item.min}
                              max={item.max}
                              step={item.step}
                              onValueChange={(values) => item.onChange(values[0])}
                            />
                          </div>
                        ))}

                        <div className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4">
                          <div className="flex items-center justify-between">
                            <Label>反走样 (抗锯齿)</Label>
                            <Switch
                              checked={settings.antialias}
                              onCheckedChange={(checked) =>
                                updateSettings({ antialias: checked })
                              }
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            适合缩放后细节平滑处理，降低边缘锯齿。
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </motion.div>
              )}

              {activeTab === "queue" && (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={stagger}
                  custom={0.1}
                >
                  <div className="grid gap-6">
                    <Card className="blur-bg">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="flex items-center gap-2">
                          <Info className="h-5 w-5 text-primary" />
                          参数摘要
                        </CardTitle>
                        <Button size="sm" variant="secondary" onClick={() => setActiveTab("params")}>
                          去调参
                        </Button>
                      </CardHeader>
                      <CardContent className="grid gap-3 text-xs text-muted-foreground md:grid-cols-2">
                        <div className={metricRow}>
                          <span>缩放</span>
                          <span className="text-foreground">{scaleSummary}</span>
                        </div>
                        <div className={metricRow}>
                          <span>帧率</span>
                          <span className="text-foreground">{settings.fps} fps</span>
                        </div>
                        <div className={metricRow}>
                          <span>播放速度</span>
                          <span className="text-foreground">{formatNumber(settings.speed, 1)}x</span>
                        </div>
                        <div className={metricRow}>
                          <span>循环次数</span>
                          <span className="text-foreground">{settings.loopCount}</span>
                        </div>
                        <div className={metricRow}>
                          <span>颜色数</span>
                          <span className="text-foreground">{settings.colors}</span>
                        </div>
                        <div className={metricRow}>
                          <span>有损阈值</span>
                          <span className="text-foreground">{settings.lossy}</span>
                        </div>
                        <div className={metricRow}>
                          <span>抗锯齿</span>
                          <span className="text-foreground">
                            {settings.antialias ? "开启" : "关闭"}
                          </span>
                        </div>
                        <div className={metricRow}>
                          <span>并行任务</span>
                          <span className="text-foreground">{settings.parallel}</span>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="blur-bg">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5 text-primary" />
                          任务队列
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            onClick={handleProcessQueue}
                            disabled={isBatching || queue.length === 0}
                          >
                            {isBatching ? "批量处理中..." : "开始批量转换"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={clearQueue}
                            disabled={queue.length === 0}
                          >
                            清空队列
                          </Button>
                        </div>

                        {queue.length === 0 ? (
                          <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
                            暂无任务。请先在导入页添加文件。
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {queue.map((item) => (
                              <div
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/60 p-4 text-sm"
                              >
                                <div>
                                  <p className="font-medium text-foreground">
                                    {item.name}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {formatBytes(item.size)}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={cn(
                                      "rounded-full px-3 py-1 text-xs font-medium",
                                      item.status === "pending" &&
                                        "bg-secondary text-secondary-foreground",
                                      item.status === "processing" &&
                                        "bg-primary/20 text-primary",
                                      item.status === "done" &&
                                        "bg-emerald-500/20 text-emerald-500",
                                      item.status === "error" &&
                                        "bg-red-500/20 text-red-500"
                                    )}
                                  >
                                    {item.status === "pending" && "等待中"}
                                    {item.status === "processing" && "处理中"}
                                    {item.status === "done" && "完成"}
                                    {item.status === "error" && "失败"}
                                  </span>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => removeQueueItem(item.id)}
                                  >
                                    移除
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </motion.div>
              )}

              {activeTab === "history" && (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={stagger}
                  custom={0.1}
                >
                  <Card className="blur-bg">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <History className="h-5 w-5 text-primary" />
                        历史记录
                      </CardTitle>
                      <div>
                        <Button size="sm" variant="ghost" onClick={clearHistory}>
                          清空历史
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {history.length === 0 ? (
                        <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
                          还没有历史记录。完成一次转换后会在这里展示。
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {history.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-medium text-foreground">{item.name}</p>
                                <span className="text-xs text-muted-foreground">
                                  {item.completedAt}
                                </span>
                              </div>
                              <div className="mt-2 text-xs text-muted-foreground">
                                输入：<span className="break-all">{item.inputPath}</span>
                              </div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                输出：<span className="break-all">{item.outputPath}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {activeTab === "logs" && (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={stagger}
                  custom={0.1}
                >
                  <Card className="blur-bg">
                    <CardHeader className="flex flex-row items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        运行日志
                      </CardTitle>
                      <Button size="sm" variant="ghost" onClick={clearLogs}>
                        清空日志
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <div className="max-h-[520px] space-y-2 overflow-y-auto rounded-2xl border border-border/70 bg-background/60 p-3 text-xs">
                        {logs.length === 0 && (
                          <div className="text-muted-foreground">
                            暂无日志，开始一次转换即可查看。
                          </div>
                        )}
                        {logs.map((log) => (
                          <div
                            key={log.id}
                            className={cn(
                              "flex items-start gap-2 rounded-lg px-2 py-1",
                              log.level === "error" &&
                                "bg-red-500/10 text-red-500",
                              log.level === "warn" &&
                                "bg-amber-500/10 text-amber-500"
                            )}
                          >
                            <span className="min-w-[52px] text-muted-foreground">
                              {log.timestamp}
                            </span>
                            <span className="uppercase text-[10px] font-semibold">
                              {log.level}
                            </span>
                            <span className="text-foreground">{log.message}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}

