// Lightweight FR/EN dictionary for the application interface (UI chrome only).
// The invoice DOCUMENT itself stays in French (Moroccan legal layout).
(function () {
  const DICT = {
    tab_facture: { fr: "Facture", en: "Invoice" },
    tab_profil: { fr: "Mon profil", en: "My profile" },
    tab_clients: { fr: "Clients", en: "Clients" },
    tab_history: { fr: "Historique", en: "History" },
    btn_new: { fr: "Nouvelle", en: "New" },
    btn_save: { fr: "Enregistrer", en: "Save" },
    btn_pdf: { fr: "Exporter PDF", en: "Export PDF" },
    title_theme: { fr: "Mode clair / sombre", en: "Light / dark mode" },

    style_label: { fr: "Style", en: "Style" },
    style_modern: { fr: "Moderne", en: "Modern" },
    style_classic: { fr: "Classique", en: "Classic" },
    preview_total: { fr: "Total", en: "Total" },

    hd_header: { fr: "En-tête", en: "Header" },
    l_logo: { fr: "Logo", en: "Logo" },
    b_choose: { fr: "Choisir…", en: "Choose…" },
    b_remove: { fr: "Retirer", en: "Remove" },
    l_date: { fr: "Date", en: "Date" },
    l_number: { fr: "Numéro de facture", en: "Invoice number" },
    chk_manual: { fr: "Saisie manuelle (sinon auto)", en: "Manual entry (otherwise auto)" },
    l_logoSize: { fr: "Taille du logo", en: "Logo size" },
    opt_logoSmall: { fr: "Petit", en: "Small" },
    opt_logoMedium: { fr: "Moyen", en: "Medium" },
    opt_logoLarge: { fr: "Grand", en: "Large" },
    l_dueDate: { fr: "Date d'échéance (optionnel)", en: "Due date (optional)" },
    l_paymentTerms: { fr: "Conditions de paiement (optionnel)", en: "Payment terms (optional)" },
    ph_paymentTerms: { fr: "ex : Paiement à 30 jours", en: "e.g. Payable within 30 days" },

    hd_client: { fr: "Client", en: "Client" },
    l_savedClient: { fr: "Client enregistré", en: "Saved client" },
    opt_newClient: { fr: "— Nouveau client —", en: "— New client —" },
    l_name: { fr: "Nom", en: "Name" },
    l_iceOpt: { fr: "ICE (optionnel)", en: "ICE (optional)" },
    l_address: { fr: "Adresse", en: "Address" },
    l_extraLabel: { fr: "Autre identifiant — libellé", en: "Other ID — label" },
    l_extraValue: { fr: "Autre identifiant — valeur", en: "Other ID — value" },
    ph_extraLabel: { fr: "ex : Business Number", en: "e.g. Business Number" },
    b_saveClient: { fr: "Enregistrer ce client", en: "Save this client" },

    hd_items: { fr: "Lignes de facturation", en: "Line items" },
    b_addItem: { fr: "+ Ajouter une ligne", en: "+ Add a line" },
    hint_items: {
      fr: "Astuce : dans la désignation, entourez un texte de <code>**</code> pour le mettre en gras, et utilisez des retours à la ligne pour les détails.",
      en: "Tip: in the description, wrap text in <code>**</code> to make it bold, and use line breaks for detail lines."
    },

    hd_amount: { fr: "Montant & mentions", en: "Amount & notices" },
    l_currency: { fr: "Devise", en: "Currency" },
    opt_cur_custom: { fr: "Autre / personnalisé", en: "Other / custom" },
    l_netLabel: { fr: "Libellé du total", en: "Total label" },
    l_currencyLabel: { fr: "Libellé devise (en lettres)", en: "Currency word (in letters)" },
    l_centsLabel: { fr: "Libellé centimes (en lettres)", en: "Cents word (in letters)" },
    l_legal: { fr: "Mention du montant (ligne du total)", en: "Amount notice (total row)" },
    l_arrete: { fr: "Préfixe « Arrêté la présente facture… »", en: "“Amount in words” prefix" },
    l_words: { fr: "Montant en lettres", en: "Amount in words" },
    chk_wordsAuto: { fr: "Générer automatiquement à partir du total", en: "Generate automatically from the total" },
    b_regen: { fr: "Régénérer", en: "Regenerate" },
    l_footnote: { fr: "Note de bas de page (renvoi ¹)", en: "Footnote (¹)" },

    hd_signature: { fr: "Signature", en: "Signature" },

    hd_footer: { fr: "Pied de page (auto-entrepreneur)", en: "Footer (auto-entrepreneur)" },
    l_ae: { fr: "Auto-entrepreneur (N° registre national)", en: "Auto-entrepreneur (national registry No.)" },
    l_cnie: { fr: "CNIE", en: "CNIE" },
    l_if: { fr: "IF", en: "IF (tax ID)" },
    l_taxe: { fr: "Taxe professionnelle N°", en: "Professional tax No." },
    l_tel: { fr: "TEL", en: "Phone" },
    l_mail: { fr: "Mail", en: "Email" },
    b_saveProfileDefault: { fr: "Enregistrer comme profil par défaut", en: "Save as default profile" },

    hd_profile: { fr: "Mon profil par défaut", en: "My default profile" },
    hint_profile: { fr: "Ces informations pré-remplissent chaque nouvelle facture.", en: "These details pre-fill every new invoice." },
    l_logoDefault: { fr: "Logo par défaut", en: "Default logo" },
    l_sigDefault: { fr: "Signature par défaut", en: "Default signature" },
    l_displayName: { fr: "Nom affiché", en: "Display name" },
    l_regNo: { fr: "N° registre national", en: "National registry No." },
    l_curDefault: { fr: "Devise par défaut", en: "Default currency" },
    l_legalDefault: { fr: "Mention du montant par défaut", en: "Default amount notice" },
    l_footnoteDefault: { fr: "Note de bas de page par défaut", en: "Default footnote" },
    b_saveProfile: { fr: "Enregistrer le profil", en: "Save profile" },

    hd_data: { fr: "Données & sauvegarde", en: "Data & backup" },
    hint_data: {
      fr: "Vos données sont stockées localement. Des sauvegardes automatiques sont créées avant chaque enregistrement. Vous pouvez aussi exporter une copie quand vous le souhaitez.",
      en: "Your data is stored locally. Automatic backups are created before every save. You can also export a copy whenever you like."
    },
    b_exportData: { fr: "Sauvegarder mes données…", en: "Back up my data…" },

    hd_clients: { fr: "Clients enregistrés", en: "Saved clients" },
    hd_history: { fr: "Historique des factures", en: "Invoice history" },

    // dynamic strings (used from renderer)
    use: { fr: "Utiliser", en: "Use" },
    open: { fr: "Ouvrir", en: "Open" },
    duplicate: { fr: "Dupliquer", en: "Duplicate" },
    del: { fr: "Supprimer", en: "Delete" },
    noClients: { fr: "Aucun client enregistré.", en: "No saved clients." },
    noInvoices: { fr: "Aucune facture enregistrée.", en: "No saved invoices." },
    noClientsSub: { fr: "Ajoutez un client depuis l'onglet Facture, puis « Enregistrer ce client ».", en: "Add a client from the Invoice tab, then “Save this client”." },
    noInvoicesSub: { fr: "Créez votre première facture, puis « Enregistrer » pour la retrouver ici.", en: "Create your first invoice, then “Save” to find it here." },
    noInvoicesCta: { fr: "Créer une facture", en: "Create an invoice" },
    noName: { fr: "(sans nom)", en: "(no name)" },
    noLogo: { fr: "Aucun logo", en: "No logo" },
    noSignature: { fr: "Aucune signature", en: "No signature" },
    invoiceWord: { fr: "Facture", en: "Invoice" },
    t_new: { fr: "Nouvelle facture", en: "New invoice" },
    t_saved: { fr: "Facture enregistrée", en: "Invoice saved" },
    t_pdfOk: { fr: "PDF enregistré", en: "PDF saved" },
    t_pdfFail: { fr: "Échec de l'export PDF", en: "PDF export failed" },
    t_clientSaved: { fr: "Client enregistré", en: "Client saved" },
    t_clientName: { fr: "Indiquez un nom de client", en: "Enter a client name" },
    t_dup: { fr: "Facture dupliquée (non enregistrée)", en: "Invoice duplicated (unsaved)" },
    t_profileSaved: { fr: "Profil par défaut mis à jour", en: "Default profile updated" },
    note_saved: { fr: "Enregistré ✓", en: "Saved ✓" },
    note_backupOk: { fr: "Sauvegarde enregistrée ✓", en: "Backup saved ✓" },
    note_backupFail: { fr: "Échec de la sauvegarde", en: "Backup failed" },

    status_paid: { fr: "Payée", en: "Paid" },
    status_unpaid: { fr: "Impayée", en: "Unpaid" },
    mark_paid: { fr: "Marquer payée", en: "Mark paid" },
    mark_unpaid: { fr: "Marquer impayée", en: "Mark unpaid" },
    sum_unpaid: { fr: "Impayé", en: "Outstanding" },
    sum_paid: { fr: "Payé", en: "Paid" },
    btn_csv: { fr: "Exporter CSV (comptable)", en: "Export CSV (accountant)" },
    t_csvOk: { fr: "CSV enregistré", en: "CSV saved" },
    t_csvFail: { fr: "Échec de l'export CSV", en: "CSV export failed" },
    csv_number: { fr: "Numéro", en: "Number" },
    csv_date: { fr: "Date", en: "Date" },
    csv_client: { fr: "Client", en: "Client" },
    csv_ice: { fr: "ICE", en: "ICE" },
    csv_currency: { fr: "Devise", en: "Currency" },
    csv_total: { fr: "Total", en: "Total" },
    csv_status: { fr: "Statut", en: "Status" },

    tab_dashboard: { fr: "Tableau de bord", en: "Dashboard" },
    dash_year: { fr: "Année", en: "Year" },
    dash_currency: { fr: "Devise", en: "Currency" },
    dash_invoiced: { fr: "Facturé", en: "Invoiced" },
    dash_paid: { fr: "Encaissé", en: "Collected" },
    dash_outstanding: { fr: "En attente", en: "Outstanding" },
    dash_count: { fr: "Factures", en: "Invoices" },
    dash_monthly: { fr: "Revenu mensuel", en: "Monthly revenue" },
    dash_topClients: { fr: "Meilleurs clients", en: "Top clients" },
    dash_empty: { fr: "Aucune donnée pour cette sélection.", en: "No data for this selection." },

    hd_templates: { fr: "Modèles", en: "Templates" },
    opt_chooseTemplate: { fr: "— Choisir un modèle —", en: "— Choose a template —" },
    ph_templateName: { fr: "Nom du modèle", en: "Template name" },
    b_saveTemplate: { fr: "Enregistrer comme modèle", en: "Save as template" },
    b_deleteTemplate: { fr: "Supprimer le modèle", en: "Delete template" },
    t_templateSaved: { fr: "Modèle enregistré", en: "Template saved" },
    t_templateApplied: { fr: "Modèle appliqué", en: "Template applied" },
    t_templateName: { fr: "Indiquez un nom de modèle", en: "Enter a template name" },
    t_templateDeleted: { fr: "Modèle supprimé", en: "Template deleted" }
  };

  let LANG = "fr";

  function t(key) {
    const e = DICT[key];
    return e ? (e[LANG] || e.fr) : key;
  }

  function apply(lang) {
    LANG = (lang === "en") ? "en" : "fr";
    document.documentElement.lang = LANG;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.setAttribute("placeholder", t(el.dataset.i18nPh)); });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.setAttribute("title", t(el.dataset.i18nTitle)); });
  }

  window.I18N = { t, apply, get lang() { return LANG; } };
})();
