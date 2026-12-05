// A tiny element tree so one definition renders both to an HTML string (reports) and to DOM
// nodes (the web app, which never uses HTML-string sinks). Text is always escaped / textContent.
import { esc } from './escape.js';

/**
 * @typedef {{tag: string, attrs: Record<string, string>, children: (Node|string)[]}} Node
 */

/**
 * @param {string} tag
 * @param {Record<string, string|number|false|null|undefined>|null} [attrs]
 * @param {...(Node|string|number|false|null|undefined|(Node|string)[])} children
 * @returns {Node}
 */
export function h(tag, attrs, ...children) {
  /** @type {Record<string, string>} */
  const a = {};
  for (const [k, v] of Object.entries(attrs ?? {})) if (v !== false && v !== null && v !== undefined) a[k] = String(v);
  /** @type {(Node|string)[]} */
  const kids = [];
  for (const c of children.flat()) if (c !== false && c !== null && c !== undefined) kids.push(typeof c === 'number' ? String(c) : c);
  return { tag, attrs: a, children: kids };
}

const VOID = new Set(['br', 'hr', 'img', 'meta', 'input']);

/**
 * Serialise to HTML. Attribute names come from code, values and text are escaped.
 * @param {Node|string} n
 * @returns {string}
 */
export function toHtml(n) {
  if (typeof n === 'string') return esc(n);
  const attrs = Object.entries(n.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  if (VOID.has(n.tag)) return `<${n.tag}${attrs}>`;
  return `<${n.tag}${attrs}>${n.children.map(toHtml).join('')}</${n.tag}>`;
}

/**
 * Build DOM nodes (browser only).
 * @param {Node|string} n
 * @param {Document} doc
 * @returns {globalThis.Node}
 */
export function toDom(n, doc) {
  if (typeof n === 'string') return doc.createTextNode(n);
  const el = doc.createElement(n.tag);
  for (const [k, v] of Object.entries(n.attrs)) el.setAttribute(k, v);
  for (const c of n.children) el.append(toDom(c, doc));
  return el;
}
