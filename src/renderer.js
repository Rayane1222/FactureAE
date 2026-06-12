/* FactureAE renderer — editor, live preview, persistence, history. */
"use strict";

const $ = (id) => document.getElementById(id);
const money = (n) => FRFormat.money(n, 2);

let DATA = null;     // full persisted store
let DRAFT = null;    // invoice currently being edited

// ---------- boot ----------
window.addEventListener("DOMContentLoaded", async () => {
  DATA = await window.api.loadData();
  DRAFT = newDraft();
  applyTheme((DATA.settings && DATA.settings.theme) || "light");
  applyLang((DATA.settings && DATA.settings.language) || "fr");
  wireTabs();
  wireToolbar();
  wireEditor();
  wireProfile();
  wireLang();
  wireTheme();
  wireStyleToggle();
  wireHistory();
  wireDashboard();
  wireTemplates();
  fillEditor();
  refreshPreview();
  renderClientSelect();
  renderTemplateSelect();
  window.addEventListener("resize", scalePreview);
});

const t = (k) => window.I18N.t(k);

function applyLang(lang) {
  window.I18N.apply(lang);
  const btn = $("btn-lang");
  if (btn) btn.textContent = (window.I18N.lang === "fr") ? "EN" : "FR";
}

// ---------- theme (light / dark) ----------
const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

function applyTheme(theme) {
  const t = (theme === "dark") ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", t);
  const btn = $("btn-theme");
  if (btn) btn.innerHTML = (t === "dark") ? SUN_SVG : MOON_SVG;
}

function wireTheme() {
  $("btn-theme").addEventListener("click", () => {
    const next = (document.documentElement.getAttribute("data-theme") === "dark") ? "light" : "dark";
    DATA.settings.theme = next;
    applyTheme(next);
    persist();
  });
}

// ---------- invoice style (modern / classic) ----------
function applyStyleToggle() {
  document.querySelectorAll("#style-seg button").forEach((b) => {
    b.classList.toggle("active", b.dataset.style === (DRAFT.invoiceStyle || "modern"));
  });
}

function wireStyleToggle() {
  document.querySelectorAll("#style-seg button").forEach((b) => {
    b.addEventListener("click", () => {
      DRAFT.invoiceStyle = b.dataset.style;
      if (DATA.settings) DATA.settings.invoiceStyle = b.dataset.style; // remember preference
      applyStyleToggle();
      refreshPreview();
      persist();
    });
  });
}

function wireLang() {
  $("btn-lang").addEventListener("click", () => {
    const next = (window.I18N.lang === "fr") ? "en" : "fr";
    DATA.settings.language = next;
    applyLang(next);
    persist();
    // refresh dynamic content + thumbs to the new language
    setThumb("logo-thumb", DRAFT.logo, t("noLogo"));
    setThumb("sig-thumb", DRAFT.signature, t("noSignature"));
    renderClientSelect();
    renderTemplateSelect();
    if ($("view-clients").classList.contains("active")) renderClientsList();
    if ($("view-historique").classList.contains("active")) renderHistory();
    if ($("view-dashboard").classList.contains("active")) renderDashboard();
  });
}

// ---------- draft model ----------
function uid(prefix) {
  return (prefix || "id") + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function footerFromProfile(p) {
  return {
    autoEntrepreneur: p.registreNational, cnie: p.cnie, adresse: p.adresse,
    ice: p.ice, if: p.if, taxe: p.taxeProfessionnelle, tel: p.tel, mail: p.mail
  };
}

function newDraft() {
  const p = DATA.profile;
  return {
    id: null,
    manualNumber: false,
    sequenceConsumed: false,
    numberCounter: DATA.sequence.next,
    number: FRFormat.invoiceNumber(DATA.sequence.next, DATA.sequence.format),
    date: todayISO(),
    dueDate: "",
    paymentTerms: "",
    invoiceStyle: (DATA.settings && DATA.settings.invoiceStyle) || "modern",
    logoSize: (DATA.settings && DATA.settings.logoSize) || "medium",
    client: { id: "", name: "", adresse: "", ice: "", extraLabel: "", extraValue: "" },
    items: [{ designation: "", quantite: 1, prixUnitaire: 0 }],
    currency: p.defaultCurrency || "MAD",
    currencyLabel: p.defaultCurrencyLabel,
    centimesLabel: "centimes",
    legalMention: p.defaultLegalMention,
    footnote: p.defaultFootnote,
    arretePrefix: "ARRÊTÉ LA PRÉSENTE FACTURE À LA SOMME DE :",
    netLabel: "Total Net à payer",
    amountWords: "",
    amountWordsAuto: true,
    logo: p.logo,
    signature: p.signature,
    footer: footerFromProfile(p),
    status: "draft"
  };
}

function buildModel(d) {
  return {
    style: d.invoiceStyle || "modern",
    logoSize: d.logoSize || "medium",
    logo: d.logo,
    date: FRFormat.dateFR(d.date),
    dueDate: d.dueDate ? FRFormat.dateFR(d.dueDate) : "",
    paymentTerms: d.paymentTerms || "",
    number: d.number,
    client: d.client,
    items: d.items,
    legalMention: d.legalMention,
    netLabel: d.netLabel,
    arretePrefix: d.arretePrefix,
    amountWords: d.amountWords,
    footnote: d.footnote,
    signature: d.signature,
    footer: d.footer
  };
}

function currentTotal() {
  return InvoiceTemplate.grandTotal(DRAFT.items);
}

const CURRENCIES = {
  MAD: { label: "dirhams", cents: "centimes" },
  CAD: { label: "dollars canadiens", cents: "cents" },
  USD: { label: "dollars américains", cents: "cents" },
  EUR: { label: "euros", cents: "centimes" }
};

function maybeAutoWords() {
  if (DRAFT.amountWordsAuto) {
    DRAFT.amountWords = FRWords.amountInWords(currentTotal(), DRAFT.currencyLabel, DRAFT.centimesLabel);
    const w = $("m-words"); if (w) w.value = DRAFT.amountWords;
  }
}

// ---------- tabs ----------
function wireTabs() {
  document.querySelectorAll(".tab").forEach((t) => {
    t.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
      document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
      t.classList.add("active");
      const view = t.dataset.view;
      $("view-" + view).classList.add("active");
      if (view === "clients") renderClientsList();
      if (view === "historique") renderHistory();
      if (view === "profil") fillProfile();
      if (view === "dashboard") renderDashboard();
      if (view === "facture") scalePreview();
    });
  });
}

