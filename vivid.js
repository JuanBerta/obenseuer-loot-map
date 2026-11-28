// Adds small icons to headings, labels, tags and the section menu so the database pages read at a glance.
// It only decorates what is already on the page (it never changes the data) and runs again whenever the page redraws.
(function () {
  const H = [['how to craft', '\u2692\ufe0f'], ['used to craft', '\ud83d\udd01'], ['when used', '✨'], ['shelf life', '⏳'], ['every way', '🧭'], ['learned by', '📖'], ['teaches', '📚'],
    ['recipes', '🧪'], ['sold by', '🛒'], ['bought by', '💰'], ['dismantling', '🔧'], ['price by quality', '💎'],
    ['profit by quality', '📈'], ['lowest and highest', '📊'], ['trade run', '🚚'], ['workstation', '🛠️'], ['ingredient', '🥕'],
    ['found in', '📦'], ['used in', '🔁'], ['skills', '🎓'], ['other game skills', '🎓'], ['power', '⚡'], ['tree debris', '🪓'],
    ['modifiers', '🎛️'], ['requires', '🔑'], ['makes', '⚒️'], ['loot', '📦'], ['sells', '🛒'], ['buys', '💰']];
  const L = [['spoils', '\ud83e\udda0'], ['nutrition', '🍖'], ['thirst', '💧'], ['depression', '🧠'], ['health', '❤️'], ['bleeding', '🩸'], ['tiredness', '😴'],
    ['hygiene', '🧼'], ['alcohol', '🍺'], ['nicotine', '🚬'], ['high', '🍄'], ['smv', '🔮'], ['buy', '🛒'], ['craft', '⚒️'],
    ['loot', '📦'], ['find', '📦'], ['as a group', '🧩'], ['sell', '💰'], ['fresh for', '🌱'], ['in a fridge', '🧊'],
    ['integrity', '🩹'], ['quality', '💎'], ['read', '📖'], ['time', '⏱️'], ['profit', '📈'], ['skill', '🎓']];
  const T = [['mushroom', '🍄'], ['food', '🍽️'], ['plant', '🌿'], ['drink', '🥤'], ['medic', '💊'], ['tool', '🔧'],
    ['weapon', '⚔️'], ['cloth', '👕'], ['alcohol', '🍺'], ['material', '🧱'], ['readable', '📖'], ['wood', '🪵'], ['metal', '⚙️'],
    ['electronic', '🔌'], ['fuel', '⛽'], ['seed', '🌱'], ['meat', '🥩'], ['fish', '🐟'], ['vegetable', '🥕'], ['fruit', '🍎'],
    ['furniture', '🪑'], ['key', '🗝️'], ['book', '📚'], ['drug', '💊'], ['junk', '🗑️'], ['trash', '🗑️']];
  const N = { items: '🎒', recipes: '🧪', vendors: '🏪', tenement: '🏗️', upgrades: '⬆️', tenants: '🧑‍🤝‍🧑', furniture: '🪑',
    stations: '🛠️', best: '💰', now: '✅', level: '📈', tcalc: '🧮', loot: '🏆', power: '⚡', diff: '🆕', skills: '🎓',
    list: '🛍️', notes: '📝' };
  const find = (list, txt) => { const t = txt.trim().toLowerCase(); for (const [k, e] of list) if (t.startsWith(k)) return e; return null; };
  const add = (el, emoji) => { if (!emoji || el.dataset.v) return; el.dataset.v = '1'; const i = document.createElement('i'); i.className = 'em'; i.textContent = emoji; i.setAttribute('aria-hidden', 'true'); el.insertBefore(i, el.firstChild); };
  let busy = false;
  function run() {
    if (busy) return; busy = true;
    try {
      document.querySelectorAll('.card h3, .dbintro + * h3').forEach(h => add(h, find(H, h.textContent)));
      document.querySelectorAll('.facts > span:nth-child(odd)').forEach(s => add(s, find(L, s.textContent)));
      document.querySelectorAll('.card .tags .tag, .card .tag').forEach(s => add(s, find(T, s.textContent)));
      document.querySelectorAll('.dbnav a').forEach(a => {
        const k = (a.getAttribute('href') || '').split('/')[2]; a.dataset.sec = k;
        const ic = a.querySelector('.ic:not(.none)');
        if (!ic) add(a, N[k]);
      });
    } finally { busy = false; }
  }
  let t = 0;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(run, 40); }).observe(document.documentElement, { childList: true, subtree: true });
  run();
})();
