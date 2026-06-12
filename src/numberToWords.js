// French number-to-words. Traditional hyphenation to match the sample invoice
// ("Quatre-vingt-neuf mille trois cent cinquante-sept"). Works in browser & Node.
(function (root, factory) {
  const m = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = m;
  if (typeof window !== "undefined") window.FRWords = m;
})(this, function () {
  const UNITS = [
    "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit",
    "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"
  ];
  const TENS = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };

  // 0..99
  function twoDigits(n) {
    if (n < 17) return UNITS[n];
    if (n < 20) return "dix-" + UNITS[n - 10];
    if (n < 70) {
      const t = Math.floor(n / 10), u = n % 10;
      if (u === 0) return TENS[t];
      if (u === 1) return TENS[t] + " et un";
      return TENS[t] + "-" + UNITS[u];
    }
    if (n < 80) {
      if (n === 71) return "soixante et onze";
      return "soixante-" + twoDigits(n - 60); // 70->dix, 72->douze, 77->dix-sept
    }
    // 80..99
    const u = n - 80;
    if (u === 0) return "quatre-vingts";          // -s stripped later when not final
    if (u < 10) return "quatre-vingt-" + UNITS[u]; // quatre-vingt-un (no "et")
    return "quatre-vingt-" + twoDigits(u);         // 90..99 -> quatre-vingt-dix...
  }

  // 0..999. isFinal controls the plural -s on "cents"/"quatre-vingts".
  function threeDigits(n, isFinal) {
    const h = Math.floor(n / 100), r = n % 100;
    const parts = [];
    if (h > 0) {
      if (h === 1) parts.push("cent");
      else parts.push(UNITS[h] + (r === 0 && isFinal ? " cents" : " cent"));
    }
    if (r > 0) {
      let two = twoDigits(r);
      // "quatre-vingts" keeps its -s only when it ends the whole number
      if (!isFinal && two === "quatre-vingts") two = "quatre-vingt";
      parts.push(two);
    }
    return parts.join(" ");
  }

  // Non-negative integer -> French words.
  function toFrenchWords(num) {
    num = Math.floor(Math.abs(Number(num) || 0));
    if (num === 0) return "zéro";

    const SCALES = [
      { v: 1e9, sing: "milliard", plur: "milliards" },
      { v: 1e6, sing: "million", plur: "millions" },
      { v: 1e3, sing: "mille", plur: "mille" }
    ];

    let words = [];
    let rest = num;

    for (const s of SCALES) {
      const count = Math.floor(rest / s.v);
      rest = rest % s.v;
      if (count === 0) continue;
      const isFinalGroup = rest === 0;
      if (s.sing === "mille") {
        // never "un mille"
        if (count === 1) words.push("mille");
        else words.push(threeDigits(count, false) + " mille");
      } else {
        const label = count > 1 ? s.plur : s.sing;
        words.push(threeDigits(count, false) + " " + label);
      }
    }
    if (rest > 0) {
      words.push(threeDigits(rest, true));
    }
    return words.join(" ").trim();
  }

  // Format a money amount as a full French sentence-fragment, e.g.
  // "Quatre-vingt-dix-neuf mille dirhams" or "... dirhams et cinquante centimes".
  function amountInWords(amount, unitLabel, centsLabel) {
    unitLabel = unitLabel || "dirhams";
    centsLabel = centsLabel || "centimes";
    const a = Math.abs(Number(amount) || 0);
    const intPart = Math.floor(a);
    const cents = Math.round((a - intPart) * 100);
    let s = toFrenchWords(intPart) + " " + unitLabel;
    if (cents > 0) s += " et " + toFrenchWords(cents) + " " + centsLabel;
    return capitalize(s);
  }

  function capitalize(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  return { toFrenchWords, amountInWords, capitalize };
});
