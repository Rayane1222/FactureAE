# FactureAE — UI/UX & Output Reform

A redesign of both the **application interface** and the **invoice output**, plus
four feature additions. Everything respects the hard constraints in `CLAUDE.md`
(100% offline, no native modules, no localStorage, one template drives preview +
PDF, invoice document stays French).

## What changed, step by step

### Foundation
1. **Design-token system** (`src/app.css`) — a full set of CSS variables for
   surfaces, ink, brand (indigo/violet), semantic colours, radius, shadows and a
   focus ring. Two palettes: default light and `[data-theme="dark"]`.
2. **Dark mode** — a sun/moon toggle in the top bar. The chosen theme is saved in
   `settings.theme` and restored on launch. The invoice *document* always stays
   paper-white (it is a print artifact); only the app chrome themes.

### App interface
3. **Top bar** — gradient indigo bar, pill tab navigation, branded logo mark,
   icon buttons for theme/language.
4. **Cards & forms** — softer cards with section accents, modern inputs with a
   focus ring, custom select chevron, restyled checkboxes, line-item rows that
   highlight on focus.
5. **Lists, badges, toast** — elevated rows, pill status badges, animated toast.
6. **Dashboard** — gradient stat cards with accent flourishes, an SVG bar chart
   with gridlines and a gradient fill, gradient top-client bars.
7. **Empty states / onboarding** — illustrated empty states for History and
   Clients, with a "Create an invoice" call to action on the empty history.

### Invoice output
8. **Modern invoice style** (`.invoice.modern` in `src/invoice.css`,
   `buildModern` in `src/invoice.js`) — full-bleed indigo header band with
   FACTURE title + number + dates, a "Facturé à" card, a clean accent-header
   table with zebra rows, a gradient total box, and a muted legal footer with an
   accent rule.
9. **Classic style preserved** (`.invoice.classic`, `buildClassic`) — the exact
   original paper-sample layout, byte-for-byte in structure.
10. **Per-invoice style toggle** — a segmented *Modern / Classic* control above the
    live preview. The choice is stored on each invoice (`invoiceStyle`) so saved
    invoices keep their look. The default for new invoices is `settings.invoiceStyle`
    (`"modern"`); invoices saved before this reform reopen as **classic** so their
    appearance never changes.

### Features
11. **Due date / payment terms** — two optional fields (`dueDate`,
    `paymentTerms`) on the invoice, rendered in both styles (échéance in the
    header, terms as a highlighted note).
12. **App icon** — `scripts/make-icon.js` generates a 256×256 PNG with zero
    dependencies (built-in `zlib` only) into `build/icon.png` (installer) and
    `src/icon.png` (runtime window). Wired in `main.js` and `package.json`.

## Data model additions (JSON store)
- `settings.theme` — `"light" | "dark"`.
- `settings.invoiceStyle` — default style for new invoices.
- per-invoice: `invoiceStyle`, `dueDate`, `paymentTerms`.
All are additive; `store.load()`'s shallow-merge backfills `settings` defaults on
existing stores, and missing per-invoice fields degrade gracefully.

## Regenerating the icon
```bash
node scripts/make-icon.js
```

## Follow-up fixes & database migration (round 2)

13. **Modern invoice overflow fixed** — body elements had `width:100%` *plus*
    `14mm` side margins, overflowing the A4 page by 28mm and clipping the header
    band/table on the right. The modern invoice now uses body **padding** with a
    **full-bleed header** via negative margins (`.invoice.modern { padding: 0 14mm 12mm }`,
    `.m-top { margin: 0 -14mm 9mm }`).
14. **Logo size control** — a *Small / Medium / Large* selector (`f-logo-size`) in
    the Header card. Applies a `logo-sm`/`logo-lg` class on the invoice root for
    both styles; stored per invoice (`logoSize`) and remembered as a default
    (`settings.logoSize`).
15. **Persistence migrated from JSON to SQLite** — `store.js` now uses **sql.js**
    (SQLite compiled to WebAssembly): a real `.sqlite` database, openable in any
    SQLite tool, with **no native modules** and 100% offline. Normalized schema:
    `settings`, `profile`, `sequence`, `clients`, `templates`, `invoices`, and a
    **normalized `invoice_items`** table. Snapshotted `client`/`footer` are stored
    as JSON columns on each invoice (by design — invoice snapshotting), plus an
    `extra` JSON column for forward-compatibility. The renderer is unchanged: the
    same `load()/save()` object contract is preserved. On first run an existing
    `facturae.json` is **migrated automatically** and kept as a backup (timestamped
    copy in `backups/`). `store.init()` is now async (sql.js loads the wasm);
    `main.js` awaits it. Rolling `.sqlite` backups before every save (keeps 20).

## Verification done
- `node --check` on every JS file.
- Headless render of both invoice styles via `require('./src/invoice.js')`:
  totals, due date, payment terms, and style class all present; missing-style
  defaults to modern.
- All new DOM ids confirmed present in `index.html`.

> Note: a live Electron boot could not be run in the build sandbox (the Electron
> binary isn't downloaded here), so launch once with `npm start` on your machine
> to eyeball the result. Nothing in the changes touches the offline/IPC contract.