function showView(view) {
  document.querySelector(`.tab[data-view="${view}"]`).click();
}

// ---------- toolbar ----------
function wireToolbar() {
  $("btn-new").addEventListener("click", () => {
    DRAFT = newDraft();
    fillEditor(); refreshPreview();
    toast(t("t_new"));
  });
  $("btn-save").addEventListener("click", saveInvoice);
  $("btn-pdf").addEventListener("click", exportPdf);
}

function saveInvoice() {
  syncDraftFromEditor();
  if (!DRAFT.manualNumber && !DRAFT.sequenceConsumed) {
    DRAFT.numberCounter = DATA.sequence.next;
    DRAFT.number = FRFormat.invoiceNumber(DRAFT.numberCounter, DATA.sequence.format);
    DATA.sequence.next += 1;
    DRAFT.sequenceConsumed = true;
    $("f-number").value = DRAFT.number;
  }
  if (!DRAFT.id) DRAFT.id = uid("inv");
  DRAFT.status = "final";
  if (!DRAFT.paymentStatus) DRAFT.paymentStatus = "unpaid";
  DRAFT.updatedAt = new Date().toISOString();
  DRAFT.total = currentTotal();

  const snapshot = JSON.parse(JSON.stringify(DRAFT));
  const idx = DATA.invoices.findIndex((i) => i.id === DRAFT.id);
  if (idx >= 0) DATA.invoices[idx] = snapshot;
  else DATA.invoices.unshift(snapshot);

  persist();
  toast(t("t_saved"));
}

async function exportPdf() {
  syncDraftFromEditor();
  const bodyHtml = InvoiceTemplate.build(buildModel(DRAFT));
  const safeName = "Facture-" + String(DRAFT.number).replace(/\s+/g, "");
  const res = await window.api.exportPdf({ bodyHtml, suggestedName: safeName });
  if (res && res.ok) toast(t("t_pdfOk"));
  else if (res && res.canceled) { /* silent */ }
  else toast(t("t_pdfFail"));
}

function persist() {
  window.api.saveData(JSON.parse(JSON.stringify(DATA)));
}

// ---------- editor binding ----------
function fillEditor() {
  const d = DRAFT;
  $("f-date").value = d.date;
  $("f-number").value = d.number;
  $("f-number-manual").checked = d.manualNumber;
  $("f-duedate").value = d.dueDate || "";
  $("f-terms").value = d.paymentTerms || "";
  $("f-logo-size").value = d.logoSize || "medium";
  $("c-name").value = d.client.name;
  $("c-ice").value = d.client.ice;
  $("c-adresse").value = d.client.adresse;
  $("c-extra-label").value = d.client.extraLabel;
  $("c-extra-value").value = d.client.extraValue;
  $("client-select").value = d.client.id || "";
  $("m-currency").value = d.currency || "MAD";
  $("m-currency-label").value = d.currencyLabel;
  $("m-cents-label").value = d.centimesLabel || "centimes";
  $("m-net-label").value = d.netLabel;
  $("m-legal").value = d.legalMention;
  $("m-arrete").value = d.arretePrefix;
  $("m-words-auto").checked = d.amountWordsAuto;
  $("m-footnote").value = d.footnote;
  $("p-ae").value = d.footer.autoEntrepreneur;
  $("p-cnie").value = d.footer.cnie;
  $("p-adresse").value = d.footer.adresse;
  $("p-ice").value = d.footer.ice;
  $("p-if").value = d.footer.if;
  $("p-taxe").value = d.footer.taxe;
  $("p-tel").value = d.footer.tel;
  $("p-mail").value = d.footer.mail;
  setThumb("logo-thumb", d.logo, t("noLogo"));
  setThumb("sig-thumb", d.signature, t("noSignature"));
  applyStyleToggle();
  renderItems();
  maybeAutoWords();
}

