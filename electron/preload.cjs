const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("cv2gif", {
  getFilePath: (file) => webUtils.getPathForFile(file),
  window: {
    minimize: () => ipcRenderer.invoke("window:minimize"),
    maximize: () => ipcRenderer.invoke("window:toggleMaximize"),
    close: () => ipcRenderer.invoke("window:close")
  },
  convertToGif: (payload) => ipcRenderer.invoke("convert:gif", payload),
  probeMedia: (inputPath) => ipcRenderer.invoke("media:probe", inputPath),
  openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url),
  onConvertLog: (callback) => {
    const handler = (_event, data) => callback?.(data);
    ipcRenderer.on("convert:log", handler);
    return () => ipcRenderer.removeListener("convert:log", handler);
  },
  onConvertDone: (callback) => {
    const handler = (_event, data) => callback?.(data);
    ipcRenderer.on("convert:done", handler);
    return () => ipcRenderer.removeListener("convert:done", handler);
  }
});
