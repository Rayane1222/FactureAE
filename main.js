const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const fs = require("fs");
const path = require("path");
const store = require("./store");

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: "FactureAE",
    icon: path.join(__dirname, "src", "icon.png"),
    backgroundColor: "#f3f4f6",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, "src", "index.html"));
}

app.whenReady().then(async () => {
  await store.init(app.getPath("userData"));
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// ---- IPC ----

ipcMain.handle("store:load", () => store.load());

ipcMain.handle("store:save", (_e, data) => {
  store.save(data);
  return true;
});

ipcMain.handle("app:info", () => ({
  version: app.getVersion(),
  dataDir: store.paths().DATA_DIR
}));

// Copy the data file to a user-chosen location (manual backup).
ipcMain.handle("data:export", async () => {
  const src = store.paths().DATA_FILE;
  const stamp = new Date().toISOString().slice(0, 10);
  const save = await dialog.showSaveDialog(mainWindow, {
    title: "Sauvegarder mes données",
    defaultPath: `facturae-sauvegarde-${stamp}.sqlite`,
    filters: [{ name: "Base de données SQLite", extensions: ["sqlite"] }]
  });
  if (save.canceled || !save.filePath) return { ok: false, canceled: true };
  try {
    fs.copyFileSync(src, save.filePath);
    return { ok: true, filePath: save.filePath };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Write a CSV string the renderer has prepared (invoice history for the accountant).
ipcMain.handle("data:exportCsv", async (_e, payload) => {
  const { content, suggestedName } = payload || {};
  const save = await dialog.showSaveDialog(mainWindow, {
    title: "Exporter l'historique en CSV",
    defaultPath: (suggestedName || "factures") + ".csv",
    filters: [{ name: "CSV", extensions: ["csv"] }]
  });
  if (save.canceled || !save.filePath) return { ok: false, canceled: true };
  try {
    // UTF-8 BOM so Excel (FR) shows accents correctly
    fs.writeFileSync(save.filePath, "﻿" + (content || ""), "utf8");
    return { ok: true, filePath: save.filePath };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Open an image and return it as a data URL (embedded, so invoices are self-contained)
ipcMain.handle("dialog:pickImage", async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: "Choisir une image",
    properties: ["openFile"],
    filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp"] }]
  });
  if (res.canceled || !res.filePaths.length) return null;
  const file = res.filePaths[0];
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === "jpg" ? "jpeg" : ext;
  const b64 = fs.readFileSync(file).toString("base64");
  return `data:image/${mime};base64,${b64}`;
});

// Render the invoice HTML in an offscreen window and print it to a real A4 PDF.
ipcMain.handle("invoice:exportPdf", async (_e, payload) => {
  const { bodyHtml, suggestedName } = payload;
  const css = fs.readFileSync(path.join(__dirname, "src", "invoice.css"), "utf8");
  let fontCss = "";
  try { fontCss = fs.readFileSync(path.join(__dirname, "src", "fonts.css"), "utf8"); } catch (e) { /* optional */ }

  const html =
    "<!DOCTYPE html><html lang=\"fr\"><head><meta charset=\"utf-8\">" +
    "<style>" + fontCss + "\n" + css + "</style></head><body class=\"pdf\">" +
    bodyHtml +
    "</body></html>";

  const save = await dialog.showSaveDialog(mainWindow, {
    title: "Enregistrer la facture en PDF",
    defaultPath: (suggestedName || "facture") + ".pdf",
    filters: [{ name: "PDF", extensions: ["pdf"] }]
  });
  if (save.canceled || !save.filePath) return { ok: false, canceled: true };

  const win = new BrowserWindow({
    show: false,
    webPreferences: { offscreen: true }
  });
  try {
    await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    const pdf = await win.webContents.printToPDF({
      pageSize: "A4",
      printBackground: true,
      margins: { marginType: "none" }
    });
    fs.writeFileSync(save.filePath, pdf);
    return { ok: true, filePath: save.filePath };
  } catch (err) {
    return { ok: false, error: String(err) };
  } finally {
    win.destroy();
  }
});