function syncDraftFromEditor() {
  const d = DRAFT;
  d.date = $("f-date").value;
  d.manualNumber = $("f-number-manual").checked;
  d.number = $("f-number").value;
  d.dueDate = $("f-duedate").value;
  d.paymentTerms = $("f-terms").value;
  d.logoSize = $("f-logo-size").value;
  d.client.name = $("c-name").value;
  d.client.ice = $("c-ice").value;
  d.client.adresse = $("c-adresse").value;
  d.client.extraLabel = $("c-extra-label").value;
  d.client.extraValue = $("c-extra-value").value;
  d.client.id = $("client-select").value;
  d.currency = $("m-currency").value;
  d.currencyLabel = $("m-currency-label").value;
  d.centimesLabel = $("m-cents-label").value;
  d.netLabel = $("m-net-label").value;
  d.legalMention = $("m-legal").value;
  d.arretePrefix = $("m-arrete").value;
  d.amountWordsAuto = $("m-words-auto").checked;
  d.amountWords = $("m-words").value;
  d.footnote = $("m-footnote").value;
  d.footer.autoEntrepreneur = $("p-ae").value;
  d.footer.cnie = $("p-cnie").value;
  d.footer.adresse = $("p-adresse").value;
  d.footer.ice = $("p-ice").value;
  d.footer.if = $("p-if").value;
  d.footer.taxe = $("p-taxe").value;
  d.footer.tel = $("p-tel").value;
  d.footer.mail = $("p-mail").value;
  readItems();
}

function wireEditor() {
  // any text input refreshes draft + preview
  const ids = ["f-date", "f-number", "f-duedate", "f-terms", "c-name", "c-ice", "c-adresse",
    "c-extra-label", "c-extra-value", "m-currency-label", "m-cents-label",
    "m-net-label", "m-legal", "m-arrete", "m-footnote", "p-ae", "p-cnie",
    "p-adresse", "p-ice", "p-if", "p-taxe", "p-tel", "p-mail"];
  ids.forEach((id) => $(id).addEventListener("input", () => {
    syncDraftFromEditor(); maybeAutoWords(); refreshPreview();
  }));

  $("m-currency").addEventListener("change", () => {
    const code = $("m-currency").value;
    const c = CURRENCIES[code];
    if (c) {
      DRAFT.currency = code;
      DRAFT.currencyLabel = c.label;
      DRAFT.centimesLabel = c.cents;
      $("m-currency-label").value = c.label;
      $("m-cents-label").value = c.cents;
    } else {
      DRAFT.currency = code; // "custom" — keep current labels, user edits freely
    }
    maybeAutoWords(); refreshPreview();
  });

  $("f-logo-size").addEventListener("change", () => {
    DRAFT.logoSize = $("f-logo-size").value;
    if (DATA.settings) DATA.settings.logoSize = DRAFT.logoSize; // remember preference
    refreshPreview(); persist();
  });

  $("f-number-manual").addEventListener("change", () => {
    DRAFT.manualNumber = $("f-number-manual").checked;
    if (!DRAFT.manualNumber && !DRAFT.sequenceConsumed) {
      DRAFT.number = FRFormat.invoiceNumber(DATA.sequence.next, DATA.sequence.format);
      $("f-number").value = DRAFT.number;
      refreshPreview();
    }
  });

  $("m-words").addEventListener("input", () => {
    DRAFT.amountWords = $("m-words").value; refreshPreview();
  });
  $("m-words-auto").addEventListener("change", () => {
    DRAFT.amountWordsAuto = $("m-words-auto").checked;
    maybeAutoWords(); refreshPreview();
  });
  $("m-words-regen").addEventListener("click", () => {
    DRAFT.amountWords = FRWords.amountInWords(currentTotal(), DRAFT.currencyLabel);
    $("m-words").value = DRAFT.amountWords; refreshPreview();
  });

  // images
  $("logo-pick").addEventListener("click", async () => { await pick("logo"); });
  $("logo-clear").addEventListener("click", () => { DRAFT.logo = ""; setThumb("logo-thumb", "", t("noLogo")); refreshPreview(); });
  $("sig-pick").addEventListener("click", async () => { await pick("signature"); });
  $("sig-clear").addEventListener("click", () => { DRAFT.signature = ""; setThumb("sig-thumb", "", t("noSignature")); refreshPreview(); });

  // items
  $("item-add").addEventListener("click", () => {
    readItems();
    DRAFT.items.push({ designation: "", quantite: 1, prixUnitaire: 0 });
    renderItems(); maybeAutoWords(); refreshPreview();
  });
  $("items").addEventListener("input", () => {
    readItems(); updateLineTotals(); maybeAutoWords(); refreshPreview();
  });

  // client save + select
  $("client-save").addEventListener("click", saveClientFromForm);
  $("client-select").addEventListener("change", () => {
    const id = $("client-select").value;
    const c = DATA.clients.find((x) => x.id === id);
    if (c) {
      DRAFT.client = { id: c.id, name: c.name, adresse: c.adresse, ice: c.ice, extraLabel: c.extraLabel, extraValue: c.extraValue };
      fillClientFields(); refreshPreview();
    } else {
      DRAFT.client = { id: "", name: "", adresse: "", ice: "", extraLabel: "", extraValue: "" };
      fillClientFields(); refreshPreview();
    }
  });

  $("footer-save-profile").addEventListener("click", () => {
    syncDraftFromEditor();
    const p = DATA.profile, f = DRAFT.footer;
    p.registreNational = f.autoEntrepreneur; p.cnie = f.cnie; p.adresse = f.adresse;
    p.ice = f.ice; p.if = f.if; p.taxeProfessionnelle = f.taxe; p.tel = f.tel; p.mail = f.mail;
    persist(); toast(t("t_profileSaved"));
  });
}

