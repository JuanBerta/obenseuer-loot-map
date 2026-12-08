// Language switch. English is the page's own text; every other language is a list of [English, translation] pairs in data/i18n-<code>.js (loaded when picked).
// A pair whose English has {} in it is a pattern: {} stands for a number, a name or anything else the page fills in. The translation puts it back as {} (in order)
// or as {1}, {2}... (when the order changes). The game's own names (items, recipes, shops, skills) are English in the game, so they stay English here.
(() => {
  const KEY = 'obs-lang', ATTRS = ['placeholder', 'aria-label', 'title'];
  const LANGS = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['pt', 'Português'], ['ru', 'Русский'], ['zh', '中文'], ['ja', '日本語']];   // add a language here once data/i18n-<code>.js exists (ko next)
  const CODES = LANGS.map(l => l[0]);
  let lang = 'en'; try { const s = localStorage.getItem(KEY); if (CODES.includes(s)) lang = s; } catch (e) {}
  const store = (window.OBS_I18N = window.OBS_I18N || {});   // code -> { exact: Map, pats: [{re, lit, tr, n}], memo: Map }
  let busy = false, queued = false;
  window.OBS_L = (code, pairs) => {
    const exact = new Map(), pats = [];
    for (const [en, tr] of pairs) {
      if (!tr) continue;
      if (!en.includes('{}')) { exact.set(en.trim(), tr.trim()); continue; }
      const parts = en.trim().split('{}'), lit = parts.reduce((a, b) => (b.length > a.length ? b : a), '');
      pats.push({ re: new RegExp('^' + parts.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$', 's'), lit, tr: tr.trim(), w: parts.join('').length });
    }
    pats.sort((a, b) => b.w - a.w);                         // the most specific pattern first
    store[code] = { exact, pats, memo: new Map() };
    if (code === lang) run();
  };
  const fill = (tr, g, d) => tr.replace(/\{(\d*)\}/g, (_, i) => { const v = g[i ? +i - 1 : (g.__i = (g.__i || 0) + 1) - 1]; return v == null ? '' : v; });
  // translate one string (already trimmed, whitespace collapsed); null when nothing matches
  function find(d, s, depth) {
    const hit = d.exact.get(s); if (hit != null) return hit;
    if (depth > 3 || !/\p{L}/u.test(s)) return null;
    for (const p of d.pats) {
      if (!s.includes(p.lit)) continue;
      if (p.w < 20 && p.w < 0.4 * s.length) continue;     // a short pattern such as "{} at {}" must not swallow a long sentence
      const m = p.re.exec(s); if (!m) continue;
      const g = m.slice(1).map(x => { const t = find(d, x.trim(), depth + 1); return t == null ? x : x.replace(x.trim(), t); }); g.__i = 0;
      return fill(p.tr, g);
    }
    const seps = [' · ', ' - ', ' — ', ', ', ': ', ' / ', '; '];
    for (const sp of seps) {                               // "A · B": translate the parts that are known
      if (!s.includes(sp)) continue;
      const parts = s.split(sp), out = parts.map(x => find(d, x.trim(), depth + 1)); if (out.some(x => x != null)) return parts.map((x, i) => out[i] == null ? x : out[i]).join(sp);
    }
    const pm = /^(.+?) \((.+)\)$/.exec(s);                // "Name (detail)"
    if (pm) { const a = find(d, pm[1].trim(), depth + 1), b = find(d, pm[2].trim(), depth + 1); if (a != null || b != null) return (a != null ? a : pm[1]) + ' (' + (b != null ? b : pm[2]) + ')'; }
    return null;
  }
  function tr(en) {
    const d = store[lang]; if (!d) return null;
    const s = en.replace(/\s+/g, ' ').trim(); if (!s) return null;
    if (d.memo.has(s)) return d.memo.get(s);
    const r = find(d, s, 0); d.memo.size > 20000 && d.memo.clear(); d.memo.set(s, r); return r;
  }
  window.OBS_T = en => (lang === 'en' ? null : tr(en));
  function text(n) {
    const raw = n.nodeValue; if (!raw.trim()) return;
    if (n.__en === undefined) { if (lang === 'en') return; n.__en = raw; }
    const en = n.__en, t = lang === 'en' ? null : tr(en);
    if (t != null) { const out = en.replace(en.trim(), () => t); if (raw !== out) n.nodeValue = out; n.__tr = out; }
    else if (raw !== en && (lang === 'en' || raw === n.__tr)) { n.nodeValue = en; n.__tr = null; }
    else if (raw !== en && lang !== 'en') n.__en = raw;    // the page changed this text since: take it as the new original
  }
  function attrs(e) {
    for (const a of ATTRS) {
      const v = e.getAttribute && e.getAttribute(a); if (v == null) continue;
      const k = 'data-en-' + a, en = e.hasAttribute(k) ? e.getAttribute(k) : v, t = lang === 'en' ? null : tr(en);
      if (t != null) { if (!e.hasAttribute(k)) e.setAttribute(k, v); if (v !== t) e.setAttribute(a, t); }
      else if (e.hasAttribute(k)) { if (lang === 'en' || v === (store[lang] && tr(en))) e.setAttribute(a, en); e.removeAttribute(k); }
    }
  }
  const SKIP = /^(SCRIPT|STYLE|CANVAS|TEXTAREA|CODE|PRE)$/;
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType !== 1 || SKIP.test(root.tagName)) return;
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && SKIP.test(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n; while ((n = w.nextNode())) n.nodeType === 3 ? text(n) : attrs(n);
  }
  function run() {
    queued = false; if (!document.body) return; busy = true;
    try { groups(); walk(document.body); if (document.title.length) { if (window.__enTitle === undefined || document.title !== window.__trTitle) window.__enTitle = document.title; const t = lang === 'en' ? null : tr(window.__enTitle); window.__trTitle = t != null ? t : window.__enTitle; document.title = window.__trTitle; } }
    finally { setTimeout(() => { busy = false; }, 0); }
  }
  function groups() {                                    // section labels drawn by CSS (content: var(--g-browse))
    const st = document.documentElement.style;
    for (const k of ['Browse', 'Plan', 'Reference']) { const t = lang === 'en' ? null : tr(k); if (t != null) st.setProperty('--g-' + k.toLowerCase(), JSON.stringify(t)); else st.removeProperty('--g-' + k.toLowerCase()); }
  }
  function sel() { const s = document.getElementById('langSel'); if (s) s.value = lang; }
  function load(code, then) {
    if (code === 'en' || store[code]) { then(); return; }
    const sc = document.createElement('script'); sc.src = 'data/i18n-' + code + '.js?v=' + (window.OBS_I18N_V || 1); sc.onload = then; sc.onerror = () => { lang = 'en'; sel(); then(); }; document.head.appendChild(sc);
  }
  function set(code) {
    lang = code; try { localStorage.setItem(KEY, code); } catch (e) {}
    document.documentElement.lang = code === 'zh' ? 'zh-Hans' : code;
    load(code, () => { sel(); run(); });
  }
  const later = () => { if (queued || busy || lang === 'en') return; queued = true; requestAnimationFrame(run); };
  function init() {
    const s = document.getElementById('langSel');
    if (s && !s.options.length) { s.innerHTML = LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join(''); s.addEventListener('change', () => set(s.value)); }
    sel(); document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    if (lang !== 'en') load(lang, run);
  }
  window.OBS_LANGS = LANGS;
  new MutationObserver(later).observe(document.documentElement, { childList: true, characterData: true, subtree: true });
  document.addEventListener('DOMContentLoaded', init); window.addEventListener('load', () => { init(); run(); });
})();
