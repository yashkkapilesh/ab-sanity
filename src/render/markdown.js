// Markdown report (PR comments, job summaries). Escapes HTML and table syntax.
import { escMd } from './escape.js';
import { STATUS_LABEL } from '../index.js';
import { int, pval, signedPct } from '../format.js';
import { badge } from './badge.js';

/**
 * @param {import('../index.js').Report} r
 * @param {{commentary?: string}} [opts]
 */
export function renderMarkdown(r, opts = {}) {
  const e = r.experiment;
  const L = [];
  L.push(`## ${escMd(r.headline)}`, '');
  L.push(`**Verdict: ${r.verdictLabel.toLowerCase()}.** Case ${escMd(r.caseNumber)}, ${escMd(e.name)}. ${escMd(r.context)}`, '');
  L.push('| No. | Charge | Evidence | Finding |', '| ---: | --- | --- | --- |');
  for (const c of r.counts) L.push(`| ${c.count} | ${escMd(c.title)} | ${escMd(c.evidence)} | ${c.status === 'guilty' ? '**Guilty**' : STATUS_LABEL[c.status]} |`);
  L.push('', '### Reasons', '');
  r.reasons.forEach((x, i) => L.push(`${i + 1}. ${escMd(x)}`));
  L.push('', '### Results', '', '| Variant | Users | Conversions | Rate | Lift | 95% interval | p |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  e.variants.forEach((v, i) => {
    const c = r.comparisons[i - 1];
    L.push(`| ${escMd(v.name)}${i ? '' : ' (control)'} | ${int(v.users)} | ${int(v.conversions)} | ${((v.conversions / v.users) * 100).toFixed(2)}% | ${c ? signedPct(c.lift) : ''} | ${c ? `${signedPct(c.liftLo)} to ${signedPct(c.liftHi)}` : ''} | ${c ? escMd(pval(c.p)) : ''} |`);
  });
  if (r.metrics.length > 1) {
    L.push('', '### Every metric, corrected', '', '| Metric | Raw p | Holm | Bonferroni | BH |', '| --- | ---: | ---: | ---: | ---: |');
    for (const m of r.metrics) L.push(`| ${escMd(m.name)} | ${escMd(pval(m.p))} | ${escMd(pval(m.holm))} | ${escMd(pval(m.bonferroni))} | ${escMd(pval(m.bh))} |`);
  }
  if (r.fixes.length) {
    L.push('', '### What would make it pass', '');
    for (const f of r.fixes) L.push(`- ${escMd(f)}`);
  }
  if (opts.commentary) L.push('', '### Reviewer commentary (LLM, optional)', '', escMd(opts.commentary));
  L.push('', badge(r).markdown, '', '<sub>Generated locally by [ab-sanity](https://github.com/yashkkapilesh/ab-sanity). Deterministic: same counts, same verdict.</sub>', '');
  return L.join('\n');
}