async function pick(kind) {
  const dataUrl = await window.api.pickImage();
  if (!dataUrl) return;
  if (kind === "logo") { DRAFT.logo = dataUrl; setThumb("logo-thumb", dataUrl, t("noLogo")); }
  else { DRAFT.signature = dataUrl; setThumb("sig-thumb", dataUrl, t("noSignature")); }
  refreshPreview();
}

function setThumb(id, dataUrl, emptyText) {
  const el = $(id);
  if (dataUrl) { el.style.backgroundImage = `url("${dataUrl}")`; el.textContent = ""; el.classList.remove("empty"); }
  else { el.style.backgroundImage = ""; el.textContent = emptyText; el.classList.add("empty"); }
}

function fillClientFields() {
  $("c-name").value = DRAFT.client.name;
  $("c-ice").value = DRAFT.client.ice;
  $("c-adresse").value = DRAFT.client.adresse;
  $("c-extra-label").value = DRAFT.client.extraLabel;
  $("c-extra-value").value = DRAFT.client.extraValue;
  $("client-select").value = DRAFT.client.id || "";
}

// ---------- line items ----------
function renderItems() {
  const wrap = $("items");
  wrap.innerHTML = "";
  DRAFT.items.forEach((it, i) => {
    const row = document.createElement("div");
    row.className = "item";
    row.dataset.idx = i;
    row.innerHTML = `
      <div>
        <div class="col-h">Désignation</div>
        <textarea class="desig">${escapeAttr(it.designation)}</textarea>
      </div>
      <div>
        <div class="col-h">Qté</div>
        <input type="number" class="qte" step="any" value="${it.quantite}">
      </div>
      <div>
        <div class="col-h">Prix unitaire</div>
        <input type="number" class="pu" step="any" value="${it.prixUnitaire}">
      </div>
      <div>
        <div class="col-h">Total</div>
        <div class="linetotal">${money(InvoiceTemplate.lineTotal(it))}</div>
      </div>
      <div class="itembtns">
        <button class="up" title="Monter">▲</button>
        <button class="down" title="Descendre">▼</button>
        <button class="rm" title="Supprimer">✕</button>
      </div>`;
    row.querySelector(".up").addEventListener("click", () => moveItem(i, -1));
    row.querySelector(".down").addEventListener("click", () => moveItem(i, 1));
    row.querySelector(".rm").addEventListener("click", () => removeItem(i));
    wrap.appendChild(row);
  });
}

function readItems() {
  const rows = [...document.querySelectorAll("#items .item")];
  DRAFT.items = rows.map((r) => ({
    designation: r.querySelector(".desig").value,
    quantite: numOrEmpty(r.querySelector(".qte").value),
    prixUnitaire: Number(r.querySelector(".pu").value) || 0
  }));
}

function updateLineTotals() {
  const rows = [...document.querySelectorAll("#items .item")];
  rows.forEach((r, i) => {
    r.querySelector(".linetotal").textContent = money(InvoiceTemplate.lineTotal(DRAFT.items[i]));
  });
}

function moveItem(i, dir) {
  readItems();
  const j = i + dir;
  if (j < 0 || j >= DRAFT.items.length) return;
  const tmp = DRAFT.items[i]; DRAFT.items[i] = DRAFT.items[j]; DRAFT.items[j] = tmp;
  renderItems(); maybeAutoWords(); refreshPreview();
}

function removeItem(i) {
  readItems();
  DRAFT.items.splice(i, 1);
  if (DRAFT.items.length === 0) DRAFT.items.push({ designation: "", quantite: 1, prixUnitaire: 0 });
  renderItems(); maybeAutoWords(); refreshPreview();
}

function numOrEmpty(v) {
  if (v === "" || v == null) return "";
  const n = Number(v);
  return isNaN(n) ? "" : n;
}

