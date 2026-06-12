// Local persistence backed by a real SQLite database (sql.js — SQLite compiled
// to WebAssembly). No native modules, no node-gyp, 100% offline. The database
// lives in one file under the OS userData dir and is openable by any SQLite
// tool (DB Browser for SQLite, etc.).
//
// The renderer is unchanged: it still calls load()/save() with the same plain
// object shape. This module maps that object to/from a normalized schema:
//   settings(key,value)            profile(id=1, columns)
//   sequence(id=1, next, format)   clients(...)         templates(id,name,payload)
//   invoices(... + client/footer JSON snapshots)   invoice_items(invoice_id, idx, ...)
//
// On first run it migrates an existing facturae.json into the database and keeps
// the JSON file as a safety backup.

const fs = require("fs");
const path = require("path");
const initSqlJs = require("sql.js");

let DATA_DIR = null;
let DB_FILE = null;
let LEGACY_JSON = null;
let IMAGES_DIR = null;
let BACKUP_DIR = null;

let SQL = null;   // sql.js module
let db = null;    // open database

// ---- column definitions (single source of truth) ----
const PROFILE_COLS = [
  "displayName", "logo", "signature", "registreNational", "adresse", "ice", "if",
  "taxeProfessionnelle", "cnie", "tel", "mail", "defaultCurrency",
  "defaultCurrencyLabel", "defaultLegalMention", "defaultFootnote"
];
const CLIENT_COLS = ["id", "name", "adresse", "ice", "extraIdLabel", "extraIdValue", "notes"];
const INVOICE_SCALARS = [
  "id", "number", "numberCounter", "manualNumber", "sequenceConsumed",
  "date", "dueDate", "paymentTerms", "invoiceStyle", "logoSize",
  "currency", "currencyLabel", "centimesLabel",
  "legalMention", "footnote", "arretePrefix", "netLabel",
  "amountWords", "amountWordsAuto", "logo", "signature",
  "paymentStatus", "status", "total", "createdAt", "updatedAt"
];
// keys handled explicitly (everything else on an invoice goes into `extra` JSON)
const INVOICE_KNOWN = new Set(INVOICE_SCALARS.concat(["client", "footer", "items"]));
const BOOL_COLS = new Set(["manualNumber", "sequenceConsumed", "amountWordsAuto"]);

function q(id) { return '"' + id + '"'; }

