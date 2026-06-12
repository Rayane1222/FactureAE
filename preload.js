// Safe bridge between the renderer (UI) and the main process.
// The renderer never touches the filesystem or DB directly.

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  loadData: () => ipcRenderer.invoke("store:load"),
  saveData: (data) => ipcRenderer.invoke("store:save", data),
  pickImage: () => ipcRenderer.invoke("dialog:pickImage"),
  exportPdf: (payload) => ipcRenderer.invoke("invoice:exportPdf", payload),
  exportData: () => ipcRenderer.invoke("data:export"),
  exportCsv: (payload) => ipcRenderer.invoke("data:exportCsv", payload),
  appInfo: () => ipcRenderer.invoke("app:info")
});