// ---------- clients ----------
function renderClientSelect() {
  const sel = $("client-select");
  const cur = DRAFT.client.id || "";
  sel.innerHTML = `<option value="">${t("opt_newClient")}</option>`;
  DATA.clients.forEach((c) => {
    const o = document.createElement("option");
    o.value = c.id; o.textContent = c.name || t("noName");
    sel.appendChild(o);
  });
  sel.value = cur;
}

function saveClientFromForm() {
  syncDraftFromEditor();
  const c = DRAFT.client;
  if (!c.name.trim()) { toast(t("t_clientName")); return; }
  if (c.id) {
    const ex = DATA.clients.find((x) => x.id === c.id);
    if (ex) Object.assign(ex, { name: c.name, adresse: c.adresse, ice: c.ice, extraLabel: c.extraLabel, extraValue: c.extraValue });
  } else {
    const id = uid("c");
    DATA.clients.push({ id, name: c.name, adresse: c.adresse, ice: c.ice, extraLabel: c.extraLabel, extraValue: c.extraValue, notes: "" });
    DRAFT.client.id = id;
  }
  persist(); renderClientSelect(); $("client-select").value = DRAFT.client.id;
  toast(t("t_clientSaved"));
}

function renderClientsList() {
  const wrap = $("clients-list");
  wrap.innerHTML = "";
  if (!DATA.clients.length) { wrap.innerHTML = emptyState("clients", t("noClients"), t("noClientsSub")); return; }
  DATA.clients.forEach((c) => {
    const row = document.createElement("div");
    row.className = "list-row";
    row.innerHTML = `
      <div class="main">
        <b>${escapeHtml(c.name)}</b>
        <span class="sub">${escapeHtml(c.adresse || "")}${c.ice ? " · ICE " + escapeHtml(c.ice) : ""}</span>
      </div>
      <div class="rowbtns">
        <button class="btn sm use">${t("use")}</button>
        <button class="btn sm danger del">${t("del")}</button>
      </div>`;
    row.querySelector(".use").addEventListener("click", () => {
      DRAFT.client = { id: c.id, name: c.name, adresse: c.adresse, ice: c.ice, extraLabel: c.extraLabel, extraValue: c.extraValue };
      fillClientFields(); refreshPreview(); showView("facture");
    });
    row.querySelector(".del").addEventListener("click", () => {
      DATA.clients = DATA.clients.filter((x) => x.id !== c.id);
      persist(); renderClientsList(); renderClientSelect();
    });
    wrap.appendChild(row);
  });
}

// ---------- history ----------
function renderHistory() {
  const wrap = $("history-list");
  wrap.innerHTML = "";
  renderHistorySummary();
  if (!DATA.invoices.length) {
    wrap.innerHTML = emptyState("invoices", t("noInvoices"), t("noInvoicesSub"),
      `<button class="btn btn-primary" id="empty-new-invoice">${t("noInvoicesCta")}</button>`);
    const cta = $("empty-new-invoice");
    if (cta) cta.addEventListener("click", () => { DRAFT = newDraft(); fillEditor(); refreshPreview(); showView("facture"); });
    return;
  }
  DATA.invoices.forEach((inv) => {
    const paid = (inv.paymentStatus || "unpaid") === "paid";
    const badge = paid
      ? `<span class="badge paid">${t("status_paid")}</span>`
      : `<span class="badge unpaid">${t("status_unpaid")}</span>`;
    const row = document.createElement("div");
    row.className = "list-row";
    row.innerHTML = `
      <div class="main">
        <b>${t("invoiceWord")} ${escapeHtml(inv.number)} — ${escapeHtml((inv.client && inv.client.name) || "")}${badge}</b>
        <span class="sub">${FRFormat.dateFR(inv.date)} · ${money(inv.total || 0)}</span>
      </div>
      <div class="rowbtns">
        <button class="btn sm pay">${paid ? t("mark_unpaid") : t("mark_paid")}</button>
        <button class="btn sm edit">${t("open")}</button>
        <button class="btn sm dup">${t("duplicate")}</button>
        <button class="btn sm danger del">${t("del")}</button>
      </div>`;
    row.querySelector(".pay").addEventListener("click", () => {
      inv.paymentStatus = paid ? "unpaid" : "paid";
      persist(); renderHistory();
    });
    row.querySelector(".edit").addEventListener("click", () => {
      DRAFT = JSON.parse(JSON.stringify(inv));
      if (!DRAFT.invoiceStyle) DRAFT.invoiceStyle = "classic"; // preserve legacy look
      DRAFT.sequenceConsumed = true;
      fillEditor(); refreshPreview(); showView("facture");
    });
    row.querySelector(".dup").addEventListener("click", () => {
      DRAFT = JSON.parse(JSON.stringify(inv));
      if (!DRAFT.invoiceStyle) DRAFT.invoiceStyle = "classic";
      DRAFT.id = null; DRAFT.sequenceConsumed = false; DRAFT.manualNumber = false;
      DRAFT.date = todayISO();
      DRAFT.number = FRFormat.invoiceNumber(DATA.sequence.next, DATA.sequence.format);
      fillEditor(); refreshPreview(); showView("facture");
      toast(t("t_dup"));
    });
    row.querySelector(".del").addEventListener("click", () => {
      DATA.invoices = DATA.invoices.filter((x) => x.id !== inv.id);
      persist(); renderHistory();
    });
    wrap.appendChild(row);
  });
}

