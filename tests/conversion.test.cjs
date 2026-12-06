const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Module = require("node:module");
const { spawnSync } = require("node:child_process");

const handlers = new Map();
const trusted = { url: "http://localhost:5173/" };
const event = { senderFrame: trusted, sender: { mainFrame: trusted } };
const logs = [];
const originalLoad = Module._load;
const stub = {
  app: { isPackaged: false, whenReady: () => new Promise(() => {}), on() {} },
  BrowserWindow: { fromWebContents: () => ({ webContents: { send: (...args) => logs.push(args) } }) },
  ipcMain: { handle: (channel, callback) => handlers.set(channel, callback) },
  shell: { openExternal: async () => {} }
};
const originalDevUrl = process.env.VITE_DEV_SERVER_URL;
process.env.VITE_DEV_SERVER_URL = trusted.url;
Module._load = function (id, ...args) {
  return id === "electron" ? stub : originalLoad.call(this, id, ...args);
};
try { require("../electron/main.cjs"); } finally {
  Module._load = originalLoad;
  if (originalDevUrl === undefined) delete process.env.VITE_DEV_SERVER_URL;
  else process.env.VITE_DEV_SERVER_URL = originalDevUrl;
}

const root = path.resolve(__dirname, "..");
const ffmpeg = path.join(root, "ffmpeg", "ffmpeg.exe");
const ffprobe = path.join(root, "ffmpeg", "ffprobe.exe");
const mediaTools = fs.existsSync(ffmpeg) && fs.existsSync(ffprobe);
const invoke = (channel, ...args) => handlers.get(channel)(event, ...args);

test("IPC rejects untrusted renderer and non-HTTPS external links", async () => {
  const bad = { senderFrame: { url: "https://example.org/" }, sender: { mainFrame: trusted } };
  assert.throws(() => handlers.get("shell:openExternal")(bad, "https://example.org/"), /untrusted_ipc_sender/);
  assert.equal(await invoke("shell:openExternal", "file:///C:/Windows/notepad.exe"), false);
  assert.equal(await invoke("shell:openExternal", "https://github.com/"), true);
  assert.equal((await invoke("media:probe", "https://example.org/video.mp4")).error, "invalid_input_file");
});

test("real APNG/video batch conversion, alpha, frame counts and overwrite protection", { skip: !mediaTools }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cv2gif-test-"));
  const run = (exe, args) => {
    const r = spawnSync(exe, args, { encoding: "utf8", windowsHide: true, maxBuffer: 10 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr || String(r.error));
    return r.stdout;
  };
  try {
    const apng = path.join(tmp, "transparent.png");
    const mp4 = path.join(tmp, "video.mp4");
    const a = path.join(tmp, "transparent.gif");
    const b = path.join(tmp, "video.gif");
    // Create moving opaque and transparent regions without copyrighted fixtures.
    run(ffmpeg, ["-v","error","-f","lavfi","-i","testsrc2=size=48x48:rate=8:duration=1",
      "-vf","format=rgba,colorkey=0x000000:0.2:0.0","-plays","0","-f","apng",apng]);
    run(ffmpeg, ["-v","error","-f","lavfi","-i","testsrc2=size=48x48:rate=8:duration=1",
      "-c:v","libx264","-pix_fmt","yuv420p",mp4]);
    const settings = { fps: 8, scale: 1, colors: 128, followSourceFps: true };
    const probe = await invoke("media:probe", apng);
    assert.equal(probe.width, 48);
    const outputs = await Promise.all([
      invoke("convert:gif", { inputPath: apng, outputPath: a, settings }),
      invoke("convert:gif", { inputPath: mp4, outputPath: b, settings })
    ]);
    assert.equal(outputs[0].outputPath, a);
    for (const output of [a,b]) {
      const data = fs.readFileSync(output);
      assert.equal(data.subarray(0,3).toString(), "GIF");
      const frames = JSON.parse(run(ffprobe, ["-v","error","-count_frames","-select_streams","v:0","-show_entries","stream=nb_read_frames,width,height","-of","json",output])).streams[0];
      assert.ok(Number(frames.nb_read_frames) > 1, "GIF should contain animated frames");
      assert.equal(frames.width,48);
      assert.equal(frames.height,48);
    }
    // Decode alpha separately using ffmpeg output statistics.
    const alpha = spawnSync(ffmpeg, ["-v","error","-i",a,"-vf","alphaextract","-frames:v","1","-f","rawvideo","-pix_fmt","gray","pipe:1"], { windowsHide:true });
    assert.equal(alpha.status, 0, String(alpha.stderr));
    assert.ok(alpha.stdout.some(x => x === 0), "GIF contains transparent pixels");
    assert.ok(alpha.stdout.some(x => x === 255), "GIF contains opaque pixels");
    const old = fs.readFileSync(a);
    await assert.rejects(invoke("convert:gif", { inputPath: apng, outputPath: a, settings }), /output_already_exists/);
    assert.deepEqual(fs.readFileSync(a),old);
    await assert.rejects(invoke("convert:gif", { inputPath: apng, outputPath: path.join(os.tmpdir(),"outside.gif"), settings }), /invalid_output_path/);
  } finally { fs.rmSync(tmp,{recursive:true,force:true}); }
});
