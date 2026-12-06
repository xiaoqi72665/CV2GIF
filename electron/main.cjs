const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const { pathToFileURL } = require("url");

const entryPath = path.join(__dirname, "../dist-renderer/index.html");
const devUrl = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
const allowedPage = app.isPackaged ? pathToFileURL(entryPath).href : new URL(devUrl).href;
const isTrustedPage = (url) => {
  try {
    const candidate = new URL(url);
    const expected = new URL(allowedPage);
    candidate.hash = "";
    candidate.search = "";
    expected.hash = "";
    expected.search = "";
    return candidate.href === expected.href;
  } catch { return false; }
};
const handle = (channel, callback) => ipcMain.handle(channel, (event, ...args) => {
  if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame ||
      !isTrustedPage(event.senderFrame.url)) {
    throw new Error("untrusted_ipc_sender");
  }
  return callback(event, ...args);
});

const isLocalFile = (value) => typeof value === "string" &&
  path.isAbsolute(value) && !value.startsWith("\\\\") &&
  !value.includes("\0") && !/^\\\\[?.]\\/.test(value);

const checkInput = (inputPath) => {
  if (!isLocalFile(inputPath) || !fs.statSync(inputPath, { throwIfNoEntry: false })?.isFile()) {
    throw new Error("invalid_input_file");
  }
};

const checkOutput = (inputPath, outputPath) => {
  checkInput(inputPath);
  if (!isLocalFile(outputPath) || path.extname(outputPath).toLowerCase() !== ".gif" ||
      path.dirname(path.resolve(inputPath)).toLowerCase() !== path.dirname(path.resolve(outputPath)).toLowerCase() ||
      path.resolve(inputPath).toLowerCase() === path.resolve(outputPath).toLowerCase()) {
    throw new Error("invalid_output_path");
  }
  if (fs.existsSync(outputPath)) throw new Error("output_already_exists");
};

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
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isTrustedPage(url)) event.preventDefault();
  });
  if (app.isPackaged) {
    mainWindow.loadFile(entryPath);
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

handle("window:minimize", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win?.minimize();
});

handle("window:toggleMaximize", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;
  if (win.isMaximized()) {
    win.unmaximize();
  } else {
    win.maximize();
  }
});

