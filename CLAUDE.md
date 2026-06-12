# CLAUDE.md — FactureAE

Project guidance for Claude Code. Read this first.

## What this is
Offline desktop app (Windows) that generates French invoices ("factures") for a Moroccan auto-entrepreneur who bills a Canadian client. The invoice layout reproduces a real sample the user provided. The app is in production-personal use by one user.

## Hard constraints (do not break these)
- **100% offline at runtime.** No server, no backend, no network calls. Internet is only acceptable during `npm install` / `npm run dist`.
- **Single Windows .exe** distribution via electron-builder (NSIS installer).
- **All data stored locally** in the OS userData dir. No cloud.
- **Every element of the invoice must stay editable** in the UI before export (logo, profile, client, line items, prices, dates, number, legal mentions, footer, amount-in-words).
- **No native Node modules.** Persistence is **SQLite via `sql.js` (SQLite compiled to WebAssembly)** — a real relational DB file, but *not* a native module (avoids `node-gyp`/electron-rebuild pain). Do NOT switch to better-sqlite3 / native sqlite. The DB is gated behind the `load()/save()` contract in `store.js`: `load()` returns the same plain object the renderer expects, `save(obj)` writes it back. `store.init()` is async (it loads the wasm). The `sql-wasm.wasm` is `asarUnpack`ed for packaged builds.
- **No `localStorage`/`sessionStorage`** anywhere. State lives in memory (renderer) and the JSON store (main).

## Commands
```bash
npm install        # downloads Electron (first run only)
npm start          # launch the app (electron .)
npm run dist       # build Windows installer into dist/  (run on Windows)
```
Tests are plain node scripts (no framework). Example:
```bash
node -e "const W=require('./src/numberToWords.js'); console.log(W.toFrenchWords(79000))"
```

## Architecture
Electron, `contextIsolation: true`, `nodeIntegration: false`. Three processes:
- **main.js** — owns the filesystem, the SQLite store, image picking, PDF export (`printToPDF`), CSV/data export. All IPC handlers live here. `app.whenReady` awaits `store.init()`.
- **preload.js** — exposes a tiny, explicit `window.api` bridge. The renderer never touches fs/DB directly.
- **src/renderer.js** — all UI logic, live preview, state (`DATA` = whole store, `DRAFT` = invoice being edited).

### Key design decision: one template drives preview AND PDF
`src/invoice.js` builds the invoice HTML from a model; `src/invoice.css` styles it. The **live preview** injects this HTML, and **PDF export** (in `main.js`) loads the same HTML+CSS into an offscreen window and calls `printToPDF`. Preview and PDF can therefore never diverge. If you change invoice layout, change it once in `invoice.js`/`invoice.css`.

### Invoice snapshotting
When an invoice is saved, it stores its own copy of the profile/footer, client block, currency, and mentions. Editing your profile or a client later must NOT alter past invoices. Preserve this.

## File map
```
main.js               IPC, window, PDF/CSV/data export
preload.js            window.api bridge
store.js              SQLite (sql.js/WASM) persistence — normalized schema, JSON→SQLite migration, auto-backups, default data; async init
src/index.html        UI shell (tabs: Facture / Profil / Clients / Historique / Tableau de bord)
src/app.css           app chrome styles
src/invoice.css       A4 document styles (preview + PDF) — includes @page + multi-page break rules
src/fonts.css         embedded Liberation Sans (base64 @font-face) — inlined into PDF export too
src/invoice.js        builds invoice HTML from a model (UMD: window.InvoiceTemplate / require)
src/renderer.js       UI logic, live preview, history, dashboard, templates
src/i18n.js           FR/EN dictionary (window.I18N), data-i18n attributes in index.html
src/format.js         FR number/date/invoice-number formatting (window.FRFormat / require)
src/numberToWords.js  French number-to-words (window.FRWords / require)
preview-sample.html   static render of a sample invoice (open in a browser)
dashboard-sample.html static render of the dashboard
```