function renderHistorySummary() {
  const el = $("history-summary");
  if (!el) return;
  let unpaidN = 0, paidN = 0, unpaidSum = 0, paidSum = 0;
  DATA.invoices.forEach((inv) => {
    const total = Number(inv.total) || 0;
    if ((inv.paymentStatus || "unpaid") === "paid") { paidN++; paidSum += total; }
    else { unpaidN++; unpaidSum += total; }
  });
  el.innerHTML = `${t("sum_unpaid")} : <b>${unpaidN}</b> (${money(unpaidSum)}) · ${t("sum_paid")} : <b>${paidN}</b> (${money(paidSum)})`;
}

function csvField(v) {
  const s = String(v == null ? "" : v);
  return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildHistoryCsv() {
  const headers = [t("csv_number"), t("csv_date"), t("csv_client"), t("csv_ice"),
    t("csv_currency"), t("csv_total"), t("csv_status")];
  const lines = [headers.map(csvField).join(";")];
  DATA.invoices.forEach((inv) => {
    const c = inv.client || {};
    const total = (Number(inv.total) || 0).toFixed(2).replace(".", ",");
    const status = (inv.paymentStatus || "unpaid") === "paid" ? t("status_paid") : t("status_unpaid");
    lines.push([
      inv.number, FRFormat.dateFR(inv.date), c.name || "", c.ice || "",
      inv.currency || "", total, status
    ].map(csvField).join(";"));
  });
  return lines.join("\r\n");
}

function wireHistory() {
  $("csv-export").addEventListener("click", async () => {
    if (!DATA.invoices.length) { toast(t("noInvoices")); return; }
    const res = await window.api.exportCsv({ content: buildHistoryCsv(), suggestedName: "factures" });
    if (res && res.ok) toast(t("t_csvOk"));
    else if (res && !res.canceled) toast(t("t_csvFail"));
  });
}

// ---------- templates ----------
function renderTemplateSelect() {
  const sel = $("tpl-select");
  if (!sel) return;
  const cur = sel.value;
  sel.innerHTML = `<option value="">${t("opt_chooseTemplate")}</option>`;
  (DATA.templates || []).forEach((tp) => {
    const o = document.createElement("option");
    o.value = tp.id; o.textContent = tp.name;
    sel.appendChild(o);
  });
  sel.value = cur;
}

function wireTemplates() {
  $("tpl-select").addEventListener("change", () => applyTemplate($("tpl-select").value));
  $("tpl-save").addEventListener("click", saveTemplate);
  $("tpl-del").addEventListener("click", deleteTemplate);
}

function applyTemplate(id) {
  if (!id) return;
  const tp = (DATA.templates || []).find((x) => x.id === id);
  if (!tp) return;
  const c = JSON.parse(JSON.stringify(tp));
  DRAFT.client = c.client || DRAFT.client;
  DRAFT.items = (c.items && c.items.length) ? c.items : DRAFT.items;
  DRAFT.currency = c.currency || DRAFT.currency;
  DRAFT.currencyLabel = c.currencyLabel || DRAFT.currencyLabel;
  DRAFT.centimesLabel = c.centimesLabel || DRAFT.centimesLabel;
  DRAFT.legalMention = c.legalMention || DRAFT.legalMention;
  DRAFT.footnote = c.footnote || DRAFT.footnote;
  DRAFT.arretePrefix = c.arretePrefix || DRAFT.arretePrefix;
  DRAFT.netLabel = c.netLabel || DRAFT.netLabel;
  fillEditor(); maybeAutoWords(); refreshPreview();
  toast(t("t_templateApplied"));
}

function saveTemplate() {
  syncDraftFromEditor();
  const name = $("tpl-name").value.trim();
  if (!name) { toast(t("t_templateName")); return; }
  const tp = {
    id: uid("tpl"),
    name,
    client: JSON.parse(JSON.stringify(DRAFT.client)),
    items: JSON.parse(JSON.stringify(DRAFT.items)),
    currency: DRAFT.currency,
    currencyLabel: DRAFT.currencyLabel,
    centimesLabel: DRAFT.centimesLabel,
    legalMention: DRAFT.legalMention,
    footnote: DRAFT.footnote,
    arretePrefix: DRAFT.arretePrefix,
    netLabel: DRAFT.netLabel
  };
  if (!DATA.templates) DATA.templates = [];
  DATA.templates.push(tp);
  persist();
  $("tpl-name").value = "";
  renderTemplateSelect();
  $("tpl-select").value = tp.id;
  toast(t("t_templateSaved"));
}

function deleteTemplate() {
  const id = $("tpl-select").value;
  if (!id) return;
  DATA.templates = (DATA.templates || []).filter((x) => x.id !== id);
  persist();
  renderTemplateSelect();
  toast(t("t_templateDeleted"));
}

// ---------- dashboard ----------
const MONTHS = {
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
};

function wireDashboard() {
  $("dash-year").addEventListener("change", drawDashboard);
  $("dash-currency").addEventListener("change", drawDashboard);
}

function renderDashboard() {
  const years = new Set([new Date().getFullYear()]);
  const currencies = {};
  DATA.invoices.forEach((inv) => {
    if (inv.date && inv.date.length >= 4) years.add(parseInt(inv.date.slice(0, 4), 10));
    const cur = inv.currency || "MAD";
    currencies[cur] = (currencies[cur] || 0) + 1;
  });
  const ySel = $("dash-year"), cSel = $("dash-currency");
  const prevY = ySel.value, prevC = cSel.value;
  ySel.innerHTML = [...years].sort((a, b) => b - a)
    .map((y) => `<option value="${y}">${y}</option>`).join("");
  const curList = Object.keys(currencies);
  if (!curList.length) curList.push("MAD");
  cSel.innerHTML = curList.map((c) => `<option value="${c}">${c}</option>`).join("");
  // default selections
  ySel.value = prevY && [...years].includes(parseInt(prevY, 10)) ? prevY : String(new Date().getFullYear());
  const topCur = curList.sort((a, b) => (currencies[b] || 0) - (currencies[a] || 0))[0];
  cSel.value = prevC && curList.includes(prevC) ? prevC : topCur;
  drawDashboard();
}

function drawDashboard() {
  const year = $("dash-year").value;
  const cur = $("dash-currency").value;
  const list = DATA.invoices.filter((inv) =>
    inv.date && inv.date.slice(0, 4) === year && (inv.currency || "MAD") === cur);

  let invoiced = 0, paid = 0;
  const monthly = new Array(12).fill(0);
  const byClient = {};
  list.forEach((inv) => {
    const total = Number(inv.total) || 0;
    invoiced += total;
    if ((inv.paymentStatus || "unpaid") === "paid") paid += total;
    const m = parseInt(inv.date.slice(5, 7), 10) - 1;
    if (m >= 0 && m < 12) monthly[m] += total;
    const nm = (inv.client && inv.client.name) || t("noName");
    byClient[nm] = (byClient[nm] || 0) + total;
  });
  const outstanding = invoiced - paid;
  const fmt = (n) => money(n) + " " + cur;

  $("dash-cards").innerHTML = `
    <div class="stat blue"><div class="k">${t("dash_invoiced")}</div><div class="v">${fmt(invoiced)}</div></div>
    <div class="stat green"><div class="k">${t("dash_paid")}</div><div class="v">${fmt(paid)}</div></div>
    <div class="stat amber"><div class="k">${t("dash_outstanding")}</div><div class="v">${fmt(outstanding)}</div></div>
    <div class="stat"><div class="k">${t("dash_count")}</div><div class="v">${list.length}</div></div>`;

  $("dash-chart").innerHTML = list.length ? barsSvg(monthly, cur) : `<div class="empty-msg">${t("dash_empty")}</div>`;

  const top = Object.entries(byClient).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxC = top.length ? top[0][1] : 1;
  $("dash-clients").innerHTML = top.length
    ? top.map(([nm, v]) => `
      <div class="topclient">
        <span class="nm" title="${escapeHtml(nm)}">${escapeHtml(nm)}</span>
        <span class="track"><span class="fill" style="width:${maxC > 0 ? (v / maxC * 100) : 0}%"></span></span>
        <span class="amt">${money(v)} ${escapeHtml(cur)}</span>
      </div>`).join("")
    : `<div class="empty-msg">${t("dash_empty")}</div>`;
}

function barsSvg(monthly, cur) {
  const W = 720, H = 260, padBottom = 28, padTop = 22;
  const chartH = H - padBottom - padTop;
  const slot = W / 12, bw = 32;
  const maxVal = Math.max(...monthly, 1);
  const labels = MONTHS[window.I18N.lang] || MONTHS.fr;
  const axisY = padTop + chartH;

  // horizontal gridlines (4 steps)
  let grid = "";
  for (let g = 1; g <= 4; g++) {
    const gy = (padTop + (chartH / 4) * g).toFixed(1);
    grid += `<line class="grid" x1="0" y1="${gy}" x2="${W}" y2="${gy}"></line>`;
  }

  let bars = "";
  for (let i = 0; i < 12; i++) {
    const val = monthly[i];
    const barH = maxVal > 0 ? (val / maxVal) * chartH : 0;
    const x = i * slot + (slot - bw) / 2;
    const y = padTop + (chartH - barH);
    bars += `<rect class="bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${barH.toFixed(1)}" rx="4"><title>${labels[i]} : ${FRFormat.money(val, 2)} ${cur}</title></rect>`;
    if (val > 0) bars += `<text class="vlabel" x="${(i * slot + slot / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle">${FRFormat.money(val, 0)}</text>`;
    bars += `<text class="mlabel" x="${(i * slot + slot / 2).toFixed(1)}" y="${H - 9}" text-anchor="middle">${labels[i]}</text>`;
  }
  return `<svg class="bars" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
    <defs>
      <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#818cf8"/>
        <stop offset="100%" stop-color="#4338ca"/>
      </linearGradient>
    </defs>
    ${grid}
    <line class="axis" x1="0" y1="${axisY}" x2="${W}" y2="${axisY}"></line>${bars}</svg>`;
}

// ---------- profile view ----------
function wireProfile() {
  $("pr-save").addEventListener("click", () => {
    const p = DATA.profile;
    p.displayName = $("pr-name").value;
    p.registreNational = $("pr-ae").value;
    p.cnie = $("pr-cnie").value;
    p.adresse = $("pr-adresse").value;
    p.ice = $("pr-ice").value;
    p.if = $("pr-if").value;
    p.taxeProfessionnelle = $("pr-taxe").value;
    p.tel = $("pr-tel").value;
    p.mail = $("pr-mail").value;
    p.defaultCurrency = $("pr-currency").value;
    p.defaultCurrencyLabel = $("pr-currency-label").value;
    p.defaultLegalMention = $("pr-legal").value;
    p.defaultFootnote = $("pr-footnote").value;
    persist();
    $("pr-note").textContent = t("note_saved");
    setTimeout(() => { $("pr-note").textContent = ""; }, 2000);
  });
  $("pr-logo-pick").addEventListener("click", async () => {
    const u = await window.api.pickImage(); if (!u) return;
    DATA.profile.logo = u; setThumb("pr-logo-thumb", u, t("noLogo")); persist();
  });
  $("pr-logo-clear").addEventListener("click", () => { DATA.profile.logo = ""; setThumb("pr-logo-thumb", "", t("noLogo")); persist(); });
  $("pr-sig-pick").addEventListener("click", async () => {
    const u = await window.api.pickImage(); if (!u) return;
    DATA.profile.signature = u; setThumb("pr-sig-thumb", u, t("noSignature")); persist();
  });
  $("pr-sig-clear").addEventListener("click", () => { DATA.profile.signature = ""; setThumb("pr-sig-thumb", "", t("noSignature")); persist(); });

  $("data-export").addEventListener("click", async () => {
    const res = await window.api.exportData();
    if (res && res.ok) {
      $("data-note").textContent = t("note_backupOk");
      setTimeout(() => { $("data-note").textContent = ""; }, 2500);
    } else if (res && !res.canceled) {
      $("data-note").textContent = t("note_backupFail");
    }
  });
}

function fillProfile() {
  const p = DATA.profile;
  $("pr-name").value = p.displayName || "";
  $("pr-ae").value = p.registreNational || "";
  $("pr-cnie").value = p.cnie || "";
  $("pr-adresse").value = p.adresse || "";
  $("pr-ice").value = p.ice || "";
  $("pr-if").value = p.if || "";
  $("pr-taxe").value = p.taxeProfessionnelle || "";
  $("pr-tel").value = p.tel || "";
  $("pr-mail").value = p.mail || "";
  $("pr-currency").value = p.defaultCurrency || "";
  $("pr-currency-label").value = p.defaultCurrencyLabel || "";
  $("pr-legal").value = p.defaultLegalMention || "";
  $("pr-footnote").value = p.defaultFootnote || "";
  setThumb("pr-logo-thumb", p.logo, t("noLogo"));
  setThumb("pr-sig-thumb", p.signature, t("noSignature"));
}

// ---------- preview ----------
function refreshPreview() {
  const surface = $("preview-surface");
  surface.innerHTML = InvoiceTemplate.build(buildModel(DRAFT));
  $("preview-status").textContent = t("preview_total") + " : " + money(currentTotal()) + "  ·  " + DRAFT.number;
  scalePreview();
}

function scalePreview() {
  const scroll = document.querySelector(".preview-scroll");
  const surface = $("preview-surface");
  if (!scroll || !surface) return;
  const a4px = 210 * (96 / 25.4); // ≈ 793.7
  const avail = scroll.clientWidth - 36;
  const scale = Math.max(0.3, Math.min(1.15, avail / a4px));
  surface.style.zoom = scale;
}

// ---------- helpers ----------
function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeAttr(s) { return escapeHtml(s); }

// onboarding empty-state block
const EMPTY_ICONS = {
  clients: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  invoices: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>'
};

function emptyState(icon, title, sub, ctaHtml) {
  return `<div class="empty-state">
    <div class="ico">${EMPTY_ICONS[icon] || ""}</div>
    <div class="es-title">${escapeHtml(title)}</div>
    <div class="es-sub">${escapeHtml(sub)}</div>
    ${ctaHtml || ""}
  </div>`;
}

let toastTimer = null;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}