handle("window:close", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win?.close();
});
handle("shell:openExternal", async (_event, url) => {
  try {
    const target = new URL(url);
    if (target.protocol !== "https:" || target.username || target.password) return false;
    await shell.openExternal(target.href);
    return true;
  } catch { return false; }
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

const resolveGifsiclePath = () => {
  const devPath = path.resolve(__dirname, "..", "gifsicle", "gifsicle.exe");
  if (fs.existsSync(devPath)) return devPath;
  const packagedPath = path.resolve(process.resourcesPath, "gifsicle", "gifsicle.exe");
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

const readSourceFps = (inputPath) =>
  new Promise((resolve) => {
    const ffprobePath = resolveFfprobePath();
    if (!ffprobePath) return resolve(null);
    const args = [
      "-v",
      "error",
      "-protocol_whitelist", "file,pipe",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=avg_frame_rate",
      "-of",
      "default=nokey=1:noprint_wrappers=1",
      inputPath
    ];
    const child = spawn(ffprobePath, args, { windowsHide: true });
    let output = "";
    child.once("error", () => resolve(null));
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.on("close", (code) => {
      if (code !== 0) return resolve(null);
      const fps = parseFrameRate(output.trim());
      resolve(Number.isFinite(fps) ? fps : null);
    });
  });

const readGifPaletteSize = (filePath) => {
  try {
    const fd = fs.openSync(filePath, "r");
    const buffer = Buffer.alloc(13);
    fs.readSync(fd, buffer, 0, 13, 0);
    fs.closeSync(fd);
    if (buffer.slice(0, 3).toString("ascii") !== "GIF") return null;
    const packed = buffer[10];
    const hasGct = (packed & 0x80) !== 0;
    if (!hasGct) return 0;
    const sizePower = (packed & 0x07) + 1;
    return 2 ** sizePower;
  } catch (_error) {
    return null;
  }
};

const runGifsicle = (win, inputPath, colors) =>
  new Promise((resolve, reject) => {
    const gifsiclePath = resolveGifsiclePath();
    if (!gifsiclePath) {
      win?.webContents.send("convert:log", {
        level: "warn",
        message: "未找到 gifsicle.exe，跳过调色板后处理。"
      });
      resolve(false);
      return;
    }
    const args = [
      "--batch",
      "--colors",
      String(colors),
      "--no-warnings",
      inputPath
    ];
    const child = spawn(gifsiclePath, args, { windowsHide: true });
    child.once("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve(true);
      } else {
        win?.webContents.send("convert:log", {
          level: "warn",
          message: `gifsicle 处理失败，错误码 ${code}`
        });
        reject(new Error(`gifsicle_failed_${code}`));
      }
    });
  });

handle("media:probe", async (event, inputPath) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  try { checkInput(inputPath); } catch { return { error: "invalid_input_file" }; }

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
    "-protocol_whitelist", "file,pipe",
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
    child.once("error", () => resolve({ error: "ffprobe_spawn_failed" }));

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

handle("convert:gif", async (event, payload) => {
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

  checkOutput(inputPath, outputPath);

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

  const followSourceFps = settings.followSourceFps === true;
  const sourceFps = followSourceFps ? await readSourceFps(inputPath) : null;
  const baseFps = sourceFps ?? fps;
  const safeFps = Number.isFinite(baseFps) && baseFps > 0 ? baseFps : 24;
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const safeLoopCount = Number.isFinite(loopCount) ? loopCount : 0;
  const paletteTarget = Math.max(
    2,
    Math.min(256, Math.round(Number.isFinite(colors) ? colors : 256))
  );
  const paletteColors = Math.max(
    2,
    Math.min(256, 2 ** Math.floor(Math.log2(paletteTarget)))
  );
  const reserveTransparent = paletteColors > 2 ? 1 : 0;
  const bayerScale = Math.max(0, Math.min(5, Math.round(((Number.isFinite(lossy) ? lossy : 0) / 80) * 5)));
  const scaleFlags = antialias ? "lanczos" : "nearest";
  const safeSpeed = Number.isFinite(speed) && speed >= 1 ? Math.min(10, speed) : 1;
  const effectiveFps = safeFps * safeSpeed;

  const scaleFilter =
    scaleMode === "custom" && customWidth > 0 && customHeight > 0
      ? `scale=${Math.round(customWidth)}:${Math.round(customHeight)}:flags=${scaleFlags}`
      : `scale=iw*${safeScale}:ih*${safeScale}:flags=${scaleFlags}`;

  const filterComplex = `fps=${effectiveFps},${scaleFilter},split[s0][s1];` +
    `[s0]palettegen=max_colors=${paletteColors}:stats_mode=full:reserve_transparent=${reserveTransparent}[p];` +
    `[s1][p]paletteuse=dither=bayer:bayer_scale=${bayerScale}`;

  const args = [
    "-hide_banner",
    "-loglevel",
    "error",
    "-n",
    "-protocol_whitelist", "file,pipe",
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
  if (followSourceFps) {
    win?.webContents.send("convert:log", {
      level: "info",
      message: sourceFps ? `跟随原图帧率：${sourceFps.toFixed(2)} fps` : "跟随原图帧率：未读取到，已回退手动 FPS"
    });
  }
  win?.webContents.send("convert:log", {
    level: "info",
    message: `调色板颜色数：${paletteColors}（设置为 ${paletteTarget}）`
  });
  if (reserveTransparent) {
    win?.webContents.send("convert:log", {
      level: "info",
      message: "调色板已预留透明色"
    });
  }

  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { windowsHide: true });
    child.once("error", reject);

    child.stdout.setEncoding("utf8");
    let lastProgressAt = 0;
    const progressState = {};
    child.stdout.on("data", (chunk) => {
      const lines = chunk.split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        const [key, value] = line.split("=");
        if (!key || value === undefined) continue;
        progressState[key] = value;
        if (key === "progress") {
          if (value === "end") {
            win?.webContents.send("convert:log", {
              level: "info",
              message: "进度：100%（完成）"
            });
          }
          continue;
        }
      }
      const now = Date.now();
      if (now - lastProgressAt > 500 && progressState.out_time) {
        lastProgressAt = now;
        const frame = progressState.frame ?? "--";
        const time = progressState.out_time ?? "--";
        const speed = progressState.speed ?? "--";
        win?.webContents.send("convert:log", {
          level: "info",
          message: `进度：frame=${frame} time=${time} speed=${speed}`
        });
      }
    });

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString().trim();
      if (!text) return;
      win?.webContents.send("convert:log", {
        level: "error",
        message: text
      });
    });

    child.on("close", async (code) => {
      if (code === 0) {
        if (paletteTarget < 256) {
          try {
            const optimized = await runGifsicle(win, outputPath, paletteTarget);
            if (optimized) win?.webContents.send("convert:log", {
              level: "info",
              message: `gifsicle 后处理：强制 ${paletteTarget} 色`
            });
          } catch (error) {
            // keep going even if gifsicle fails
          }
        }
        const paletteSize = readGifPaletteSize(outputPath);
        if (paletteSize !== null) {
          win?.webContents.send("convert:log", {
            level: "info",
            message: `输出调色板大小：${paletteSize} 色`
          });
        }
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


