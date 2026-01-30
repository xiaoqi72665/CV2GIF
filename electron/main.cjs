const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 760,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    titleBarStyle: "hidden",
    resizable: true,
    backgroundColor: "#10141a",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  } else {
    mainWindow.loadURL(devUrl);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  }
};

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("window:minimize", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win?.minimize();
});

ipcMain.handle("window:toggleMaximize", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;
  if (win.isMaximized()) {
    win.unmaximize();
  } else {
    win.maximize();
  }
});

ipcMain.handle("window:close", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win?.close();
});

const resolveFfmpegPath = () => {
  const devPath = path.resolve(__dirname, "..", "ffmpeg", "ffmpeg.exe");
  if (fs.existsSync(devPath)) return devPath;
  const packagedPath = path.resolve(process.resourcesPath, "ffmpeg", "ffmpeg.exe");
  if (fs.existsSync(packagedPath)) return packagedPath;
  return null;
};

const resolveFfprobePath = () => {
  const devPath = path.resolve(__dirname, "..", "ffmpeg", "ffprobe.exe");
  if (fs.existsSync(devPath)) return devPath;
  const packagedPath = path.resolve(process.resourcesPath, "ffmpeg", "ffprobe.exe");
  if (fs.existsSync(packagedPath)) return packagedPath;
  return null;
};

const parseFrameRate = (value) => {
  if (!value || typeof value !== "string") return null;
  const [num, den] = value.split("/").map(Number);
  if (!Number.isFinite(num)) return null;
  if (!den || !Number.isFinite(den)) return num;
  return den === 0 ? null : num / den;
};

ipcMain.handle("media:probe", async (event, inputPath) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!inputPath) {
    return { error: "missing_input" };
  }

  const ffprobePath = resolveFfprobePath();
  if (!ffprobePath) {
    win?.webContents.send("convert:log", {
      level: "warn",
      message: "未找到 ffprobe.exe，部分媒体信息无法读取。"
    });
    return { error: "ffprobe_not_found" };
  }

  const args = [
    "-v",
    "error",
    "-count_frames",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height,avg_frame_rate,nb_frames,nb_read_frames",
    "-show_entries",
    "format=duration,bit_rate,format_name:format_tags",
    "-of",
    "json",
    inputPath
  ];

  return new Promise((resolve) => {
    const child = spawn(ffprobePath, args, { windowsHide: true });
    let output = "";
    let errorOutput = "";

    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      errorOutput += chunk.toString();
    });

    child.on("close", (code) => {
      if (code !== 0) {
        win?.webContents.send("convert:log", {
          level: "warn",
          message: errorOutput.trim() || "ffprobe 解析失败"
        });
        resolve({ error: "ffprobe_failed" });
        return;
      }

      try {
        const data = JSON.parse(output);
        const stream = data.streams?.[0] ?? {};
        const format = data.format ?? {};
        const frameRate = parseFrameRate(stream.avg_frame_rate);
        const framesRaw = stream.nb_frames || stream.nb_read_frames;
        const frames = framesRaw ? Number(framesRaw) : null;
        const duration = format.duration ? Number(format.duration) : null;
        const loop = format.tags?.loop ? Number(format.tags.loop) : null;
        const bitRate = format.bit_rate ? Number(format.bit_rate) : null;

        resolve({
          width: stream.width ?? null,
          height: stream.height ?? null,
          frameRate: Number.isFinite(frameRate) ? frameRate : null,
          frames: Number.isFinite(frames) ? frames : null,
          duration: Number.isFinite(duration) ? duration : null,
          bitRate: Number.isFinite(bitRate) ? bitRate : null,
          loop: Number.isFinite(loop) ? loop : null,
          formatName: format.format_name ?? null,
          tags: format.tags ?? {}
        });
      } catch (error) {
        resolve({ error: "ffprobe_parse_failed" });
      }
    });
  });
});

ipcMain.handle("convert:gif", async (event, payload) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const ffmpegPath = resolveFfmpegPath();
  if (!ffmpegPath) {
    win?.webContents.send("convert:log", {
      level: "error",
      message: "未找到 ffmpeg.exe，请放入 ./ffmpeg/ffmpeg.exe"
    });
    throw new Error("ffmpeg_not_found");
  }

  const {
    inputPath,
    outputPath,
    settings = {}
  } = payload || {};

  if (!inputPath || !outputPath) {
    win?.webContents.send("convert:log", {
      level: "error",
      message: "缺少输入或输出路径。"
    });
    throw new Error("missing_paths");
  }

  const fps = Number(settings.fps || 24);
  const scale = Number(settings.scale || 1);
  const scaleMode = settings.scaleMode || "ratio";
  const customWidth = Number(settings.customWidth || 0);
  const customHeight = Number(settings.customHeight || 0);
  const loopCount = Number(settings.loopCount || 0);
  const colors = Number(settings.colors || 256);
  const lossy = Number(settings.lossy || 0);
  const antialias = settings.antialias !== false;
  const speed = Number(settings.speed || 1);

  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 24;
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const safeLoopCount = Number.isFinite(loopCount) ? loopCount : 0;
  const paletteColors = Math.max(2, Math.min(256, Math.round(Number.isFinite(colors) ? colors : 256)));
  const bayerScale = Math.max(0, Math.min(5, Math.round(((Number.isFinite(lossy) ? lossy : 0) / 80) * 5)));
  const scaleFlags = antialias ? "lanczos" : "nearest";
  const safeSpeed = Number.isFinite(speed) && speed >= 1 ? Math.min(10, speed) : 1;
  const effectiveFps = safeFps * safeSpeed;

  const scaleFilter =
    scaleMode === "custom" && customWidth > 0 && customHeight > 0
      ? `scale=${Math.round(customWidth)}:${Math.round(customHeight)}:flags=${scaleFlags}`
      : `scale=iw*${safeScale}:ih*${safeScale}:flags=${scaleFlags}`;

  const filterComplex = `fps=${effectiveFps},${scaleFilter},split[s0][s1];` +
    `[s0]palettegen=max_colors=${paletteColors}:stats_mode=full:reserve_transparent=0[p];` +
    `[s1][p]paletteuse=dither=bayer:bayer_scale=${bayerScale}`;

  const args = [
    "-y",
    "-i",
    inputPath,
    "-filter_complex",
    filterComplex,
    "-loop",
    String(safeLoopCount),
    "-progress",
    "pipe:1",
    "-nostats",
    outputPath
  ];

  win?.webContents.send("convert:log", {
    level: "info",
    message: `使用 ffmpeg：${ffmpegPath}`
  });

  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { windowsHide: true });

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      const lines = chunk.split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        if (line.startsWith("progress=")) continue;
        win?.webContents.send("convert:log", {
          level: "info",
          message: line
        });
      }
    });

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      if (!text.trim()) return;
      win?.webContents.send("convert:log", {
        level: "warn",
        message: text.trim()
      });
    });

    child.on("close", (code) => {
      if (code === 0) {
        win?.webContents.send("convert:done", { outputPath });
        resolve({ outputPath });
      } else {
        win?.webContents.send("convert:log", {
          level: "error",
          message: `ffmpeg 退出，错误码 ${code}`
        });
        reject(new Error(`ffmpeg_failed_${code}`));
      }
    });
  });
});
