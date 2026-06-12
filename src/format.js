// French formatting helpers. Browser & Node compatible.
(function (root, factory) {
  const m = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = m;
  if (typeof window !== "undefined") window.FRFormat = m;
})(this, function () {
  // 79000 -> "79 000,00" (thin/regular space as thousands sep, comma decimal)
  function money(n, decimals) {
    if (decimals == null) decimals = 2;
    const num = Number(n) || 0;
    const fixed = Math.abs(num).toFixed(decimals);
    let [intPart, dec] = fixed.split(".");
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " "); // non-breaking space
    const sign = num < 0 ? "-" : "";
    return decimals > 0 ? `${sign}${intPart},${dec}` : `${sign}${intPart}`;
  }

  // "2026-01-02" or Date -> "02/01/2026"
  function dateFR(value) {
    if (!value) return "";
    let d;
    if (value instanceof Date) d = value;
    else if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
      const [y, m, day] = value.slice(0, 10).split("-");
      return `${day}/${m}/${y}`;
    } else {
      d = new Date(value);
      if (isNaN(d)) return value;
    }
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}/${mm}/${d.getFullYear()}`;
  }

  // counter 33 + format "000 0NN" -> "000 033"
  function invoiceNumber(counter, format) {
    format = format || "000 0NN";
    const digits = (format.match(/N/g) || []).length || 2;
    const padded = String(counter).padStart(digits, "0");
    return format.replace(/N+/, padded);
  }

  return { money, dateFR, invoiceNumber };
});