// Default data — pre-filled from the user's real sample invoice. All editable.
function defaultData() {
  return {
    version: 1,
    profile: {
      displayName: "Auto-entrepreneur",
      logo: "",
      signature: "",
      registreNational: "003064113000055",
      adresse: "159 Rue Zoubeir Bnou Al Aouam R.N. Casablanca",
      ice: "003064113000055",
      if: "97622965",
      taxeProfessionnelle: "31301741",
      cnie: "BE202290",
      tel: "06 61 21 08 27",
      mail: "akfabdelouahab@gmail.com",
      defaultCurrency: "MAD",
      defaultCurrencyLabel: "dirhams",
      defaultLegalMention: "Montant en dirhams (Hors champ de la TVA¹)",
      defaultFootnote: "¹ Art 89 – II – 1° - c, Code Général des Impôts"
    },
    clients: [
      {
        id: "c-sample",
        name: "RAHMOUNI AUTO SERVICE",
        adresse: "274, BD BORDEAUX CASABLANCA",
        ice: "001535874000066",
        extraIdLabel: "",
        extraIdValue: "",
        notes: ""
      }
    ],
    invoices: [],
    templates: [],
    sequence: { next: 33, format: "000 0NN" },
    settings: { language: "fr", theme: "light", invoiceStyle: "modern", logoSize: "medium" }
  };
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS sequence (id INTEGER PRIMARY KEY CHECK(id=1), next INTEGER, format TEXT);
CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK(id=1),
  ${PROFILE_COLS.map((c) => q(c) + " TEXT").join(", ")}
);
CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY, name TEXT, adresse TEXT, ice TEXT,
  extraIdLabel TEXT, extraIdValue TEXT, notes TEXT
);
CREATE TABLE IF NOT EXISTS templates (id TEXT PRIMARY KEY, name TEXT, payload TEXT);
CREATE TABLE IF NOT EXISTS invoices (
  ${INVOICE_SCALARS.map((c) => q(c) + (c === "total" ? " REAL" : (BOOL_COLS.has(c) || c === "numberCounter" ? " INTEGER" : " TEXT"))).join(",\n  ")},
  client TEXT, footer TEXT, extra TEXT, sortOrder INTEGER,
  PRIMARY KEY (id)
);
CREATE TABLE IF NOT EXISTS invoice_items (
  invoice_id TEXT, idx INTEGER, designation TEXT, quantite TEXT, prixUnitaire REAL,
  PRIMARY KEY (invoice_id, idx)
);
`;

async function init(userDataPath) {
  DATA_DIR = userDataPath;
  DB_FILE = path.join(DATA_DIR, "facturae.sqlite");
  LEGACY_JSON = path.join(DATA_DIR, "facturae.json");
  IMAGES_DIR = path.join(DATA_DIR, "images");
  BACKUP_DIR = path.join(DATA_DIR, "backups");
  for (const d of [DATA_DIR, IMAGES_DIR, BACKUP_DIR]) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  }

  const wasmBinary = fs.readFileSync(
    path.join(__dirname, "node_modules", "sql.js", "dist", "sql-wasm.wasm")
  );
  SQL = await initSqlJs({ wasmBinary });

  if (fs.existsSync(DB_FILE)) {
    db = new SQL.Database(fs.readFileSync(DB_FILE));
    db.run(SCHEMA); // ensure tables exist (idempotent)
  } else {
    db = new SQL.Database();
    db.run(SCHEMA);
    // migrate a legacy JSON store if present, else seed defaults
    let seed = defaultData();
    if (fs.existsSync(LEGACY_JSON)) {
      try {
        seed = mergeDefaults(JSON.parse(fs.readFileSync(LEGACY_JSON, "utf8")));
        // keep a timestamped copy of the legacy file as a safety net
        fs.copyFileSync(LEGACY_JSON, path.join(BACKUP_DIR, "facturae-legacy-" + stamp() + ".json"));
      } catch (e) { seed = defaultData(); }
    }
    writeAll(seed);
    flush();
  }
  return load();
}

// shallow-merge defaults so new keys appear after upgrades (mirrors old behaviour)
function mergeDefaults(data) {
  const d = defaultData();
  return {
    ...d,
    ...data,
    profile: { ...d.profile, ...(data.profile || {}) },
    sequence: { ...d.sequence, ...(data.sequence || {}) },
    settings: { ...d.settings, ...(data.settings || {}) }
  };
}

// ---- query helpers ----
function queryAll(sql, params) {
  const stmt = db.prepare(sql);
  if (params) stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}
function run(sql, params) { db.run(sql, params || []); }

// ---- LOAD: database -> renderer object ----
function load() {
  try {
    const d = defaultData();

    // settings
    const settings = { ...d.settings };
    queryAll("SELECT key, value FROM settings").forEach((r) => { settings[r.key] = r.value; });

    // profile
    const prow = queryAll("SELECT * FROM profile WHERE id=1")[0];
    const profile = { ...d.profile };
    if (prow) PROFILE_COLS.forEach((c) => { profile[c] = prow[c] == null ? "" : prow[c]; });

    // sequence
    const srow = queryAll("SELECT next, format FROM sequence WHERE id=1")[0];
    const sequence = srow ? { next: Number(srow.next), format: srow.format } : { ...d.sequence };

    // clients
    const clients = queryAll("SELECT * FROM clients ORDER BY rowid ASC").map((r) => ({
      id: r.id, name: r.name || "", adresse: r.adresse || "", ice: r.ice || "",
      extraIdLabel: r.extraIdLabel || "", extraIdValue: r.extraIdValue || "", notes: r.notes || ""
    }));

    // templates
    const templates = queryAll("SELECT * FROM templates ORDER BY rowid ASC").map((r) => {
      let payload = {};
      try { payload = JSON.parse(r.payload || "{}"); } catch (e) { payload = {}; }
      return { id: r.id, name: r.name, ...payload };
    });

    // invoices (+ items)
    const invoices = queryAll("SELECT * FROM invoices ORDER BY sortOrder ASC, rowid ASC")
      .map((r) => mapInvoiceRow(r));

    return { version: 1, profile, clients, invoices, templates, sequence, settings };
  } catch (e) {
    return defaultData();
  }
}

function mapInvoiceRow(r) {
  const inv = {};
  INVOICE_SCALARS.forEach((c) => {
    let v = r[c];
    if (BOOL_COLS.has(c)) v = !!v;
    else if (c === "total") v = v == null ? 0 : Number(v);
    else if (c === "numberCounter") v = v == null ? null : Number(v);
    else v = v == null ? "" : v;
    inv[c] = v;
  });
  inv.client = safeJson(r.client, { id: "", name: "", adresse: "", ice: "", extraLabel: "", extraValue: "" });
  inv.footer = safeJson(r.footer, {});
  const extra = safeJson(r.extra, {});
  Object.assign(inv, extra);
  inv.items = queryAll("SELECT idx, designation, quantite, prixUnitaire FROM invoice_items WHERE invoice_id=? ORDER BY idx ASC", [r.id])
    .map((it) => ({
      designation: it.designation || "",
      quantite: it.quantite === "" || it.quantite == null ? "" : (isNaN(Number(it.quantite)) ? "" : Number(it.quantite)),
      prixUnitaire: Number(it.prixUnitaire) || 0
    }));
  return inv;
}

function safeJson(s, fallback) { try { return s ? JSON.parse(s) : fallback; } catch (e) { return fallback; } }

// ---- SAVE: renderer object -> database ----
function save(data) {
  backup();
  db.run("BEGIN");
  try {
    writeAll(data);
    db.run("COMMIT");
  } catch (e) {
    db.run("ROLLBACK");
    throw e;
  }
  flush();
  return true;
}

function writeAll(data) {
  const d = mergeDefaults(data || {});

  // wipe (small dataset — simplest correct strategy)
  ["settings", "profile", "sequence", "clients", "templates", "invoices", "invoice_items"]
    .forEach((t) => run("DELETE FROM " + t));

  // settings
  Object.keys(d.settings).forEach((k) =>
    run("INSERT INTO settings(key,value) VALUES(?,?)", [k, String(d.settings[k])]));

  // profile (single row)
  run(
    "INSERT INTO profile(id," + PROFILE_COLS.map(q).join(",") + ") VALUES(1," + PROFILE_COLS.map(() => "?").join(",") + ")",
    PROFILE_COLS.map((c) => str(d.profile[c]))
  );

  // sequence
  run("INSERT INTO sequence(id,next,format) VALUES(1,?,?)", [Number(d.sequence.next) || 0, d.sequence.format || "000 0NN"]);

  // clients
  (d.clients || []).forEach((c) =>
    run("INSERT INTO clients(" + CLIENT_COLS.join(",") + ") VALUES(" + CLIENT_COLS.map(() => "?").join(",") + ")",
      CLIENT_COLS.map((k) => str(c[k]))));

  // templates
  (d.templates || []).forEach((tp) => {
    const { id, name, ...rest } = tp;
    run("INSERT INTO templates(id,name,payload) VALUES(?,?,?)", [id, name || "", JSON.stringify(rest)]);
  });

  // invoices + items
  (d.invoices || []).forEach((inv, i) => {
    const cols = INVOICE_SCALARS.concat(["client", "footer", "extra", "sortOrder"]);
    const extra = {};
    Object.keys(inv).forEach((k) => { if (!INVOICE_KNOWN.has(k)) extra[k] = inv[k]; });
    const vals = INVOICE_SCALARS.map((c) => {
      if (BOOL_COLS.has(c)) return inv[c] ? 1 : 0;
      if (c === "total") return Number(inv[c]) || 0;
      if (c === "numberCounter") return inv[c] == null ? null : Number(inv[c]);
      return inv[c] == null ? null : String(inv[c]);
    }).concat([
      JSON.stringify(inv.client || {}),
      JSON.stringify(inv.footer || {}),
      JSON.stringify(extra),
      i
    ]);
    run("INSERT INTO invoices(" + cols.join(",") + ") VALUES(" + cols.map(() => "?").join(",") + ")", vals);
    (inv.items || []).forEach((it, idx) =>
      run("INSERT INTO invoice_items(invoice_id,idx,designation,quantite,prixUnitaire) VALUES(?,?,?,?,?)",
        [inv.id, idx, str(it.designation), it.quantite === "" || it.quantite == null ? "" : String(it.quantite), Number(it.prixUnitaire) || 0]));
  });
}

function str(v) { return v == null ? "" : String(v); }

// ---- persistence to disk (export the in-memory DB) ----
function flush() {
  const data = Buffer.from(db.export());
  fs.writeFileSync(DB_FILE, data);
}

function stamp() { return new Date().toISOString().replace(/[:.]/g, "-"); }

function backup() {
  try {
    if (fs.existsSync(DB_FILE)) {
      fs.copyFileSync(DB_FILE, path.join(BACKUP_DIR, "facturae-" + stamp() + ".sqlite"));
      pruneBackups(20);
    }
  } catch (e) { /* non-fatal */ }
}

function pruneBackups(keep) {
  try {
    const files = fs.readdirSync(BACKUP_DIR)
      .filter((f) => f.startsWith("facturae-") && f.endsWith(".sqlite"))
      .sort();
    while (files.length > keep) {
      fs.unlinkSync(path.join(BACKUP_DIR, files.shift()));
    }
  } catch (e) { /* ignore */ }
}

function paths() {
  return { DATA_DIR, DATA_FILE: DB_FILE, DB_FILE, IMAGES_DIR, BACKUP_DIR };
}

module.exports = { init, load, save, defaultData, paths };
