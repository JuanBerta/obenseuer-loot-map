// Language switch. English is the default; Spanish translates the fixed texts listed in data/i18n-es.js (headings, buttons, labels).
// Texts that are not listed, long sentences built from numbers and names, and the game's own names stay as they are.
(() => {
  const KEY = 'obs-lang', ATTRS = ['placeholder', 'aria-label', 'title'];
  let lang = 'en'; try { lang = localStorage.getItem(KEY) === 'es' ? 'es' : 'en'; } catch (e) {}
  let dict = null, busy = false, queued = false;
  const norm = () => { if (dict || !window.OBS_ES) return; dict = {}; for (const [k, v] of Object.entries(window.OBS_ES)) dict[k.trim()] = v.trim(); };
  function text(n) {
    const raw = n.nodeValue, t = raw.trim(); if (!t) return;
    if (n.__en === undefined) { if (lang === 'en') return; n.__en = raw; }
    const en = n.__en, et = en.trim(), tr = lang === 'es' ? dict[et] : null;
    if (tr) { const out = en.replace(et, tr); if (raw !== out) n.nodeValue = out; }
    else if (raw !== en && (lang === 'en' || t === dict[et])) n.nodeValue = en;
    else if (lang === 'es' && raw !== en && !dict[et]) n.__en = raw;   // the page changed this text since: take it as the new original
  }
  function attrs(e) {
    for (const a of ATTRS) {
      const v = e.getAttribute && e.getAttribute(a); if (v == null) continue;
      const k = 'data-en-' + a, en = e.hasAttribute(k) ? e.getAttribute(k) : v, tr = lang === 'es' ? dict[en.trim()] : null;
      if (tr) { if (!e.hasAttribute(k)) e.setAttribute(k, v); if (v !== tr) e.setAttribute(a, tr); }
      else if (e.hasAttribute(k)) { if (lang === 'en' || v === dict[en.trim()]) e.setAttribute(a, en); e.removeAttribute(k); }
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE|CANVAS|TEXTAREA)$/.test(root.tagName)) return;
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && /^(SCRIPT|STYLE|CANVAS|TEXTAREA)$/.test(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n; while ((n = w.nextNode())) n.nodeType === 3 ? text(n) : attrs(n);
  }
  function run() { queued = false; if (!document.body) return; norm(); if (!dict) return; busy = true; try { walk(document.body); document.title = lang === 'es' ? (dict[document.title.trim()] || document.title) : document.title; } finally { busy = false; } btn(); }
  function btn() { const b = document.getElementById('langBtn'); if (!b) return; b.textContent = lang === 'es' ? 'EN' : 'ES'; b.title = lang === 'es' ? 'Switch to English' : 'Cambiar a español (traducción parcial)'; b.setAttribute('aria-label', b.title); }
  const later = () => { if (queued || busy || lang === 'en') return; queued = true; requestAnimationFrame(run); };
  function set(l) { lang = l; try { localStorage.setItem(KEY, l); } catch (e) {} document.documentElement.lang = l; run(); }
  document.addEventListener('click', e => { if (e.target.closest('#langBtn')) set(lang === 'es' ? 'en' : 'es'); });
  new MutationObserver(later).observe(document.documentElement, { childList: true, characterData: true, subtree: true });
  window.addEventListener('load', () => { document.documentElement.lang = lang; run(); }); document.addEventListener('DOMContentLoaded', run);
})();
