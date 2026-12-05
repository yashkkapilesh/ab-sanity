// Number formatting shared by every renderer. Browser-safe, deterministic (no locale lookups).

/**
 * Thousands separators without Intl (stable across runtimes).
 * @param {number} n
 */
export function int(n) {
  const s = String(Math.round(Math.abs(n)));
  return `${n < 0 ? '−' : ''}${s.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

/**
 * A p-value as people quote it.
 * @param {number} p
 */
export function pval(p) {
  if (!Number.isFinite(p)) return 'n/a';
  if (p < 0.0001) return '< 0.0001';
  if (p < 0.001) return p.toFixed(4);
  if (p < 0.1) return p.toFixed(3);
  if (p > 0.995) return '1.00';
  return p.toFixed(2);
}

/** "p = 0.03" or "p < 0.0001". @param {number} p */
export function pEq(p) {
  const s = pval(p);
  return s.startsWith('<') || s.startsWith('>') ? `p ${s}` : `p = ${s}`;
}

/**
 * Percentage with a chosen number of decimals.
 * @param {number} x fraction
 * @param {number} [d]
 */
export function pct(x, d = 1) {
  if (!Number.isFinite(x)) return 'n/a';
  const v = (x * 100).toFixed(d);
  return `${v.startsWith('-') ? '−' + v.slice(1) : v}%`;
}

/**
 * Signed percentage: +4.1% / −2.0%.
 * @param {number} x
 * @param {number} [d]
 */
export function signedPct(x, d = 1) {
  if (!Number.isFinite(x)) return 'n/a';
  const v = (Math.abs(x) * 100).toFixed(d);
  if (Number(v) === 0) return `${v}%`;
  return `${x < 0 ? '−' : '+'}${v}%`;
}

/** Plain ASCII variant for terminals and badges. @param {string} s */
export function ascii(s) {
  return s.replace(/−/g, '-').replace(/×/g, 'x').replace(/…/g, '...').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/–|—/g, '-').replace(/≥/g, '>=').replace(/≤/g, '<=');
}
