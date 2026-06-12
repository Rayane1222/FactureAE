// Builds the invoice HTML from a model. Shared by preview and PDF export.
// Two visual styles share the same data model:
//   - "classic": faithful reproduction of the original paper sample.
//   - "modern":  a refined layout with an accent header band and total box.
// Both stay fully French and self-contained (images are embedded data URLs).
(function (root, factory) {
  const fmt = (typeof require !== "undefined") ? require("./format.js") : window.FRFormat;
  const m = factory(fmt);
  if (typeof module !== "undefined" && module.exports) module.exports = m;
  if (typeof window !== "undefined") window.InvoiceTemplate = m;
})(this, function (FRFormat) {
  const money = (n) => FRFormat.money(n, 2);

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // designation: preserve line breaks, support **bold** segments per line
  function designation(text) {
    const safe = esc(text);
    return safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  function lineTotal(it) {
    return (Number(it.quantite) || 0) * (Number(it.prixUnitaire) || 0);
  }

  function grandTotal(items) {
    return (items || []).reduce((s, it) => s + lineTotal(it), 0);
  }

  function itemRows(items) {
    return (items || []).map((it) => `
      <tr>
        <td class="desig">${designation(it.designation)}</td>
        <td class="qte">${it.quantite === "" || it.quantite == null ? "" : esc(it.quantite)}</td>
        <td class="pu">${money(it.prixUnitaire)}</td>
        <td class="tot">${money(lineTotal(it))}</td>
      </tr>`).join("");
  }

  function clientExtras(c) {
    const extra = (c.extraLabel && c.extraValue)
      ? `<div class="row ice">${esc(c.extraLabel)} ${esc(c.extraValue)}</div>` : "";
    const ice = c.ice ? `<div class="row ice">ICE ${esc(c.ice)}</div>` : "";
    return ice + extra;
  }

  function footerBlock(f) {
    return `
  <div class="inv-footer">
    <div class="frow">
      <div><b>Auto-entrepreneur :</b> ${esc(f.autoEntrepreneur)}</div>
      <div><b>CNIE :</b> ${esc(f.cnie)}</div>
    </div>
    <div class="frow full"><div><b>Adresse :</b> ${esc(f.adresse)}</div></div>
    <div class="frow full"><div><b>ICE</b> (N° d'inscription au registre national de l'auto-entrepreneur) : ${esc(f.ice)}</div></div>
    <div class="frow">
      <div><b>IF :</b> ${esc(f.if)}</div>
      <div><b>Taxe professionnelle N° :</b> ${esc(f.taxe)}</div>
    </div>
    <div class="frow">
      <div><b>TEL :</b> ${esc(f.tel)}</div>
      <div><b>Mail :</b> ${esc(f.mail)}</div>
    </div>
  </div>`;
  }

  function wordsBlock(m) {
    return `
  <div class="inv-words">
    <span class="caps">${esc(m.arretePrefix || "ARRÊTÉ LA PRÉSENTE FACTURE À LA SOMME DE :")}</span>
    <span class="sum"># ${esc(m.amountWords)} #</span>
  </div>`;
  }

  function termsBlock(m) {
    return m.paymentTerms
      ? `<div class="inv-terms"><b>Conditions de paiement :</b> ${esc(m.paymentTerms)}</div>` : "";
  }

  function logoClass(m) {
    const s = m.logoSize;
    return (s === "small") ? " logo-sm" : (s === "large") ? " logo-lg" : "";
  }

  function signatureBlock(m) {
    const sigImg = m.signature ? `<img src="${m.signature}" alt="signature">` : "";
    return `
  <div class="inv-signature">
    <div class="sig-label">Signature :</div>
    ${sigImg}
  </div>`;
  }

  // ---------------------------------------------------------------- CLASSIC
  function buildClassic(m) {
    const items = m.items || [];
    const total = grandTotal(items);
    const c = m.client || {};
    const f = m.footer || {};

    const logoHtml = m.logo
      ? `<img src="${m.logo}" alt="logo">`
      : `<div class="logo-placeholder">Logo</div>`;

    const dueHtml = m.dueDate ? `<div class="inv-due">Échéance : ${esc(m.dueDate)}</div>` : "";

    return `
<div class="invoice classic${logoClass(m)}">
  <div class="inv-header">
    <div class="inv-logo">${logoHtml}</div>
    <div class="inv-date">Date : ${esc(m.date)}${dueHtml}</div>
  </div>

  <div class="inv-number">Facture numéro ${esc(m.number)}</div>

  <div class="inv-client">
    <div class="row"><span class="lbl">Client :</span><span class="val">${esc(c.name)}</span></div>
    <div class="row"><span class="lbl">Adresse :</span><span class="val">${esc(c.adresse)}</span></div>
    ${clientExtras(c)}
  </div>

  <table class="inv-table">
    <thead>
      <tr>
        <th class="col-desig">Désignation</th>
        <th class="col-qte">Quantité</th>
        <th class="col-pu">Prix unitaire</th>
        <th class="col-total">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows(items)}
      <tr class="total-row">
        <td class="mention" colspan="2">${esc(m.legalMention)}</td>
        <td class="net-lbl">${esc(m.netLabel || "Total Net à payer")}</td>
        <td class="net-val">${money(total)}</td>
      </tr>
    </tbody>
  </table>
${wordsBlock(m)}
  ${termsBlock(m)}
${signatureBlock(m)}
  <div class="inv-footnote">${esc(m.footnote)}</div>
${footerBlock(f)}
</div>`;
  }

  // ----------------------------------------------------------------- MODERN
  function buildModern(m) {
    const items = m.items || [];
    const total = grandTotal(items);
    const c = m.client || {};
    const f = m.footer || {};

    const brand = m.logo
      ? `<img class="m-logo" src="${m.logo}" alt="logo">`
      : `<div class="m-brand-name">${esc((f.autoEntrepreneur ? "Auto-entrepreneur" : "Facture"))}</div>`;

    const dueRow = m.dueDate
      ? `<div class="m-date"><span>Échéance</span><b>${esc(m.dueDate)}</b></div>` : "";

    return `
<div class="invoice modern${logoClass(m)}">
  <header class="m-top">
    <div class="m-brand">${brand}</div>
    <div class="m-meta">
      <div class="m-title">FACTURE</div>
      <div class="m-num">N° ${esc(m.number)}</div>
      <div class="m-dates">
        <div class="m-date"><span>Date</span><b>${esc(m.date)}</b></div>
        ${dueRow}
      </div>
    </div>
  </header>

  <section class="m-party">
    <div class="m-card-h">Facturé à</div>
    <div class="m-client-name">${esc(c.name)}</div>
    <div class="m-client-line">${esc(c.adresse)}</div>
    ${clientExtras(c)}
  </section>

  <table class="inv-table">
    <thead>
      <tr>
        <th class="col-desig">Désignation</th>
        <th class="col-qte">Quantité</th>
        <th class="col-pu">Prix unitaire</th>
        <th class="col-total">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows(items)}
    </tbody>
  </table>

  <div class="m-summary">
    <div class="m-mention">${esc(m.legalMention)}</div>
    <div class="m-totalbox">
      <span class="m-total-lbl">${esc(m.netLabel || "Total Net à payer")}</span>
      <span class="m-total-val">${money(total)}</span>
    </div>
  </div>
${wordsBlock(m)}
  ${termsBlock(m)}
${signatureBlock(m)}
  <div class="inv-footnote">${esc(m.footnote)}</div>
${footerBlock(f)}
</div>`;
  }

  function build(model) {
    const m = model || {};
    const style = (m.style === "classic") ? "classic" : "modern";
    return style === "classic" ? buildClassic(m) : buildModern(m);
  }

  return { build, grandTotal, lineTotal };
});
