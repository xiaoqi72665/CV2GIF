import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Clipboard,
  FileVideo,
  History,
  Image,
  Info,
  ListChecks,
  PlayCircle,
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
  "flex min-h-[180px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed p-6 text-center transition";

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

export default function App() {
  const {
    settings,
    updateSettings,
    theme,
    activeTab,
    setStatus,
    addLog,
    logs,
    clearLogs
  } = useAppStore();
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [fileType, setFileType] = useState<string | null>(null);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState("auto");
  const [isDragging, setIsDragging] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [outputPath, setOutputPath] = useState<string | null>(null);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [customSizeInput, setCustomSizeInput] = useState("");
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
      setIsConverting(false);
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
      }
    ],
    [settings, updateSettings]
  );

  const handleFile = async (file: File | null | undefined) => {
    if (!file) {
      setFileName(null);
      setFileSize(null);
      setFileType(null);
      setFilePath(null);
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
    const path = (file as File & { path?: string }).path ?? null;
    setFileName(file.name);
    setFileSize(file.size);
    setFileType(file.type || "unknown");
    setFilePath(path);
    setConvertError(null);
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

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleConvert = async () => {
    if (!fileName || !filePath) {
      addLog("error", "未选择文件或无法读取文件路径，无法开始转换。");
      setStatus("缺少输入");
      setConvertError("缺少输入文件路径");
      return;
    }
    if (!window.cv2gif?.convertToGif) {
      addLog("error", "当前环境不支持本地转换，请使用 Electron 运行。");
      setStatus("无法转换");
      setConvertError("未检测到 Electron 运行环境");
      return;
    }
    if (isConverting) return;
    setIsConverting(true);
    setStatus("处理中");
    setConvertError(null);
    addLog("info", "开始转换任务。正在解析媒体信息...");

    try {
      const output = outputPath ?? buildOutputPath(filePath);
      setOutputPath(output);
      await window.cv2gif.convertToGif({
        inputPath: filePath,
        outputPath: output,
        settings
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "转换失败";
      setIsConverting(false);
      setStatus("失败");
      setConvertError(message);
      addLog("error", `转换失败：${message}`);
    }
  };

  const handleCopyLogs = async () => {
    const payload = logs
      .slice()
      .reverse()
      .map((log) => `[${log.timestamp}] ${log.level.toUpperCase()} ${log.message}`)
      .join("\n");

    try {
      await navigator.clipboard.writeText(payload);
      addLog("info", "日志已复制到剪贴板。");
    } catch {
      addLog("error", "复制日志失败，请手动选中复制。");
    }
  };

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
                    {activeTab === "convert" && "转换工作台"}
                    {activeTab === "queue" && "任务队列"}
                    {activeTab === "history" && "转换历史"}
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

              {activeTab === "convert" && (
                <>
                  <motion.div
                    initial="hidden"
                    animate="show"
                    variants={stagger}
                    custom={0.1}
                  >
                    <div className="grid gap-6 lg:grid-cols-2 lg:auto-rows-fr">
                      <Card className="blur-bg h-full">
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
                              className="hidden"
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                handleFile(file);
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
                            <div className="mt-2 flex items-center justify-between">
                              <span>输出路径</span>
                              <span className="text-foreground">
                                {outputPath ?? "--"}
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="blur-bg h-full">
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
                                  {formatNumber(settings.fps * settings.speed, 2)} fps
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

                          <Button
                            className="w-full"
                            onClick={handleConvert}
                            disabled={isConverting}
                          >
                            <PlayCircle className="h-4 w-4" />
                            {isConverting ? "转换中..." : "开始转换"}
                          </Button>

                          {convertError && (
                            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
                              {convertError}
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      <Card className="blur-bg h-full">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            参数调节
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-6 lg:grid-cols-2">
                          <div className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4">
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
                          {sliderItems.map((item) => (
                            <div key={item.label} className="space-y-3">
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

                      <Card className="blur-bg h-full">
                        <CardHeader className="flex flex-row items-center justify-between">
                          <CardTitle className="flex items-center gap-2">
                            <ListChecks className="h-5 w-5 text-primary" />
                            运行日志
                          </CardTitle>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleCopyLogs}
                            >
                              <Clipboard className="h-4 w-4" />
                              复制
                            </Button>
                            <Button variant="ghost" size="sm" onClick={clearLogs}>
                              清空
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="max-h-52 space-y-2 overflow-y-auto rounded-2xl border border-border/70 bg-background/60 p-3 text-xs">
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
                    </div>
                  </motion.div>
                </>
              )}
              {activeTab === "queue" && (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={stagger}
                  custom={0.1}
                >
                  <Card className="blur-bg">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        转换队列
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
                        目前没有排队任务。导入文件后点击“开始转换”即可加入队列。
                      </div>
                    </CardContent>
                  </Card>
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
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
                        还没有历史记录。完成一次转换后会在这里展示。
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

