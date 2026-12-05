// README badge helpers (shields.io static badge + endpoint JSON).
import { ascii } from '../format.js';

const COLOR = { ship: 'brightgreen', inconclusive: 'orange', 'dont-ship': 'red' };

/** @param {string} s */
function shieldsEscape(s) {
  return encodeURIComponent(s.replace(/-/g, '--').replace(/_/g, '__'));
}

/**
 * Badge for a report: "A/B review: inconclusive, 5 of 8 charges".
 * @param {import('../index.js').Report} r
 * @param {{link?: string}} [opts]
 */
export function badge(r, opts = {}) {
  const label = 'A/B review';
  const message = ascii(`${r.verdictLabel.toLowerCase()}, ${r.guilty} of ${r.counts.length} charges`);
  const color = COLOR[r.verdict];
  const url = `https://img.shields.io/badge/${shieldsEscape(label)}-${shieldsEscape(message)}-${color}`;
  const link = opts.link ?? 'https://github.com/yashkkapilesh/ab-sanity';
  return { label, message, color, url, markdown: `[![${label}: ${message}](${url})](${link})` };
}

/**
 * shields.io endpoint JSON.
 * @param {import('../index.js').Report} r
 */
export function badgeEndpoint(r) {
  const b = badge(r);
  return { schemaVersion: 1, label: b.label, message: b.message, color: b.color };
}