## Conventions
- **UMD pattern** for `format.js`, `numberToWords.js`, `invoice.js`, `i18n.js`: they attach to `window.*` in the browser and support `require()` in node so they can be unit-tested headlessly. Keep this dual-mode export when editing them.
- **i18n**: UI chrome is translatable via `data-i18n` / `data-i18n-html` / `data-i18n-ph` attributes resolved by `I18N.apply(lang)`. The **invoice document itself stays French** (it's a Moroccan legal document). Add new UI strings to the dict in `i18n.js` and reference them via `t('key')` for dynamic strings.
- **French formatting**: amounts as `79 000,00` (space thousands sep, comma decimal) via `FRFormat.money`. Dates `JJ/MM/AAAA`.
- **Number-to-words** is traditional French hyphenation (matches the sample). It's covered by ~35 known-value cases; if you touch `numberToWords.js`, re-run them (see the test snippet in the README/commit history). Edge cases: quatre-vingts/cent plural rules, "et un"/"et onze", `mille` invariable.
- **Images** (logo/signature) are stored as base64 data URLs embedded in the invoice/profile, so invoices are self-contained and render in the data-URL PDF context. Don't switch to file paths — they won't resolve in `printToPDF`.
- **CSP** is set in `index.html` (`default-src 'self'; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'`). If you add resources, update it; never add remote origins.

## Data model (SQLite — `facturae.sqlite` in userData)
Tables: `settings(key,value)`, `profile` (one row, columns), `sequence(id=1,next,format)`, `clients`, `templates(id,name,payload)`, `invoices` (scalar columns + `client`/`footer`/`extra` JSON snapshots + `sortOrder`), `invoice_items(invoice_id,idx,designation,quantite,prixUnitaire)`. `store.load()` reassembles these into the object below; `store.save()` rewrites all tables in a transaction then exports the DB to disk. The conceptual model the renderer sees:
- `profile` — single auto-entrepreneur identity + defaults (currency, legal mention, footnote, logo, signature).
- `clients[]` — id, name, adresse, ice (optional), extraIdLabel/Value (for non-Moroccan IDs).
- `invoices[]` — number, date, client snapshot, footer/profile snapshot, currency + labels, items, total, amountWords, legalMention, footnote, `paymentStatus` ("unpaid"/"paid"), status, timestamps.
- `line items` — designation (multi-line; `**bold**` markup supported), quantite, prixUnitaire (total computed = qty × pu).
- `templates[]` — named reusable {client, items, currency, mentions} for recurring invoices.
- `sequence` — `next` counter + `format` ("000 0NN").
- `settings` — `language` ("fr"/"en").

## Features already implemented
Editor + live preview, PDF export (multi-page safe, embedded font), profiles, client directory, recurring templates, invoice history (open/duplicate/delete), paid/unpaid tracking + summary, multi-currency (MAD/CAD/USD/EUR) with auto French amount-in-words, FR/EN UI, automatic + manual JSON backups, accountant CSV export, revenue dashboard (pure-SVG monthly chart + top clients, year/currency filters).

**Reform (see `REFORM.md`):** token-driven UI with **light/dark theme** (`settings.theme`), two invoice styles — **Modern** (`.invoice.modern`) and **Classic** (the original sample, `.invoice.classic`) — chosen per-invoice via a segmented toggle and stored as `invoiceStyle`; per-invoice **logo size** (`logoSize`: small/medium/large → `logo-sm`/`logo-lg` root class); **due-date / payment-terms** fields (`dueDate`, `paymentTerms`); generated **app icon** (`scripts/make-icon.js` → `build/icon.png` + `src/icon.png`); polished dashboard + onboarding empty states; **persistence migrated to SQLite** (sql.js/WASM).

### Conventions added by the reform
- **Theming**: app chrome is fully CSS-variable driven; light tokens in `:root`, dark overrides under `[data-theme="dark"]` (set on `<html>` by `applyTheme`). The invoice **document** is always paper-white — never theme it.
- **Invoice styles**: `invoice.js` `build(model)` dispatches on `model.style` (`"modern"`/`"classic"`, default modern). Classic markup/CSS is the original sample and must stay faithful; restyle only under `.invoice.modern`. Legacy saved invoices (no `invoiceStyle`) reopen as classic on purpose.

## Possible next work (not yet built)
Email-the-PDF, multiple invoice color accents, code signing for the installer.

## Gotchas
- The invoice "amount in words" auto-generates but is user-editable; the original paper sample actually had a words/figures mismatch — that's why the field is overridable. Don't force-sync it.
- Legal mentions ("Hors champ de la TVA", "Art 89…") are Morocco/fiscal-specific and editable per invoice; don't hard-code them. (Not tax advice — the user confirms wording with an accountant.)
- `npm run dist` must run on Windows (or with Windows build tooling) to emit a `.exe`.
