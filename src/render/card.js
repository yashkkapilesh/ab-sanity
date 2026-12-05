// Shareable 1200x630 SVG card: the finding on the plum field, the hero lift, and the verdict
// slip with its stamp as the picture. Self-contained: embedded font, no external resources.
import { esc } from './escape.js';
import { PLUM, PLUM_DEEP, SLIP, INK, INK2, STAMP, STATUS_COLOR, SANS, TOOL, REPO, FAMILY, textWidth, ellipsize, fitText, fontFaceCss } from './theme.js';
import { pEq, signedPct } from '../format.js';

const W = 1200;
const H = 630;
const M = 64;
const ON = '#FFFFFF';
const ON_SOFT = '#E9D6DE';

/**
 * @param {number} x
 * @param {number} y
 */
function lockup(x, y) {
  const gap = 18;
  const a = textWidth(TOOL, 20, 700);
  const b = textWidth(FAMILY, 20, 400);
  return `<text x="${x}" y="${y}" font-size="20" fill="${ON_SOFT}"><tspan font-weight="700" fill="${ON}">${TOOL}</tspan><tspan x="${(x + a + gap).toFixed(1)}">${FAMILY}</tspan><tspan x="${(x + a + b + gap * 2).toFixed(1)}">${REPO}</tspan></text>`;
}

/**
 * A ticked or empty box. Ticks are drawn as an X in the status colour.
 * @param {number} x
 * @param {number} y top
 * @param {boolean} on
 * @param {string} color
 */
