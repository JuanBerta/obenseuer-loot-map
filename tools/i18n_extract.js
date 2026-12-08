// Pulls every piece of user-facing English out of the site's scripts, as patterns the translator can match against the page.
// A pattern is the text between HTML tags, with every ${expression} or non-string part of a "a" + b + "c" chain written as {}.
// Usage: node tools/i18n_extract.js > tools/i18n/extracted.json   (needs: npm i acorn acorn-walk, e.g. in /tmp/ac with NODE_PATH)
const acorn = require('acorn'), walk = require('acorn-walk'), fs = require('fs');
const FILES = ['dbview.js', 'app.js', 'tenement_save.js', 'vivid.js', 'i18n.js'].filter(f => fs.existsSync(f));
const out = new Map();
const add = (s, file) => { if (!out.has(s)) out.set(s, new Set()); out.get(s).add(file); };
const TAG = /<\/?[a-zA-Z][^<>]*>/g, ATTR = /\b(?:title|aria-label|placeholder|alt)\s*=\s*"([^"]*)"/g;
const ENT = { '&nbsp;': ' ', '&middot;': '·', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&times;': '×', '&minus;': '−', '&ndash;': '–', '&mdash;': '—', '&hellip;': '…', '&quot;': '"', '&#39;': "'" };
const dec = s => s.replace(/&#?\w+;/g, m => ENT[m] ?? m);
const letters = s => (s.replace(/\{\d*\}/g, '').match(/\p{L}/gu) || []).length;
function emit(pat, file) {
  const hasTag = /<\/?[a-zA-Z]/.test(pat);
  if (hasTag) { let m; ATTR.lastIndex = 0; while ((m = ATTR.exec(pat))) seg(m[1], file); }
  const parts = pat.split(TAG);
  for (const p of parts) seg(p, file);
}
function seg(p, file) {
  p = dec(p).replace(/\s+/g, ' ').trim();
  if (!p || letters(p) < 2) return;
  if (/^[a-z][a-zA-Z0-9_]*$/.test(p)) return;                       // a bare identifier or key
  if (/=>|[;]\s*$|^[.#\[]|^https?:|\.(js|json|png|css|html)\b|^\w+\([^)]*\)$|, \.|^[\w.\/-]+$/.test(p) && !/\s/.test(p)) return;
  if (/, \.|\bobs-|^OBS-/.test(p)) return;
  add(p, file);
}
// flatten an expression into a pattern: string parts stay, everything else is {}
function flat(n) {
  if (n.type === 'Literal') return typeof n.value === 'string' ? n.value : '{}';
  if (n.type === 'TemplateLiteral') { let s = ''; n.quasis.forEach((q, i) => { s += q.value.cooked ?? q.value.raw; if (i < n.expressions.length) s += '{}'; }); return s; }
  if (n.type === 'BinaryExpression' && n.operator === '+') { const l = flat(n.left), r = flat(n.right); return l + r; }
  if (n.type === 'ParenthesizedExpression') return flat(n.expression);
  return '{}';
}
const isStr = n => (n.type === 'Literal' && typeof n.value === 'string') || n.type === 'TemplateLiteral' || (n.type === 'BinaryExpression' && n.operator === '+' && (isStr(n.left) || isStr(n.right)));
for (const f of FILES) {
  const src = fs.readFileSync(f, 'utf8');
  const ast = acorn.parse(src, { ecmaVersion: 'latest', allowHashBang: true, locations: false });
  const seen = new Set();
  const visit = (n, parentIsConcat) => {
    if (!n) return;
    if ((n.type === 'Literal' && typeof n.value === 'string') || n.type === 'TemplateLiteral' || (n.type === 'BinaryExpression' && n.operator === '+' && isStr(n))) {
      if (!parentIsConcat) emit(flat(n), f);
    }
  };
  walk.fullAncestor(ast, (n, _s, anc) => {
    const parent = anc[anc.length - 2];
    const inConcat = parent && parent.type === 'BinaryExpression' && parent.operator === '+' && isStr(parent);
    visit(n, inConcat);
    // pieces of a concatenation are also kept on their own (a conditional such as c ? 'buy' : 'sell' sits inside one)
    if (n.type === 'Literal' && typeof n.value === 'string' && (parent && (parent.type === 'ConditionalExpression' || parent.type === 'LogicalExpression'))) emit(n.value, f);
  });
}
// the static page
const html = fs.readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '');
emit(html, 'index.html');
const list = [...out].map(([k, v]) => ({ k, f: [...v].join(',') })).sort((a, b) => a.k.localeCompare(b.k));
process.stdout.write(JSON.stringify(list));