function box(x, y, on, color) {
  const s = 20;
  const r = `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
  if (!on) return r;
  return `${r}<path d="M${x - 2} ${y - 2}L${x + s + 2} ${y + s + 2}M${x + s + 2} ${y - 2}L${x - 2} ${y + s + 2}" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>`;
}

/**
 * The card's headline (the report finding).
 * @param {import('../index.js').Report} r
 */
export function cardHeadline(r) {
  return r.headline;
}

/**
 * Render the share card.
 * @param {import('../index.js').Report} r
 * @returns {string}
 */
export function renderCard(r) {
  const sx = 600;
  const leftW = sx - M - 48;
  const fit = fitText(cardHeadline(r), { maxWidth: leftW, maxSize: 54, minSize: 36, maxLines: 3, weight: 800 });
  const lh = Math.round(fit.size * 1.06);
  const headTop = 132;
  const head = fit.lines.map((l, i) => `<text x="${M}" y="${(headTop + fit.size * 0.8 + i * lh).toFixed(0)}" font-size="${fit.size}" font-weight="800" letter-spacing="-0.01em" fill="${ON}">${esc(l)}</text>`).join('');
  const lift = signedPct(r.primary.lift);
  const heroSize = Math.min(132, Math.floor(132 * Math.min(1, leftW / textWidth(lift, 132, 900))));
  const heroY = 486;
  const label1 = ellipsize(`lift, ${pEq(r.primary.p)} before correction`, leftW, 20, 400);
  const label2 = `${r.guilty} of ${r.counts.length} charges stand`;

  // The slip: paper rectangle bleeding off the bottom edge, with a flat offset block behind.
  const sw = W - 64 - sx;
  const sy = 40;
  const sh = 524;
  const px = sx + 28;
  const inner = sw - 56;
  const caseTxt = `Case No. ${r.caseNumber}`;
  const caseW = textWidth(caseTxt, 15, 700);
  const court = ellipsize('Court of statistical review', inner - caseW - 16, 15, 400);
  const parties = ellipsize(`The people v. ${r.experiment.name}`, inner, 24, 800);
  const colX = [px + inner - 150, px + inner - 86, px + inner - 22];
  const labels = ['Guilty', 'Not guilty', 'Not proven'];
  const headY = sy + 124;
  const rowTop = headY + 14;
  const rowH = 34;
  const statusIdx = { guilty: 0, 'not-guilty': 1, 'not-proven': 2, dismissed: -1 };
  const rows = r.counts.map((c, i) => {
    const y = rowTop + i * rowH;
    const title = ellipsize(c.title, colX[0] - px - 58, 17, 700);
    const struck = c.status === 'dismissed';
    const tw = textWidth(title, 17, struck ? 400 : 700);
    return `<text x="${px}" y="${y + 24}" font-size="15" fill="${INK2}">${c.count}</text>`
      + `<text x="${px + 32}" y="${y + 24}" font-size="17" font-weight="${struck ? 400 : 700}" fill="${struck ? INK2 : INK}">${esc(title)}</text>`
      + (struck ? `<line x1="${px + 32}" y1="${y + 18}" x2="${(px + 32 + tw).toFixed(1)}" y2="${y + 18}" stroke="${INK2}" stroke-width="1.2"/>` : '')
      + colX.map((x, j) => box(x - 10, y + 8, statusIdx[c.status] === j, STATUS_COLOR[c.status])).join('')
      + `<line x1="${px}" y1="${y + rowH}" x2="${px + inner}" y2="${y + rowH}" stroke="#D9D4CC" stroke-width="1"/>`;
  }).join('');
  const stampTxt = r.verdictLabel;
  const stampSize = Math.min(50, Math.floor(50 * (sw - 140) / (textWidth(stampTxt, 50, 900) + 56)));
  const stw = textWidth(stampTxt, stampSize, 900) + 56;
  const sth = stampSize + 36;
  const stampCx = sx + sw - stw / 2 - 28;
  const stampCy = rowTop + r.counts.length * rowH + 62;
  const ink = STAMP[r.verdict];
  const stamp = `<g transform="rotate(-7 ${stampCx.toFixed(1)} ${stampCy})"><rect x="${(stampCx - stw / 2).toFixed(1)}" y="${stampCy - sth / 2}" width="${stw.toFixed(1)}" height="${sth}" rx="8" fill="${SLIP}" fill-opacity="0.75" stroke="${ink}" stroke-width="5"/><rect x="${(stampCx - stw / 2 + 9).toFixed(1)}" y="${stampCy - sth / 2 + 9}" width="${(stw - 18).toFixed(1)}" height="${sth - 18}" rx="4" fill="none" stroke="${ink}" stroke-width="2"/><text x="${stampCx.toFixed(1)}" y="${(stampCy + stampSize * 0.36).toFixed(1)}" text-anchor="middle" font-size="${stampSize}" font-weight="900" fill="${ink}">${esc(stampTxt)}</text></g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${TOOL}: ${r.verdictLabel}. ${r.headline}`)}">
<title>${esc(`${r.headline} (${r.verdictLabel})`)}</title>
<style>${fontFaceCss()}text{font-family:${SANS.replace(/"/g, "'")}}</style>
<rect width="${W}" height="${H}" fill="${PLUM}"/>
<text x="${M}" y="${M + 32}" font-size="30" font-weight="900" letter-spacing="-0.02em" fill="${ON}">${TOOL}</text>
${head}
<text x="${M - 6}" y="${heroY}" font-size="${heroSize}" font-weight="900" letter-spacing="-0.04em" fill="${ON}">${esc(lift)}</text>
<text x="${M}" y="${heroY + 38}" font-size="20" fill="${ON_SOFT}">${esc(label1)}</text>
<text x="${M}" y="${heroY + 66}" font-size="20" font-weight="700" fill="${ON}">${esc(label2)}</text>
${lockup(M, H - 30)}
<rect x="${sx + 12}" y="${sy + 12}" width="${sw}" height="${sh}" fill="${PLUM_DEEP}"/>
<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="${SLIP}"/>
<text x="${px}" y="${sy + 40}" font-size="15" fill="${INK2}">${esc(court)}</text>
<text x="${px + inner}" y="${sy + 40}" font-size="15" font-weight="700" text-anchor="end" fill="${INK}">${esc(caseTxt)}</text>
<line x1="${px}" y1="${sy + 54}" x2="${px + inner}" y2="${sy + 54}" stroke="${INK}" stroke-width="1"/><line x1="${px}" y1="${sy + 58}" x2="${px + inner}" y2="${sy + 58}" stroke="${INK}" stroke-width="1"/>
<text x="${px}" y="${sy + 92}" font-size="24" font-weight="800" fill="${INK}">${esc(parties)}</text>
${labels.map((l, j) => `<text x="${colX[j]}" y="${headY}" font-size="12" text-anchor="middle" fill="${INK2}">${l}</text>`).join('')}
<line x1="${px}" y1="${headY + 10}" x2="${px + inner}" y2="${headY + 10}" stroke="${INK}" stroke-width="1"/>
${rows}
${stamp}
</svg>
`;
}
