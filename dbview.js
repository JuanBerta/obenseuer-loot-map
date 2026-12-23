// Database pages: items, recipes, vendors, tenement, tenants, furniture.
// Routes: #/db, #/db/<section>, #/db/<section>/<key>. Data (data/db.js) loads the first time the database opens.
(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const IDX = window.OBS_INDEX;
const SCN = Object.fromEntries(IDX.scenes.map(s => [s.slug, s]));
const SECTIONS = [
  ['items', 'Items'], ['recipes', 'Recipes'], ['vendors', 'Vendors'], ['tenement', 'Tenement'], ['upgrades', 'Upgrades'],
  ['tenants', 'Tenants'], ['furniture', 'Furniture'], ['stations', 'Workstations'], ['best', 'What to craft'], ['alc', 'Best alcohol'], ['fcraft', 'Furniture crafting'], ['food', 'Food planner'], ['rtable', 'Recipe table'], ['now', 'What can I craft now'], ['level', 'Levelling guide'], ['xp', 'Skill XP'], ['tcalc', 'Tenement cost'], ['loot', 'Loot ranking'], ['crime', 'Crime'], ['rsrc', 'Recipe sources'], ['osrat', 'OSRAT guide'], ['power', 'Power planner'], ['diff', 'Patch changes'], ['skills', 'Your skills'], ['list', 'Shopping list'], ['notes', 'Data notes'],
];
let DB = null, X = null;                       // raw data, derived indexes
const V = { sec: 'items', key: null, q: '', f: '', e: '', e2: '', min: '', w: '', sk: '', lv: '', view: 'list', col: '', dir: 1, sort: 'name', lim: 300, init: false };
// What using an item does (data/db.js item[9], base values). [key, label, text when positive, text when negative, shown first in the filter list]
const STATS = [
  ['nut', 'Nutrition', 'Fills you up', 'Makes you hungrier'], ['thi', 'Thirst', 'Quenches thirst', 'Makes you thirstier'],
  ['dep', 'Depression', 'Raises depression', 'Lowers depression'], ['hp', 'Health', 'Heals', 'Hurts'],
  ['ble', 'Bleeding', 'Causes bleeding', 'Stops bleeding'], ['tir', 'Tiredness', 'Makes you tired', 'Gives you energy'],
  ['hyg', 'Hygiene', 'Cleans you', 'Makes you dirty'], ['alc', 'Alcohol', 'Contains alcohol', null], ['nic', 'Nicotine', 'Contains nicotine', null],
  ['high', 'High', 'Gives a high', null], ['smv', 'SMV', 'Raises SMV', 'Lowers SMV'], ['smvr', 'SMV rate', 'Speeds up SMV', 'Slows down SMV'],
  ['aal', 'Alcohol addiction', 'Feeds alcohol addiction', 'Eases alcohol addiction'], ['mad', 'Mushroom addiction', 'Feeds mushroom addiction', 'Eases mushroom addiction'],
  ['sad', 'Smoking addiction', 'Feeds smoking addiction', 'Eases smoking addiction'],
];
const STAT = Object.fromEntries(STATS.map(s => [s[0], s]));
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + (+Math.abs(v).toFixed(3)).toLocaleString(undefined, { maximumFractionDigits: 3 });
const stat = (id, k) => { const s = DB.items[id] && DB.items[id][9]; return s && s[k] ? s[k] : 0; };

// ---------- loading & indexes ----------
function load() {
  if (DB) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'data/db.js?v=29';
    s.onload = () => { DB = window.OBS_DB; index(); res(); }; s.onerror = rej; document.head.appendChild(s);
  });
}
// The output a recipe is made for: the one worth the most in total (value x amount); the first one if none has a value.
function mainOut(r) { const I = DB.items; let best = r[8][0] ? r[8][0][0] : null, bv = -1; for (const o of r[8]) { const v = (I[o[0]] ? I[o[0]][1] : 0) * o[1]; if (v > bv) { bv = v; best = o[0]; } } return best; }
function index() {
  const I = DB.items, R = {}, makes = {}, uses = {}, fails = {}, groupsOf = {}, inTables = {}, tableCount = {}, tableScenes = {};
  const add = (o, k, v) => (o[k] || (o[k] = new Set())).add(v);
  for (const r of DB.recipes) { R[r[0]] = r; r[8].forEach(x => add(makes, x[0], r[0])); r[9].forEach(x => add(fails, x[0], r[0])); r[7].forEach(x => add(uses, x[0], r[0])); }
  for (const [id, it] of Object.entries(I)) it[6].forEach(m => (groupsOf[m] || (groupsOf[m] = [])).push(+id));
  for (const [n, t] of Object.entries(DB.loot)) {
    t[1].forEach(id => add(inTables, id, n + '\u0000c')); t[2].forEach(id => add(inTables, id, n + '\u0000r'));
    (t[3] || []).forEach(id => add(inTables, id, n + '\u0000l'));   // liquids a bottle or jerrycan from this table can hold (Mercury, Sulphuric Acid...)
  }
  for (const [slug, cats] of Object.entries(DB.sceneCats)) for (const [c, k] of Object.entries(cats)) {
    tableCount[c] = (tableCount[c] || 0) + k; (tableScenes[c] || (tableScenes[c] = [])).push([slug, k]);
  }
  for (const a of Object.values(tableScenes)) a.sort((x, y) => y[1] - x[1]);
  DB.vendors.forEach((v, i) => { v.key = v.sc + '~' + i; });
  // Seen in game, not in the extracted shelves: these markets always have Spring Water and Cooking Oil (walk-in shops: you take them to the till).
  for (const v of DB.vendors) if (v.sc === 'interior-tenement-o-market' || v.sc === 'interior-mines-market' || v.sc === 'interior-bazaar-j-kiosk') for (const nm of ['Spring Water', 'Cooking Oil']) { const id = Object.keys(DB.items).find(k => DB.items[k][0] === nm); if (id && v.i && !v.i.includes(+id)) v.i.push(+id); }
  const VK = Object.fromEntries(DB.vendors.map(v => [v.key, v]));
  const tableItems = {}; for (const [n, t] of Object.entries(DB.loot)) tableItems[n] = new Set([...t[1], ...t[2], ...(t[3] || [])]);
  const furnTypes = {}; for (const [id, f] of Object.entries(DB.furniture)) for (const t of f[4] || []) (furnTypes[t] || (furnTypes[t] = [])).push(+id);
  const TEN = new Set(['Tenement Resource', 'Tenement Customization']);
  const tenIds = Object.keys(I).filter(id => I[id][2].some(c => TEN.has(c)) || I[id][7]).map(Number);
  const tenSet = new Set(tenIds);
  const tenRecipes = DB.recipes.filter(r => /furniture/i.test(r[1]) || r[8].some(x => tenSet.has(x[0]))).map(r => r[0]);
  const statCount = {};
  for (const it of Object.values(I)) if (it[9]) for (const [k, v] of Object.entries(it[9])) if (STAT[k] && v) { const key = k + (v < 0 ? '-' : '+'); statCount[key] = (statCount[key] || 0) + 1; }
  X = { statCount, R, makes, uses, fails, groupsOf, inTables, tableCount, tableScenes, VK, tableItems, furnTypes, tenIds, tenSet, tenRecipes,
        itemCats: [...new Set(Object.values(I).flatMap(i => i[2]))].sort(),
        rTypes: [...new Set(DB.recipes.map(r => r[2]))].sort(),
        fCats: [...new Set(Object.values(DB.furniture).map(f => f[1]))].sort() };
  // economics from base values: what a recipe's ingredients are worth against what it makes (a group ingredient counts as its cheapest member)
  const unit = id => { const it = I[id]; if (!it) return 0; const g = it[6].map(m => I[m] ? I[m][1] : Infinity); const lo = Math.min(...g); return g.length && isFinite(lo) ? lo : it[1]; };
  // multi-use items (a bottle of ink is 50 uses): a recipe that spends ammo takes one use per unit, not the whole item
  X.div = (r, id) => { const it = I[id]; return r[13] && r[13][3] && it && it[10] > 1 ? it[10] : 1; };
  X.unit = unit; X.RC = {}; X.craftCost = {}; X.craftProfit0 = {};
  for (const r of DB.recipes) {
    const cost = r[7].reduce((a, x) => a + unit(x[0]) * x[1] / X.div(r, x[0]), 0), worth = r[8].reduce((a, x) => a + (I[x[0]] ? I[x[0]][1] : 0) * x[1], 0);
    X.RC[r[0]] = { cost, worth, profit: worth - cost };
    // only the main output (the one worth the most) carries the recipe's cost and profit; byproducts such as Slag do not
    const mo = mainOut(r);
    for (const o of r[8]) {
      if (o[0] !== mo) continue;
      const per = cost / Math.max(o[1], 1), pr = (I[o[0]] ? I[o[0]][1] : 0) - per;
      if (X.craftCost[o[0]] == null || per < X.craftCost[o[0]]) X.craftCost[o[0]] = per;
      if (X.craftProfit0[o[0]] == null || pr > X.craftProfit0[o[0]]) X.craftProfit0[o[0]] = pr;
    }
  }
  X.sold = new Set(Object.keys(I).map(Number).filter(id => DB.vendors.some(v => sells(v, id))));
  X.placed = new Set(Object.keys(X.inTables).map(Number).filter(id => [...X.inTables[id]].some(k => X.tableCount[k.split('\u0000')[0]])));
}

// ---------- rules (same as the mod's Data.cs) ----------
const sells = (v, id) => (v.i && v.i.includes(id)) || (v.t && X.tableItems[v.t] && X.tableItems[v.t].has(id));
function buys(v, id) {
  const it = DB.items[id]; if (v.b !== 1 || !it) return false;
  const title = it[0].toLowerCase(), cats = it[2].map(c => c.toLowerCase()), metas = it[8].map(m => m.toLowerCase());
  const match = rule => rule.startsWith('_item_') ? rule.slice(6).toLowerCase() === title
    : rule.startsWith('_Meta_') ? metas.some(m => m.endsWith(rule.slice(6).toLowerCase())) : cats.includes(rule.toLowerCase());
  const ok = !v.ba || !v.ba.length || v.ba.some(match);
  return ok && !(v.bf && v.bf.some(match));
}
const furnSells = (v, id) => !!(v.fs && v.fs.includes(id));
const furnBuys = (v, id) => v.fb === 'any' || (v.fb === 'same' && furnSells(v, id)) || (Array.isArray(v.fb) && v.fb.includes(id));

// ---------- real shop prices (the game's formula: base value × the shop's multiplier, at least 1 OC) ----------
const payAt = (v, id) => { const d = v.dp && v.dp[id]; return d ? Math.max(1, Math.round(DB.items[d[0]][1] * (v.bm != null ? v.bm : 1.1) / d[1])) : Math.max(1, Math.round(DB.items[id][1] * (v.bm != null ? v.bm : 1.1))); };   // what you pay the shop (a single item taken from a pack costs the pack's price / how many it holds)
const packNote = (v, id) => { const d = v.dp && v.dp[id]; return d && DB.items[d[0]] ? ` <small class="muted">· grab one from the ${esc(DB.items[d[0]][0])} on the shelf and pay at the register (${d[1]} per pack, you don't buy the whole pack) · price estimated, not confirmed in the game</small>` : ''; };   // what you pay the shop
const getAt = (v, id) => Math.max(1, Math.round(DB.items[id][1] * (v.sm != null ? v.sm : 0.9)));   // what the shop pays you
const sellersMemo = {}, buyersMemo = {};
// Some shops deal in Real Money: you pay them in RM (v.rm / v.br) or they pay you in RM (v.sr). 1 OC = 0.1 RM (Money.OCtoRM), so prices stay comparable in OC.
const RMX = 0.1;
const isRm = (v, buying) => buying ? !!(v.rm || v.br) : !!v.sr;
// A total split by currency: tot is in OC value, rm is the part of it paid in Real Money
const rmf = oc => +(oc * RMX).toFixed(2);
const mixTxt = (tot, rm) => { rm = rm || 0; const oc = tot - rm; if (rm <= 0.0005) return `${fmt(tot)} OC (${rmf(tot)} RM)`; if (oc <= 0.0005) return `${rmf(rm)} RM (${fmt(rm)} OC)`; return `${fmt(oc)} OC + ${rmf(rm)} RM (≈ ${fmt(tot)} OC / ${rmf(tot)} RM)`; };
const netMix = (oc, rm) => [Math.abs(oc) > 0.0005 && (oc > 0 ? '+' : '-') + fmt(Math.abs(oc)) + ' OC', Math.abs(rm) > 0.0005 && (rm > 0 ? '+' : '-') + +(Math.abs(rm) * RMX).toFixed(2) + ' RM'].filter(Boolean).join(' and ') || '0';
// When an OC shop and an RM shop pay the same for an item, show both: the best buyer in the other currency at the same price
const altBuyer = id => { const bl = buyersOf(id), b0 = bl[0]; return b0 ? bl.find(x => isRm(x.v) !== isRm(b0.v) && x.p >= b0.p) : null; };
// Which money a shop takes (buying) or pays (selling), as a small tag
const curTag = (v, buying) => isRm(v, buying) ? `<span class="cur rm" title="${buying ? 'You pay this shop in Real Money' : 'This shop pays you in Real Money'}">${buying ? 'pay in RM' : 'pays RM'}</span>` : `<span class="cur oc" title="${buying ? 'You pay this shop in OC' : 'This shop pays you in OC'}">${buying ? 'pay in OC' : 'pays OC'}</span>`;
const pxt = (v, p, buying) => isRm(v, buying) ? `${rmf(p)} RM (${fmt(p)} OC)` : `${fmt(p)} OC (${rmf(p)} RM)`;
// The shop inside the tenement prison (the Gatehouse): you can only get in by being arrested, so trade runs leave it out unless you tick the box.
const isPrisonShop = v => v.t === 'PrisonHole';
let prisonOk = false; try { prisonOk = localStorage.getItem('obs-prison') === '1'; } catch (e) {}
const usable = v => prisonOk || !isPrisonShop(v);
const sellersOf = id => sellersMemo[id] || (sellersMemo[id] = DB.items[id] ? DB.vendors.filter(v => usable(v) && sells(v, +id)).map(v => ({ v, p: payAt(v, id) })).sort((a, b) => a.p - b.p || a.v.n.localeCompare(b.v.n)) : []);
const buyersOf = id => buyersMemo[id] || (buyersMemo[id] = DB.items[id] ? DB.vendors.filter(v => usable(v) && buys(v, +id)).map(v => ({ v, p: getAt(v, id) })).sort((a, b) => b.p - a.p || a.v.n.localeCompare(b.v.n)) : []);
// Two shops (the Gold Shop and the one in Mentti A) only buy against a Certificate of Authenticity, one for every item you sell. 'item' shops want one made for that item;
// 'generic' ones take any certificate whose value range (0.1 to 5 times the value of the item it was forged for) holds the item's value. A certificate is a Certificate of Authenticity
// (Blank recipe: fancy paper and ink) that you forge for the item: it eats a certificate and ink and fails often. Buying an item from such a shop also hands you one.
let FORGE = null;
const forgeMap = () => { if (FORGE) return FORGE; FORGE = {}; const byName = {}; for (const k of Object.keys(DB.items)) byName[DB.items[k][0].toLowerCase()] = +k;
  for (const r of DB.recipes) { const m = /^Forge Certificate of Authenticity for (.+)$/i.exec(r[1]), id = m && byName[m[1].toLowerCase()]; if (id) FORGE[id] = r[0]; } return FORGE; };
const forgeCost = rid => { const r = X.R[rid], f = Math.min(failNow(r), 0.9); let c = 0; r[7].forEach(x => { c += way(x[0]).cost * x[1] / X.div(r, x[0]); }); return c / Math.max(r[8][0][1], 1) / (1 - f); };   // per good certificate: failed forgeries eat the parts too
// What one certificate costs to sell an item of this base value to this shop: { cost, rid } (0 for an ordinary shop), or null when none can be made.
function certFor(v, id, value) {
  if (!v.ct) return { cost: 0 };
  const F = forgeMap(); let best = null;
  const take = rid => { if (needKnown() && !knows(X.R[rid])) return; const c = forgeCost(rid); if (!best || c < best.cost) best = { cost: c, rid }; };
  if (v.ct === 'item') { if (F[id]) take(F[id]); }
  else for (const k of Object.keys(F)) { const val = DB.items[k] ? DB.items[k][1] : 0; if (val * 0.1 <= value && val * 5 >= value) take(F[k]); }
  return best;
}
const certNote = x => x.cert ? ` <small class="muted">· needs a Certificate of Authenticity for each (≈ ${fmt(x.cert.cost)} OC to forge: ${link('recipes', x.cert.rid, X.R[x.cert.rid][1])})</small>` : '';
// The cheapest way to pay for one of an ingredient: a group counts as its cheapest member; nothing sells it → its base value, marked as an estimate.
// How reliably a shop has an item: 3 = a fixed list (always there), 2 = in its stock list 'usually', 1 = 'sometimes'. A rarer item is worth less to a trade run, so its price counts for more.
// Opening hours: v.h = 7 days (Monday first) of [opens, closes]; the same hour means closed, a later closing hour than opening wraps past midnight. Shops without hours are always open.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const openAt = (v, d, h) => { if (!v.h || v.h.length < 7 || d < 0) return true; const o = v.h[d][0], c = v.h[d][1]; if (o === c) return false; return o > c ? (h >= o || h < c) : (h >= o && h < c); };
const hoursTxt = v => { if (!v.h || v.h.length < 7) return ''; const all = v.h.map(x => x[0] === x[1] ? 'closed' : x[0] + ':00-' + x[1] + ':00'); if (all.every(x => x === all[0])) return 'Every day ' + all[0]; const out = []; let i = 0; while (i < 7) { let j = i; while (j + 1 < 7 && all[j + 1] === all[i]) j++; out.push((i === j ? DAYS[i].slice(0, 3) : DAYS[i].slice(0, 3) + '-' + DAYS[j].slice(0, 3)) + ' ' + all[i]); i = j + 1; } return out.join(', '); };
const hoursNote = (v, o) => { const t = hoursTxt(v); if (!t) return ''; const cl = o && o.day >= 0 && !openAt(v, o.day, o.hour); return `<br><small class="${cl ? 'bad' : 'muted'}">${cl ? 'Closed then. ' : ''}${esc(t)}</small>`; };
const ordHrs = (t, o) => o && o.day >= 0 ? [...t.filter(v => openAt(v, o.day, o.hour)), ...t.filter(v => !openAt(v, o.day, o.hour))] : t;
const STOCK_W = { 3: 1, 2: 0.8, 1: 0.5 };
const stockTier = (v, id) => { if (v.i && v.i.includes(+id)) return 3; const t = v.t && DB.loot[v.t]; if (!t) return 2; return t[1].includes(+id) ? 2 : 1; };
const stockTxt = t => t === 3 ? 'always stocked' : t === 2 ? 'usually stocked' : 'sometimes stocked';
function buyCost(id, worst, mode) {   // what a shop charges you; the Haggling mod's discount comes off
  const r = buyCostBase(id, worst, mode), d = hagDisc();
  return d > 0 && r.shop ? Object.assign({}, r, { p: Math.max(1, Math.round(r.p * (1 - d))) }) : r;
}
function buyCostBase(id, worst, mode) {   // worst: the dearest shop instead of the cheapest (for the profit range)
  const it = DB.items[id]; if (!it) return { p: 0, shop: false };
  let best = null;
  if (mode && mode !== 'cheap' && !worst) {   // 'balanced': price divided by how reliably it is stocked; 'reliable': the most reliable shop first, then the price
    for (const m of (it[6].length ? it[6] : [+id])) for (const s of sellersOf(m)) { const tr = stockTier(s.v, m), sc = mode === 'reliable' ? (4 - tr) * 1e6 + s.p : s.p / STOCK_W[tr]; if (!best || sc < best.sc) best = { p: s.p, shop: true, v: s.v, id: m, tier: tr, sc }; }
    return best || { p: X.unit(id), shop: false, id: +id };
  }
  for (const m of (it[6].length ? it[6] : [+id])) { const sl = sellersOf(m), s0 = worst ? sl[sl.length - 1] : sl[0]; if (s0 && (!best || (worst ? s0.p > best.p : s0.p < best.p))) best = { p: s0.p, shop: true, v: s0.v, id: m }; }
  return best || { p: X.unit(id), shop: false, id: +id };
}
// Quality of what you craft (the game's formula, averaged): skill × 0.2 × the recipe's skill factor × (1 − fail chance) × the recipe's quality factor, from 0.05 to 2; the sale price scales with it.
let skillLv = {}; try { skillLv = JSON.parse(localStorage.getItem('obs-skills') || '{}') || {}; } catch (e) { skillLv = {}; }
const lvlOf = sk => { const v = skillLv[sk]; return typeof v === 'number' && v >= 0 ? Math.min(10, v) : 5; };   // an older saved level above 10 counts as 10
// The workstation you craft at sets an equipment quality (a lathe 5, a table stove 0.5) that multiplies quality and cuts the fail chance. Pick yours on a recipe; the best one is assumed until you do.
let stationPick = {}; try { stationPick = JSON.parse(localStorage.getItem('obs-stations') || '{}') || {}; } catch (e) { stationPick = {}; }
const stMemo = {};
// Which workstations can make a recipe: the right station type, every modifier the recipe requires (r[10]) and none it excludes (r[14]). A station's modifiers are furniture[8].
const stKey = r => r[2] + '|' + (r[10] || []).join(',') + '|' + (r[14] || []).join(',');
const stationsOf = r => {
  const k = stKey(r); if (stMemo[k]) return stMemo[k];
  const all = Object.entries(DB.furniture).filter(([, f]) => (f[4] || []).includes(r[2]) && f[5] && f[5].length)
    .map(([id, f]) => ({ id, n: f[0], q: Math.max(...f[5].map(x => x[9] || 1)), mods: f[8] || [] }));
  const req = r[10] || [], ex = r[14] || [];
  let l = all.filter(x => req.every(c => x.mods.includes(c)) && !ex.some(c => x.mods.includes(c)));
  const loose = !l.length && all.length > 0; if (loose) l = all;   // no station matches the tags in the data: show them all
  return stMemo[k] = l.map(x => Object.assign({ loose }, x)).sort((a, b) => b.q - a.q || a.n.localeCompare(b.n));
};
let stationRec = {}; try { stationRec = JSON.parse(localStorage.getItem('obs-stations-r') || '{}') || {}; } catch (e) { stationRec = {}; }
let eqTmp = null;   // while comparing stations: { rid, id } = the station being priced
const stationFor = r => { const l = stationsOf(r); if (!l.length) return null;
  if (eqTmp && eqTmp.rid === r[0]) { const t = l.find(x => x.id === eqTmp.id); if (t) return t; }
  return l.find(x => x.id === String(stationRec[r[0]])) || l.find(x => x.id === String(stationPick[r[2]])) || l[0]; };
const eqOf = r => { const s = stationFor(r); return s ? s.q : 1; };
const stInfo = x => `efficiency ${effPct(x.q)}${x.mods.length ? ' \u00b7 ' + x.mods.join(', ') : ''}`;
const stationSelect = r => { const l = stationsOf(r); if (!l.length) return ''; const cur = stationFor(r).id;
  if (l.length < 2) return `${esc(l[0].n)} <small class="muted">(${esc(stInfo(l[0]))})</small>`;
  return `<select data-station="${r[0]}" aria-label="Workstation for ${esc(r[1])}" title="The workstation's efficiency multiplies the quality you craft at and changes the fail chance">${l.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.n)} \u00b7 ${esc(stInfo(x))}</option>`).join('')}</select>`; };
function setStation(rid, id) { stationRec[rid] = id; try { localStorage.setItem('obs-stations-r', JSON.stringify(stationRec)); } catch (e) {} clearRP(); if (V.sec === 'recipes' || V.sec === 'items') renderList(); renderDetail(); }
// The average quality of the ingredients that have one multiplies the result (the game's CraftingBase.GetQualityFactor); items without a quality, like seeds, are left out of that average.
let IQ = 1; try { const v = +localStorage.getItem('obs-iq'); if (v >= 0.25 && v <= 2) IQ = v; } catch (e) {}
const inHasQ = id => { const it = DB.items[id]; return !!it && (it[6].length ? it[6].some(hasQuality) : hasQuality(id)); };
const isGrowing = r => /^(Grow|Breed)/.test(r[2] || '');   // planters set the quality at harvest from your skill; the quality of what you plant is not used
const needsIQ = r => !isGrowing(r) && r[7].some(x => inHasQ(x[0]));
const qualityRaw = (r, iq) => { const x = r[13] || [1, 1, 0]; return lvlOf(r[3]) * 0.2 * x[0] * (1 - (r[5] || 0)) * eqOf(r) * x[1] * (needsIQ(r) ? (iq != null ? iq : IQ) : 1); };
const qualityOf = (r, iq) => { const x = r[13] || [1, 1, 0]; if (x[2] > 0) return x[2]; if (!r[3] || r[3] === 'None') return 1; return Math.max(0.05, Math.min(2, qualityRaw(r, iq))); };
// The chance a craft fails at your level (the game's formula): the recipe's fail chance drops 3 points per skill level above its minimum, times the recipe's skill factor; below the minimum it gets much worse.
const failNow = r => {
  const f = r[5] || 0; if (f >= 1) return 1; if (f === 0 || !r[3] || r[3] === 'None') return f;
  const lv = lvlOf(r[3]), mn = r[4] || 0, sf = (r[13] || [1])[0] || 1, num = Math.max(0, lv - mn);
  let eq = eqOf(r); if (mn > 0 && mn > lv) eq /= 0.5 * (mn - lv) + 1;
  let n2 = 1 - ((1 - f / (eq > 1 ? eq : 1)) * (eq < 1 ? eq : 1) + 0.03 * num * sf);
  if (mn > 0 && mn > lv) n2 *= Math.pow(1 + n2, mn - lv);
  return Math.max(0, Math.min(1, n2));
};
const qualityValue = q => q > 1 ? q * q : 0.5 * q * q + 0.25 * q + 0.25;
const hasQuality = id => !!(DB.items[id] && DB.items[id][8].includes('ItemQualityData'));
// Quality range of an item with a quality tag (data/db.js iq + lq, read from the game by tools/scan_quality.py). The tag's default is what an item has when nothing sets its quality;
// a loot table with a quality range gives its items a random quality in it, and a craft gives 0.05 to 2 by your skill and workstation. Items without the tag are always the same.
const QFLAG = { Value: 'price', BaseStats: 'stats', Strength: 'strength', Depression: 'depression', SMV: 'mood effect', Health: 'health' }, QC = {};
function qRange(id) {
  if (id in QC) return QC[id];
  const t = DB.iq && DB.iq[id]; if (!t) return QC[id] = null;
  const [def, fixed, mods] = t; let lo = Infinity, hi = -Infinity, found = 0, ranged = 0;
  if (!fixed) for (const n of new Set([...(X.inTables[id] || [])].map(k => k.split('\u0000')[0]))) {
    if (!X.tableCount[n]) continue; found++; const r = DB.lq && DB.lq[n]; if (r) ranged++;
    const a = r ? r[0] : def, b = r ? r[1] : def; lo = Math.min(lo, a); hi = Math.max(hi, b);
  }
  const craft = !fixed && !!X.makes[id], loot = isFinite(lo) ? [lo, hi] : null;
  if (craft) { lo = Math.min(lo, 0.05); hi = Math.max(hi, 2); }
  if (!isFinite(lo)) { lo = hi = def; }
  return QC[id] = { def, fixed: !!fixed, mods: mods ? mods.split(',').filter(Boolean).map(m => QFLAG[m] || m) : [], lo, hi, loot, found, ranged, craft };
}
// A shop's price across the quality the item can have (only when quality changes its price): "q 0.05–2: 13 – 2080 OC"
const qPriceRange = (id, v, p, buying) => {
  const q = hasQuality(+id) && qRange(+id); if (!q || q.fixed || q.lo === q.hi || !q.mods.includes('price')) return '';
  const sf = buying ? 1 : saleF(+id), lo = Math.max(1, Math.round(p * qualityValue(q.lo) * sf)), hi = Math.max(1, Math.round(p * qualityValue(q.hi) * sf));
  const one = x => isRm(v, buying) ? rmf(x) + ' RM' : fmt(x) + ' OC';
  return `<br><small class="muted">by quality ${+q.lo.toFixed(2)}–${+q.hi.toFixed(2)}: <b>${one(lo)}</b> to <b>${one(hi)}</b></small>`;
};
const qTxt = q => q.lo === q.hi ? String(+q.lo.toFixed(2)) : +q.lo.toFixed(2) + ' to ' + +q.hi.toFixed(2);
function qualityCard(id) {
  const it = DB.items[id]; if (!it || it[6].length) return '';
  const q = qRange(id);
  if (!q) return `<h3>Quality</h3><p class="muted">No quality tag: every one of these is the same, so price and effects never change.</p>`;
  const rows = [['Quality tag', 'yes'], ['Default quality', q.fixed ? `<b>${+q.def.toFixed(2)}</b> <small class="muted">fixed: it never changes</small>` : `${+q.def.toFixed(2)} <small class="muted">what it has when nothing sets it</small>`]];
  rows.push(['Quality changes', q.mods.length ? esc(q.mods.join(', ')) : '<small class="muted">nothing: it is only a label</small>']);
  if (!q.fixed) {
    if (q.loot) rows.push(['In containers', `${qTxt({ lo: q.loot[0], hi: q.loot[1] })} <small class="muted">${q.ranged < q.found ? 'tables with no range give the default' : 'random inside a range'}</small>`]);
    if (q.craft) rows.push(['When crafted', `0.05 to 2 <small class="muted">by your skill, the workstation and the ingredients</small>`]);
    rows.push(['Lowest and highest', `<b>${qTxt(q)}</b>`]);
  }
  return `<h3>Quality</h3><div class="facts">${rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>`;
}
const skillSelect = sk => `<select data-skill="${esc(sk)}" aria-label="Your ${esc(sk)} level" title="Your ${esc(sk)} level: sets the quality of what you craft, which sets what shops pay">${Array.from({ length: 11 }, (_, i) => `<option value="${i}" ${i === lvlOf(sk) ? 'selected' : ''}>${esc(sk)} ${i}</option>`).join('')}</select>`;
function setSkill(sk, v) { skillLv[sk] = v; try { localStorage.setItem('obs-skills', JSON.stringify(skillLv)); } catch (e) {} clearRP(); if (V.sec === 'recipes') renderList(); renderDetail(); }
// ---------- skills from a save (Globals.tnmt: the game's skills; mod skills keep their XP in their own save entries; Woodcutting in woodcutting.json) ----------
const MODSK = [['Scavenging', 'ScavengeTimer_Stash_001'], ['Haggling', 'JuanBerta_Haggling_Save_001'], ['Stealth', 'JuanBerta_Stealth_Save_001'], ['Fraud', 'JuanBerta_ScamArtist_Save_001']];
const modLevel = xp => xp > 0 ? Math.floor(Math.min(10, 1 + xp / 1000)) : 0;   // the Skills Pack: learned at the first XP, 1000 XP per level, up to 10

// ---- Mods: what the player has installed changes the prices and crafting results shown ----
// Artisan Pay writes its settings into the save (a small marker); Haggling is read from its skill XP. Both can also be switched on by hand.
const ART_GUID = 'JuanBerta_ArtisanPay_Save_001';
const ART_DEF = { on: true, skills: 'Cooking,Mashing,Brewing,Distilling,Malting', food: 1.5, alc: 1.8, skillBonus: 0.06, skipQ: true, buy: false, loop: true, mwMin: 7, mwChance: 0.1, mwBonus: 0.4, mwMax: 2.5, yield: 0.025, save: 0.03 };
// Haggling: per level, its config (Prices.DiscountPerLevel when you buy, Prices.SellBonusPerLevel when you sell; 0.012 = 1.2%)
const hagBuyRate = () => { try { return xn('hg/Prices.DiscountPerLevel'); } catch (e) { return 0.012; } };
const hagSellRate = () => { try { return xn('hg/Prices.SellBonusPerLevel'); } catch (e) { return 0.012; } };
let modState = { artisan: { on: false, cfg: Object.assign({}, ART_DEF), fromSave: false }, haggling: { on: false, lvl: 0, fromSave: false } };
try { const m = JSON.parse(localStorage.getItem('obs-mods') || 'null'); if (m && m.artisan && m.haggling) modState = { artisan: Object.assign(modState.artisan, m.artisan, { cfg: Object.assign({}, ART_DEF, m.artisan.cfg) }), haggling: Object.assign(modState.haggling, m.haggling) }; } catch (e) {}
const saveMods = () => { try { localStorage.setItem('obs-mods', JSON.stringify(modState)); } catch (e) {} };
const artOn = () => modState.artisan.on && modState.artisan.cfg.on !== false;
const hagDisc = () => modState.haggling.on ? Math.min(0.5, hagBuyRate() * (modState.haggling.lvl || 0)) : 0;
const hagBonus = () => modState.haggling.on ? Math.min(0.5, hagSellRate() * (modState.haggling.lvl || 0)) : 0;
const modsApplied = () => [artOn() ? 'Artisan Pay' : '', modState.haggling.on && modState.haggling.lvl > 0 ? 'Haggling' : ''].filter(Boolean);
const artSkills = () => new Set(String(modState.artisan.cfg.skills || '').split(',').map(x => x.trim()).filter(Boolean));
let mkKey = '', mkMap = {};
function makerLvl(id) {   // your level in the skill that makes this item (the highest, when several do); -1 when none of the mod's skills makes it
  const sk = artSkills(), key = [...sk].join(',');
  if (key !== mkKey) { mkKey = key; mkMap = {}; for (const r of DB.recipes) if (sk.has(r[3])) for (const o of r[8]) (mkMap[o[0]] || (mkMap[o[0]] = new Set())).add(r[3]); }
  const set = mkMap[id]; if (!set) return -1; let b = 0; for (const k of set) b = Math.max(b, lvlOf(k)); return b;
}
const isFoodId = id => { const it = DB.items[id]; if (!it) return false; const st = it[9] || {}; return st.nut > 0 || st.thi > 0 || (it[5] || []).some(a => a[0] === 'Food' || a[0] === 'Drink'); };
const isAlcId = id => !!(DB.items[id] && DB.items[id][9] && DB.items[id][9].alc > 0);
function modSell(id, p0) {   // what a shop pays you for this item once the mods are counted (p0: its price without them)
  let p = p0;
  if (artOn() && isFoodId(id)) {
    const c = modState.artisan.cfg, base = isAlcId(id) ? c.alc : c.food; let m = base;
    const lv = makerLvl(id); if (lv > 0 && c.skillBonus > 0 && !(c.skipQ && hasQuality(id))) m *= 1 + c.skillBonus * lv;
    p = p0 * m;
    if (c.loop) { const bc = buyCostBase(id); if (bc.shop) p = Math.min(p, Math.max(p0, bc.p * (c.buy ? base : 1) * 0.95)); }
  }
  if (modState.haggling.on) p *= 1 + hagBonus();
  return p;
}
function setMod(k, on) { modState[k].on = on; modState[k].fromSave = false; saveMods(); clearRP(); if (V.sec === 'recipes' || V.sec === 'items') renderList(); renderDetail(); }
function setHagLvl(v) { modState.haggling.lvl = v; modState.haggling.fromSave = false; saveMods(); clearRP(); renderDetail(); }
// On item pages: the Haggling switch and level right above the shop lists
const hagLine = (hd, hb) => `<p class="muted"><label><input type="checkbox" data-modon="haggling" ${modState.haggling.on ? 'checked' : ''}> Skills Pack <b>Haggling</b></label>${modState.haggling.on ? ` · level <input type="number" min="0" max="10" step="1" inputmode="numeric" data-hagl value="${modState.haggling.lvl || 0}" aria-label="Haggling level" style="width:5em"> · you pay ${+(hd * 100).toFixed(1)}% less, shops pay you ${+(hb * 100).toFixed(1)}% more · <a href="#/db/xp">your Haggling settings</a>` : ' · off: shop prices without the mod'}</p>`;
const modsNote = () => modsApplied().length ? `<p class="muted">Mods counted: ${modsApplied().join(', ')} (change them on the Your skills page).</p>` : '';
let saveInfo = null; try { saveInfo = JSON.parse(localStorage.getItem('obs-saveinfo') || 'null'); } catch (e) {}
let saveMsg = '';
// Recipes the save says you have learned (Globals.tnmt: RecipeController.learnedRecipes). Recipes that need learning are craftable only when listed.
let KNOWN = null; try { KNOWN = saveInfo && saveInfo.learned ? new Set(saveInfo.learned) : null; } catch (e) {}
let knownOnly = false; try { knownOnly = localStorage.getItem('obs-known') === '1'; } catch (e) {}
const knows = r => !r[12] || !KNOWN || KNOWN.has(r[0]);          // a recipe that does not need learning is always known
const needKnown = () => !!(KNOWN && knownOnly);
function detectMods(by, info, notes) {   // which of the mods that change the database this save has
  const a = by[ART_GUID];
  if (a) { let c = {}; try { c = JSON.parse(a.cfg || '{}') || {}; } catch (e) {} modState.artisan = { on: true, cfg: Object.assign({}, ART_DEF, c), fromSave: true, v: a.version || '' }; }
  else { modState.artisan.on = false; modState.artisan.fromSave = true; notes.push('Artisan Pay was not found in this save (if you have it, save the game once with the mod installed and pick the file again).'); }
  const h = info.mods.find(m => m.n === 'Haggling');
  modState.haggling = { on: !!h, lvl: h ? h.lvl : 0, fromSave: true };
  saveMods();
}
// Reads a picked save file as text. Phones sometimes hand over an empty or half-downloaded file (cloud copies that are not on the phone yet), so this checks the size and reads it a second way before giving up.
async function readPicked(f) {
  const kb = n => Math.round(n / 1024) + ' KB';
  if (!f.size) throw new Error('The phone gave an empty file (0 bytes). Copy the save to the phone first (download it fully, do not open it from a cloud preview), then pick it again.');
  const ends = x => /[}\]]\s*$/.test(x);
  let t = ''; try { t = (await f.text()).replace(/^\uFEFF/, ''); } catch (e) {}
  if (!t || !ends(t)) {   // read it again another way, in pieces, and keep the longer result
    try {
      const parts = [], step = 512 * 1024;
      for (let o = 0; o < f.size; o += step) parts.push(new Uint8Array(await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsArrayBuffer(f.slice(o, o + step)); })));
      const all = new Uint8Array(parts.reduce((a, x) => a + x.length, 0)); let p = 0; for (const x of parts) { all.set(x, p); p += x.length; }
      const t2 = new TextDecoder('utf-8').decode(all).replace(/^\uFEFF/, ''); if (t2.length > t.length) t = t2;
    } catch (e) {}
  }
  if (!t) throw new Error('The file could not be read (the phone says it is ' + kb(f.size) + '). Try copying it to the phone again.');
  if (!ends(t)) throw new Error('The file looks cut off: the phone says it is ' + kb(f.size) + ' but only ' + kb(t.length) + ' could be read and it ends in the middle. A full Globals.tnmt is usually a few MB, so it was probably not fully copied to the phone: send it again and wait for the transfer to finish.');
  return t;
}
async function loadSaves(files) {
  const info = { name: '', game: {}, mods: [], at: new Date().toLocaleString() }; const notes = [];
  for (const f of files) {
    let j; try { j = JSON.parse(await readPicked(f)); } catch (e) { notes.push(f.name + ': ' + (e && e.message ? e.message : 'could not be read.')); continue; }
    if (j && Array.isArray(j.Data)) {
      info.name = [j.CharacterName, j.SaveName].filter(Boolean).join(' · ');
      const by = {}; j.Data.forEach(x => { if (x && x.GUID) by[x.GUID] = x.Data || {}; });
      const sk = by.PlayerStats && by.PlayerStats.Skills;
      if (Array.isArray(sk)) sk.forEach(x => { if (x && x.Type && x.Type !== 'None') info.game[x.Type] = Math.floor(x.Skill || 0); }); else notes.push(f.name + ' has no player skills.');
      for (const [n, g] of MODSK) if (by[g] && typeof by[g].skillXp === 'number') info.mods.push({ n, xp: by[g].skillXp, lvl: modLevel(by[g].skillXp) });
      const rcd = by.RecipeController;
      if (rcd && Array.isArray(rcd.learnedRecipes)) {
        const ids = {}; (rcd.collectedRecipes || []).forEach(r => { if (r && r.$id != null) ids[r.$id] = r.ID; });
        info.learned = [...new Set(rcd.learnedRecipes.map(x => x && (x.$ref != null ? ids[x.$ref] : x.ID)).filter(x => typeof x === 'number'))];
      } else notes.push(f.name + ' has no learned-recipes list.');
      detectMods(by, info, notes);
    } else if (j && typeof j.xp === 'number' && 'level' in j) info.mods.push({ n: 'Woodcutting', xp: j.xp, lvl: Math.max(0, j.level | 0) });
    else notes.push(f.name + ' is not a save file (pick Globals.tnmt, and woodcutting.json if you use Woodcutting).');
  }
  const old = saveInfo && saveInfo.mods || [];   // keep mod skills from an earlier pick when this pick has none of that skill
  info.mods = info.mods.concat(old.filter(o => !info.mods.some(m => m.n === o.n)));
  if (!Object.keys(info.game).length && saveInfo) { info.game = saveInfo.game; info.name = info.name || saveInfo.name; }
  if (!info.learned && saveInfo && saveInfo.learned) info.learned = saveInfo.learned;
  const used = new Set(DB.recipes.map(r => r[3]));
  let n = 0; for (const [k, v] of Object.entries(info.game)) if (used.has(k)) { skillLv[k] = Math.max(0, Math.min(10, v)); n++; }
  try { localStorage.setItem('obs-skills', JSON.stringify(skillLv)); localStorage.setItem('obs-saveinfo', JSON.stringify(info)); } catch (e) {}
  saveInfo = info; KNOWN = info.learned ? new Set(info.learned) : null; clearRP();
  saveMsg = (n ? n + ' crafting skill levels loaded from your save. ' : '') + notes.join(' ');
  renderDetail();
}
// --- Skill XP settings: the Skills Pack and skill mods' XP numbers (defaults from their code). Editable, or loaded from the game (Live link) or from their .cfg files. ---
// [id, default, label, hint]; id = Section.Key of the mod's config file.
const XSET = [
  { g: 'xt', title: 'XP Tiers (Skills Pack)', file: 'JuanBerta.Obenseuer.XPTiers', rows: [
    ['General.GlobalMultiplier', 1, 'Global multiplier', 'Multiplies every skill gain'],
    ['Recipes.TierRecipes', true, 'Tiers for recipes', 'Off = the game’s own recipe XP'],
    ['Recipes.Tier1Multiplier', 1, 'Tier 1 multiplier', 'Cheapest recipes of a skill'], ['Recipes.Tier2Multiplier', 1.5, 'Tier 2 multiplier', ''], ['Recipes.Tier3Multiplier', 2.5, 'Tier 3 multiplier', ''], ['Recipes.Tier4Multiplier', 4, 'Tier 4 multiplier', 'Most valuable recipes'],
    ['Recipes.TierCutoffs', '0.4,0.7,0.9', 'Tier cutoffs', 'Where tiers 2, 3 and 4 start, as a share of the skill’s recipes by value'],
    ['Recipes.Overrides', '', 'Tier overrides', 'Recipe name=tier, separated by ; (Gin=4;Boiled egg=1)'],
    ['Recipes.OutcomeXP', true, 'XP depends on the outcome', 'Most to least XP: drunk > high fail chance > failed craft > success'],
    ['Recipes.SuccessMultiplier', 1.5, 'Success multiplier', 'A craft that succeeds (keep it below the failed one)'], ['Recipes.FailedMultiplier', 2, 'Failed multiplier', 'A craft that fails'],
    ['Recipes.DrunkBonus', 1, 'Drunk bonus', 'Extra crafting XP while drunk: ×(1 + this × alcohol). 1 = up to double'], ['Recipes.IgnoreDrunkness', false, 'Ignore drunkenness', 'On = drinking gives no extra crafting XP'],
    ['Activities.Mining', 8, 'Mining and chopping', 'The game gives 0.005 per hit'], ['Activities.Jobs', 3, 'Jobs', 'Timed jobs'], ['Activities.Sauna', 6, 'Sauna', 'While in a hot sauna'], ['Activities.Drinking', 1, 'Drinking', 'Drinks with alcohol'], ['Activities.Building', 2, 'Building', 'Finishing a furniture blueprint'] ] },
  { g: 'hg', title: 'Haggling', file: 'JuanBerta.Obenseuer.Haggling', rows: [
    ['Skill.XpMultiplier', 1, 'XP multiplier', ''], ['Skill.XpPerTrade', 12, 'XP per trade', 'Bigger trades pay up to 3 times this'], ['Skill.DailyDiminishing', 0.04, 'Daily diminishing', 'Each trade of the day pays a bit less (0 = off)'], ['State.MaxDrunkXpBonus', 1, 'Drunk XP bonus', '1 = up to +100%'],
    ['Prices.DiscountPerLevel', 0.012, 'Discount per level', 'Traders sell to you this much cheaper per level (0.012 = 1.2%)'], ['Prices.SellBonusPerLevel', 0.012, 'Sell bonus per level', 'Traders pay you this much more per level (0.012 = 1.2%)'] ] },
  { g: 'sl', title: 'Stealth', file: 'JuanBerta.Obenseuer.Stealth', rows: [
    ['Skill.XpMultiplier', 1, 'XP multiplier', ''], ['Skill.XpPerTheft', 13, 'XP per theft', 'Valuable things pay up to 3 times this'], ['Skill.XpPerLockpick', 20, 'XP per lockpick', 'Harder locks pay more'], ['Skill.XpWhenSeenShare', 0.3, 'Share when seen', '0 = nothing'],
    ['Skill.XpPerTrespassMinute', 6, 'XP per trespass minute', 'Unseen in a place you are not allowed in'], ['Skill.MaxTrespassXpPerArea', 30, 'Trespass XP cap per area', 'Per in-game day'], ['Skill.DailyDiminishing', 0.03, 'Daily diminishing', 'Each theft of the day pays a bit less'], ['State.MaxDrunkXpBonus', 1, 'Drunk XP bonus', ''] ] },
  { g: 'sv', title: 'Scavenging', file: 'JuanBerta.Obenseuer.Scavenger', rows: [
    ['Skill.XpPerTrashContainer', 20, 'XP per trash container', 'The first time you open it each day'], ['Skill.XpMultiplier', 1, 'XP multiplier', ''], ['State.MaxDrunkXpBonus', 1, 'Drunk XP bonus', ''] ] },
  { g: 'br', title: 'Bribery+', file: 'JuanBerta.Obenseuer.BriberyPlus', rows: [
    ['Rewards.XpFactor', 1, 'XP factor', 'Multiplies the game’s Bribery XP for each try'], ['Rewards.FailureXpFactor', 2.5, 'Refusal XP factor', 'A refusal pays this many times the game’s failure XP'], ['Rewards.MaxDrunkXpBonus', 1, 'Drunk XP bonus', ''] ] },
  { g: 'lp', title: 'Lockpick Learning', file: 'JuanBerta.Obenseuer.LockpickLearning', rows: [
    ['Learning.FailureShare', 0.5, 'Failure share', 'What a broken pick teaches, as a share of a success (the game uses 0.2)'], ['Learning.SuccessMultiplier', 1.5, 'Success multiplier', 'On top of the game’s amount'], ['Learning.ImpairedBonus', 1, 'Impaired bonus', 'Drunk or high: up to double at 1'] ] },
  { g: 'wc', title: 'Woodcutting', file: 'com.juanberta.obenseuer.woodcutting', rows: [
    ['Skill.MaxLevel', 10, 'Highest level', ''], ['Skill.XpPerLevel', 1000, 'XP per level', ''], ['Skill.XpPerHit', 10, 'XP per axe hit', 'On a tree or log that still has wood'], ['Skill.XpPerWood', 40, 'XP per wood given', 'Each time a tree or log gives wood'], ['State.DrunkMissXp', 0.5, 'Drunk miss XP share', 'A clumsy miss pays this share'] ] },
];
const XDEF = {}; for (const g of XSET) for (const r of g.rows) XDEF[g.g + '/' + r[0]] = r[1];
let XS = {}; try { XS = JSON.parse(localStorage.getItem('obs-xs')) || {}; } catch (e) { XS = {}; } if (typeof XS !== 'object') XS = {};
const xsSave = () => lsSet('obs-xs', XS);
const xv = id => (id in XS ? XS[id] : XDEF[id]);
const xn = id => { const v = +xv(id); return isFinite(v) ? v : +XDEF[id]; };
const xb = id => { const v = xv(id); return v === true || String(v).toLowerCase() === 'true'; };
const xChanged = () => Object.keys(XS).filter(k => String(XS[k]) !== String(XDEF[k])).length;
// A BepInEx .cfg file: [Section] lines and Key = value lines; comments start with #.
function parseCfg(text) { const o = {}; let sec = ''; for (const raw of String(text).split(/\r?\n/)) { const l = raw.trim(); if (!l || l[0] === '#') continue; const m = l.match(/^\[(.+)\]$/); if (m) { sec = m[1]; continue; } const i = l.indexOf('='); if (i > 0 && sec) o[sec + '.' + l.slice(0, i).trim()] = l.slice(i + 1).trim(); } return o; }
// Put the values of one config file into the settings of the mod it belongs to; returns how many were read.
function xsFromFile(name, text) {
  const key = String(name).toLowerCase().replace(/\.cfg$/, ''), g = XSET.find(x => key === x.file.toLowerCase() || key.endsWith('.' + x.file.split('.').pop().toLowerCase()) || key.includes(x.file.toLowerCase()));
  if (!g) return 0; const map = parseCfg(text); let n = 0;
  for (const r of g.rows) { const v = map[r[0]]; if (v == null) continue; const d = r[1]; XS[g.g + '/' + r[0]] = typeof d === 'boolean' ? v.toLowerCase() === 'true' : typeof d === 'number' ? (isFinite(+v) ? +v : d) : v; n++; }
  if (n) xsSave(); return n;
}
const xsFromLive = cfg => { let n = 0; for (const [k, t] of Object.entries(cfg || {})) if (typeof t === 'string') n += xsFromFile(k, t); return n; };
// --- Skills Pack "XP Tiers" (optional): recipe XP by the value of the result ---
let xpOn = false; try { xpOn = localStorage.getItem('obs-xptiers') === '1'; } catch (e) {}
const XPT = {   // the mod's settings (the defaults until you change them on the Skill XP page)
  get mult() { return [1, 2, 3, 4].map(i => xb('xt/Recipes.TierRecipes') ? xn(`xt/Recipes.Tier${i}Multiplier`) : 1); },
  get cut() { const p = String(xv('xt/Recipes.TierCutoffs')).split(',').map(x => parseFloat(x)); return p.length === 3 && p.every(isFinite) ? p : [0.4, 0.7, 0.9]; },
  get ok() { return xb('xt/Recipes.OutcomeXP') ? xn('xt/Recipes.SuccessMultiplier') : 1; }, get bad() { return xb('xt/Recipes.OutcomeXP') ? xn('xt/Recipes.FailedMultiplier') : 1; },
  get glob() { return xn('xt/General.GlobalMultiplier'); },
  over(name) { const t = String(xv('xt/Recipes.Overrides') || ''); for (const part of t.split(';')) { const i = part.lastIndexOf('='); if (i > 0 && part.slice(0, i).trim().toLowerCase() === String(name).toLowerCase()) { const k = parseInt(part.slice(i + 1), 10); if (k >= 1 && k <= 4) return k; } } return 0; } };
let xpPools = null;
const xpMain = r => { const val = o => (o && DB.items[o[0]] ? DB.items[o[0]][1] : 0) || 0; const v = val((r[8] || [])[0]); if (v > 0) return v; let b = 0; for (const o of r[8] || []) b = Math.max(b, val(o)); return b; };
// Rank the recipes of each skill by the value of their main output: the cheapest 40% are tier 1, the next 30% tier 2, the next 20% tier 3, the top 10% tier 4 (a skill with fewer than 8 recipes is compared with all of them).
function xpTier(r) {
  if (!r[3] || r[3] === 'None') return 1;
  const ov = XPT.over(r[1]); if (ov) return ov;
  if (!xpPools) { xpPools = { all: [] }; for (const q of DB.recipes) { if (!q[3] || q[3] === 'None') continue; const v = xpMain(q); if (v <= 0) continue; (xpPools[q[3]] || (xpPools[q[3]] = [])).push(v); xpPools.all.push(v); } for (const k in xpPools) xpPools[k].sort((a, b) => a - b); }
  const v = xpMain(r); if (v <= 0) return 1;
  const pool = (xpPools[r[3]] && xpPools[r[3]].length >= 8) ? xpPools[r[3]] : xpPools.all; if (!pool.length) return 1;
  let below = 0; while (below < pool.length && pool[below] < v) below++;
  const sh = below / pool.length; return sh >= XPT.cut[2] ? 4 : sh >= XPT.cut[1] ? 3 : sh >= XPT.cut[0] ? 2 : 1;
}
// Levels one craft gives, sober. Vanilla: the station adds 0.1 x gain x fail, the roll adds time/1800 x gain x 0.1 (success) or 0.05 (failure) x fail.
// With XP Tiers (1.8.0+) the roll pays 0.1 x fail for both outcomes, times SuccessMultiplier or FailedMultiplier, times the recipe's tier; drunk adds DrunkBonus on top.
function xpCraft(r, withMod) {
  const f = failNow(r), sg = (r[15] == null ? 1 : r[15]), v = Math.max(0.05, Math.min(5, (r[6] || 0) / 1800)), F = Math.max(f, 0.01);
  if (!withMod) return sg * F * (0.1 + v * ((1 - f) * 0.1 + f * 0.05));
  const t = XPT.mult[xpTier(r) - 1];
  return XPT.glob * t * sg * F * (0.1 * ((1 - f) * XPT.ok + f * XPT.bad) + v * 0.1 * ((1 - f) * XPT.ok + f * XPT.bad));
}
const xpLine = r => { const g = xpCraft(r, xpOn); let t = '≈ ' + (g < 0.01 ? g.toFixed(4) : g.toFixed(3)) + ' levels' + (g > 0 ? ' (' + fmt(Math.round(1 / g)) + ' crafts per level)' : ''); if (xpOn) { const k = xpTier(r), db = xb('xt/Recipes.IgnoreDrunkness') ? 0 : xn('xt/Recipes.DrunkBonus'); t += ` · XP tier ${k} (×${XPT.mult[k - 1]}) <small class="muted">vs ${xpCraft(r, false).toFixed(3)} in the game${db > 0 ? ` · sober; completely drunk pays up to ×${+(1 + db).toFixed(2)} more, plus the higher fail chance` : ''}</small>`; } return t; };
function setXpOn(on) { xpOn = on; try { localStorage.setItem('obs-xptiers', on ? '1' : '0'); } catch (e) {} if (V.sec === 'recipes' || V.sec === 'items' || V.sec === 'rtable') renderList(); renderDetail(); }
const xpToggle = () => `<label><input type="checkbox" data-xptiers ${xpOn ? 'checked' : ''}> <b>Skills Pack: XP Tiers</b></label> <small class="muted">${xpOn ? 'on: XP per craft counted with the mod (drunk > high fail chance > failed craft > success; rarer results pay up to ×4)' : 'off: the game’s own XP'}</small>`;
function modsCard() {
  const a = modState.artisan, h = modState.haggling, c = a.cfg, src = x => x.fromSave ? 'found in your save' : 'set by hand';
  const art = `<span><label><input type="checkbox" data-modon="artisan" ${a.on ? 'checked' : ''}> <b>Artisan Pay</b></label> <small class="muted">${a.on ? src(a) : 'off'}${a.v ? ' · v' + esc(a.v) : ''}</small></span><span><small class="muted">${a.on ? `food ×${c.food}, alcohol ×${c.alc}, +${Math.round(c.skillBonus * 100)}% per level for ${esc(c.skills)}; Masterwork from level ${c.mwMin}; +${+(c.yield * 100).toFixed(1)}% output and ${Math.round(c.save * 100)}% ingredient saving per level${a.fromSave ? '' : ' (default settings)'}` : 'Cooking, mashing, brewing, distilling and malting pay more, and more with skill.'}</small></span>`;
  const hag = `<span><label><input type="checkbox" data-modon="haggling" ${h.on ? 'checked' : ''}> <b>Haggling</b></label> <small class="muted">${h.on ? src(h) : 'off'}</small></span><span>${h.on ? `Level <input type="number" min="0" max="10" step="1" inputmode="numeric" data-hagl value="${h.lvl || 0}" aria-label="Haggling level" style="width:5em"> <small class="muted">−${(hagSellRate() * 100 * (h.lvl || 0)).toFixed(1)}% when you buy, +${(hagSellRate() * 100 * (h.lvl || 0)).toFixed(1)}% when you sell</small>` : '<small class="muted">Better buy and sell prices with the Haggling skill.</small>'}</span>`;
  return `<h3>Mods</h3><p class="muted">Mods that change prices or crafting are counted in the profit on recipe pages and in What to craft. Loading your save below ticks the ones it finds; you can also tick them by hand. Item pages count Haggling in their shop prices too; the shopping list still shows the game's own prices.</p><div class="facts">${art}${hag}<span>${xpToggle()}</span><span><small class="muted">Only changes the XP shown on recipe pages and the levelling guide.</small></span></div>`;
}
const knownForges = () => { const F = forgeMap(), ids = Object.values(F); return ids.filter(rid => KNOWN && KNOWN.has(rid)).length + ' of ' + ids.length + ' certificate forges'; };
function skillsCard() {
  const names = [...new Set(DB.recipes.map(r => r[3]).filter(x => x && x !== 'None'))].sort();
  const cnt = sk => DB.recipes.filter(r => r[3] === sk).length;
  return `<div class="card"><h2>Your skills</h2><div class="sub">${names.length} crafting skills</div>
    <p>Enter your level in each skill. The quality of what you craft depends on it, and shops pay more for higher quality, so the profit shown on recipes uses these levels (a skill left alone counts as level 5). Quality ≈ level × 0.2 × the recipe's skill factor × (1 − fail chance), between 0.05 and 2.</p>
    <div class="facts">${names.map(sk => `<span>${esc(sk)} <small class="muted">${cnt(sk)} recipes</small></span><span><input type="number" min="0" max="10" step="1" inputmode="numeric" data-skillin="${esc(sk)}" value="${lvlOf(sk)}" aria-label="${esc(sk)} level" style="width:5em"></span>`).join('')}</div>
    <p class="shopopt">Quality of your ingredients ${iqSelect()} <small class="muted">Average quality of the crops, mash and other ingredients you put into recipes. It multiplies the quality of what you make. Plain is 1.</small></p>
    ${gsBar('my skill levels')}
    <button type="button" class="dbmore" data-skillreset>Reset all to 5</button>
    ${modsCard()}
    <h3>Load from a save</h3>
    <p>Pick <b>Globals.tnmt</b> from a save slot (and <b>woodcutting.json</b> from the character's folder if you use Woodcutting). Everything is read here in your browser and never uploaded. Your saves are in <code>C:\\Users\\&lt;you&gt;\\AppData\\LocalLow\\Loiste Interactive\\Obenseuer\\Saves\\&lt;character&gt;\\&lt;slot&gt;</code>.</p>
    <label class="dbmore" style="display:inline-block;cursor:pointer">Choose save files…<input type="file" data-saveinput multiple accept=".tnmt,.json,application/json" hidden></label>
    ${saveMsg ? `<p class="good">${esc(saveMsg)}</p>` : ''}
    ${KNOWN ? `<p><label><input type="checkbox" data-knownonly ${knownOnly ? 'checked' : ''}> <b>Only count recipes I have learned</b></label><br><small class="muted">Your save lists ${KNOWN.size} learned recipes. When ticked, shops that want a Certificate of Authenticity only count the forge recipes you know (${knownForges()}), and the Recipe table can hide what you cannot craft yet.</small></p>` : ''}
    ${saveInfo ? `<p class="muted">Loaded ${esc(saveInfo.name || 'a save')} · ${esc(saveInfo.at)}</p>
      ${saveInfo.mods.length ? `<h3>Skills from mods</h3><div class="facts">${saveInfo.mods.map(m => `<span>${esc(m.n)} <small class="muted">mod</small></span><span><b>Level ${m.lvl}</b> <small class="muted">${m.n === 'Woodcutting' ? '' : fmt(m.xp) + ' XP'}</small></span>`).join('')}</div><p class="muted">Mod skills do not change recipe quality; they are shown for reference (Scavenging, Haggling, Stealth, Fraud and Woodcutting come from the Skills Pack).</p>` : ''}
      ${Object.keys(saveInfo.game).length ? `<h3>Other game skills</h3><div class="facts">${Object.entries(saveInfo.game).filter(([k]) => !names.includes(k)).sort().map(([k, v]) => `<span>${esc(k)}</span><span>Level ${v}</span>`).join('')}</div>` : ''}` : ''}
    <p class="muted">The game caps skills at 10. Your levels are kept in this browser only.</p></div>`;
}
// the container liquids are sold in: its liquid value factor multiplies what a shop pays for the liquid (a filled container is worth its own value + liters × liquid value × factor)
let contPick = 'best'; try { contPick = localStorage.getItem('obs-cont') || 'best'; } catch (e) {}
const contList = () => (DB.containers || []).slice().sort((a, b) => b[2] - a[2] || b[1] - a[1]);
const saleCont = () => { const l = contList(); return !l.length || contPick === 'none' ? null : l.find(c => String(c[0]) === contPick) || l[0]; };
const isLiquid = id => !!(DB.items[id] && DB.items[id][2].includes('Liquid'));
const saleF = id => { const c = isLiquid(id) && saleCont(); return c ? c[2] : 1; };
const RPmemo = {}, CPmemo = {}, WAY = {};
const clearRP = () => { for (const k in RPmemo) delete RPmemo[k]; for (const k in CPmemo) delete CPmemo[k]; for (const k in WAY) delete WAY[k]; };
// Profit per unit of an item when you craft it: at real shop prices, your skill and quality when a shop buys it, base values otherwise (so the sign matches the recipe's own numbers).
const craftProfitOf = id => { if (id in CPmemo) return CPmemo[id]; let best = null; for (const rid of X.makes[id] || []) { if (mainOut(X.R[rid]) !== +id) continue; const p = realProfit(rid), o = X.R[rid][8].find(x => x[0] === +id), n = Math.max(o ? o[1] : 1, 1), v = p.sellable ? p.profit / n : X.craftProfit0[id]; if (best == null || v > best) best = v; } return CPmemo[id] = best; };
const recipeProfit = rid => { const p = realProfit(rid); return p.sellable ? p.profit : X.RC[rid].profit; };
function realProfit(rid, qo, mode) {   // mode 'best' / 'worst': the best or worst shops for buying and selling (a profit range)
  if (qo == null && !mode && !eqTmp && RPmemo[rid]) return RPmemo[rid];
  let lockedOut = false;
  const W = mode === 'worst', sale = (id, qv) => {   // the buyer that leaves you the most: its price for this quality, less the certificate it wants
    const bl = buyersOf(id).map(b => { const p = Math.max(1, Math.round(modSell(id, b.p * qv * saleF(id)))), c = certFor(b.v, id, (DB.items[id] ? DB.items[id][1] : 0) * qv); return c ? { v: b.v, p, cert: c.cost ? c : null, net: p - c.cost } : null; }).filter(Boolean);
    if (!bl.length && needKnown() && buyersOf(id).length) lockedOut = true;   // shops want it, but only with a certificate you cannot forge yet
    bl.sort((a, b) => b.net - a.net); return bl.length ? (W ? bl[bl.length - 1] : bl[0]) : null; };
  const r = X.R[rid], ART = artOn() && artSkills().has(r[3]), ac = modState.artisan.cfg, lvA = ART ? lvlOf(r[3]) : 0, yld = ART ? 1 + ac.yield * lvA : 1;
  const back = (list, id, n) => Math.min(n, (list || []).filter(o => o[0] === id).reduce((a, o) => a + o[1], 0));   // how many of an ingredient the recipe hands back
  const ing = r[7].map(x => Object.assign({ id: x[0], n: x[1], ret: Math.min(back(r[8], x[0], x[1]), back(r[9], x[0], x[1])), div: X.div(r, x[0]), sv: ART && x[1] >= 2 && Number.isInteger(x[1]) && !isLiquid(x[0]) && !(DB.items[x[0]] && DB.items[x[0]][6].length) ? Math.min(1, ac.save * lvA) : 0 }, buyCost(x[0], W)));
  const rt = id => (ing.find(i => i.id === id) || { ret: 0 }).ret;   // handed back to you, so neither bought nor sold
  const q = qo != null ? qo : qualityOf(r), outs = r[8].map(x => { const mw = ART && qo == null && hasQuality(x[0]) && lvA >= ac.mwMin ? Math.min(1, ac.mwChance * (lvA - ac.mwMin + 1)) : 0, qx = mw ? Math.min(ac.mwMax, q + mw * ac.mwBonus) : q, qv = hasQuality(x[0]) ? qualityValue(qx) : 1, nn = x[1] - rt(x[0]), b = nn > 0 ? sale(x[0], qv) : null; return { id: x[0], n: nn, ret: nn < x[1] ? x[1] - nn : 0, y: yld, p: b ? b.p : 0, v: b ? b.v : null, cert: b ? b.cert : null, q: qv !== 1 || hasQuality(x[0]) ? q : null }; });
  const fail = failNow(r), failOuts = (r[9] || []).map(x => { const qv = hasQuality(x[0]) ? qualityValue(q * 0.5) : 1, nn = x[1] - rt(x[0]), b = nn > 0 ? sale(x[0], qv) : null; return { id: x[0], n: nn, p: b ? b.p : 0, v: b ? b.v : null }; });
  const certs = outs.reduce((a, x) => a + (x.cert ? x.cert.cost * x.n * x.y : 0), 0) * (1 - failNow(r)), cost = ing.reduce((a, x) => a + x.p * Math.max(0, x.n - x.sv - x.ret) / x.div, 0) + certs, rev = outs.reduce((a, x) => a + x.p * x.n * x.y, 0) * (1 - fail) + failOuts.reduce((a, x) => a + x.p * x.n, 0) * fail, profit = rev - cost;
  const costRM = ing.reduce((a, x) => a + (x.shop && isRm(x.v, true) ? x.p * (x.n - x.sv) / x.div : 0), 0);
  const revRM = outs.reduce((a, x) => a + (x.v && isRm(x.v) ? x.p * x.n * x.y : 0), 0) * (1 - fail) + failOuts.reduce((a, x) => a + (x.v && isRm(x.v) ? x.p * x.n : 0), 0) * fail;
  const res = { certs, costRM, revRM, q, fail, failOuts, ing, outs, cost, rev, profit, hour: r[6] > 0 ? profit * 3600 / r[6] : null, sellable: outs.some(o => o.v), locked: lockedOut && !outs.some(o => o.v), estimated: ing.some(x => !x.shop) };
  if (qo == null && !mode && !eqTmp) RPmemo[rid] = res;
  return res;
}
const profitTxt = n => { const sg = n >= 0 ? '+' : '-', a = Math.abs(n); return `${sg}${fmt(a)} OC / ${sg}${rmf(a)} RM`; };
const realText = rid => { const p = realProfit(rid); if (!p.sellable) return p.locked ? '<span class="bad">The shops that buy this want a Certificate of Authenticity, and you have not learned the forge recipe for it (from your save). Untick “Only count recipes I have learned” on Your skills to see the profit anyway.</span>' : '<span class="muted">No shop buys what this makes.</span>';
  const lq = realProfit(rid).outs.some(o => o.v && isLiquid(o.id)) && saleCont(); return `${lq ? `<span class="muted">Liquid sold in a ${esc(iname(lq[0]))} (${lq[1]} L, ×${lq[2]}). </span>` : ''}At shops: pay ≈ ${mixTxt(p.cost, p.costRM)}${p.estimated ? '*' : ''} · get ≈ ${mixTxt(p.rev, p.revRM)} · <b class="${p.profit >= 0 ? 'good' : 'bad'}">${profitTxt(p.profit)}</b>${p.costRM || p.revRM ? ` <small class="muted">(in OC value: ${netMix((p.rev - p.revRM) - (p.cost - p.costRM), p.revRM - p.costRM)})</small>` : ''}${p.hour != null ? ` · ${profitTxt(p.hour)}/h` : ''}`; };
const iqSelect = () => `<select data-iq aria-label="Average quality of the ingredients" title="The average quality of the ingredients that have one multiplies the quality of what you make">${[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map(v => `<option value="${v}" ${v === IQ ? 'selected' : ''}>${v}${v === 1 ? ' (plain)' : ''}</option>`).join('')}</select>`;
// What the same craft earns at other qualities (price scales with quality; only for outputs that can have a quality).
const QTIERS = [0.5, 1, 1.5, 2];
function qualityRows(rid) {
  const r = X.R[rid]; if (!r[8].some(x => hasQuality(x[0]))) return '';
  const iqLine = needsIQ(r) ? `<p class="shopopt">Quality of the ingredients ${iqSelect()} <small class="muted">The game averages the quality of the ingredients that have one (crops, mash, wine) and multiplies what you make by it. Seeds and other plain items don't count.</small></p>` : '';
  const cur = realProfit(rid).q, tiers = [...new Set([...QTIERS, +cur.toFixed(2)])].sort((a, b) => a - b);
  const rows = tiers.map(t => { const p = realProfit(rid, t), mine = Math.abs(t - cur) < 0.006; return `<span>Quality ${t}${mine ? ' <small class="muted">(yours)</small>' : ''}</span><span>${p.sellable ? `get ${fmt(p.rev)} OC · <b class="${p.profit >= 0 ? 'good' : 'bad'}">${profitTxt(p.profit)}</b>${p.hour != null ? ` · ${profitTxt(p.hour)}/h` : ''}` : '<small class="muted">no shop buys it</small>'}</span>`; });
  return `<h3>Profit by quality</h3>${iqLine}<div class="facts">${rows.join('')}</div><p class="muted">Same recipe, same fail chance, other quality. Higher skill and a better workstation raise it.</p>`;
}
// The lowest and highest profit this recipe can give: at your quality across the shops, and across every quality the game allows (0.05 to 2) and every shop.
function rangeRows(rid) {
  const p = realProfit(rid); if (!p.sellable) return '';
  const mk = (q, m) => realProfit(rid, q, m).profit, qa = +p.q.toFixed(2);
  const rows = [[`At your quality (${qa}), by shop`, mk(p.q, 'worst'), mk(p.q, 'best')], ['Any quality, by shop', mk(0.05, 'worst'), mk(2, 'best')]];
  return `<h3>Lowest and highest profit</h3><div class="facts">${rows.map(([l, lo, hi]) => `<span>${l}</span><span><b class="${lo >= 0 ? 'good' : 'bad'}">${profitTxt(lo)}</b> to <b class="${hi >= 0 ? 'good' : 'bad'}">${profitTxt(hi)}</b></span>`).join('')}</div><p class="muted">Worst: the dearest shop for the ingredients, the lowest-paying shop for what it makes. Best: the cheapest shop and the best buyer. Quality goes from 0.05 to 2 in the game.</p>`;
}
// A recipe's ingredient that is cheaper to make than to buy: what that does to the profit (a part made from silver items you buy, say).
function chainText(rid) {
  const p = realProfit(rid); if (!p.sellable) return '';
  const alt = p.ing.map(x => ({ x, w: way(x.id) })), mk = alt.filter(a => a.w.how === 'craft'); if (!mk.length) return '';
  const cost = alt.reduce((a, q) => a + q.w.cost * q.x.n / q.x.div, 0), prof = p.rev - cost;
  return `<p>Cheaper to make some parts yourself: ${mk.map(a => `${il(a.x.id)} ≈ ${fmt(a.w.cost)} OC each by crafting (${esc(X.R[a.w.rid][1])}) instead of ${a.w.buy != null ? fmt(a.w.buy) + ' OC at a shop' : 'finding it'}`).join('; ')}. Pay ≈ ${fmt(cost)} OC for the parts · <b class="${prof >= 0 ? 'good' : 'bad'}">${profitTxt(prof)}</b> <small class="muted">(the shopping list in “Cheapest way” mode lists every step)</small></p>`;
}
// Shops that only buy an item with a Certificate of Authenticity: what they pay, which forge recipe makes the certificate, and whether your save has learned it.
function certShops(rid) {
  const r = X.R[rid], F = forgeMap(), rows = [];
  const known = x => !KNOWN ? '' : KNOWN.has(x) ? ' <b class="good">learned</b>' : ' <b class="bad">not learned</b>';
  for (const o of r[8]) {
    const id = o[0], it = DB.items[id]; if (!it) continue;
    const cs = buyersOf(id).filter(b => b.v.ct); if (!cs.length) continue;
    const ord = buyersOf(id).find(b => !b.v.ct);
    for (const b of cs) {
      const need = b.v.ct === 'item' ? (F[id] ? [F[id]] : []) : Object.keys(F).filter(k => { const val = DB.items[k] ? DB.items[k][1] : 0; return val * 0.1 <= it[1] && val * 5 >= it[1]; }).map(k => F[k]);
      const have = KNOWN ? need.filter(x => KNOWN.has(x)) : [];
      const cheap = (have.length ? have : need).slice().sort((x, y) => forgeCost(x) - forgeCost(y))[0];
      const cert = !need.length ? '<span class="bad">No recipe makes a certificate for it.</span>'
        : b.v.ct === 'item' ? `A certificate made for this item: ${link('recipes', cheap, X.R[cheap][1])}${known(cheap)}`
        : `Any certificate whose item is worth between 0.1 and 5 times this one (${need.length} forge recipes${KNOWN ? `, you know ${have.length}` : ''}). ${have.length || !KNOWN ? 'Cheapest: ' : 'Cheapest one you do not know yet: '}${link('recipes', cheap, X.R[cheap][1])}${known(cheap)}`;
      rows.push(`<div class="certrow"><div>${il(id)}</div><div>${vl(b.v)} pays ${pxt(b.v, b.p)}${ord ? ` <small class="muted">(${b.p >= ord.p ? '+' : '−'}${Math.round(Math.abs(b.p - ord.p) / Math.max(1, ord.p) * 100)}% vs ${esc(ord.v.n)}, which needs none)</small>` : ''}</div><div class="muted">${cert}</div></div>`);
    }
  }
  return rows.length ? `<h3>Shops that want a certificate</h3><div class="certrows">${rows.join('')}</div><p class="muted">Certificate shops are only worth it when they pay more than the ordinary buyers by more than the certificate costs. The profit above never counts them unless they win by that much.</p>` : '';
}
function tradeBlock(rid) {
  const p = realProfit(rid), r = X.R[rid];
  const buy = p.ing.map(x => `<span>${il(x.id)} <small class="muted">${qty(x.id, x.n)}${x.ret ? ` · ${x.ret >= x.n ? 'comes back, so buy it once' : num(x.ret) + ' comes back'}` : ''}${x.div > 1 ? ` use${x.n === 1 ? '' : 's'} of ${x.div}` : ''}</small></span><small>${x.shop ? `${pxt(x.v, x.p, true)} ${x.div > 1 ? `per item (≈ ${fmt(x.p / x.div)} OC per use)` : 'each'} at ${esc(x.v.n)} · ${esc(sceneName(x.v.sc))}${packNote(x.v, x.id)}${(() => { const k = sellersOf(x.id).find(z => z.v.dp && z.v.dp[x.id] && z.v !== x.v); return k ? ` <small class="muted">or grab one from the ${esc(DB.items[k.v.dp[x.id][0]][0])} on the shelf (${pxt(k.v, k.p, true)} each, you don't buy the whole pack) at ${esc(k.v.n)} · ${esc(sceneName(k.v.sc))}</small>` : ''; })()}` : `not sold · ≈ ${fmt(x.p)} OC`}</small>`);
  const sell = p.outs.filter(x => x.n > 0).map(x => `<span>${il(x.id)} <small class="muted">${qty(x.id, x.n)}</small></span><small>${x.v ? `${pxt(x.v, x.p)} each at ${esc(x.v.n)} · ${esc(sceneName(x.v.sc))}${certNote(x)}${(() => { const a = x.v && altBuyer(x.id); return a ? ` <small class="muted">or ${pxt(a.v, Math.max(1, Math.round(a.p * (x.p / Math.max(1, buyersOf(x.id)[0].p)))))} each at ${esc(a.v.n)} · ${esc(sceneName(a.v.sc))}</small>` : ''; })()}` : 'no shop buys it'}</small>`);
  return `<h3>Trade at shops</h3><p>${realText(rid)}</p>${chainText(rid)}${qualityRows(rid)}${rangeRows(rid)}<h3>Buy the ingredients</h3>${ul(buy)}<h3>Sell what it makes</h3>${ul(sell)}${certShops(rid)}
    <p class="muted">Shops that deal in Real Money show RM (1 RM = 10 OC); the profit counts them at their OC value. Real shop prices: base value × the shop's multiplier. ${p.estimated ? '* Ingredients no shop sells are counted at base value. ' : ''}${r[3] && r[3] !== 'None' && r[4] > lvlOf(r[3]) ? `<b class="bad">Your ${esc(r[3])} (${lvlOf(r[3])}) is below this recipe's minimum (${r[4]}): it almost always fails.</b> ` : ''}Counts the ${Math.round(p.fail * 100)}% fail chance at your level${p.failOuts.some(o => o.v) ? ' (and what a failed craft sells for)' : ''} and the quality of what you make (${p.outs.some(o => o.q != null) ? 'quality ≈ ' + (+p.q.toFixed(2)) : 'these items have no quality'}, at ${skillSelect(r[3])}, crafted at ${stationSelect(r) || 'any workstation'}). Ignores the quality of bought ingredients and what the shop stocks that day.</p>`;
}
// A trade run: what to buy where, then what to sell where, with the stops of each part in a sensible walking order (same area together, nearest next).
function tripOrder(vs) {
  const by = new Map(); vs.forEach(v => { if (!by.has(v.sc)) by.set(v.sc, []); by.get(v.sc).push(v); });
  const out = []; let at = null;
  const me = typeof LIVE !== 'undefined' && LIVE.on && LIVE.ok && LIVE.d && LIVE.d.inGame && typeof liveSlug === 'function' ? liveSlug() : null;   // Live link: start from where you stand
  if (me && by.has(me)) at = { sc: me, x: LIVE.d.x, z: LIVE.d.z };
  for (const [, g] of [...by].sort((a, b) => (me ? (b[0] === me) - (a[0] === me) : 0) || b[1].length - a[1].length || sceneName(a[0]).localeCompare(sceneName(b[0])))) {
    let cur = at && at.sc === g[0].sc ? at : g[0]; const left = g.slice();
    while (left.length) { left.sort((a, b) => Math.hypot(a.x - cur.x, a.z - cur.z) - Math.hypot(b.x - cur.x, b.z - cur.z)); cur = left.shift(); out.push(cur); }
    at = cur;
  }
  return out;
}
// Fewer stops: buying every ingredient at its own cheapest shop can send you to many shops, when one or two of them sell most of the list a little dearer.
// Picks the set of shops that covers every ingredient for the lowest total, counting each extra stop as a cost (a flat 15 OC plus 5% of the list), then buys each item at the best shop inside that set.
function consolidateShops(raw, o) {
  const mode = (o && o.shop) || 'balanced', items = [];
  for (const [id, n0] of Object.entries(raw)) {
    if (o && o.pref[id] === 'find') continue;
    const it = DB.items[id]; if (!it) continue;
    const n = Math.ceil(n0 - 1e-9), cands = [];
    for (const m of (it[6].length ? it[6] : [+id])) for (const s of sellersOf(m)) { const tr = stockTier(s.v, m); cands.push({ p: s.p, shop: true, v: s.v, id: m, tier: tr, eff: mode === 'cheap' ? s.p : mode === 'reliable' ? (4 - tr) * 1e6 + s.p : s.p / STOCK_W[tr] }); }
    if (cands.length) items.push({ id, n, cands });
  }
  if (items.length < 2) return null;
  const best = (i, S) => { let b = null; for (const c of i.cands) if ((!S || S.has(c.v)) && (!b || c.eff < b.eff)) b = c; return b; };
  const base = new Set(items.map(i => best(i).v)); if (base.size < 2) return null;
  const t0 = items.reduce((a, i) => a + best(i).eff * i.n, 0), pen = 15 + 0.05 * Math.min(t0, 1e5);
  const shops = [...new Set(items.flatMap(i => i.cands.map(c => c.v)))];
  const cost = S => { let t = 0; for (const i of items) { const b = best(i, S); if (!b) return Infinity; t += b.eff * i.n; } return t + pen * S.size; };
  let S = base, cur = cost(S);
  for (let guard = 0; guard < 40; guard++) {
    let bs = null, bc = cur - 1e-9; const tryS = T => { const c = cost(T); if (c < bc) { bc = c; bs = T; } };
    for (const v of shops) {
      if (S.has(v)) { const T = new Set(S); T.delete(v); tryS(T); for (const w of shops) if (!S.has(w)) { const T2 = new Set(T); T2.add(w); tryS(T2); } }
      else { const T = new Set(S); T.add(v); tryS(T); }
    }
    if (!bs) break; S = bs; cur = bc;
  }
  if (S.size >= base.size) return null;
  const pick = {}; let was = 0, now = 0;
  for (const i of items) { const b = best(i, S), b0 = best(i); pick[i.id] = { p: b.p, shop: true, v: b.v, id: b.id, tier: b.tier }; now += b.p * i.n; was += b0.p * i.n; }
  return { pick, from: base.size, to: S.size, extra: now - was };
}
function tradeRun(raw, make, o, secs, rev) {
  const buy = new Map(), sell = new Map(), find = [], nosell = []; let bt = 0, st = 0, bRm = 0, sRm = 0; const alts = [], buyPick = [], sellPick = [];
  const add = (m, v, l) => { if (!m.has(v)) m.set(v, []); m.get(v).push(l); };
  const cons = o && o.stops === 'any' ? null : consolidateShops(raw, o);
  for (const [id, n0] of Object.entries(raw)) { const n = Math.ceil(n0 - 1e-9), c = (cons && cons.pick[id]) || buyCost(id, false, o && o.shop); if (!c.shop || (o && o.pref[id] === 'find')) { find.push([+id, n]); continue; } add(buy, c.v, { id: c.id, n, p: c.p, tier: c.tier || stockTier(c.v, c.id) }); buyPick.push({ id: +id, v: c.v }); bt += c.p * n; if (isRm(c.v, true)) bRm += c.p * n; }
  for (const [id, n] of Object.entries(make)) { const b0 = buyersOf(+id), b = (rev && rev.buyers && rev.buyers[id] && b0.find(x => x.v === rev.buyers[id])) || b0[0]; if (!b) { nosell.push(+id); continue; } add(sell, b.v, { id: +id, n, p: b.p, ct: !!b.v.ct }); sellPick.push({ id: +id, v: b.v }); st += b.p * n; if (isRm(b.v)) sRm += b.p * n; const a = altBuyer(+id); if (a) alts.push([+id, a]); }
  if (rev) { st = rev.oc; sRm = rev.rm; }   // what the recipes really sell for: your quality, the best buyer, failed crafts counted
  if (!buy.size && !sell.size) return '';
  const stop = (v, ls, k, buying) => `<span>${vl(v)}${hoursNote(v, o)}<br>${ls.map(l => `<small class="muted">${il(l.id)} ${qty(l.id, l.n)} · ${pxt(v, l.p, buying)} each = ${pxt(v, l.p * l.n, buying)}${buying && l.tier ? ' - ' + stockTxt(l.tier) : ''}${l.ct ? ' - needs a certificate for each' : ''}</small>`).join('<br>')}</span>${mapBtn(v.sc, iname(ls[0].id), k, v.n)}`;
  let h = `<h3>Trade run</h3><label class="shopopt">Choose shops by <select data-shopbuy aria-label="How to choose the shop for each ingredient">${[['balanced', 'Price and availability'], ['cheap', 'Lowest price only'], ['reliable', 'Most reliable stock']].map(([k, t]) => `<option value="${k}" ${((o && o.shop) || 'balanced') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${altSel(o)}<label class="shopopt">Stops <select data-shopstops aria-label="How many shops to visit">${[['few', 'Fewer shops (a little dearer)'], ['any', 'Cheapest shop for each item']].map(([k, t]) => `<option value="${k}" ${((o && o.stops) || 'few') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="shopopt"><input type="checkbox" data-prison ${prisonOk ? 'checked' : ''}> Include the prison shop <small class="muted">(you have to get arrested to reach it)</small></label><label class="shopopt">Shopping on <select data-shopday aria-label="Day you will shop"><option value="-1">any day (ignore opening hours)</option>${DAYS.map((d, i) => `<option value="${i}" ${o && o.day === i ? 'selected' : ''}>${d}</option>`).join('')}</select> at <select data-shophour aria-label="Hour you will shop">${[...Array(24).keys()].map(n => `<option value="${n}" ${o && o.hour === n ? 'selected' : ''}>${n}:00</option>`).join('')}</select></label><p>Buy ≈ ${mixTxt(bt, bRm)} · sell ≈ ${mixTxt(st, sRm)} · <b class="${st - bt >= 0 ? 'good' : 'bad'}">${profitTxt(st - bt)}</b>${bRm || sRm ? ` <small class="muted">(in OC value: ${netMix((st - sRm) - (bt - bRm), sRm - bRm)})</small>` : ''}</p>${secs > 0 && (buy.size || sell.size) ? `<p>Crafting takes ≈ ${hrs(Math.round(secs))} · <b class="${st - bt >= 0 ? 'good' : 'bad'}">${profitTxt((st - bt) * 3600 / secs)} per hour</b> <small class="muted">(crafting time only: no walking, no waiting${rev ? '' : ', no failed crafts'})</small></p>` : ''}`;
  if (buy.size && cons) h += `<p class="muted">Fewer stops: ${cons.to} shop${cons.to === 1 ? '' : 's'} instead of ${cons.from}${cons.extra > 0.5 ? `, about ${fmt(cons.extra)} OC more than the cheapest shop for each item` : ''}.</p>`;
  if (buy.size) h += `<p class="muted">1. Buy, in this order:</p>${ul(ordHrs(tripOrder([...buy.keys()]), o).map(v => stop(v, buy.get(v), 'Show the shop', true)))}`;
  if (buy.size && altsK(o) > 0) { const r = altRows(buyPick.map(x => ({ id: x.id, opts: buyAlts(x.id, x.v, o, altsK(o)) })), true, o); if (r) h += `<p class="muted">Other places to buy, if a shop is closed or out of stock:</p>${r}`; }
  if (sell.size) h += `<p class="muted">2. Sell, in this order:</p>${ul(ordHrs(tripOrder([...sell.keys()]), o).map(v => stop(v, sell.get(v), 'Show the shop')))}`;
  if (sell.size && altsK(o) > 0) { const r = altRows(sellPick.map(x => ({ id: x.id, opts: sellAlts(x.id, x.v, altsK(o)) })), false, o); if (r) h += `<p class="muted">Other places to sell, if a shop is closed:</p>${r}`; }
  if (find.length) h += `<p class="muted">To find, not buy (left out of the cost and the route): ${find.map(([id, n]) => `${il(id)} ${qty(id, n)}`).join(', ')}</p>`;
  if (alts.length) h += `<p class="muted">Same price in the other currency: ${alts.map(([id, a]) => `${il(id)} at ${esc(a.v.n)} (${esc(sceneName(a.v.sc))}) for ${pxt(a.v, a.p)}`).join(', ')}</p>`;
  if (nosell.length) h += `<p class="muted">No shop buys: ${nosell.map(il).join(', ')}</p>`;
  return h + `<p class="muted">Shops are picked as set above: a shop with a fixed list always has the item, one with a stock list only usually or sometimes does. Best price for each product. ${rev ? 'The sales count your skill and quality and the crafts that fail. ' : ''}Stolen goods and the exact daily stock are ignored.</p>`;
}

// ---------- icons (in-game sprites from tools/icons.py, place icons from the map's landmarks) ----------
function ico(sheet, key, big) {
  const I = DB.icons, c = I && I.sheets.includes(sheet) && I[sheet] ? I[sheet][key] : null;
  if (c == null) return `<i class="ic none${big ? ' big' : ''}"></i>`;
  return `<i class="ic${big ? ' big' : ''}" style="background-image:url(data/icons/sheets/${sheet}.png?v=${DB.iconsV || 1});--n:${I.cols};--c:${c % I.cols};--r:${Math.floor(c / I.cols)}"></i>`;
}
const imgIco = (src, big) => src ? `<img class="ic${big ? ' big' : ''}" src="${esc(src)}" alt="" loading="lazy">` : `<i class="ic none${big ? ' big' : ''}"></i>`;
function placeIcon(...names) {
  const L = DB.landmarkIcons || {}, keys = Object.keys(L).sort((a, b) => b.length - a.length), ns = names.filter(Boolean).map(n => n.toLowerCase());
  for (const n of ns) { const k = keys.find(k => k.toLowerCase() === n); if (k) return L[k]; }
  for (const n of ns) { const k = keys.find(k => k.length > 4 && n.length > 4 && (n.includes(k.toLowerCase()) || k.toLowerCase().includes(n))); if (k) return L[k]; }
  for (const n of ns) { const w = n.split(/\s+/)[0]; if (w.length < 5) continue; const k = keys.find(k => k.toLowerCase().split(/\s+/)[0] === w); if (k) return L[k]; }   // "Aziz's Hamburger…" ↔ "Aziz's Kebab…"
  return null;
}
const iIco = (id, big) => ico('items', id, big);
const rIco = (id, big) => { const I = DB.icons; if (I && I.recipes && I.recipes[id] != null) return ico('recipes', id, big); const out = ((X.R[id] || [])[8] || [])[0]; return iIco(out ? out[0] : -1, big); };
const fIco = (id, big) => ico('furniture', DB.furniture[id] ? DB.furniture[id][0] : '', big);
// The game has no real portraits: characters that have a Sprite share a silhouette, so it stands in for everyone.
function pIco(name, big) {
  const P = DB.icons && DB.icons.people; if (!P) return ico('people', name, big);
  if (P[name] == null) { const first = String(name).split(' ')[0]; const cells = Object.values(P); if (!cells.length) return ico('people', name, big);
    const mode = cells.sort((a, b) => cells.filter(x => x === b).length - cells.filter(x => x === a).length)[0];
    P[name] = P[first] != null ? P[first] : mode; }
  return ico('people', name, big);
}
function vIco(v, big) {
  const machine = /vending|machine|fountain|cart|counter/i.test(v.n);
  const first = v.i && v.i.length ? v.i[0] : v.t && DB.loot[v.t] && DB.loot[v.t][1].length ? DB.loot[v.t][1][0] : null;
  if (machine && first != null) return iIco(first, big);
  const src = placeIcon(v.n, v.o) || placeIcon(sceneName(v.sc));
  if (src) return imgIco(src, big);
  if (first != null) return iIco(first, big);
  const rule = (v.ba || []).find(r => r.startsWith('_item_'));
  const rid = rule && Object.keys(DB.items).find(id => DB.items[id][0].toLowerCase() === rule.slice(6).toLowerCase());
  if (rid) return iIco(rid, big);
  if (v.fs && v.fs.length) return fIco(v.fs[0], big);
  return imgIco(null, big);
}
function secIcon(k) {
  switch (k) {
    case 'items': { const I = DB.icons && DB.icons.items; return iIco(I && I[35100] == null ? Object.keys(I)[0] : 35100); }
    case 'recipes': return rIco(0);
    case 'alc': return iIco(14510);
    case 'vendors': return imgIco(placeIcon('One Stop Shop'));
    case 'tenement': case 'upgrades': return imgIco(placeIcon('Tenement'));
    case 'tenants': { const t = DB.tenants.find(t => DB.icons && DB.icons.people && DB.icons.people[t[0]] != null); return t ? pIco(t[0]) : imgIco(placeIcon('Open Homes Company')); }
    case 'stations': case 'furniture': case 'fcraft': return imgIco(placeIcon('Möbelmann Furnitures', 'Commercial Furniture Shop'));
    case 'rsrc': return DB.icons && DB.icons.items && DB.icons.items[19030] != null ? iIco(19030) : '';
    case 'osrat': return DB.icons && DB.icons.items && DB.icons.items[10720] != null ? iIco(10720) : '';
    case 'notes': { const r = Object.keys(DB.items).find(id => DB.items[id][2].includes('Readable')); return r ? iIco(r) : ''; }
  }
  return '';
}

// ---------- helpers ----------
const unit = id => DB.items[id] && DB.items[id][2].includes('Liquid') ? ' L' : '';
const qty = (id, n) => DB.items[id] && DB.items[id][2].includes('Liquid') ? num(n) + ' L' : '× ' + num(n);   // liquids in liters, the rest as a count   // a liquid is counted in liters held in bottles
const iname = id => DB.items[id] ? DB.items[id][0] : 'Item #' + id;
const sceneName = slug => SCN[slug] ? SCN[slug].name : slug;
const link = (sec, key, text) => `<a class="dbl" href="#/db/${sec}/${encodeURIComponent(key)}">${esc(text)}</a>`;
const il = id => DB.items[id] ? `<span class="lk">${iIco(id)}${link('items', id, iname(id))}</span>` : `<span class="muted">Item #${id}</span>`;
const rl = id => `<span class="lk">${rIco(id)}${link('recipes', id, X.R[id][1])}</span>` + ` <small class="muted">${esc(X.R[id][2])}</small>`;
const vl = v => `<span class="lk">${vIco(v)}${link('vendors', v.key, v.n)}</span>` + ` <small class="muted">${esc(sceneName(v.sc))}</small>`;
const fl = id => DB.furniture[id] ? `<span class="lk">${fIco(id)}${link('furniture', id, DB.furniture[id][0])}</span>` : 'Furniture #' + id;
const price = f => [f[2] > 0 ? f[2] + ' OC' : '', f[3] > 0 ? f[3] + ' RM' : ''].filter(Boolean).join(' / ') || '—';
// The price spelled out with the other currency beside it (1 RM = 10 OC)
const priceBoth = f => f[2] > 0 || f[3] > 0 ? [f[2] > 0 ? `${num(f[2])} OC (${rmf(f[2])} RM)` : '', f[3] > 0 ? `${num(f[3])} RM (${num(f[3] * 10)} OC)` : ''].filter(Boolean).join(' + ') : 'not sold (no price)';
const hrs = s => s >= 3600 ? +(s / 3600).toFixed(1) + ' h' : s >= 60 ? Math.round(s / 60) + ' min' : s + ' s';
const num = x => (+x).toLocaleString(undefined, { maximumFractionDigits: 2 });
const mapBtn = (slug, q, text, focus) => `<button class="go" data-map="${esc(slug)}" data-q="${esc(q || '')}"${focus ? ` data-focus="${esc(focus)}"` : ''}>${esc(text || 'Show on the map')}</button>`;
const ul = a => a.length ? '<ul class="items">' + a.map(x => `<li>${x}</li>`).join('') + '</ul>' : '<p class="muted">None.</p>';
const recipesOf = set => set && set.size ? [...set].sort((a, b) => X.R[a][1].localeCompare(X.R[b][1])).map(rl) : [];
const skillsFor = types => [...new Set(types.flatMap(t => DB.typeSkills[t] || []))];

// ---------- shared helpers: numbers, URL state, shopping list ----------
const fmt = n => String(+(+n).toFixed(1));
const goodStat = (k, v) => k === 'dep' || k === 'ble' || k === 'tir' ? v < 0 : (k === 'nut' || k === 'thi' || k === 'hp' || k === 'hyg') ? v > 0 : null;
const wide = () => !matchMedia('(max-width:820px)').matches;
const tableOn = () => V.sec === 'items' && V.view === 'table' && wide();
const PARAMS = [['c', 'f'], ['e', 'e'], ['e2', 'e2'], ['min', 'min'], ['w', 'w'], ['s', 'sort'], ['q', 'q'], ['v', 'view'], ['col', 'col'], ['sk', 'sk'], ['lv', 'lv']];
const DEFAULTS = { f: '', e: '', e2: '', min: '', w: '', sk: '', lv: '', sort: 'name', q: '', view: 'list', col: '' };
const FIELDS = ['f', 'e', 'e2', 'min', 'w', 'sort', 'q', 'view', 'col', 'dir'];
const FRESH = { f: '', e: '', e2: '', min: '', w: '', sk: '', lv: '', sort: 'name', q: '', view: 'list', col: '', dir: 1 };
let SAVED = {}; try { SAVED = JSON.parse(sessionStorage.getItem('obs-dbstate') || '{}') || {}; } catch (e) {}
function stash() { SAVED[V.sec] = Object.fromEntries(FIELDS.map(f => [f, V[f]])); try { sessionStorage.setItem('obs-dbstate', JSON.stringify(SAVED)); } catch (e) {} }
const filtered = () => !!(V.f || V.e || V.e2 || V.min || V.w || V.q || V.sk || V.lv);
function qsOf() { const p = new URLSearchParams(); for (const [k, f] of PARAMS) if (V[f] !== DEFAULTS[f] && V[f] != null) p.set(k, V[f]); if (V.col && V.dir < 0) p.set('dir', 'd'); return p.toString(); }
function applyQs(qs) { const p = new URLSearchParams(qs); if (p.get('l')) { try { importShare(p.get('l'), p.get('n')); history.replaceState(null, '', location.pathname + location.search + '#/db/list'); p.delete('l'); p.delete('n'); } catch (e) {} } for (const [k, f] of PARAMS) V[f] = p.get(k) ?? DEFAULTS[f]; V.dir = p.get('dir') === 'd' ? -1 : 1; V.lim = 300; }
function setReport() {
  const a = $('#report'); if (!a) return;
  a.href = 'https://github.com/JuanBerta/obenseuer-loot-map/issues/new?title=' + encodeURIComponent('Data problem: ' + document.title) + '&body=' + encodeURIComponent('Page: ' + location.href + '\n\nWhat looks wrong?\n');
}
function syncUrl() {
  if (!isDb()) return;
  const qs = qsOf(); stash();
  history.replaceState(null, '', '#/db/' + V.sec + (V.key != null ? '/' + encodeURIComponent(V.key) : '') + (qs ? '?' + qs : ''));
  setReport();
}
const SHOP = 'obs-shop';
let shopMem = null;
// Several named shopping lists, kept in this browser. 'obs-shop' still holds the active one.
let listsMem = null;
const listsLoad = () => {
  if (listsMem) return listsMem;
  try { listsMem = JSON.parse(localStorage.getItem('obs-shop-lists') || 'null'); } catch (e) { listsMem = null; }
  if (!listsMem || typeof listsMem !== 'object' || !listsMem.lists || typeof listsMem.lists !== 'object') { let old = {}; try { old = JSON.parse(localStorage.getItem(SHOP) || '{}') || {}; } catch (e) {} listsMem = { active: 'My list', lists: { 'My list': old } }; }
  if (!listsMem.lists[listsMem.active]) { const k = Object.keys(listsMem.lists); if (k.length) listsMem.active = k[0]; else { listsMem.active = 'My list'; listsMem.lists['My list'] = {}; } }
  return listsMem;
};
const shopGet = () => { if (!shopMem) { const L = listsLoad(); shopMem = L.lists[L.active]; } return shopMem; };
const shopSave = () => { try { const L = listsLoad(); L.lists[L.active] = shopGet(); localStorage.setItem('obs-shop-lists', JSON.stringify(L)); localStorage.setItem(SHOP, JSON.stringify(shopGet())); } catch (e) {} };
const listSwitch = name => { const L = listsLoad(); if (!L.lists[name]) return; L.active = name; shopMem = null; shopSave(); shopBadge(); };
const listNew = (name, map) => { const L = listsLoad(); name = String(name || '').trim().slice(0, 40); if (!name) return; if (L.lists[name]) { if (!map) { listSwitch(name); return; } name += ' (2)'; } L.lists[name] = map || {}; listSwitch(name); };
// Items you ticked off as bought, per list
let doneMem = null;
const doneAll = () => { if (!doneMem) { try { doneMem = JSON.parse(localStorage.getItem('obs-shop-done') || '{}') || {}; } catch (e) { doneMem = {}; } } return doneMem; };
const isDone = id => !!doneAll()[listsLoad().active + ':' + id];
const setDone = (id, on) => { const d = doneAll(), k = listsLoad().active + ':' + id; if (on) d[k] = 1; else delete d[k]; try { localStorage.setItem('obs-shop-done', JSON.stringify(d)); } catch (e) {} };
const doneClear = () => { const d = doneAll(), p = listsLoad().active + ':'; Object.keys(d).forEach(k => { if (k.startsWith(p)) delete d[k]; }); try { localStorage.setItem('obs-shop-done', JSON.stringify(d)); } catch (e) {} };
// A shared list comes in as a new list of its own, so nothing you have is overwritten
function importShare(s, n) { const m = {}; String(s).split(',').forEach(x => { const [r, q] = x.split(':'); if (X.R[r] && +q > 0) m[r] = Math.min(9999, Math.floor(+q)); }); if (!Object.keys(m).length) return; listNew(n || 'Shared list', m); }
const shareLink = () => location.href.split('#')[0] + '#/db/list?l=' + encodeURIComponent(Object.entries(shopGet()).map(([r, q]) => r + ':' + q).join(',')) + '&n=' + encodeURIComponent(listsLoad().active);
const listBar = () => `<div class="shopopt"><select data-listpick aria-label="Shopping list">${Object.keys(listsLoad().lists).map(k => `<option ${k === listsLoad().active ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select> <button type="button" class="dbmore" data-listnew>New list</button> <button type="button" class="dbmore" data-listren>Rename</button> <button type="button" class="dbmore" data-listdel>Delete</button></div>`;
const shopCount = () => Object.keys(shopGet()).length;
const shopBadge = () => { const b = $('#shopN'); if (b) b.textContent = shopCount(); };
function shopSet(rid, n) { const L = shopGet(); n = Math.max(0, Math.min(9999, Math.floor(+n) || 0)); if (n) L[rid] = n; else delete L[rid]; shopSave(); shopBadge(); }
const qtyBtn = (rid, d) => `<button type="button" data-shop="${rid}" data-d="${d}" aria-label="${d > 0 ? 'Add ' + d : 'Remove ' + -d}">${d > 0 ? '+' + d : '−' + -d}</button>`;
const qtyCtl = (rid, n) => `<span class="qty">${[-100, -10, -1].map(d => qtyBtn(rid, d)).join('')}<input type="number" class="qin" min="0" max="9999" step="1" inputmode="numeric" value="${n}" data-shopset="${rid}" aria-label="Quantity">${[1, 5, 10, 100].map(d => qtyBtn(rid, d)).join('')}<button type="button" class="x" data-shop="${rid}" data-d="-99999" aria-label="Remove from the list">✕</button></span>`;
function shopChange(rid, d) { const L = shopGet(), n = Math.max(0, (L[rid] || 0) + d); if (n) L[rid] = n; else delete L[rid]; shopSave(); shopBadge(); }
let optMem = null;
const shopOpt = () => {
  if (!optMem) { try { optMem = JSON.parse(localStorage.getItem('obs-shop-opt') || 'null'); } catch (e) {} if (!optMem || typeof optMem !== 'object') optMem = {}; }
  if (!['cheapest', 'all', 'missing', 'off'].includes(optMem.mode)) optMem.mode = 'cheapest'; if (!['balanced', 'cheap', 'reliable'].includes(optMem.shop)) optMem.shop = 'balanced'; if (!['few', 'any'].includes(optMem.stops)) optMem.stops = 'few'; if (![1, 2, 3, 5].includes(optMem.alts)) optMem.alts = 3; if (!['trade', 'craft'].includes(optMem.view)) optMem.view = 'trade'; if (typeof optMem.day !== 'number') optMem.day = -1; if (typeof optMem.hour !== 'number') optMem.hour = 12; if (!optMem.pref || typeof optMem.pref !== 'object') optMem.pref = {}; if (!optMem.rec || typeof optMem.rec !== 'object') optMem.rec = {};   // pref: item id -> 'craft', 'buy' or 'find' (you will find it, not buy it), overriding the default
  return optMem;
};
// Other places to buy or sell an item, best first, so a closed or out-of-stock shop has a fallback (the options per item setting).
function buyAlts(id, chosen, o, k) {
  const it = DB.items[id]; if (!it || k < 1) return [];
  const mode = (o && o.shop) || 'balanced', d = hagDisc(), out = [];
  for (const m of (it[6].length ? it[6] : [+id])) for (const sl of sellersOf(m)) { const tr = stockTier(sl.v, m); out.push({ v: sl.v, p: Math.max(1, Math.round(sl.p * (1 - d))), tier: tr, sc: mode === 'cheap' ? sl.p : mode === 'reliable' ? (4 - tr) * 1e6 + sl.p : sl.p / STOCK_W[tr] }); }
  out.sort((a, b) => a.sc - b.sc); const seen = new Set([chosen]);
  return out.filter(x => !seen.has(x.v) && seen.add(x.v)).slice(0, k);
}
function sellAlts(id, chosen, k) {
  if (k < 1) return []; const seen = new Set([chosen]);
  return buyersOf(+id).filter(b => !seen.has(b.v) && seen.add(b.v)).slice(0, k).map(b => ({ v: b.v, p: b.p, ct: !!b.v.ct }));
}
function altRows(list, buying, o) {   // list: [{ id, opts: [{ v, p, tier, ct }] }]
  const rows = list.filter(x => x.opts.length).map(x => `<div class="altrow"><div class="altn">${il(x.id)}</div>${x.opts.map(a => `<div class="alto">${vl(a.v)}${hoursNote(a.v, o).replace(/^<br>/, " ")}<small class="muted"> · ${pxt(a.v, a.p, buying)}${buying && a.tier ? ' · ' + stockTxt(a.tier) : ''}${a.ct ? ' · needs a certificate' : ''}</small></div>`).join('')}</div>`);
  return rows.length ? `<div class="alts">${rows.join('')}</div>` : '';
}
const altsK = o => ((o && o.alts) || 3) - 1;
const altSel = o => `<label class="shopopt">Places per item <select data-shopalts aria-label="How many places to show for each item">${[[1, 'Only the best'], [2, 'Best and 1 more'], [3, 'Best and 2 more'], [5, 'Best and 4 more']].map(([k, t]) => `<option value="${k}" ${((o && o.alts) || 3) === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const optSave = () => { try { localStorage.setItem('obs-shop-opt', JSON.stringify(optMem)); } catch (e) {} };
// The cheapest recipe that makes an item (by its ingredients' base value), ignoring recipes that need the item itself.
const bestMemo = {};
// A recipe that takes the item itself (planting a carrot to grow more carrots) only counts when it makes more than it uses: the net yield is what it adds.
const netOut = (r, id) => { const o = r[8].find(x => x[0] === +id), i = r[7].find(x => x[0] === +id); return (o ? o[1] : 0) - (i ? i[1] : 0); };
const selfOk = (rid, id) => { const r = X.R[rid]; return !r[7].some(x => x[0] === +id) || netOut(r, id) > 0; };
function bestRecipe(id) {
  if (id in bestMemo) return bestMemo[id];
  let best = null, bc = Infinity;
  for (const rid of X.makes[id] || []) {
    const r = X.R[rid]; if (!selfOk(rid, id)) continue;
    const c = X.RC[rid].cost / Math.max(netOut(r, id), 0.0001);
    const sf = r[7].some(x => x[0] === +id) ? 1 : 0;
    if (c - sf * 1e9 < bc) { bc = c - sf * 1e9; best = rid; }   // replanting the crop comes before planting seeds
  }
  return bestMemo[id] = best;
}
// Every recipe that makes an item (a recipe that needs the item itself only counts when it makes more than it uses), cheapest first, and the one the shopping list uses: your pick, else the cheapest.
const recipeOpts = id => [...(X.makes[id] || [])].filter(rid => selfOk(rid, id))
  .sort((a, b) => (X.R[b][7].some(x => x[0] === +id) - X.R[a][7].some(x => x[0] === +id)) || X.RC[a].cost / Math.max(netOut(X.R[a], id), 0.0001) - X.RC[b].cost / Math.max(netOut(X.R[b], id), 0.0001));
// The cheapest way to get ONE of an item, at real shop prices: buy it, or craft it from parts that are themselves got the cheapest way (buy or craft, down the chain).
// A craft counts its fail chance at your skill (a failed craft still eats the parts), and a group ingredient (any silver item) counts as its cheapest member.
// Nothing sells it and nothing crafts it: its base value, as an estimate, and any way that needs such a part only wins when there is no other way. Result: { cost, how: 'buy' | 'craft' | 'found', rid (when crafting), craft: { cost, rid } (the best craft, even if buying is cheaper), buy: shop price or null }
function way(id, stack) {
  id = +id; if (id in WAY) return WAY[id];
  const it = DB.items[id], b = buyCost(id, false, 'cheap'); stack = stack || [];
  let res = b.shop ? { cost: b.p, how: 'buy', found: false } : { cost: X.unit(id), how: 'found', found: true }; res.buy = b.shop ? b.p : null;
  const better = (x, y) => x.found !== y.found ? !x.found : (!!x.self !== !!y.self ? !!x.self : x.cost < y.cost - 1e-9);   // replanting the crop beats planting seeds by default; the Recipe picker switches it   // a way that needs a part you can only find (no shop sells it) only wins when no way without one exists
  if (it && !it[6].length && stack.length < 7 && !stack.includes(id)) {
    for (const rid of recipeOpts(id)) {
      const r = X.R[rid], out = r[8].find(x => x[0] === id); if (!out) continue;
      const f = Math.min(failNow(r), 0.9); let c = 0, fd = false;
      for (const x of r[7]) { const w = way(x[0], stack.concat(id)); c += w.cost * x[1] / X.div(r, x[0]); if (w.found) fd = true; }
      const cand = { cost: c / Math.max(netOut(r, id), 0.0001) / (1 - f), rid, found: fd, self: r[7].some(x => x[0] === id) };   // planting a crop to grow more of it: the crop you plant is a cost, only the extra counts
      if (!res.craft || better(cand, res.craft)) res.craft = cand;
    }
    if (res.craft && better(res.craft, res)) { res.cost = res.craft.cost; res.how = 'craft'; res.rid = res.craft.rid; res.found = res.craft.found; }
  }
  if (!stack.length) WAY[id] = res;
  return res;
}
const pickRecipe = (id, opt) => { const c = opt.rec && opt.rec[id]; const ok = c != null && recipeOpts(id).some(r => String(r) === String(c)); return ok ? +c : (opt.mode === 'cheapest' && way(id).craft ? way(id).craft.rid : bestRecipe(id)); };
const replantNote = (rid, out) => { const r = X.R[rid]; if (!r || !r[7].some(x => x[0] === +out) || !hasQuality(out)) return ''; return `<small class="muted">Planting a crop or seeds gives the same quality: the game sets it at harvest from your skill and the planter, and does not use the quality of what you plant.</small>`; };
const recPick = (out, cur) => { const ro = recipeOpts(out); if (ro.length < 2) return ''; return `<label class="shopopt">Recipe <select data-recpick="${out}" aria-label="Recipe that makes ${esc(iname(out))}">${ro.map(r => `<option value="${r}" ${String(r) === String(cur) ? 'selected' : ''}>${esc(X.R[r][1])} (${esc(X.R[r][2])}): ${esc(X.R[r][7].slice(0, 3).map(x => iname(x[0])).join(', '))}${X.R[r][7].length > 3 ? '...' : ''} - ${fmt(X.RC[r].cost / Math.max(netOut(X.R[r], +out), 0.0001))} OC each</option>`).join('')}</select></label> ${replantNote(cur, out)}`; };
// Break the ingredients down: 'all' crafts everything craftable, 'missing' only what nothing in the world drops or sells, 'off' none. The buttons override this per item.
const wantCraft = (id, opt) => { const p = opt.pref[id]; if (p === 'craft') return true; if (p === 'buy' || p === 'find' || opt.mode === 'off') return false; if (opt.mode === 'cheapest') return way(id).how === 'craft'; return opt.mode === 'all' || (!X.placed.has(id) && !X.sold.has(id)); };
function expandNeeds(base, opt) {
  const raw = {}, steps = {}, outs = {}, order = [], fails = {}; let visits = 0;
  const visit = (id, n, stack) => {
    id = +id; const it = DB.items[id]; visits++;   // visit limit: a chain of forced "craft" choices could otherwise branch into millions of steps and freeze the page
    const rid = visits < 2500 && wantCraft(id, opt) && !(it && it[6].length) && stack.length < 8 && !stack.includes(id) ? pickRecipe(id, opt) : null;
    if (rid == null) { raw[id] = (raw[id] || 0) + n; return; }
    const r = X.R[rid], per = Math.max(netOut(r, id), 0.0001), f = opt.mode === 'cheapest' ? Math.min(failNow(r), 0.9) : 0, b = n / per / (1 - f); fails[rid] = f;
    r[7].forEach(x => visit(x[0], x[1] * b / X.div(r, x[0]), stack.concat(id)));
    if (!(rid in steps)) { order.push(rid); outs[rid] = id; }
    steps[rid] = (steps[rid] || 0) + b;
  };
  Object.entries(base).forEach(([id, n]) => visit(id, n, []));
  return { raw, steps, outs, order, fails };
}
const shopCtl = rid => { const n = shopGet()[rid] || 0; return n
  ? `<span class="shopctl"><span>On the list</span>${qtyCtl(rid, n)}</span>`
  : `<button type="button" class="shopbtn" data-shop="${rid}" data-d="1">+ Shopping list</button>`; };
const shopBtn = rid => `<span class="shopwrap" data-rid="${rid}">${shopCtl(rid)}</span>`;
const econText = rid => { if (realProfit(rid).sellable) return realText(rid); const e = X.RC[rid]; return `Ingredients ≈ ${fmt(e.cost)} OC · worth ≈ ${fmt(e.worth)} OC · <b class="${e.profit >= 0 ? 'good' : 'bad'}">${e.profit >= 0 ? '+' : '−'}${fmt(Math.abs(e.profit))} OC</b>`; };
const fxLine = id => { const st = DB.items[id] && DB.items[id][9]; if (!st) return ''; const t = STATS.filter(([k]) => st[k]).slice(0, 4).map(([k, l]) => `${l} ${sgn(st[k])}`); return t.length ? `<br><small class="muted">${t.join(' · ')}</small>` : ''; };

// Recipe filter by skill level: up to level N, or the levels you set on the Your skills page
const lvOk = r => { if (!V.lv) return true; const need = r[4] || 0; return V.lv === 'me' ? need <= lvlOf(r[3]) : need <= +V.lv; };
// ---------- lists ----------
let STNREC = null; const stnSoldMemo = {};
const effPct = q => Math.round(q * 100) + '%';   // the game shows equipment quality as "Efficiency: N%"
const stnQ = f => f[5] && f[5].length ? Math.max(...f[5].map(x => x[9] || 1)) : 1;   // equipment quality of a workstation
const stnSold = id => stnSoldMemo[id] != null ? stnSoldMemo[id] : (stnSoldMemo[id] = DB.vendors.some(v => furnSells(v, +id)));
function rows() {
  const q = V.q.trim().toLowerCase(), m = s => !q || String(s).toLowerCase().includes(q);
  const I = DB.items;
  const itemRows = ids => {
    const ek = V.e ? V.e.slice(0, -1) : '', ed = V.e ? V.e.slice(-1) : '';
    const e2 = V.e2 ? [V.e2.slice(0, -1), V.e2.slice(-1)] : null, min = parseFloat(V.min) || 0, w = V.w;
    const has = (id, k, d) => d === '-' ? stat(id, k) < 0 : stat(id, k) > 0;
    let a = ids.filter(id => (m(I[id][0]) || String(id) === q) && (!V.f || I[id][2].includes(V.f))
      && (!ek || (has(id, ek, ed) && Math.abs(stat(id, ek)) >= min)) && (!e2 || has(id, e2[0], e2[1]))
      && (!w.includes('c') || X.makes[id]) && (!w.includes('f') || X.placed.has(id)) && (!w.includes('s') || X.sold.has(id)) && (!w.includes('q') || hasQuality(id)) && (!w.includes('d') || !hasQuality(id)));
    if (V.sort === 'cost' || V.sort === 'profit') a = a.filter(id => X.craftCost[id] != null);
    const mag = id => ek ? Math.abs(stat(id, ek)) : 0, per = id => I[id][1] > 0 ? mag(id) / I[id][1] : -1, BIG = 1e12;
    const name = (x, y) => I[x][0].localeCompare(I[y][0]);
    const cmp = { eh: (x, y) => mag(y) - mag(x), el: (x, y) => mag(x) - mag(y), ep: (x, y) => per(y) - per(x), value: (x, y) => I[y][1] - I[x][1],
      cost: (x, y) => (X.craftCost[x] ?? BIG) - (X.craftCost[y] ?? BIG), profit: (x, y) => (craftProfitOf(y) ?? -BIG) - (craftProfitOf(x) ?? -BIG) }[V.sort];
    a.sort(cmp ? (x, y) => cmp(x, y) || name(x, y) : name);
    return a.map(id => {
      const parts = [];
      if (ek) parts.push(sgn(stat(id, ek)) + ' ' + STAT[ek][1].toLowerCase());
      if (V.sort === 'ep' && ek) parts.push(per(id) < 0 ? '–' : +per(id).toFixed(2) + '/OC');
      if (V.sort === 'cost') parts.push('costs ' + fmt(X.craftCost[id]) + ' OC');
      if (V.sort === 'profit') { const cp = craftProfitOf(id); parts.push((cp >= 0 ? '+' : '−') + fmt(Math.abs(cp)) + ' OC'); }
      if (V.w.includes('q')) { const qr = qRange(id); if (qr) parts.push('quality ' + qTxt(qr)); }
      if (!parts.length) parts.push((X.inTables[id] ? '◆ ' : '') + (X.makes[id] ? '⚒ ' : '') + I[id][1] + ' OC');
      return [id, I[id][0], parts.join(' · '), iIco(id)];
    });
  };
  switch (V.sec) {
    case 'items': return itemRows(Object.keys(I).map(Number));
    case 'tenement': return itemRows(X.tenIds);
    case 'upgrades': return TU.cats.map((c, i) => [i, c[1], c[0] + ' · ' + (c[3].length - 1) + ' tiers', '']).filter(r => m(r[1]) || m(r[2]));
    case 'recipes': return DB.recipes.filter(r => (m(r[1]) || r[8].some(x => m(iname(x[0])))) && (!V.f || r[2] === V.f) && (!V.sk || r[3] === V.sk) && lvOk(r) && (V.sort !== 'rprofit' && V.sort !== 'rhour' || realProfit(r[0]).sellable))
      .sort(V.sort === 'rprofit' ? (a, b) => realProfit(b[0]).profit - realProfit(a[0]).profit || a[1].localeCompare(b[1])
        : V.sort === 'rhour' ? (a, b) => (realProfit(b[0]).hour ?? -1e12) - (realProfit(a[0]).hour ?? -1e12) || a[1].localeCompare(b[1])
        : V.sort === 'profit' ? (a, b) => recipeProfit(b[0]) - recipeProfit(a[0]) || a[1].localeCompare(b[1])
        : V.sort === 'lvhi' ? (a, b) => (b[4] || 0) - (a[4] || 0) || a[1].localeCompare(b[1])
        : V.sort === 'lvlo' ? (a, b) => (a[4] || 0) - (b[4] || 0) || a[1].localeCompare(b[1])
      : V.sort === 'faillo' ? (a, b) => Math.min(1, a[5] || 0) - Math.min(1, b[5] || 0) || a[1].localeCompare(b[1])
      : V.sort === 'failhi' ? (a, b) => Math.min(1, b[5] || 0) - Math.min(1, a[5] || 0) || a[1].localeCompare(b[1])
      : V.sort === 'skill' ? (a, b) => ((a[3] && a[3] !== 'None') ? 0 : 1) - ((b[3] && b[3] !== 'None') ? 0 : 1) || String(a[3]).localeCompare(String(b[3])) || (b[4] || 0) - (a[4] || 0) || a[1].localeCompare(b[1])
      : V.sort === 'station' ? (a, b) => String(a[2]).localeCompare(String(b[2])) || a[1].localeCompare(b[1])
        : V.sort === 'cost' ? (a, b) => X.RC[a[0]].cost - X.RC[b[0]].cost || a[1].localeCompare(b[1]) : (a, b) => a[1].localeCompare(b[1]))
      .map(r => [r[0], r[1], V.sort === 'rprofit' ? profitTxt(realProfit(r[0]).profit) : V.sort === 'rhour' ? (realProfit(r[0]).hour == null ? '–' : profitTxt(realProfit(r[0]).hour) + '/h') : V.sort === 'profit' ? (recipeProfit(r[0]) >= 0 ? '+' : '−') + fmt(Math.abs(recipeProfit(r[0]))) + ' OC' : V.sort === 'cost' ? fmt(X.RC[r[0]].cost) + ' OC' : (V.sort === 'lvhi' || V.sort === 'lvlo' || V.sort === 'skill') ? (r[3] && r[3] !== 'None' ? r[3] + ' ' : '') + 'lv ' + (r[4] || 0) : (V.sort === 'faillo' || V.sort === 'failhi') ? Math.round(Math.min(1, r[5] || 0) * 100) + '% fail' : r[2], rIco(r[0])]);
    case 'vendors': return DB.vendors.filter(v => m(v.n) || m(v.o || '') || m(sceneName(v.sc)) || (q.length > 2 && (v.t && m(v.t))))
      .filter(v => !V.f || (V.f === 'items' ? (v.t || v.i) : V.f === 'buys' ? v.b : V.f === 'furniture' ? (v.fs || v.fb) : V.f === 'vending' ? /vending|soda fountain/i.test(v.n) : true))
      .sort((a, b) => a.n.localeCompare(b.n) || sceneName(a.sc).localeCompare(sceneName(b.sc)))
      .map(v => [v.key, v.n, sceneName(v.sc), vIco(v)]);
    case 'tenants': return RT.r.filter(r => (m(r.n) || r.w.some(m) || r.at.some(m)) && (!V.f || (V.f === 'OC' ? r.oc : V.f === 'RM' ? r.rm : r.sz.includes(V.f))))
      .sort((a, b) => a.n.localeCompare(b.n)).map(r => [r.n, r.n, rentLine(r), pIco(r.n)]);
    case 'stations': {
      if (!STNREC) { STNREC = {}; for (const r of DB.recipes) STNREC[r[2]] = (STNREC[r[2]] || 0) + 1; }
      const mx = parseFloat(V.min) || 0, mq = parseFloat(V.e2) || 0;
      const oc = f => f[2] + f[3] * 10, nRec = f => (f[4] || []).reduce((a, t) => a + (STNREC[t] || 0), 0);
      const list = Object.entries(DB.furniture).filter(([id, f]) => f[4] && f[4].length
        && (m(f[0]) || f[4].some(m) || (f[8] || []).some(m) || (f[9] || []).some(m))
        && (!V.f || f[4].includes(V.f))
        && (!V.e || (V.e === 'free' ? oc(f) === 0 : V.e === 'oc' ? f[2] > 0 : V.e === 'rm' ? f[3] > 0 : true))
        && (!mx || (oc(f) > 0 && oc(f) <= mx)) && (!mq || stnQ(f) >= mq)
        && (!V.w.includes('s') || stnSold(id)) && (!V.w.includes('b') || (DB.bp && DB.bp.f[id])) && (!V.w.includes('p') || powerOf(f).some(e => e[0] === 0)));
      const cmp = { pricelo: (a, b) => oc(a[1]) - oc(b[1]), pricehi: (a, b) => oc(b[1]) - oc(a[1]), value: (a, b) => oc(b[1]) - oc(a[1]), qual: (a, b) => stnQ(b[1]) - stnQ(a[1]), recipes: (a, b) => nRec(b[1]) - nRec(a[1]) }[V.sort];
      return list.sort((a, b) => (cmp ? cmp(a, b) : 0) || a[1][0].localeCompare(b[1][0]))
        .map(([id, f]) => [id, f[0], f[4].join(', ') + ' \u00b7 efficiency ' + effPct(stnQ(f)) + ' \u00b7 ' + price(f) + (DB.bp && DB.bp.f[id] && !stnSold(id) ? ' \u00b7 blueprint' : ''), fIco(id)]);
    }
    case 'fcraft': { const sk = V.sk, lst = V.f;
      return Object.keys(DB.bp.f).filter(id => DB.furniture[id] && (m(DB.furniture[id][0]) || (DB.furniture[id][9] || []).some(m)) && (!lst || DB.bp.f[id][0][7] === lst) && (!sk || DB.bp.f[id][0][1] === sk))
        .sort((a, b) => V.sort === 'cheap' ? fcPer(a).oc - fcPer(b).oc : V.sort === 'dear' ? fcPer(b).oc - fcPer(a).oc : V.sort === 'fast' ? DB.bp.f[a][0][3] - DB.bp.f[b][0][3] : DB.furniture[a][0].localeCompare(DB.furniture[b][0]))
        .map(id => { const b = DB.bp.f[id][0]; return [id, DB.furniture[id][0], `≈ ${fmt(fcPer(id).oc)} OC · ${bpTime(b[3])}${b[1] ? ' · ' + b[1] : ''}`, fIco(id)]; }); }
    case 'furniture': return Object.entries(DB.furniture).filter(([id, f]) => (m(f[0]) || (f[9] || []).some(m)) && (!V.f || f[1] === V.f) && (!V.w.includes('b') || (DB.bp && DB.bp.f[id])))
      .sort(V.sort === 'value' ? (a, b) => (b[1][2] + b[1][3] * 10) - (a[1][2] + a[1][3] * 10) : (a, b) => a[1][0].localeCompare(b[1][0]))
      .map(([id, f]) => [id, f[0], (f[4] && f[4].length ? '⚒ ' : '') + price(f) + (DB.bp && DB.bp.f[id] && !DB.vendors.some(v => v.fs && v.fs.includes(+id)) ? ' · blueprint' : ''), fIco(id)]);
  }
  return [];
}
function filters() {
  const recSkillSel = () => { const sks = [...new Set(DB.recipes.map(r => r[3]).filter(s => s && s !== 'None'))].sort(); return `<select id="dbSk" aria-label="Filter by skill"><option value="">All skills</option>${sks.map(s => `<option ${V.sk === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select><select id="dbLv" aria-label="Filter by the skill level a recipe needs"><option value="">Any level needed</option>${[...Array(11).keys()].map(n => `<option value="${n}" ${V.lv === String(n) ? 'selected' : ''}>${n ? 'Up to level ' + n : 'No level needed'}</option>`).join('')}<option value="me" ${V.lv === 'me' ? 'selected' : ''}>At my skill levels</option></select>`; };
const opt = (list, all) => `<select id="dbF" aria-label="Filter: ${esc(all)}"><option value="">${all}</option>${list.map(c => `<option ${V.f === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
  const so = (k, t) => `<option value="${k}" ${V.sort === k ? 'selected' : ''}>${t}</option>`;
  const contSel = () => { const l = contList(); if (!l.length) return ''; const c = saleCont(), nm = c => `${iname(c[0])} (${c[1]} L, ×${c[2]})`;
  return ` <select id="dbCont" aria-label="Sell liquids in" title="Liquids sell for more or less depending on the container. A shop pays for the whole filled container."><option value="best"${contPick === 'best' ? ' selected' : ''}>Liquids in: best container</option>${l.map(x => `<option value="${x[0]}"${contPick === String(x[0]) ? ' selected' : ''}>Liquids in: ${esc(nm(x))}</option>`).join('')}<option value="none"${contPick === 'none' ? ' selected' : ''}>Liquids in: plain liters</option></select>`; };
const sort = `<select id="dbSort" aria-label="Sort"><option value="name">A–Z</option>${so('value', 'Price ↓')}${V.sec === 'items' && V.e ? so('eh', 'Strongest effect first') + so('el', 'Weakest effect first') : ''}</select>`;
  if (V.sec === 'items') {
    const effOpts = cur => STATS.flatMap(([k, , up, down]) => [[k + '+', up], [k + '-', down]]).filter(([key, t]) => t && X.statCount[key])
      .map(([key, t]) => `<option value="${key}" ${cur === key ? 'selected' : ''}>${esc(t)} (${X.statCount[key]})</option>`).join('');
    const sortI = `<select id="dbSort" aria-label="Sort"><option value="name">A–Z</option>${so('value', 'Price ↓')}${so('cost', 'Cheapest to make')}${so('profit', 'Best craft profit')}${V.e ? so('eh', 'Strongest effect first') + so('el', 'Weakest effect first') + so('ep', 'Best effect per OC') : ''}</select>`;
    const chips = [['c', 'Craftable'], ['f', 'In containers'], ['s', 'Sold in shops'], ['q', 'Has quality'], ['d', 'No quality']].map(([k, t]) => `<button type="button" class="tg${V.w.includes(k) ? ' on' : ''}" data-w="${k}" aria-pressed="${V.w.includes(k)}">${t}</button>`).join('')
      + `<button type="button" class="tg deskonly${V.view === 'table' ? ' on' : ''}" id="dbView" aria-pressed="${V.view === 'table'}">Table view</button>`;
    return opt(X.itemCats, 'All categories') + sortI + `<select id="dbE" aria-label="Effect" title="Only items that change one of your stats"><option value="">Any effect</option>${effOpts(V.e)}</select>`
      + (V.e ? `<select id="dbE2" aria-label="Second effect" title="Also require this effect"><option value="">…and also</option>${effOpts(V.e2)}</select><input id="dbMin" type="number" min="0" step="any" inputmode="decimal" placeholder="Min strength" aria-label="Minimum strength" value="${esc(V.min)}">` : '')
      + `<div class="chips">${chips}</div>`;
  }
  if (V.sec === 'upgrades') return '';
  if (V.sec === 'tenement') return opt(X.itemCats, 'All categories') + sort;
  if (V.sec === 'recipes') return opt(X.rTypes, 'All stations') + recSkillSel() + `<select id="dbSort" aria-label="Sort"><option value="name">A–Z</option>${so('rprofit', 'Best profit at shops')}${so('rhour', 'Best profit per hour')}${so('profit', 'Best craft profit (base values)')}${so('cost', 'Cheapest ingredients')}${so('lvhi', 'Highest skill level needed')}${so('lvlo', 'Lowest skill level needed')}${so('skill', 'Skill (then highest level)')}${so('station', 'Station')}${so('faillo', 'Lowest fail chance')}${so('failhi', 'Highest fail chance')}</select>` + contSel();
  if (V.sec === 'tenants') return `<select id="dbF" aria-label="Filter tenants"><option value="">All tenants</option>${[['Small', 'Accept a small apartment'], ['Medium', 'Accept a medium apartment'], ['Large', 'Accept a large apartment'], ['OC', 'Pay OC'], ['RM', 'Pay RM']].map(([k, t]) => `<option value="${k}" ${V.f === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  if (V.sec === 'stations') {
    const types = Object.keys(X.furnTypes).filter(k => X.furnTypes[k].some(id => DB.furniture[id] && DB.furniture[id][4] && DB.furniture[id][4].length)).sort();
    const sortS = `<select id="dbSort" aria-label="Sort"><option value="name">A\u2013Z</option>${so('pricelo', 'Price: low to high')}${so('pricehi', 'Price: high to low')}${so('qual', 'Best efficiency first')}${so('recipes', 'Most recipes first')}</select>`;
    const chipsS = [['s', 'Sold in shops'], ['b', 'Has a blueprint'], ['p', 'Needs electricity']].map(([k, t]) => `<button type="button" class="tg${V.w.includes(k) ? ' on' : ''}" data-w="${k}" aria-pressed="${V.w.includes(k)}">${t}</button>`).join('');
    return opt(types, 'All workstation types') + sortS
      + `<select id="dbSP" aria-label="Price"><option value="">Any price</option>${[['free', 'No price (not sold)'], ['oc', 'Costs OC'], ['rm', 'Costs RM']].map(([k, t]) => `<option value="${k}" ${V.e === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`
      + `<select id="dbSQ" aria-label="Minimum efficiency" title="Efficiency (the game's tooltip on a workstation): affects working speed, output quality and fuel economy"><option value="">Any efficiency</option>${['1', '1.5', '2', '3', '4'].map(q => `<option value="${q}" ${V.e2 === q ? 'selected' : ''}>Efficiency ${Math.round(q * 100)}%+</option>`).join('')}</select>`
      + `<input id="dbMin" type="number" min="0" step="any" inputmode="decimal" placeholder="Max price (OC)" aria-label="Maximum price in OC (1 RM = 10 OC)" value="${esc(V.min)}">`
      + `<div class="chips">${chipsS}</div>`;
  }
  if (V.sec === 'furniture') return opt(X.fCats, 'All categories') + sort + `<div class="chips"><button type="button" class="tg${V.w.includes('b') ? ' on' : ''}" data-w="b" aria-pressed="${V.w.includes('b')}">Has a blueprint</button></div>`;
  if (V.sec === 'fcraft') {
    const lsts = [...new Set(Object.values(DB.bp.f).map(r => r[0][7]).filter(Boolean))].sort(), sks = [...new Set(Object.values(DB.bp.f).map(r => r[0][1]).filter(Boolean))].sort();
    return `<select id="dbF" aria-label="Blueprint group"><option value="">All groups</option>${lsts.map(c => `<option ${V.f === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`
      + `<select id="dbSort" aria-label="Sort"><option value="name">A–Z</option>${so('cheap', 'Cheapest materials')}${so('dear', 'Dearest materials')}${so('fast', 'Fastest to craft')}</select>`
      + `<select id="dbSk" aria-label="Skill"><option value="">Any skill</option>${sks.map(c => `<option ${V.sk === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
  }
  if (V.sec === 'vendors') return `<select id="dbF" aria-label="Filter vendors"><option value="">All vendors</option>${[['items', 'Sell items'], ['buys', 'Buy from you'], ['furniture', 'Furniture'], ['vending', 'Vending machines']].map(([k, t]) => `<option value="${k}" ${V.f === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  return '';
}
const BARE = new Set(['rtable', 'notes', 'list', 'food', 'skills', 'best', 'alc', 'now', 'level', 'tcalc', 'loot', 'crime', 'rsrc', 'osrat', 'xp', 'power', 'diff']);
const INTRO = {
  now: 'Paste your inventory from the mod and see which recipes you can make right now, and which are one ingredient away.',
  level: 'The fastest and cheapest recipes to raise each crafting skill.',
  tcalc: 'Pick the tenement upgrades you want and see the money, materials and build time they cost.',
  loot: 'Which places hold the most loot, and what a place holds.',
  xp: 'How fast your skills level with the Skills Pack and the skill mods: set their XP numbers (or load them from the game or the config files) and see how many actions make a level.',
  osrat: 'The OSRAT: what it needs, every red thing that lowers SMV, and the signal spots where something waits on the other side.',
  rsrc: 'Every place to learn a recipe: recipe books and recipe cards lying in the world, and the magazines and books you read. Forged Certificates of Authenticity first.',
  crime: 'Washing stolen items: how the dishwashers work, how long a wash takes, the chance it fails, and which items are worth washing.',
  power: 'Add the machines you plan to run and see their electricity draw and how many generators you need.',
  diff: 'What changed in the last game update: items, recipes, furniture and shops.',
  best: 'What to craft for money with the skills you have: the best recipes by profit and by profit per hour at real shop prices, and which skill levels would unlock better ones.',
  alc: 'The most valuable drinks you can grow and make with your skill levels.',
  skills: 'Your level in each crafting skill, so recipes can show the quality (and the price) of what you would make.',
  items: 'Every item in the game. ◆ can be found in containers or shops · ⚒ can be crafted. Use “Any effect” to find food, drink and medicine by what they do to depression, nutrition, thirst and more.',
  recipes: 'Every recipe with its ingredients, station, skill and time.',
  vendors: 'Shops, traders, stalls and vending machines placed in the world: what they sell and what they buy from you.',
  tenement: 'Building materials and wall coverings for fixing up your tenement, and the recipes that make them.',
  upgrades: 'Everything you can build in the tenement: one ladder of tiers per category, with money, materials, build time, requirements and the contractors who can build it.',
  tenants: 'The tenants the game can offer for your apartments: who moves in with them, which apartment sizes they accept, their base rent per rent period and what they demand before moving in.',
  furniture: 'Every piece of furniture, its price, the shops that sell and buy it, and what it lets you craft.',
  food: 'Which foods and drinks keep lifting your mood, and how many different ones to rotate.',
  fcraft: 'Every piece of furniture you can craft from a blueprint: what it costs, where to buy the materials and how long it takes. Pick the number of crafts to see the whole shopping trip.',
  stations: 'Every workstation you can craft at. Search by name or recipe type, and filter by type, price, efficiency, whether shops sell it and whether it needs electricity. 1 RM = 10 OC.',
  list: 'Recipes you plan to make, with everything you need and where to find it.',
  notes: 'Things in the game data that look wrong or inconsistent. Some may be intentional.',
};
function renderSide() {
  const el = $('#dbSide');
  const head = `<div class="dbnav">${SECTIONS.map(([k, t]) => `<a href="#/db/${k}" class="${V.sec === k ? 'on' : ''}">${secIcon(k)}${t}${k === 'notes' ? ` <b>${DB.notes.length}</b>` : k === 'list' ? ` <b id="shopN">${shopCount()}</b>` : ''}</a>`).join('')}</div>`;
  if (BARE.has(V.sec)) { el.innerHTML = head + `<p class="dbintro">${INTRO[V.sec]}</p>`; return; }
  el.innerHTML = head + `<p class="dbintro">${INTRO[V.sec]}</p><div class="dbbar multi"><input id="dbQ" type="search" placeholder="Search ${esc(SECTIONS.find(s => s[0] === V.sec)[1].toLowerCase())}…" value="${esc(V.q)}" autocomplete="off">${filters()}</div><div id="dbList"></div>`;
  const q = $('#dbQ'); q.oninput = () => { V.q = q.value; V.lim = 300; renderList(); };
  const f = $('#dbF'); if (f) f.onchange = () => { V.f = f.value; V.lim = 300; renderList(); };
  const s = $('#dbSort'); if (s) s.onchange = () => { V.sort = s.value; renderList(); };
  const sk = $('#dbSk'); if (sk) sk.onchange = () => { V.sk = sk.value; V.lim = 300; renderList(); };
  const lv = $('#dbLv'); if (lv) lv.onchange = () => { V.lv = lv.value; V.lim = 300; renderList(); };
  const sc = $('#dbCont'); if (sc) sc.onchange = () => { contPick = sc.value; try { localStorage.setItem('obs-cont', contPick); } catch (e) {} clearRP(); renderList(); renderDetail(); };
  const sp = $('#dbSP'); if (sp) sp.onchange = () => { V.e = sp.value; V.lim = 300; renderList(); };
  const sq = $('#dbSQ'); if (sq) sq.onchange = () => { V.e2 = sq.value; V.lim = 300; renderList(); };
  const e = $('#dbE'); if (e) e.onchange = () => {
    V.e = e.value; V.lim = 300; if (!V.e) { V.e2 = ''; V.min = ''; }
    V.sort = V.e ? 'eh' : (['eh', 'el', 'ep'].includes(V.sort) ? 'name' : V.sort); renderSide();
  };
  const e2 = $('#dbE2'); if (e2) e2.onchange = () => { V.e2 = e2.value; V.lim = 300; renderList(); };
  const mn = $('#dbMin'); if (mn) mn.oninput = () => { V.min = mn.value; V.lim = 300; renderList(); };
  el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
    const k = b.dataset.w; V.w = V.w.includes(k) ? V.w.replace(k, '') : V.w + k; b.classList.toggle('on'); b.setAttribute('aria-pressed', V.w.includes(k)); V.lim = 300; renderList();
  });
  const vw = $('#dbView'); if (vw) vw.onclick = () => { V.view = V.view === 'table' ? 'list' : 'table'; vw.classList.toggle('on', V.view === 'table'); vw.setAttribute('aria-pressed', V.view === 'table'); renderDetail(); syncUrl(); };
  renderList();
}
function renderList() {
  const r = rows(), el = $('#dbList'); if (!el) return;
  el.innerHTML = `<div class="dbcount">${r.length} ${r.length === 1 ? 'entry' : 'entries'}${filtered() ? ' · <button type="button" class="linkbtn" id="dbReset">Reset filters</button>' : ''}</div>` + (r.length ? r.slice(0, V.lim).map(([k, a, b, ic]) =>
    `<a class="row ${String(V.key) === String(k) ? 'on' : ''}" href="#/db/${V.sec}/${encodeURIComponent(k)}">${ic || ''}<span class="nm">${esc(a)}</span><span class="ct">${esc(b)}</span></a>`).join('')
    + (r.length > V.lim ? `<button class="dbmore" id="dbMore">Show ${r.length - V.lim} more</button>` : '') : '<div class="empty">Nothing matches.</div>');
  const rs = $('#dbReset'); if (rs) rs.onclick = () => { Object.assign(V, FRESH, { view: V.view }); V.lim = 300; renderSide(); if (V.key == null) renderDetail(); };
  const mo = $('#dbMore'); if (mo) mo.onclick = () => { V.lim += 600; renderList(); };
  if (tableOn() && V.key == null) renderDetail();
  syncUrl();
}

// ---------- detail cards ----------
const lifeTxt = h => h >= 48 ? `${+(h / 24).toFixed(h / 24 >= 10 ? 0 : 1)} d (${Math.round(h)} h)` : `${+h.toFixed(1)} h`;
// How long it stays fresh: integrity falls by a fixed share per hour (a fridge slows it); when it hits zero it turns into the spoiled item.
function perishBlock(it) {
  const p = it[11]; if (!p) return '';
  const [loss, fr, sp] = p, h = 1 / loss;
  return `<h3>Shelf life</h3><div class="facts"><span>Fresh for</span><span>${lifeTxt(h)}</span><span>In a fridge</span><span>${fr === 0 ? 'does not spoil' : fr === 1 ? 'same as outside' : lifeTxt(h / fr) + ' <small class="muted">(spoils at ' + Math.round(fr * 100) + '% of that rate)</small>'}</span><span>Integrity loss</span><span>${+(loss * 100).toFixed(3)}% per hour</span>${sp && DB.items[sp] ? `<span>Spoils to</span><span>${il(sp)}</span>` : ''}</div>`;
}
// A book or magazine: the recipes it can teach (build_db.py puts the books on each recipe, field 16).
function teachBlock(id) {
  const rs = Object.values(X.R).filter(r => (r[16] || []).some(b => b[0] === +id)); if (!rs.length) return '';
  const b = rs[0][16].find(x => x[0] === +id);
  return `<h3>Teaches recipes · ${rs.length}</h3><p class="muted">${b[1] && b[2] > 0 ? `Reading it teaches ${b[2]} of these at random (it favours ones you do not know yet).` : 'Reading it teaches all of these.'}</p>${ul(rs.sort((a, c) => a[1].localeCompare(c[1])).slice(0, 80).map(r => `<span>${rl(r[0])}</span><small>${esc(r[3] || '')}${r[4] ? ' ' + r[4] + '+' : ''}</small>`))}${rs.length > 80 ? `<p class="muted">…and ${rs.length - 80} more.</p>` : ''}`;
}
// Recipe books lying in the world (data/db.js rb, from tools/patch_recipe_books.py). Each picks recipes at random from its list when the scene loads
// (and again when it respawns), so a book can teach a recipe, not always will.
// Daily recipe spots (data/db.js rsp, tools/scan_recipe_spawners.py): about once a day each puts ONE random thing from its list on the spot
// (chance per day, usually 80%): a recipe card or a recipe book. Odds that a spot gives a recipe on a given day:
const spotEntOdds = (e, rid) => e[0] === 'c' ? (e[1] === rid ? 1 : 0) : (e[3].includes(rid) ? (e[2] > 0 && e[2] < e[3].length ? e[2] / e[3].length : 1) : 0);
const spotOdds = (sp, rid) => sp[5] * sp[7].reduce((a, e) => a + spotEntOdds(e, rid), 0) / sp[7].length;
const spotsFor = rid => (DB.rsp || []).filter(sp => spotOdds(sp, rid) > 0);
const tagName = t => (t || 'mixed').replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
const spotDesc = sp => { const c = sp[7].filter(e => e[0] === 'c').length, b = sp[7].filter(e => e[0] === 'b'); return [c ? c + ' recipe card' + (c > 1 ? 's' : '') : '', b.length ? b.map(e => tagName(e[1]) + ' book').join(', ') : ''].filter(Boolean).join(' or '); };
const dayPct = v => (v >= 0.995 ? 100 : Math.max(1, Math.round(v * 100))) + '%';
const booksFor = rid => (DB.rb || []).filter(b => b[7].includes(rid));
const bookOdds = (mx, n) => mx > 0 && mx < n ? `teaches ${mx} of ${n} possible recipes, picked at random` : `teaches all ${n} of its recipes`;
// Where a recipe that has to be learned comes from.
function learnedBy(r) {
  if (!r[12]) return '';
  const mine = KNOWN ? `<p class="${KNOWN.has(r[0]) ? 'good' : 'bad'}"><b>${KNOWN.has(r[0]) ? 'You have learned this recipe' : 'You have not learned this recipe yet'}</b> <small class="muted">(from your save)</small></p>` : '';
  const bk = r[16] || [];
  const rows = bk.map(([b, n, mx]) => `<span>Read</span><span>${il(b)} <small class="muted">${n ? (mx > 0 ? `teaches ${mx} of its ${n} recipes at random` : `teaches all ${n} of its recipes`) : 'teaches this recipe'}</small></span>`);
  // a recipe card lying in the world: picking it up teaches the recipe (owned ones count as stealing)
  const cards = (DB.rc && DB.rc[r[0]]) || [], per = {};
  cards.forEach(([sl, , , ow]) => { const e = per[sl] || (per[sl] = { n: 0, own: false }); e.n++; if (ow) e.own = true; });
  spotsFor(r[0]).forEach(sp => rows.push(`<span>Daily spot</span><span>${esc(sceneName(sp[0]))} <small class="muted">· about ${dayPct(spotOdds(sp, r[0]))} chance a day it is this recipe${sp[4] ? ' · owned by ' + esc(sp[4]) + ', so taking it is stealing' : ''}</small> ${mapBtn(sp[0], '', 'Open on the map', '@' + sp[1] + ',' + sp[3] + ',' + sp[2])}</span>`));
  booksFor(r[0]).forEach(([sl, x, y, z, ow, nm, mx, ids]) => rows.push(`<span>Take a book</span><span>${esc(bookKind(nm))} book in ${esc(sceneName(sl))} <small class="muted">${bookOdds(mx, ids.length)}${ow ? ' · owned by ' + esc(ow) + ', so taking it is stealing' : ''}</small> ${mapBtn(sl, '', 'Open on the map', '@' + x + ',' + z + ',' + y)}</span>`));
  Object.entries(per).forEach(([sl, e]) => rows.push(`<span>Pick up</span><span>${esc(sceneName(sl))}${e.n > 1 ? ' <small class="muted">(' + e.n + ' cards)</small>' : ''}${e.own ? ' <small class="muted">owned, so taking it is stealing</small>' : ''} ${mapBtn(sl, '', 'Open on the map')}</span>`));
  return `<h3>Learned by</h3>${mine}${rows.length ? `<div class="facts">${rows.join('')}</div>` : ''}<p class="muted">${rows.length ? 'Other ways to get it (a dialogue, mail) are not in this data yet.' : 'No book teaches it and no recipe card lies in the world. The game hands it out some other way (a dialogue, mail), which is not in this data yet.'}</p>`;
}
function itemCard(id) {
  const it = DB.items[id]; if (!it) return missing();
  const [t, val, cats, desc, stack, eff, grp, wall] = it;
  let h = `<div class="card"><div class="dbhead">${iIco(id, 1)}<div><h2>${esc(t)}</h2><div class="sub">ID ${id} · ${val} OC · stacks to ${stack}${X.craftCost[id] != null ? ' · costs ≈ ' + fmt(X.craftCost[id]) + ' OC to make' : ''}${sellersOf(+id)[0] ? ' · buy from ' + pxt(sellersOf(+id)[0].v, sellersOf(+id)[0].p, true) : ''}${buyersOf(+id)[0] ? ' · sell up to ' + pxt(buyersOf(+id)[0].v, buyersOf(+id)[0].p) : ''}</div></div></div>`;
  if (desc) h += `<p>${esc(desc)}</p>`;
  if (CHARGEABLE.has(+id)) h += `<p class="muted">Runs on batteries. Recharge it in a ${link('furniture', '203', 'Charger')} instead of buying new batteries.</p>`;
  h += `<div class="tags">${cats.map(c => `<a class="tag" href="#/db/items" data-cat="${esc(c)}">${esc(c)}</a>`).join('')}${eff.map(e => `<span class="tag teal">${e[0]} ${e[1]}</span>`).join('')}${wall ? `<span class="tag">${esc(wall)}</span>` : ''}</div>`;
  h += waysBox(id);
  const st = it[9];
  if (st) {
    const rows = STATS.filter(([k]) => st[k]).map(([k, lab, up, down]) => { const v = st[k], good = k === 'dep' || k === 'ble' ? v < 0 : k === 'tir' ? v < 0 : (k === 'nut' || k === 'thi' || k === 'hp' || k === 'hyg') ? v > 0 : null;
      return `<span>${esc(lab)}</span><span class="${good == null ? '' : good ? 'good' : 'bad'}">${sgn(v)} <small class="muted">${esc((v > 0 ? up : down) || '')}</small></span>`; });
    if (st.fx) rows.push(`<span>Special effect</span><span>${esc(st.fx)}${st.fxa ? ' ' + sgn(st.fxa) : ''}</span>`);
    h += `<h3>When used</h3><div class="facts">${rows.join('')}</div><p class="muted">Base values. The game scales depression by your mood, and everything by freshness and quality.</p>`;
  }
  h += perishBlock(it) + teachBlock(id);
  const mk = [...(X.makes[id] || [])].sort((a, b) => X.R[a][1].localeCompare(X.R[b][1]));
  if (mk.length) h += `<h3>How to craft · ${mk.length}</h3>${mk.map(r => craftBlock(r, id)).join('')}`;
  if (grp.length) h += `<h3>Any of these counts · ${grp.length}</h3>${ul(grp.map(il))}`;
  if (X.groupsOf[id]) h += `<h3>Counts as</h3><p>${X.groupsOf[id].map(il).join(', ')}</p>`;
  // where to find
  const tabs = [...(X.inTables[id] || [])].map(s => s.split('\u0000'));
  const placed = tabs.filter(([n]) => X.tableCount[n]).sort((a, b) => X.tableCount[b[0]] - X.tableCount[a[0]]);
  const shopTables = new Set(DB.vendors.map(v => v.t).filter(Boolean));
  const unplaced = tabs.filter(([n]) => !X.tableCount[n] && !shopTables.has(n));
  const total = placed.reduce((s, [n]) => s + X.tableCount[n], 0);
  h += `<h3>Found in containers · ${total}</h3>`;
  if (placed.length) {
    const best = X.tableScenes[placed[0][0]][0][0];
    const kinds = {}; placed.forEach(([n, k]) => (kinds[n] = kinds[n] || new Set()).add(k));
    const per = {}; for (const [n] of placed) for (const [slug, k] of X.tableScenes[n]) per[slug] = (per[slug] || 0) + k;
    const top = Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 8);
    h += `<p class="muted">Best places to look:</p><div class="tags">${top.map(([slug, k]) => mapBtn(slug, t, sceneName(slug) + ' · ' + k)).join('')}</div>`;
    const kindTxt = k => [k.has('c') && 'common', k.has('r') && 'rare', k.has('l') && 'as a liquid'].filter(Boolean).join(' &amp; ');
    h += ul(Object.entries(kinds).map(([n, k]) => `<span>${esc(n.trim())} <em class="${k.has('c') ? '' : 'rare'}">${kindTxt(k)}</em></span><small>${X.tableCount[n]} placed</small>`))
       + mapBtn(best, t, 'Show where on the map');
    if (placed.some(([, k]) => k === 'l')) h += `<p class="muted">“As a liquid”: when a bottle or jerrycan comes out of that container, it can be filled with this.</p>`;
  } else h += '<p class="muted">Not in any placed container.</p>';
  if (unplaced.length) h += `<p class="muted">Also listed in ${[...new Set(unplaced.map(([n]) => n.trim()))].map(esc).join(', ')}, which ${unplaced.length > 1 ? 'are' : 'is'} not placed in any scene on the map (spawned at runtime, or unused).</p>`;
  h += worldBlock(id, t);
  ((DB.ks && DB.ks[id]) || []).forEach(k => { h += `<h3>Free from ${esc(k.where)}</h3><p>${esc(k.text)} ${mapBtn(k.scene, '', 'Open on the map')}</p><p class="muted">Reported from play: dialogue is not in the game files, so this can't be checked in the data.</p>`; });
  // Haggling (Skills Pack): shops charge you less and pay you more, by your level
  const hd = hagDisc(), hb = hagBonus();
  const sv = sellersOf(+id).map(x => hd ? { v: x.v, p: Math.max(1, Math.round(x.p * (1 - hd))) } : x), bv = buyersOf(+id).map(x => hb ? { v: x.v, p: Math.round(x.p * (1 + hb)) } : x);
  h += hagLine(hd, hb);
  h += `<h3>Where to buy · ${sv.length}</h3>${sv.length ? `<p class="muted">Cheapest first. The shop's price is the base value × its multiplier.</p>` : ''}${ul(sv.map((x, i) => vl(x.v) + ' ' + curTag(x.v, true) + ` <small class="${i ? 'muted' : 'good'}">· ${pxt(x.v, x.p, true)}</small>` + qPriceRange(id, x.v, x.p, true) + packNote(x.v, +id)))}${sv.length ? mapBtn(sv[0].v.sc, t, 'Show the cheapest shop', sv[0].v.n) : ''}`;
  // An item group (Metal Recycle counts nails and tin cans): where each member is sold. Shops that sell packages (a Trash Bale) fill them at random from a loot table when you buy one.
  const members = DB.items[id][6] || [], baleIds = members.length ? members : [+id];
  if (members.length) h += `<h3>Where to buy the items in this group</h3><p class="muted">Any one of them counts.</p>${ul(members.map(m => { const s0 = sellersOf(m)[0]; return `<span>${il(m)}</span><small>${s0 ? `${pxt(s0.v, s0.p, true)} at ${esc(s0.v.n)} - ${esc(sceneName(s0.v.sc))}` : 'no shop sells it'}</small>`; }))}`;
  const bales = DB.vendors.filter(v => v.pk && baleIds.some(i => v.pk.some(tb => X.tableItems[tb] && X.tableItems[tb].has(i))));
  if (bales.length) h += `<h3>Inside packages bought from a shop - ${bales.length}</h3><p class="muted">These shops sell packages (like a Trash Bale) that are filled at random when you buy one. ${members.length ? 'Some of the items in this group' : 'This item'} can be inside.</p>${ul(bales.map(v => vl(v)))}${mapBtn(bales[0].sc, t, 'Show the shop', bales[0].n)}`;
  h += qualityCard(+id);
  if (hasQuality(+id) && bv.length) { const sf = saleF(+id); h += `<h3>Price by quality</h3><div class="facts">${[0.25, 0.5, 0.75, 1, 1.5, 2].map(t => `<span>Quality ${t}</span><span>${fmt(Math.max(1, Math.round(bv[0].p * qualityValue(t) * sf)))} OC <small class="muted">at ${esc(bv[0].v.n)}</small></span>`).join('')}</div><p class="muted">What the best shop pays for one, by quality. Quality comes from your skill and workstation when you craft it.</p>`; }
    h += `<h3>Where to sell · ${bv.length}</h3>${bv.length ? `<p class="muted">Best price first.</p>` : ''}${ul(bv.map((x, i) => vl(x.v) + ' ' + curTag(x.v, false) + ` <small class="${i ? 'muted' : 'good'}">· ${pxt(x.v, x.p)}</small>` + qPriceRange(id, x.v, x.p, false) + (x.v.bs ? ' <small class="muted">· buys stolen</small>' : '') + (x.v.ct ? ' <small class="muted">· needs a Certificate of Authenticity for each</small>' : '')))}${bv.length ? mapBtn(bv[0].v.sc, t, 'Show the best buyer', bv[0].v.n) : ''}`;
  const via = new Set(); (X.groupsOf[id] || []).forEach(g => (X.uses[g] || []).forEach(r => via.add(r)));
  if (X.fails[id]) h += `<h3>Comes out of a failed</h3>${ul(recipesOf(X.fails[id]))}`;
  h += `<h3>Used in · ${(X.uses[id] || []).size || 0}</h3>${ul(recipesOf(X.uses[id]))}`;
  if (via.size) h += `<h3>Used in, as part of a group · ${via.size}</h3>${ul(recipesOf(via))}`;
  return h + '</div>';
}
// Items that lie in the world as fixed pickups (a Backpack on a shelf, a bowl of soup by a door): placed by hand, not rolled from a container table.
function worldBlock(id, q) {
  const w = (DB.wp && DB.wp[id]) || []; if (!w.length) return '';
  const total = w.reduce((a, r) => a + r[1], 0), owned = w.reduce((a, r) => a + r[3], 0), back = w.reduce((a, r) => a + r[2], 0), hrs = Math.max(...w.map(r => r[4] || 0));
  return `<h3>Lying in the world · ${total}</h3><p class="muted">Placed by hand, not rolled from a container.${back ? ` ${back === total ? 'They' : back + ' of them'} come back about ${hrs >= 20 && hrs <= 30 ? 'every day' : 'every ' + hrs + ' hours'} after you take ${back === 1 ? 'it' : 'them'}.` : ''}${owned ? ` ${owned === total ? 'They are' : owned + ' are'} owned, so taking ${owned === 1 ? 'it is' : 'them is'} stealing.` : ''}</p><div class="tags">${w.slice(0, 10).map(([slug, n]) => mapBtn(slug, q, sceneName(slug) + ' · ' + n)).join('')}</div>${w.length > 10 ? `<p class="muted">and ${w.length - 10} more places.</p>` : ''}`;
}
// "Every way to get this": one line per source, so you do not have to read the whole page to compare buying, crafting and looting.
function waysBox(id) {
  const it = DB.items[id], rows = [];
  const sv = sellersOf(+id), mk = [...(X.makes[id] || [])];
  if (sv.length) rows.push(['Buy', `${pxt(sv[0].v, sv[0].p, true)} at ${esc(sv[0].v.n)} - ${esc(sceneName(sv[0].v.sc))}${sv.length > 1 ? ` <small class="muted">and ${sv.length - 1} more shop${sv.length > 2 ? 's' : ''}</small>` : ''}`]);
  if (mk.length) rows.push(['Craft', `${mk.length} recipe${mk.length > 1 ? 's' : ''}${X.craftCost[id] != null ? ', about ' + fmt(X.craftCost[id]) + ' OC of ingredients' : ''} <small class="muted">${mk.slice(0, 3).map(r => esc(X.R[r][1])).join(', ')}${mk.length > 3 ? '...' : ''}</small>`]);
  const tabs = [...(X.inTables[id] || [])].map(x => x.split('\u0000')).filter(([n]) => X.tableCount[n]);
  if (tabs.length) {
    const per = {}; for (const [n] of tabs) for (const [slug, k] of X.tableScenes[n]) per[slug] = (per[slug] || 0) + k;
    const top = Object.entries(per).sort((a, b) => b[1] - a[1])[0], total = tabs.reduce((a, [n]) => a + X.tableCount[n], 0);
    rows.push(['Loot', `${total} container${total > 1 ? 's' : ''}, most in ${esc(sceneName(top[0]))} <small class="muted">(${top[1]})</small>`]);
  }
  const members = it[6] || [], baleIds = members.length ? members : [+id];
  const bales = DB.vendors.filter(v => v.pk && baleIds.some(i => v.pk.some(tb => X.tableItems[tb] && X.tableItems[tb].has(i))));
  if (bales.length) rows.push(['In a package', `bought from ${esc(bales[0].n)}${bales.length > 1 ? ' and ' + (bales.length - 1) + ' more' : ''}, filled at random`]);
  const pours = DB.vendors.filter(v => v.lq && v.lq.includes(+id));
  if (pours.length) rows.push(['Poured for you', `${esc(pours[0].n)} - ${esc(sceneName(pours[0].sc))}${pours.length > 1 ? ` <small class="muted">and ${pours.length - 1} more</small>` : ''} <small class="muted">(served in a cup, glass or bottle)</small>`]);
  ((DB.ks && DB.ks[id]) || []).forEach(k => rows.push(['Free from ' + esc(k.where), `${esc(k.text)} <small class="muted">(reported from play, not in the game files)</small>`]));
  const wp = (DB.wp && DB.wp[id]) || [];
  if (wp.length) rows.push(['Lying around', `${wp.reduce((a, r) => a + r[1], 0)} placed by hand, most in ${esc(sceneName(wp[0][0]))} <small class="muted">(${wp[0][1]})</small>`]);
  const rots = Object.entries(DB.items).filter(([, o]) => o[11] && o[11][2] === +id).map(([k]) => +k);
  if (rots.length) rows.push(['When it spoils', `${rots.slice(0, 4).map(k => esc(DB.items[k][0])).join(', ')}${rots.length > 4 ? ` and ${rots.length - 4} more` : ''} turn${rots.length > 1 ? '' : 's'} into it when ${rots.length > 1 ? 'they go' : 'it goes'} off`]);
  if (X.fails[id]) rows.push(['Failed craft', `${X.fails[id].size} recipe${X.fails[id].size > 1 ? 's' : ''} can leave it behind when they fail`]);
  if (X.groupsOf[id]) rows.push(['As a group item', `counts as ${X.groupsOf[id].map(g => esc(DB.items[g] ? DB.items[g][0] : g)).join(', ')}, so recipes that ask for the group accept it`]);
  if (!rows.length) return '<div class="ways"><h3>Every way to get this</h3><p class="muted">Nothing in the game data produces it: no shop, recipe or placed container.</p></div>';
  return `<div class="ways"><h3>Every way to get this</h3><div class="facts">${rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div></div>`;
}
// A recipe as a short block: name and station, what goes in, what it takes.
function craftBlock(rid, forItem) {
  const r = X.R[rid], [, n, type, skill, minS, fail, time, inp, out] = r;
  const mk = out.find(x => x[0] === +forItem), more = mk && (mk[1] > 1 || isLiquid(mk[0])) ? ` <small class="muted">makes ${isLiquid(mk[0]) ? num(mk[1]) + ' L' : num(mk[1])}</small>` : '';
  return `<div class="craft"><div class="ch">${rl(rid)}${more}</div><div class="fl">${inp.map(x => chipOf(x, '', null, r)).join('')}</div>
    <div class="cm muted">${esc(skill)}${minS ? ' ' + minS + '+' : ''} · ${hrs(time)} · ${Math.round(fail * 100)}% fail</div>
    <div class="cm">${econText(rid)}</div>${shopBtn(rid)}</div>`;
}
const chipOf = (x, k, inp, r) => { const d = r ? X.div(r, x[0]) : 1;   // d > 1: the recipe uses charges (uses) of the item, not whole items
  const amt = d > 1 ? `${num(x[1])} use${x[1] === 1 ? '' : 's'}` : isLiquid(x[0]) ? num(x[1]) + ' L' : num(x[1]) + '×';
  return `<span class="chip2 ${k || ''}"${d > 1 ? ` title="${num(x[1])} of the ${d} uses in one ${esc(iname(x[0]))}"` : ''}><b>${amt}</b> ${il(x[0])}${d > 1 ? ` <small class="muted">· of ${d}</small>` : ''}${inp && inp.some(i => i[0] === x[0]) ? ' <small class="muted">· comes back</small>' : ''}</span>`; };
// The scene with the most containers that can drop any of these items.
function bestSceneFor(ids) {
  const per = {};
  for (const id of ids) for (const k of (X.inTables[id] || [])) { const n = k.split('\u0000')[0]; for (const [slug, c] of (X.tableScenes[n] || [])) per[slug] = (per[slug] || 0) + c; }
  const best = Object.entries(per).sort((a, b) => b[1] - a[1])[0]; return best ? best[0] : null;
}
function recipeCard(id) {
  const r = X.R[id]; if (!r) return missing();
  const [, n, type, skill, minS, fail, time, inp, out, fout, cond, tags, req] = r;
  const io = a => ul(a.map(x => `<span>${il(x[0])}</span><small>${qty(x[0], x[1])}</small>`));
  const ioOut = a => ul(a.map(x => `<span>${il(x[0])}${fxLine(x[0])}</span><small>${qty(x[0], x[1])}</small>`));
  const st = DB.stations[type] || [], furn = (X.furnTypes[type] || []).map(Number);
  let h = `<div class="card"><div class="dbhead">${rIco(id, 1)}<div><h2>${esc(n)}</h2><div class="sub">Recipe #${id} · ${esc(type)}</div></div></div>${shopBtn(id)}
    <div class="flow"><div class="fl">${inp.map(x => chipOf(x, '', null, r)).join('')}</div><span class="arrow" aria-hidden="true">→</span><div class="fl res">${out.map(x => chipOf(x, 'ok', inp)).join('')}</div></div>
    ${fout.length ? `<div class="flow"><span class="failtag">On fail ${Math.round(fail * 100)}%</span><div class="fl">${fout.map(x => chipOf(x, 'bad', inp)).join('')}</div></div>` : ''}
    ${out.some(x => fxLine(x[0])) ? `<ul class="items">${out.filter(x => fxLine(x[0])).map(x => `<li><span>${iname(x[0])}${fxLine(x[0])}</span></li>`).join('')}</ul>` : ''}
    <h3>Details</h3><div class="facts"><span>Skill</span><span>${esc(skill)}${minS ? ' · min ' + minS : ''}</span><span>Fail chance</span><span>${Math.round(fail * 100)}% base, ${Math.round(failNow(r) * 100)}% for you${stationFor(r) ? ' at the ' + esc(stationFor(r).n) : ''}</span>${r[3] && r[3] !== 'None' && r[8].length ? `<span>Skill XP per craft</span><span>${xpLine(r)}</span>` : ''}
    <span>Time</span><span>${hrs(time)}</span><span>Recipe needed</span><span>${req ? 'yes, learn it first' : 'no: it shows up once its ingredients are in'}</span><span>Value</span><span>${econText(id)}</span>
    ${cond.length ? `<span>Station must be</span><span>${cond.map(esc).join(', ')}</span>` : ''}${tags.length ? `<span>Learned from</span><span>${tags.map(esc).join(', ')}</span>` : ''}</div>${learnedBy(r)}`;
  h += tradeBlock(id);
  if (inp.length) { const sl = bestSceneFor(inp.map(x => x[0]));
    h += `<h3>Where to find the ingredients</h3>${sl ? mapBtn(sl, inp.map(x => iname(x[0])).join(' | '), 'Find the ingredients on the map') : '<p class="muted">None of them is in a placed container.</p>'}<p class="muted">Lights up every container, shop and workstation that has any of ${inp.length > 1 ? 'these ' + inp.length + ' ingredients' : 'this ingredient'}, starting in the place with the most.</p>`; }
  h += `<h3>Where to make it</h3>` + stationRows(id);
  h += st.length ? `<p>Workstations on the map: ${st.map(esc).join(', ')}</p>` : '';
  h += furn.length ? `<p>Furniture you can buy: ${furn.sort((a, b) => DB.furniture[a][0].localeCompare(DB.furniture[b][0])).map(fl).join(', ')}</p>` : '';
  if (!st.length && !furn.length) h += '<p class="muted">No workstation or furniture with this station type was found.</p>';
  return h + '</div>';
}
function vendorCard(key) {
  const v = X.VK[key]; if (!v) return missing();
  let h = `<div class="card"><div class="dbhead">${vIco(v, 1)}<div><h2>${esc(v.n)}</h2><div class="sub">${esc(sceneName(v.sc))}${v.o && v.o !== v.n ? ' · run by ' + esc(v.o) : ''}</div></div></div>${mapBtn(v.sc, '', 'Open ' + sceneName(v.sc) + ' on the map')}${isPrisonShop(v) ? '<p class="muted">Inside the tenement prison. Walking in is trespassing: you get arrested, get your items back, and can sell to the shopkeeper here before you walk out. Shopping lists and trade runs skip this shop unless you tick “Include the prison shop”.</p>' : ''}`;
  if (v.t && DB.loot[v.t]) {
    const t = DB.loot[v.t], li = ids => ul([...new Set(ids)].sort((a, b) => iname(a).localeCompare(iname(b))).map(id => `<span>${il(id)}</span><small>${DB.items[id] ? DB.items[id][1] + ' OC' : ''}</small>`));
    h += `<h3>Stock · usually</h3>${li(t[1])}<h3>Stock · sometimes</h3>${li(t[2])}${t[3] && t[3].length ? `<h3>Liquids it can fill bottles with</h3>${li(t[3])}<p class="muted">When it stocks a bottle or jerrycan, it can come filled with one of these.</p>` : ''}<p class="muted">Stock list “${esc(v.t)}”.</p>`;
  }
  if (v.lq && v.lq.length) h += `<h3>Pours · ${v.lq.length}</h3>${ul(v.lq.map(id => `<span>${il(id)}</span><small>${DB.items[id] ? DB.items[id][1] + ' OC' : ''}</small>`))}<p class="muted">Served in the cup, glass or bottle it sells.</p>`;
  if (v.i) h += `<h3>Always sells</h3>${ul([...new Set(v.i)].map(id => `<span>${il(id)}</span><small>${DB.items[id] ? DB.items[id][1] + ' OC' : ''}</small>`))}`;
  if (v.b) {
    const rule = r => r.startsWith('_item_') ? il(Object.keys(DB.items).find(id => DB.items[id][0].toLowerCase() === r.slice(6).toLowerCase()) || r.slice(6))
      : esc(r.replace(/^_Meta_/, 'items with ').replace(/^_?[Ii]tem_/, ''));
    h += `<h3>Buys from you</h3>`;
    h += v.ba && v.ba.length ? `<div class="tags">${v.ba.map(r => `<span class="tag">${rule(r)}</span>`).join('')}</div>` : '<p>Almost anything.</p>';
    if (v.bf && v.bf.length) h += `<p class="muted">Except:</p><div class="tags">${v.bf.map(r => `<span class="tag red">${rule(r)}</span>`).join('')}</div>`;
    h += v.bs ? '<p><b>Buys stolen goods.</b></p>' : '<p class="muted">Does not buy stolen goods.</p>';
    if (v.ct) h += `<p><b>Needs a Certificate of Authenticity for every item you sell it.</b> ${v.ct === 'item' ? 'It must be one made for that item.' : 'Any certificate will do whose value range holds the item\'s value (0.1 to 5 times the value of the item it was forged for).'} Forge them with the “Forge Certificate of Authenticity for …” recipes; buying an item from this shop gives you one too.</p>`;
  }
  if (hoursTxt(v)) h += `<p>Opening hours: ${esc(hoursTxt(v))}</p>`;
  if (v.fs) h += `<h3>Furniture for sale · ${v.fs.length}</h3>${ul(v.fs.slice().sort((a, b) => DB.furniture[a][0].localeCompare(DB.furniture[b][0])).map(id => `<span>${fl(id)}</span><small>${price(DB.furniture[id])}</small>`))}`;
  if (v.fb) h += `<h3>Buys furniture</h3><p>${v.fb === 'any' ? 'Any furniture.' : v.fb === 'same' ? 'The pieces it sells.' : v.fb.map(fl).join(', ')}</p>`;
  return h + '</div>';
}
const RT = window.OBS_RENTERS || { cats: [], r: [] };
const money = (v, c) => v ? `${fmt(v)} ${c}` : '–';
const rentLine = r => r.oc || r.rm ? [r.oc ? fmt(r.oc) + ' OC' : '', r.rm ? fmt(r.rm) + ' RM' : ''].filter(Boolean).join(' + ') : 'no rent';
const needName = ([c, t]) => { const k = RT.cats[c]; return k ? `${k[0]}: ${k[1][t] || t}` : ''; };
function tenantCard(name) {
  const r = RT.r.find(x => x.n === name); if (!r) return missing();
  const p = DB.people[name] || [], who = [p[1], p[2] != null && p[2] >= 0 && p[2] < 200 ? p[2] + ' years' : null, p[3], p[4]].filter(Boolean).map(esc).join(' · ');
  const building = r.needs.filter(n => n[0] < 14), flat = r.needs.filter(n => n[0] >= 14);
  const where = r.at.length ? r.at.map(esc).join(', ') : r.start ? 'Starts in apartment ' + r.start : r.relay ? 'Moved into apartment ' + r.relay + ' by a scene relay' : '';
  let h = `<div class="card"><div class="dbhead">${pIco(name, 1)}<div><h2>${esc(name)}</h2><div class="sub">${who || 'Tenant'}</div></div></div>
    <h3>Base rent per rent period</h3><div class="facts"><span>Obenseuer Coins</span><span><b>${money(r.oc, 'OC')}</b>${r.oc ? '' : ' <small class="muted">never pays OC</small>'}</span><span>Real Money</span><span><b>${money(r.rm, 'RM')}</b>${r.rm ? '' : ' <small class="muted">never pays RM</small>'}</span></div>
    <p class="muted">${r.oc || r.rm ? 'The apartment’s value adds to this base rent.' : 'Pays no rent.'}</p>
    <h3>Moves in</h3><div class="facts"><span>Apartment sizes</span><span>${r.sz.join(', ')}</span><span>Household</span><span>${r.w.length ? 'with ' + r.w.map(esc).join(', ') + ' (' + (r.w.length + 1) + ' people)' : 'lives alone'}</span>${where ? `<span>Found at</span><span>${where}</span>` : ''}</div>`;
  if (flat.length) h += `<h3>Demands in the apartment</h3>${ul(flat.map(n => `<span>${esc(needName(n))}</span>`))}`;
  if (building.length) h += `<h3>Demands of the building</h3>${ul(building.map(n => `<span>${esc(needName(n))}</span>`))}`;
  if (!r.needs.length) h += `<p class="muted">Makes no demands.</p>`;
  h += `<p class="muted">Rented through their own conversation once you hold the “Tenement blueprint” task item. Data checked against the <a href="https://obenseuer-viewer.pages.dev/#/renters" target="_blank" rel="noopener">Obenseuer viewer</a>.</p>${(window.OBS_PEOPLE || {})[name] ? mapBtn(window.OBS_PEOPLE[name][0], '', 'Find ' + name + ' on the map', name) : ''}${mapBtn('interior-player-tenement', '', 'Open your tenement on the map')}`;
  return h + '</div>';
}
const KINDS = ['Electricity', 'Combustion', 'Kinetic'];
function powerBlock(list) {
  const w = n => n >= 1000 ? +(n / 1000).toFixed(2) + ' kW' : n + ' W';
  const rows = list.flatMap((e, i) => {
    const [kind, use, idle, fuel, fuels, liquid, gen, grid, up, q] = e; let t = list.length > 1 ? ` <small class="muted">(part ${i + 1})</small>` : '';
    const r = [['Power type', KINDS[kind] || '?']];
    if (gen > 0) r.push(['Makes', w(gen)]); else if (gen < 0) r.push(['Needs', w(-gen) + ' of supply']);
    if (use > 0 && gen <= 0) r.push([kind === 0 ? 'Electricity use' : 'Power use', w(use) + (idle >= 0 ? ` · ${w(idle)} idle` : '')]);
    if (fuel || fuels.length) r.push(['Fuel', (fuel ? 'burns ' : 'accepts ') + (fuels.join(', ') || 'fuel') + (liquid ? ' (liquid)' : '')]);
    if (kind === 0 && !grid) r.push(['Grid', 'not connected to the building grid']);
    if (gen <= 0) r.push(['Efficiency', effPct(q || 1)]); if (up) r.push(['Upgrade slots', String(up)]);
    return r.map(([a, b]) => { const o = [a + t, b]; t = ''; return o; });
  });
  return `<h3>Stats</h3><div class="facts">${rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div><p class="muted">Read from the game's files. Efficiency is what the game shows in the station's window: it affects working speed, output quality and fuel economy, and lowers the fail chance.</p>`;
}
// ---------- Furniture crafting: what a blueprint costs, where to buy the materials, how long it takes ----------
let fcQ = {}; try { fcQ = JSON.parse(localStorage.getItem('obs-fcq') || '{}') || {}; } catch (e) { fcQ = {}; }
const FCMAX = 99;
const fcQty = id => Math.max(1, Math.min(FCMAX, Math.floor(+fcQ[id]) || 1));
// What is wrong with the typed number of crafts, or '' when it is a whole number from 1 to FCMAX.
const fcCheck = el => { const t = el.value.trim(); if (el.validity && el.validity.badInput) return `Use digits only: a whole number from 1 to ${FCMAX}.`; if (t === '') return `Enter how many crafts, from 1 to ${FCMAX}.`; if (!/^\d+$/.test(t)) return `Use a whole number, like 5 (no decimals or signs).`; const n = +t; if (n < 1) return 'At least 1 craft.'; if (n > FCMAX) return `At most ${FCMAX} crafts at a time.`; return ''; };
const fcSet = (id, n) => { fcQ[id] = Math.max(1, Math.min(FCMAX, n)); try { localStorage.setItem('obs-fcq', JSON.stringify(fcQ)); } catch (e) {} };
const furnOC = f => f ? f[2] + f[3] * 10 : 0;
const FCP = {};
// One craft at the cheapest way for each material (items bought, or crafted when that is cheaper); furniture parts at their shop price; a furniture group has no price.
function fcPer(id) {
  if (FCP[id]) return FCP[id];
  const b = DB.bp.f[id][0]; let oc = 0, unk = 0;
  for (const [k, x, a] of b[5]) { if (k === 'i') oc += way(x).cost * a; else if (k === 'f' && DB.furniture[x]) oc += furnOC(DB.furniture[x]) * a; else unk++; }
  return FCP[id] = { oc, unk };
}
function fcBuy(raw, o) {   // the shops to visit for these items, in a walking order (the same choice as the shopping list's trade run)
  const buy = new Map(), find = [], pick = []; let bt = 0, bRm = 0;
  const cons = o && o.stops === 'any' ? null : consolidateShops(raw, o);
  for (const [id, n0] of Object.entries(raw)) {
    const n = Math.ceil(n0 - 1e-9), c = (cons && cons.pick[id]) || buyCost(id, false, o && o.shop);
    if (!c.shop || (o && o.pref[id] === 'find')) { find.push([+id, n]); continue; }
    if (!buy.has(c.v)) buy.set(c.v, []); buy.get(c.v).push({ id: c.id, n, p: c.p, tier: c.tier || stockTier(c.v, c.id) }); pick.push({ id: +id, v: c.v }); bt += c.p * n; if (isRm(c.v, true)) bRm += c.p * n;
  }
  const stop = (v, ls) => `<span>${vl(v)}${hoursNote(v, o)}<br>${ls.map(l => `<small class="muted">${il(l.id)} ${qty(l.id, l.n)} · ${pxt(v, l.p, true)} each = ${pxt(v, l.p * l.n, true)}${l.tier ? ' - ' + stockTxt(l.tier) : ''}</small>`).join('<br>')}</span>${mapBtn(v.sc, iname(ls[0].id), 'Show the shop', v.n)}`;
  const html0 = buy.size ? `<p class="muted">Buy, in this order:</p>${ul(ordHrs(tripOrder([...buy.keys()]), o).map(v => stop(v, buy.get(v))))}` : '';
  const ar = buy.size && altsK(o) > 0 ? altRows(pick.map(x => ({ id: x.id, opts: buyAlts(x.id, x.v, o, altsK(o)) })), true, o) : '';
  const html = html0 + (ar ? `<p class="muted">Other places to buy, if a shop is closed or out of stock:</p>${ar}` : '');
  return { html, bt, bRm, find, cons };
}
function fcCard(id) {
  const f = DB.furniture[id], bs = (DB.bp && DB.bp.f[id]) || []; if (!f || !bs.length) return missing();
  const b = bs[0], [name, sk, ms, mins, amt, ing, tier, lst] = b, o = shopOpt(), n = fcQty(id), pieces = n * amt, low = sk && ms > lvlOf(sk);
  const base = {}, parts = [];
  ing.forEach(([k, x, a]) => { if (k === 'i') base[x] = (base[x] || 0) + a * n; });
  const ex = expandNeeds(base, o), B = fcBuy(ex.raw, o);
  let furnOCsum = 0; ing.forEach(([k, x, a]) => { if (k === 'f' && DB.furniture[x]) furnOCsum += furnOC(DB.furniture[x]) * a * n; });
  const total = B.bt + furnOCsum, sold = DB.vendors.filter(v => furnSells(v, +id)), shopPrice = furnOC(f);
  const rows = ing.map(([k, x, a]) => k === 'i' ? `<span>${il(x)} <small class="muted">${qty(x, a * n)}</small></span><small>${(() => { const w = way(x); return w.how === 'craft' ? `≈ ${fmt(w.cost)} OC each by crafting` : w.how === 'buy' ? `≈ ${fmt(w.cost)} OC each at a shop` : 'not sold: find it'; })()}</small>`
    : k === 'f' ? (DB.furniture[x] ? `<span>${fl(x)} <small class="muted">× ${num(a * n)}</small></span><small>${price(DB.furniture[x])} each${DB.bp.f[x] ? ` · <a class="dbl" href="#/db/fcraft/${x}">craft it</a>` : ''}</small>` : `<span>${esc(String(x))} <small class="muted">× ${num(a * n)}</small></span><small>furniture</small>`)
      : `<span>any ${esc(x)} <small class="muted">× ${num(a * n)}</small></span><small>any piece of that kind</small>`);
  const craftFirst = ex.order.length ? `<p class="muted">Craft first:</p>${ul(ex.order.map(rid => `<span>${rl(rid)} <small class="muted">× ${num(Math.ceil(ex.steps[rid] - 1e-9))}</small></span><small>makes ${il(ex.outs[rid])}</small>`))}` : '';
  const sel = `<label class="shopopt">Choose shops by <select data-shopbuy aria-label="How to choose the shop for each ingredient">${[['balanced', 'Price and availability'], ['cheap', 'Lowest price only'], ['reliable', 'Most reliable stock']].map(([k, t]) => `<option value="${k}" ${o.shop === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${altSel(o)}<label class="shopopt">Stops <select data-shopstops aria-label="How many shops to visit">${[['few', 'Fewer shops (a little dearer)'], ['any', 'Cheapest shop for each item']].map(([k, t]) => `<option value="${k}" ${o.stops === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  let h = `<div class="card"><div class="dbhead">${fIco(id, 1)}<div><h2>${esc(f[0])}</h2><div class="sub">Furniture crafting${lst ? ' · ' + esc(lst) : ''}${tier ? ' · ' + esc(tier.toLowerCase()) + ' blueprint' : ''}</div></div></div>`;
  h += `<p class="fcqty"><button type="button" data-fcq="${id}" data-d="-1" aria-label="One craft fewer">−</button> <input type="number" class="fcin" data-fcin="${id}" value="${n}" min="1" max="${FCMAX}" step="1" inputmode="numeric" aria-label="Number of crafts (1 to ${FCMAX})" aria-describedby="fcErr"> <button type="button" data-fcq="${id}" data-d="1" aria-label="One craft more">+</button> craft${n === 1 ? '' : 's'}${amt > 1 ? ` <small class="muted">= ${pieces} pieces (each craft makes ${amt})</small>` : ''}</p><p id="fcErr" class="fcerr" role="alert" aria-live="polite"></p>`;
  h += `<div class="facts"><span>Materials</span><span><b>${mixTxt(total, B.bRm)}</b>${B.find.length ? '*' : ''}${pieces > 1 ? ` <small class="muted">· ≈ ${fmt(total / pieces)} OC each</small>` : ''}</span>`
    + `<span>Time</span><span>${bpTime(mins * n)}${n > 1 ? ` <small class="muted">(${bpTime(mins)} each, game time)</small>` : ' <small class="muted">(game time)</small>'}</span>`
    + `<span>Skill</span><span>${sk ? `${esc(sk)} ${ms || 0}${low ? ` <b class="bad">(yours is ${lvlOf(sk)})</b>` : ''}` : 'none'}</span>`
    + `<span>Buying it instead</span><span>${sold.length ? `${priceBoth(f)} at ${sold.slice(0, 3).map(v => esc(v.n)).join(', ')}${sold.length > 3 ? ' …' : ''}${shopPrice > 0 && pieces > 0 ? ` · crafting ${total / pieces < shopPrice ? `<b class="good">saves ≈ ${fmt(shopPrice - total / pieces)} OC</b> each` : `costs <b class="bad">≈ ${fmt(total / pieces - shopPrice)} OC</b> more each`}` : ''}` : '<small class="muted">no shop sells it: craft it or find it</small>'}</span></div>`;
  if (B.find.length) h += `<p class="muted">* Not sold anywhere, so not in the cost: ${B.find.map(([i, q]) => `${il(i)} ${qty(i, q)}`).join(', ')}</p>`;
  h += `<h3>Materials for ${n} craft${n === 1 ? '' : 's'}</h3>${ul(rows)}`;
  h += `<h3>Where to get them</h3>${sel}${craftFirst}${B.cons ? `<p class="muted">Fewer stops: ${B.cons.to} shop${B.cons.to === 1 ? '' : 's'} instead of ${B.cons.from}${B.cons.extra > 0.5 ? `, about ${fmt(B.cons.extra)} OC more than the cheapest shop for each item` : ''}.</p>` : ''}${B.html || '<p class="muted">Nothing to buy.</p>'}`;
  h += `<h3>The blueprint</h3>${blueprintWhere()}<p><a class="dbl" href="#/db/furniture/${id}">Open the furniture page</a>${DB.furniture[id][4] && DB.furniture[id][4].length ? ` · <a class="dbl" href="#/db/stations/${id}">Open the workstation page</a>` : ''}</p>`;
  return h + '</div>';
}
// Furniture blueprints: a pickup that spawns around the world (a random one each time, each only once); holding it lets you craft the piece at a furniture crafting station.
const bpTime = m => m >= 60 ? +(m / 60).toFixed(1) + ' h' : +(+m).toFixed(1) + ' min';
function blueprintBlock(bps) {
  const rows = bps.map(b => { const [name, sk, ms, mins, amt, ing, tier, lst] = b, low = sk && ms > lvlOf(sk);
    return `<span>${esc(name)}${amt > 1 ? ` <small class="muted">makes ${amt}</small>` : ''}<br>${ing.map(x => x[0] === 'i' ? `${il(x[1])} <small class="muted">${qty(x[1], x[2])}</small>` : x[0] === 'f' ? (DB.furniture[x[1]] ? `${fl(x[1])} <small class="muted">× ${num(x[2])}</small>` : `${esc(String(x[1]))} <small class="muted">× ${num(x[2])}</small>`) : `any ${esc(x[1])} <small class="muted">× ${num(x[2])}</small>`).join(' · ')}</span><small>${sk ? esc(sk) + (ms ? ' ' + ms : '') + (low ? ' <b class="bad">(yours is ' + lvlOf(sk) + ')</b>' : '') + ' · ' : ''}${bpTime(mins)}${tier ? ' · ' + esc(tier.toLowerCase()) + ' blueprint' : ''}${lst ? ' (' + esc(lst.toLowerCase()) + ')' : ''}</small>`; });
  return `<h3>Crafted from a blueprint · ${bps.length}</h3>${blueprintWhere()}${ul(rows)}`;
}
const blueprintWhere = () => { const sp = (DB.bp && DB.bp.sp) || [], tot = sp.reduce((a, x) => a + x[1], 0);
  return `<p class="muted">You craft it at a furniture crafting station once you hold its blueprint. Blueprints are pickups that turn up at ${tot} spawn points in ${sp.length} places${sp.length ? ' (most in ' + sp.slice(0, 3).map(x => esc(sceneName(x[0]))).join(', ') + ')' : ''}. Which one you find is random and each can be found once; the Start group comes first.</p>`; };
function furnCard(id) {
  const f = DB.furniture[id]; if (!f) return missing();
  const types = f[4] || [], sk = skillsFor(types);
  const sv = DB.vendors.filter(v => furnSells(v, +id)), bv = DB.vendors.filter(v => furnBuys(v, +id));
  let h = `<div class="card"><div class="dbhead">${fIco(id, 1)}<div><h2>${esc(f[0])}</h2><div class="sub">${esc(f[1])} · ${price(f)}</div></div></div>`;
  h += `<p><b>Price:</b> ${priceBoth(f)} <small class="muted">(1 RM = 10 OC)</small></p>`;
  if (types.length) {
    const rs = DB.recipes.filter(r => types.includes(r[2])).sort((a, b) => a[1].localeCompare(b[1]));
    h += `<p>Workstation: ${types.map(esc).join(', ')}${sk.length ? ' · trains ' + sk.map(esc).join(', ') : ''}${f[5] && f[5].length ? ` · <b>efficiency ${effPct(stnQ(f))}</b> <small class="muted">(working speed, output quality and fuel economy)</small>` : ''}</p>${rs.length ? `<h3>Recipes · ${rs.length}</h3>${ul(rs.map(r => rl(r[0])))}` : ''}`;
  }
  if (f[10]) h += stationStats(f[10]);
  if (f[6]) h += `<p>${esc(f[6])}</p>`;
  if (f[0] === 'Charger') h += `<p>Also recharges battery devices: ${[...CHARGEABLE].filter(i => DB.items[i]).map(i => link('items', i, DB.items[i][0])).join(', ')}.</p>`;
  if (f[7] && f[7].length) h += `<h3>Dismantling it gives</h3>${ul(f[7].map(x => `<span>${il(x[0])} <small class="muted">x ${x[1]}</small></span>`))}`;
  if (f[9] && f[9].length) h += `<p>Shown in game as: ${f[9].map(x => '"' + esc(x) + '"').join(', ')}</p>`;
  if (f[8] && f[8].length) h += `<p>Modifiers: ${f[8].map(esc).join(', ')} <small class="muted">(what its crafting station offers; recipes that say the station must be one of these need it)</small></p>`;
  if (f[5] && f[5].length) h += powerBlock(f[5]);
  const bps = (DB.bp && DB.bp.f[id]) || [];
  if (bps.length) h += `<p><a class="fcgo" href="#/db/fcraft/${id}">Plan crafting: cost, shops and time</a></p>`;
  h += `<h3>Sold by · ${sv.length}</h3>${sv.length ? ul(sv.map(v => vl(v) + ' ' + (f[3] > 0 && !(f[2] > 0) ? '<span class="cur rm" title="This piece is priced in Real Money">pay in RM</span>' : f[2] > 0 && f[3] > 0 ? '<span class="cur rm" title="This piece costs both OC and RM">pay OC + RM</span>' : '<span class="cur oc" title="This piece is priced in OC">pay in OC</span>') + ` <small class="muted">· ${priceBoth(f)}</small>`)) : bps.length ? '<p class="muted">No shop sells this piece.</p>' : '<p class="muted">No shop sells this piece and no blueprint makes it in the game data. You get it some other way (a reward, a quest or already in a place); the data does not say how.</p>'}`;
  if (bps.length) h += blueprintBlock(bps);
  h += `<h3>Bought by · ${bv.length}</h3>${ul(bv.map(v => vl(v) + ' ' + curTag(v, false)))}`;
  return h + '</div>';
}

// What a crafting station can hold and process (data/db.js furniture[10], read from the game's files by tools/scan_stations.py)
const stationStats = o => {
  const r = [];
  if (o.l) r.push(['Liquid per batch', `up to ${num(o.l)} L`]);
  if (o.io) r.push(['Item slots', `${o.io} <small class="muted">(ingredients and products share them)</small>`]);
  if (o.sp) r.push(['Growing spots', String(o.sp)]);
  let h = r.length ? `<h3>Capacity</h3><div class="facts">${r.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>${o.l ? '<p class="muted">A batch can hold at most this much liquid, counting the bigger of what goes in and what comes out. Divide it by the liters one craft uses to get how many crafts fit in one go.</p>' : ''}` : '';
  if (o.d) {
    const [per, diff, mn, mx, wl, bl, powder] = o.d, pid = DB.items[powder] ? powder : null;
    h += `<h3>Washing</h3><p>Washes the owner off stolen items so they stop counting as stolen. The game makes one recipe for each stolen item you put in, so there is no fixed recipe list. <a class="dbl" href="#/db/crime">Open the Crime page</a> for what to wash.</p><div class="facts">
      <span>Takes</span><span>${wl.length ? esc(wl.join(', ')) : 'any stolen item'}${bl.length ? ` except ${bl.map(esc).join(', ')}` : ''}</span>
      <span>Needs</span><span>1 ${pid ? il(pid) : 'Dishwasher powder'} for each wash</span>
      <span>Skill</span><span>Cleaning</span>
      <span>Time</span><span>${num(per)} s for each OC the item is worth, from ${hrs(mn)} to ${hrs(mx)}</span>
      <span>Fail chance</span><span>${+(diff * 100).toFixed(3)}% for each OC the item is worth, at most 99% <small class="muted">(before your Cleaning skill)</small></span>
      <span>Stack</span><span>The whole stack of one item is washed at once</span></div>
      <p class="muted">A failed wash gives the items back and they stay stolen.</p>`;
  }
  return h;
};
// ---------- tenement upgrades (data/tenup.js, from the viewer's tenement.json) ----------
const TU = window.OBS_TUP || window.OBS_TENUP || { cats: [], up: [], con: [], max: [] };
const bhrs = h => !h ? '–' : h % 24 === 0 && h >= 48 ? (h / 24) + ' days' : h + ' h';
const reqName = r => r.replace(/-(\d)-/, ' · ').replace(/-/g, ' ');
const upBy = ci => TU.up.filter(u => u[0] === ci).sort((a, b) => a[1] - b[1]);
const coinBox = (v, c) => `<span class="coin"><i>${c}</i>${num(v)}</span>`;
function upgradesHome() {
  const mats = new Set(); let oc = 0, rm = 0, free = 0;
  TU.up.forEach(u => { oc += u[4]; rm += u[5]; u[6].forEach(x => mats.add(x[0])); if (!u[8].length && u[1] > 0) free++; });
  const sum = [['Categories', TU.cats.length], ['Upgrades', TU.up.filter(u => u[1] > 0).length + (free ? ` <small class="muted">(${free} that no contractor builds)</small>` : '')], ['Contractors', TU.con.length], ['Distinct materials', mats.size], ['Everything buildable', coinBox(oc, 'OC') + ' ' + coinBox(rm, 'RM')]];
  let groups = [...new Set(TU.cats.map(c => c[0]))], body = '';
  groups.forEach(g => {
    body += `<tr class="grp"><th colspan="${TU.con.length + 1}">${esc(g)}</th></tr>`;
    TU.cats.forEach((c, i) => { if (c[0] !== g) return;
      body += `<tr data-go="${i}"><td>${link('upgrades', i, c[1])}</td>${TU.con.map((_, k) => { const m = TU.max[k][i]; return m ? `<td>${esc(c[3][m])} <small class="muted">${m}</small></td>` : '<td class="muted">–</td>'; }).join('')}</tr>`; });
  });
  return `<div class="card wide"><h2>Tenement upgrades</h2><p class="muted">${esc(INTRO.upgrades)} Pick a category from the list.</p>
    <h3>Summary</h3><dl class="kv">${sum.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    <h3>Contractors</h3><p class="muted">Highest tier each contractor builds, per category. A dash means that contractor cannot build any tier of it.</p>
    <div class="tblwrap"><table class="tbl up"><thead><tr><th>Category</th>${TU.con.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div></div>`;
}
function upgradeCard(key) {
  const ci = +key, c = TU.cats[ci]; if (!c) return missing();
  const tiers = upBy(ci).filter(u => u[1] > 0);
  const tot = tiers.reduce((a, u) => [a[0] + u[4], a[1] + u[5]], [0, 0]);
  const mat = {}; tiers.forEach(u => u[6].forEach(x => { mat[x[0]] = (mat[x[0]] || 0) + x[1]; }));
  return `<div class="card"><div class="dbhead"><div><h2>${esc(c[1])}</h2><div class="sub">${esc(c[0])} · ${tiers.length} tiers${c[2] ? ' · raises rent' : ''}</div></div></div>
    <p>All tiers together: ${coinBox(tot[0], 'OC')} ${coinBox(tot[1], 'RM')}</p>
    ${tiers.map(u => `<div class="tier"><div class="tierhead"><b>${esc(u[2])}</b> <small class="muted">tier ${u[1]}</small><span class="grow"></span>${u[4] ? coinBox(u[4], 'OC') : ''} ${u[5] ? coinBox(u[5], 'RM') : ''}</div>
      <div class="tiermeta">Build time ${bhrs(u[3])}${u[7].length ? ' · needs ' + u[7].map(r => esc(reqName(r))).join(', ') : ''}</div>
      ${u[6].length ? `<div class="flow">${u[6].map(x => chipOf(x)).join('')}</div>` : ''}
      <div class="tiermeta">${u[8].length ? 'Built by ' + u[8].map(k => esc(TU.con[k])).join(', ') : '<span class="failtag">No contractor builds this</span>'}</div></div>`).join('')}
    <h3>Materials for every tier</h3><div class="flow">${Object.entries(mat).sort((a, b) => iname(a[0]).localeCompare(iname(b[0]))).map(x => chipOf(x)).join('')}</div></div>`;
}
// ---------- vendors summary ----------
function vendorsHome() {
  const V0 = DB.vendors, sc = new Set(V0.map(v => v.sc)), sold = new Set();
  V0.forEach(v => { (v.i || []).forEach(i => sold.add(i)); if (v.t && DB.loot[v.t]) { DB.loot[v.t][1].concat(DB.loot[v.t][2]).forEach(i => sold.add(i)); } });
  const n = f => V0.filter(f).length, tables = Object.keys(DB.loot).length;
  const sum = [['Vendors', V0.length], ['Sell from a stock list', n(v => v.t)], ['Sell a fixed list', n(v => v.i)], ['Buy from you', n(v => v.b)], ['Buy stolen goods', n(v => v.bs)], ['Sell furniture', n(v => v.fs)], ['Places with a vendor', sc.size], ['Stock lists and loot tables', tables], ['Distinct items on sale', sold.size]];
  return `<div class="card"><h2>Vendors</h2><p class="muted">${esc(INTRO.vendors)} A vendor either rolls its wares from a stock list on every restock or sells a fixed list. Pick one on the left.</p>
    <h3>Summary</h3><dl class="kv">${sum.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`;
}
function tenementHome() {
  const recs = X.tenRecipes.slice().sort((a, b) => X.R[a][1].localeCompare(X.R[b][1]));
  return `<div class="card"><div class="dbhead">${imgIco(placeIcon('Tenement'), 1)}<div><h2>Your tenement</h2><div class="sub">${X.tenIds.length} materials · ${recs.length} recipes</div></div></div>
    <p>Pick a material on the left to see where to find it, who sells it and how to make it.</p>${mapBtn('interior-player-tenement', '', 'Open your tenement on the map')}
    <h3>Recipes that make materials or furniture</h3>${ul(recs.map(rl))}</div>`;
}
const foundCount = id => [...new Set([...(X.inTables[id] || [])].map(k => k.split('\u0000')[0]))].reduce((a, n) => a + (X.tableCount[n] || 0), 0);
const COLS = [
  ['name', 'Name', id => DB.items[id][0]], ['val', 'Value', id => DB.items[id][1] || null], ['nut', 'Nutrition', id => stat(id, 'nut') || null],
  ['thi', 'Thirst', id => stat(id, 'thi') || null], ['dep', 'Depression', id => stat(id, 'dep') || null], ['hp', 'Health', id => stat(id, 'hp') || null],
  ['cost', 'Cost to make', id => X.craftCost[id] ?? null], ['made', 'Made by', id => (X.makes[id] || { size: 0 }).size || null],
  ['used', 'Used in', id => (X.uses[id] || { size: 0 }).size || null], ['found', 'Found in', id => foundCount(id) || null],
  ['qlo', 'Min quality', id => { const q = qRange(id); return q ? q.lo : null; }], ['qhi', 'Max quality', id => { const q = qRange(id); return q ? q.hi : null; }],
];
const STATCOL = new Set(['nut', 'thi', 'dep', 'hp']);
function tableCard() {
  let ids = rows().map(r => r[0]);
  const c = COLS.find(c => c[0] === V.col);
  if (c) ids.sort((x, y) => { const a = c[2](x), b = c[2](y); if (a == null && b == null) return 0; if (a == null) return 1; if (b == null) return -1; return (typeof a === 'string' ? a.localeCompare(b) : a - b) * V.dir; });
  const head = COLS.map(([k, t]) => `<th scope="col"><button type="button" class="sortb${V.col === k ? ' on' : ''}" data-col="${k}">${t}${V.col === k ? (V.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
  const pg = pager('tbl', ids.length, JSON.stringify([V.q, V.f, V.e, V.e2, V.min, V.w, V.sk, V.lv, V.col, V.dir]));
  const body = ids.slice(pg.a, pg.b).map(id => `<tr data-go="${id}"><td>${iIco(id)}${link('items', id, iname(id))}</td>${COLS.slice(1).map(([k, , g]) => {
    const v = g(id); if (v == null) return '<td class="muted">–</td>';
    if (STATCOL.has(k)) { const good = goodStat(k, v); return `<td class="${good == null ? '' : good ? 'good' : 'bad'}">${sgn(v)}</td>`; }
    return `<td>${k === 'qlo' || k === 'qhi' ? +v.toFixed(2) : fmt(v)}</td>`; }).join('')}</tr>`).join('');
  return `<div class="card wide"><div class="dbhead"><div><h2>Items</h2><div class="sub">${ids.length} match · click a column to sort, a row to open it</div></div></div>
    ${pg.bar}<div class="tblwrap"><table class="tbl"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
    ${pg.bar}
    <p class="muted">Base values. Nutrition, thirst, depression and health are what the item does when used.</p></div>`;
}
function whereIs(id) {
  const it = DB.items[id], parts = []; let btn = '';
  if (it && it[6].length) return { parts: ['any of ' + it[6].length + ' items'], btn };
  const tabs = [...new Set([...(X.inTables[id] || [])].map(k => k.split('\u0000')[0]).filter(n => X.tableCount[n]))].sort((a, b) => X.tableCount[b] - X.tableCount[a]);
  if (tabs.length) { parts.push('in ' + tabs.reduce((a, n) => a + X.tableCount[n], 0) + ' containers'); btn = mapBtn(X.tableScenes[tabs[0]][0][0], iname(id), 'Find on the map'); }
  const sv = DB.vendors.filter(v => sells(v, +id));
  if (sv.length) { parts.push('sold by ' + sv.slice(0, 3).map(v => `<span class="lk">${link('vendors', v.key, v.n)}</span> <small>(${esc(sceneName(v.sc))})</small>`).join(', ') + (sv.length > 3 ? ' and ' + (sv.length - 3) + ' more' : ''));
    btn += mapBtn(sv[0].sc, iname(id), 'Find the shop', sv[0].n); }
  if (X.makes[id]) parts.push('craftable');
  if (!parts.length) parts.push('no recipe makes it, and nothing drops or sells it in this version of the game');
  return { parts, btn };
}
let modCode = '';
// Crafting view: what it takes to make the list. The skills (and the level each recipe asks for), the workstations, and the time, for the recipes on the list and the parts crafted for them.
function craftNeeds(rids, L, E, up) {
  const all = rids.map(rid => [rid, up(L[rid])]).concat(E.order.map(rid => [rid, up(E.steps[rid])])), sk = {}, st = {};
  for (const [rid, n] of all) {
    const r = X.R[rid]; if (!r || !n || !isFinite(n)) continue;   // a free source (a water tap) has no craft count
    const s = sk[r[3]] || (sk[r[3]] = { min: 0, n: 0, secs: 0 }); s.min = Math.max(s.min, r[4] || 0); s.n += n; s.secs += n * r[6];
    const sel = stationFor(r), key = sel ? sel.id : 'type:' + r[2], e = st[key] || (st[key] = { sel, type: r[2], n: 0, secs: 0, recipes: new Set() });
    e.n += n; e.secs += n * r[6]; e.recipes.add(r[1]);
  }
  const skRows = Object.entries(sk).sort((a, b) => b[1].min - a[1].min || a[0].localeCompare(b[0])).map(([name, s]) => {
    const mine = skillLv[name], low = typeof mine === 'number' && mine < s.min;
    return `<span>${esc(name)} <small class="muted">× ${num(s.n)} · ${hrs(s.secs)}</small></span><small>${s.min ? 'level ' + s.min + ' needed' : 'any level'}${typeof mine === 'number' ? ` · <b class="${low ? 'bad' : 'good'}">yours ${mine}${low ? ', too low' : ''}</b>` : ''}</small>`;
  });
  const stRows = Object.values(st).sort((a, b) => b.secs - a.secs).map(e => {
    const names = [...e.recipes].slice(0, 3).map(esc).join(', ') + (e.recipes.size > 3 ? ` and ${e.recipes.size - 3} more` : '');
    return `<span>${e.sel ? fl(+e.sel.id) : esc(e.type)} <small class="muted">${esc(names)}</small></span><small>${num(e.n)} craft${e.n > 1 ? 's' : ''} · ${hrs(e.secs)}</small>`;
  });
  return `<h3>To craft this you need</h3><p class="muted">Skills the recipes ask for. The level is what the recipe needs; set yours on the Your skills page to see which are too low.</p>${ul(skRows)}<p class="muted">Workstations (the one picked for each recipe):</p>${ul(stRows)}`;
}
function listCard() {
  const L = shopGet(), o = shopOpt(), up = n => Math.ceil(n - 1e-9);
  const rids = Object.keys(L).filter(id => X.R[id]).sort((a, b) => X.R[a][1].localeCompare(X.R[b][1]));
  if (!rids.length) return `<div class="card"><h2>Shopping list</h2>${listBar()}<p class="muted">Nothing here yet. Open a recipe, or the “How to craft” box on an item, and press “+ Shopping list”. The list adds up every ingredient, including what it takes to craft the ingredients, and tells you where to find it. It is saved in this browser only.</p></div>`;
  const need = {}, make = {}; let cost = 0, worth = 0;
  for (const rid of rids) { const n = L[rid], r = X.R[rid]; r[7].forEach(x => { need[x[0]] = (need[x[0]] || 0) + x[1] * n / X.div(r, x[0]); }); r[8].forEach(x => { make[x[0]] = (make[x[0]] || 0) + x[1] * n; }); cost += X.RC[rid].cost * n; worth += X.RC[rid].worth * n; }
  for (const id of Object.keys(need)) { if (make[id]) need[id] = Math.max(0, need[id] - make[id]); if (!need[id]) delete need[id]; }   // a recipe on the list may already make what another needs
  // What the recipes really sell for, and the certificates the shops that want them will ask for (forged first; failed forgeries eat the parts too)
  const anySell = rids.some(rid => realProfit(rid).sellable), forge = {};
  const exp = rids.reduce((a, rid) => { const p = realProfit(rid), ok = 1 - p.fail; a.oc += p.rev * L[rid]; a.rm += p.revRM * L[rid];
    p.outs.forEach(x => { if (x.v) a.buyers[x.id] = x.v; if (x.cert) forge[x.cert.rid] = (forge[x.cert.rid] || 0) + x.n * L[rid] * ok; }); return a; }, { oc: 0, rm: 0, buyers: {} });
  for (const [frid, n] of Object.entries(forge)) { const r = X.R[frid], b = n / (1 - Math.min(failNow(r), 0.9)); r[7].forEach(x => { need[x[0]] = (need[x[0]] || 0) + x[1] * b / X.div(r, x[0]); }); }
  const carry = invData && lsGet('obs-useinv', false), carried = [];
  if (carry) for (const id of Object.keys(need)) { const h = Math.min(invHave(id, invData.items), Math.ceil(need[id] - 1e-9)); if (h > 0) { carried.push([+id, h]); need[id] = Math.max(0, need[id] - h); if (need[id] < 1e-9) delete need[id]; } }   // what you already carry (loaded or live)
  const E = expandNeeds(need, o), byName = a => a.sort((x, y) => iname(x[0]).localeCompare(iname(y[0])));
  for (const frid of Object.keys(forge)) { const r = X.R[frid], f = Math.min(failNow(r), 0.9); E.order.push(+frid); E.steps[frid] = forge[frid] / (1 - f); E.outs[frid] = r[8][0][0]; E.fails[frid] = f; }   // the forgeries come after the plain certificates they eat
  const rawCost = Object.entries(E.raw).reduce((a, [id, n]) => a + (o.pref[id] === 'find' ? 0 : buyCost(id, false, o.shop).p * up(n)), 0);   // real shop prices (base value when nothing sells it)

  const crafted = E.order.length, craftSecs = rids.reduce((a, rid) => a + L[rid] * X.R[rid][6], 0) + E.order.reduce((a, rid) => a + (isFinite(E.steps[rid]) ? up(E.steps[rid]) * X.R[rid][6] : 0), 0);
  modCode = 'OBSLIST:' + JSON.stringify({ v: 1, recipes: rids.map(r => [X.R[r][1], L[r]]), steps: E.order.map(r => [X.R[r][1], up(E.steps[r]), E.outs[r]]), raw: Object.entries(E.raw).map(([id, n]) => [+id, up(n)]) });
  const carryCtl = invData ? `<p class="shopopt"><label><input type="checkbox" data-useinv ${carry ? 'checked' : ''}> Subtract what I carry</label> <small class="muted">${invData.live ? 'Live from the game.' : 'From the inventory you loaded ' + esc(invData.at) + '.'}${carried.length ? ' Already have: ' + carried.map(([id, n]) => esc(iname(id)) + ' × ' + num(n)).join(', ') + '.' : ''}</small></p>` : '';
  return `<div class="card"><h2>Shopping list</h2><div class="sub">${o.view === 'craft' ? `${rids.length} recipe${rids.length > 1 ? 's' : ''} · ${crafted + rids.length} craft step${crafted + rids.length > 1 ? 's' : ''} · about ${hrs(craftSecs)} of crafting · ingredients ≈ ${fmt(rawCost)} OC at shop prices` : `${rids.length} recipe${rids.length > 1 ? 's' : ''} · ${o.mode !== 'off' || crafted ? 'buying everything' : 'ingredients'} ≈ ${fmt(rawCost)} OC · ${anySell ? `you get ≈ ${fmt(exp.oc)} OC · <b class="${exp.oc - rawCost >= 0 ? 'good' : 'bad'}">${exp.oc - rawCost >= 0 ? '+' : '−'}${fmt(Math.abs(exp.oc - rawCost))} OC</b>` : `worth ≈ ${fmt(worth)} OC`}`}</div>
    ${listBar()}${carryCtl}<label class="shopopt">Plan for <select data-shopview aria-label="What the list is for"><option value="trade" ${o.view === 'trade' ? 'selected' : ''}>Trading: profit, shops to sell to</option><option value="craft" ${o.view === 'craft' ? 'selected' : ''}>Crafting only: what to get, skills, stations, time</option></select></label> <label class="shopopt">Ingredients <select data-shopmode aria-label="How far to break ingredients down"><option value="cheapest" ${o.mode === 'cheapest' ? 'selected' : ''}>Cheapest way: buy or craft each part</option><option value="all" ${o.mode === 'all' ? 'selected' : ''}>Break down everything craftable</option><option value="missing" ${o.mode === 'missing' ? 'selected' : ''}>Only what can't be found or bought</option><option value="off" ${o.mode === 'off' ? 'selected' : ''}>Don't break down</option></select></label>
    <h3>Recipes</h3>${rids.map(rid => `<div class="shoprow"><span class="rn">${rl(rid)}</span>${qtyCtl(rid, L[rid])}</div>${shopStation(rid)}`).join('')}
    ${crafted ? `<h3>Craft these first · ${crafted}</h3>${ul(E.order.map(rid => { const out = E.outs[rid], per = X.R[rid][8].find(x => x[0] === out)[1], b = up(E.steps[rid]);
      const f = (E.fails && E.fails[rid]) || 0, wy = way(out), bp = wy.buy;
      const liq = unit(out) !== '', got = per * b * (1 - f), gotTxt = !isFinite(got) ? 'no limit' : liq ? num(+got.toFixed(2)) + unit(out) : num(Math.floor(got + 1e-9));
      return `<span>${rl(rid)} <small class="muted">${isFinite(b) ? '× ' + b + ' → ' : 'free source → '}${gotTxt} ${esc(iname(out))}${f > 0.004 ? ` (${Math.round(f * 100)}% of crafts fail, counted)` : ''}</small>${o.mode === 'cheapest' && wy.craft && !X.R[rid][7].some(x => x[0] === out) ? `<br><small class="muted">≈ ${fmt(wy.craft.cost)} OC each this way${bp != null ? `, buying it costs ≈ ${fmt(bp)} OC` : ''}</small>` : ''}</span>${recPick(out, rid)}<button type="button" class="shopbtn mini" data-pref="${out}:buy" title="Find or buy it instead of crafting it">Find or buy instead</button>`; }))}` : ''}
    <h3>${o.mode !== 'off' || crafted ? 'Get these' : 'You will need'}</h3>${ul(byName(Object.entries(E.raw)).map(([id, n]) => { const w = whereIs(id), back = bestRecipe(+id) != null && !(DB.items[id] && DB.items[id][6].length);
      return `<span class="${isDone(id) ? 'done' : ''}"><input type="checkbox" data-done="${id}" ${isDone(id) ? 'checked' : ''} aria-label="Got it"> ${il(id)} <small class="muted">${qty(id, up(n))}</small><br><small class="muted">${w.parts.join(' · ')}${back && o.mode === 'cheapest' && way(+id).craft && way(+id).how !== 'craft' ? ` · crafting it would cost ≈ ${fmt(way(+id).craft.cost)} OC each` : ''}</small></span>${w.btn}${back ? `<button type="button" class="shopbtn mini" data-pref="${id}:craft">Craft it instead</button>` : ''}${o.pref[id] === 'find' ? `<button type="button" class="shopbtn mini" data-pref="${id}:buy" title="Count it as bought again">Buy it instead</button>` : `<button type="button" class="shopbtn mini" data-pref="${id}:find" title="You will find it, not buy it: it stays out of the cost and the shopping route">Find it instead</button>`}`; }))}
    <h3>You will make</h3>${ul(byName(Object.entries(make)).map(([id, n]) => `<span>${il(id)}</span><small>${qty(id, n)}</small>`))}
    ${o.view === 'craft' ? craftNeeds(rids, L, E, up) : tradeRun(E.raw, make, o, craftSecs, anySell ? exp : null)}
    <button type="button" class="dbmore" data-copylink>Copy share link</button> <button type="button" class="dbmore" data-print>Print</button> <button type="button" class="dbmore" data-copymod>Copy list for the mod</button> <button type="button" class="dbmore" data-shop="clear">Clear the list</button>
    <p class="muted">In the game, open the Loot Map panel and press “Paste list from the website”: the mod shows what you still need and where to find it.</p></div>`;
}
function notesCard() {
  return `<div class="card"><h2>Data notes</h2><div class="sub">${DB.notes.length} findings</div>${ul(DB.notes.map(esc))}
    <p class="muted">Regenerated by <code>tools/build_db.py</code> after each game patch.</p></div>`;
}
// ---------- Stations of a recipe: what each one gives you (real success chance, profit, profit per hour) ----------
const atStation = (rid, id) => { const r = X.R[rid]; eqTmp = { rid: r[0], id }; try { return { f: failNow(r), p: realProfit(rid) }; } finally { eqTmp = null; } };
const succTxt = f => +(100 * (1 - f)).toFixed(1) + '% success';
const sellersOfFurn = id => DB.vendors.filter(v => v.fs && v.fs.includes(+id)).map(v => v.n);
function stationRows(rid) {
  const r = X.R[rid], l = stationsOf(r); if (!l.length) return '';
  const cur = stationFor(r).id, req = r[10] || [], ex = r[14] || [];
  const rows = l.map(x => { const a = atStation(rid, x.id), sh = sellersOfFurn(x.id), f = DB.furniture[x.id];
    const gain = a.p.sellable ? ` \u00b7 <b class="${a.p.profit >= 0 ? 'good' : 'bad'}">${profitTxt(a.p.profit)}</b>${a.p.hour != null ? ` \u00b7 ${profitTxt(a.p.hour)}/h` : ''}` : '';
    return `<label class="stn"><input type="radio" name="st${rid}" data-station="${rid}" value="${x.id}" ${x.id === cur ? 'checked' : ''}> ${fl(+x.id)} <small class="muted">${esc(stInfo(x))}</small><br><small>${succTxt(a.f)}${gain}</small><br><small class="muted">${f && (f[2] || f[3]) ? price(f) + ' \u00b7 ' : ''}${sh.length ? 'sold by ' + esc(sh.slice(0, 2).join(', ')) : 'not sold in shops'}</small></label>`; });
  return `<p class="muted">Station type ${esc(r[2])}${req.length ? '; needs the modifier ' + req.map(esc).join(', ') : ''}${ex.length ? '; not ' + ex.map(esc).join(', ') : ''}. ${l[0].loose ? 'No station in the data has these modifiers, so every station of the type is listed. ' : ''}Pick the one you use: the success chance and profit follow it.</p>${rows.join('')}`;
}
function shopStation(rid) {
  const r = X.R[rid], l = stationsOf(r); if (!l.length) return '';
  const a = atStation(rid, stationFor(r).id);
  return `<div class="shopst muted">${stationSelect(r)} \u00b7 ${succTxt(a.f)}${a.p.sellable && shopOpt().view !== 'craft' ? ` \u00b7 ${profitTxt(a.p.profit)}${a.p.hour != null ? ` \u00b7 ${profitTxt(a.p.hour)}/h` : ''}` : ''}</div>`;
}
// ---------- What to craft: the best recipes for the skills you have ----------
let bestSk = '', bestEst = false;
const tmTxt = sec => sec >= 3600 ? +(sec / 3600).toFixed(1) + ' h' : sec >= 60 ? Math.round(sec / 60) + ' min' : Math.round(sec) + ' s';
function bestCard() {
  const names = [...new Set(DB.recipes.map(r => r[3]).filter(x => x && x !== 'None'))].sort();
  const pool = DB.recipes.filter(r => r[8].length && (r[5] || 0) < 1 && (!bestSk || r[3] === bestSk));
  const mine = [];
  for (const r of pool) { if ((r[4] || 0) > (r[3] && r[3] !== 'None' ? lvlOf(r[3]) : 99)) continue; const p = realProfit(r[0]); if (p.sellable && p.profit > 0 && (bestEst || !p.estimated)) mine.push({ r, p }); }
  const byProfit = [...mine].sort((a, b) => b.p.profit - a.p.profit).slice(0, 10);
  const byHour = mine.filter(x => x.p.hour != null && x.r[6] >= 60).sort((a, b) => b.p.hour - a.p.hour).slice(0, 10);
  const bestNow = {}; for (const x of mine) if (x.p.hour != null && x.r[6] >= 60) { const k = x.r[3] || 'None'; if (!(k in bestNow) || x.p.hour > bestNow[k]) bestNow[k] = x.p.hour; }
  // locked recipes (up to 3 levels above yours), priced at the level that unlocks them
  const saved = { ...skillLv }, locked = [];
  clearRP();
  for (const r of pool) { const sk = r[3]; if (!sk || sk === 'None') continue; const need = r[4] || 0, have = lvlOf(sk); if (need <= have || need > have + 3) continue;
    skillLv[sk] = need; const p = realProfit(r[0]); skillLv[sk] = saved[sk]; if (saved[sk] === undefined) delete skillLv[sk];
    if (p.sellable && p.hour != null && p.hour > 0 && r[6] >= 60 && (bestEst || !p.estimated)) locked.push({ r, p, have, gain: p.hour - (bestNow[sk] ?? 0) }); }
  skillLv = saved; clearRP();
  const unlock = locked.filter(x => x.gain > 0).sort((a, b) => b.p.hour - a.p.hour).slice(0, 8);
  const row = (x, hr) => { const r = x.r, p = x.p, fl = Math.round(failNow(r) * 100); return `<span>${rIco(r[0])}${link('recipes', r[0], r[1])}${p.estimated ? ' <small class="muted" title="An ingredient is not sold in any shop; its base value is used">~</small>' : ''}<br><small class="muted">${esc((stationFor(r) || { n: r[2] }).n)}${r[3] && r[3] !== 'None' ? ' · ' + esc(r[3]) + (r[4] ? ' lv ' + r[4] : '') : ''} · ${tmTxt(r[6])} · ${100 - fl}% success</small></span><span><b class="good">${hr ? profitTxt(p.hour) + '/h' : profitTxt(p.profit)}</b><br><small class="muted">${hr ? profitTxt(p.profit) + ' per craft' : (p.hour != null ? profitTxt(p.hour) + '/h' : '')}</small></span>`; };
  const list = (arr, hr) => arr.length ? `<div class="facts">${arr.map(x => row(x, hr)).join('')}</div>` : '<p class="muted">Nothing profitable at your levels' + (bestSk ? ' for this skill' : '') + '. Raise a skill on the Your skills page, or load a save there.</p>';
  const lockRows = unlock.length ? `<div class="facts">${unlock.map(x => `<span>${rIco(x.r[0])}${link('recipes', x.r[0], x.r[1])}<br><small class="muted">needs ${esc(x.r[3])} ${x.r[4]} (you have ${x.have}) · ${tmTxt(x.r[6])} · ${esc(x.r[2])}</small></span><span><b class="good">${profitTxt(x.p.hour)}/h</b><br><small class="muted">${bestNow[x.r[3]] != null ? '+' + fmt(x.gain) + ' OC/h over your best ' + esc(x.r[3]) + ' recipe' : 'you have no profitable ' + esc(x.r[3]) + ' recipe yet'}</small></span>`).join('')}</div>` : '<p class="muted">Nothing within three levels beats what you can already make.</p>';
  return `<div class="card"><h2>What to craft</h2><div class="sub">Using your skill levels (a skill left alone counts as level 5) and real shop prices</div>${modsNote()}
    <p><select id="bestSk" aria-label="Only this skill"><option value="">All skills</option>${names.map(n => `<option ${bestSk === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select> <label><input type="checkbox" id="bestEst" ${bestEst ? 'checked' : ''}> Include recipes with an ingredient no shop sells</label> <a href="#/db/skills">Set your levels</a></p>
    <h3>Best profit per hour</h3>${list(byHour, true)}
    <h3>Best profit per craft</h3>${list(byProfit, false)}
    <h3>Worth levelling for</h3><p class="muted">Recipes up to three levels above yours that would pay more per hour than your best now, priced at the level that unlocks them.</p>${lockRows}
    <p class="muted">Profit is after the fail chance and what shops pay for the quality your skill gives. ~ means an ingredient is not sold in any shop (its base value is used). Recipes under a minute are left out of the per-hour lists. Shops pay a fixed price, so selling many of one item at once is not modelled; check the recipe for the shops that buy it.</p></div>`;
}
// Recently viewed items and recipes (kept in this browser only).
function recentList() { try { return JSON.parse(localStorage.getItem('obs-recent') || '[]').filter(x => x && x.s && x.k != null); } catch (_) { return []; } }
function recentAdd(sec, key) {
  if (sec !== 'items' && sec !== 'recipes') return;
  const e = sec === 'items' ? DB.items[key] : X.R[key]; if (!e) return;
  const l = recentList().filter(x => !(x.s === sec && String(x.k) === String(key))); l.unshift({ s: sec, k: key, n: sec === 'items' ? e[0] : e[1] });
  try { localStorage.setItem('obs-recent', JSON.stringify(l.slice(0, 12))); } catch (_) {}
}
function recentRows() { const l = recentList(); return l.length ? `<div class="recent"><b>Recently viewed</b> ${l.map(x => link(x.s, x.k, x.n)).join(' \u00b7 ')}</div>` : ''; }
const missing = () => `<div class="card"><h2>Not found</h2><p class="muted">This entry isn't in the current data.</p></div>`;
function renderDetailBase() {
  const el = $('#dbDetail'), k = V.key, bare = BARE.has(V.sec), tbl = tableOn();
  const back = `<a class="dbback${tbl && V.sec === 'items' ? ' show' : ''}" href="#/db/${bare ? 'items' : V.sec}">${tbl && V.sec === 'items' ? '← Back to the table' : '← Back to the list'}</a>`;
  const home = { upgrades: 'categories', items: 'items', recipes: 'recipes', vendors: 'vendors', tenants: 'tenants', furniture: 'pieces of furniture', stations: 'workstations', fcraft: 'furniture blueprints' };
  if (V.sec === 'notes') el.innerHTML = notesCard();
  else if (V.sec === 'list') el.innerHTML = listCard();
  else if (V.sec === 'skills') el.innerHTML = skillsCard();
  else if (V.sec === 'best') el.innerHTML = bestCard();
  else if (EXTRA[V.sec]) el.innerHTML = EXTRA[V.sec]();
  else if (k == null && tbl) el.innerHTML = tableCard();
  else if (k == null) el.innerHTML = V.sec === 'tenement' ? tenementHome() : V.sec === 'upgrades' ? upgradesHome() : V.sec === 'vendors' ? vendorsHome() : `<div class="card"><h2>${esc(SECTIONS.find(s => s[0] === V.sec)[1])}</h2><p class="muted">${rows().length} ${home[V.sec]}. Pick one on the left.</p></div>`;
  else el.innerHTML = { upgrades: upgradeCard, items: itemCard, tenement: itemCard, recipes: recipeCard, vendors: vendorCard, tenants: tenantCard, furniture: furnCard, stations: furnCard, fcraft: fcCard }[V.sec](k);
  if (k != null || bare) el.insertAdjacentHTML('afterbegin', back);
  if (k != null && !bare) { recentAdd(V.sec, k); const c = el.querySelector('.card .dbhead, .card h2'); if (c) c.insertAdjacentHTML('beforeend', '<button type="button" class="copypage" data-copypage title="Copy a link to this page">Copy link</button>'); }
  else if (k == null && !bare && (V.sec === 'items' || V.sec === 'recipes')) { const rc = recentRows(); if (rc) el.insertAdjacentHTML('afterbegin', rc); }
  el.scrollTop = 0;
}
// Print and copy as text, for lists, recipes and items
const TOOLSEC = new Set(['list', 'recipes', 'items', 'now', 'best', 'alc', 'rtable', 'level', 'food']);
function renderDetail() {
  renderDetailBase();
  const el = $('#dbDetail'); if (!el || !TOOLSEC.has(V.sec) || (V.key == null && !BARE.has(V.sec))) return;
  const card = el.querySelector('.card'); if (!card || card.querySelector('.gtools')) return;
  const h = card.querySelector('.dbhead') || card.querySelector('h2'); if (!h) return;
  h.insertAdjacentHTML('afterend', '<p class="gtools"><button type="button" class="dbmore" data-gprint>Print</button> <button type="button" class="dbmore" data-gcopy>Copy as text</button> <span class="muted" data-gmsg></span></p>');
}
function gCardText() {
  const card = document.querySelector('#dbDetail .card'); if (!card) return '';
  const c = card.cloneNode(true); c.querySelectorAll('button, select, input, textarea, .gtools, .shopopt, .qty, .dbback, script, style').forEach(n => n.remove());
  c.querySelectorAll('br').forEach(n => n.replaceWith('\n')); c.querySelectorAll('li, tr, h2, h3, p, .facts > span, div').forEach(n => n.insertAdjacentText('beforeend', '\n'));
  return c.textContent.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n\nFrom ' + location.origin + location.pathname;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-gprint]')) { window.print(); return; }
  if (e.target.closest('[data-gcopy]')) {
    const m = document.querySelector('[data-gmsg]'), t = gCardText(), done = ok => { if (m) m.textContent = ok ? 'Copied.' : 'Could not copy. Select the text and copy it yourself.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done(true), () => done(false)); else done(false);
  }
});

// ---------- more tools: what can I craft now, levelling guide, tenement cost, loot ranking, power planner, patch changes ----------
const EXTRA = {};
const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
const skillNames = () => [...new Set(DB.recipes.map(r => r[3]).filter(x => x && x !== 'None'))].sort();

// --- Pages for the long tables (Items, Recipe table, Crime): one shared "per page" setting, kept in the browser ---
const PG = { size: Math.max(5, Math.min(1000, Math.round(+lsGet('obs-pgsize', 50)) || 50)), p: {}, sig: {} };
function pager(key, total, sig) {
  if (PG.sig[key] !== sig) { PG.sig[key] = sig; PG.p[key] = 0; }   // new filter or sort: back to page 1
  const pages = Math.max(1, Math.ceil(total / PG.size)), p = Math.min(Math.max(0, PG.p[key] || 0), pages - 1); PG.p[key] = p;
  const a = p * PG.size, b = Math.min(total, a + PG.size), go = n => `data-pg="${key}:${n}"`;
  const bar = total ? `<nav class="pager" aria-label="Pages"><button type="button" class="dbmore" ${go(0)} ${p ? '' : 'disabled'} aria-label="First page">«</button><button type="button" class="dbmore" ${go(p - 1)} ${p ? '' : 'disabled'}>‹ Previous</button>
    <span>Page <input type="number" class="pgin" data-pgin="${key}" value="${p + 1}" min="1" max="${pages}" aria-label="Page number"> of ${pages}</span>
    <button type="button" class="dbmore" ${go(p + 1)} ${p < pages - 1 ? '' : 'disabled'}>Next ›</button><button type="button" class="dbmore" ${go(pages - 1)} ${p < pages - 1 ? '' : 'disabled'} aria-label="Last page">»</button>
    <small class="muted">${a + 1}–${b} of ${total}</small><label class="pgsize">Per page <input type="number" class="pgin" data-pgsize value="${PG.size}" min="5" max="1000" step="5" aria-label="Rows per page"></label></nav>` : '';
  return { a, b, bar };
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pg]'); if (!b) return;
  const [k, n] = b.dataset.pg.split(':'); PG.p[k] = +n; renderDetail();
  const w = $('.tblwrap'); if (w) w.scrollIntoView({ block: 'start' });
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.pgin) { PG.p[t.dataset.pgin] = Math.max(1, Math.round(+t.value || 1)) - 1; renderDetail(); return; }
  if (t.dataset && 'pgsize' in t.dataset) { PG.size = Math.max(5, Math.min(1000, Math.round(+t.value) || PG.size)); lsSet('obs-pgsize', PG.size); PG.p = {}; renderDetail(); }
});
// --- Recipe table: every recipe in one sortable table (profit, fail chance, time), with a workstation picker per row ---
let RTB = Object.assign({ col: 'hour', dir: -1, sk: '', q: '', can: false, sellOnly: true, own: null, lim: 150 }, lsGet('obs-rt', {}));
const rtSave = () => lsSet('obs-rt', { col: RTB.col, dir: RTB.dir, sk: RTB.sk, can: RTB.can, sellOnly: RTB.sellOnly, own: RTB.own });
const RTCOLS = [['n', 'Recipe', 'l'], ['sk', 'Skill', 'l'], ['f', 'Fail', 'r'], ['t', 'Time', 'r'], ['cost', 'Cost', 'r'], ['rev', 'Gets', 'r'], ['profit', 'Profit', 'r'], ['hour', 'Profit / hour', 'r']];
EXTRA.rtable = function () {
  const types = X.rTypes, own = RTB.own ? new Set(RTB.own) : null, skills = skillNames(), q = RTB.q.trim().toLowerCase();
  let rs = DB.recipes.filter(r => r[8].length && (!RTB.sk || r[3] === RTB.sk) && (!own || own.has(r[2])) && (!RTB.can || !r[3] || r[3] === 'None' || (r[4] || 0) <= lvlOf(r[3])) && (!needKnown() || knows(r)) && (!q || r[1].toLowerCase().includes(q) || r[8].some(x => iname(x[0]).toLowerCase().includes(q))));
  const rows = rs.map(r => { const p = realProfit(r[0]); return { r, p, v: { n: r[1], sk: (r[3] && r[3] !== 'None' ? r[3] : '') + ' ' + String(r[4] || 0).padStart(2, '0'), f: failNow(r), t: r[6] || 0, cost: p.cost, rev: p.rev, profit: p.profit, hour: p.hour } }; })
    .filter(x => !RTB.sellOnly || x.p.sellable);
  const c = RTB.col; rows.sort((a, b) => { const x = a.v[c], y = b.v[c]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * RTB.dir || a.r[1].localeCompare(b.r[1]); });
  const head = RTCOLS.map(([k, t, al]) => `<th scope="col" class="${al === 'r' ? 'num' : ''}"><button type="button" class="sortb${RTB.col === k ? ' on' : ''}" data-rtcol="${k}">${t}${RTB.col === k ? (RTB.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('') + '<th scope="col">Workstation</th>';
  const sg = n => `<span class="${n >= 0 ? 'good' : 'bad'}">${n >= 0 ? '+' : '−'}${fmt(Math.abs(n))}</span>`;
  const pg = pager('rt', rows.length, JSON.stringify([RTB.col, RTB.dir, RTB.sk, RTB.q, RTB.can, RTB.sellOnly, RTB.own]));
  const body = rows.slice(pg.a, pg.b).map(({ r, p, v }) => `<tr><td>${rl(r[0])}${r[8].some(o => buyersOf(o[0]).some(b => b.v.ct)) ? ' <small class="muted" title="A shop that buys this wants a Certificate of Authenticity">cert</small>' : ''}</td><td>${esc(v.sk.trim())}</td><td class="num">${Math.round(v.f * 100)}%</td><td class="num">${tmTxt(v.t)}</td><td class="num">${p.sellable ? fmt(p.cost) : '–'}</td><td class="num">${p.sellable ? fmt(p.rev) : '–'}</td><td class="num">${p.sellable ? sg(p.profit) : '–'}</td><td class="num">${p.hour != null && p.sellable ? sg(p.hour) : '–'}</td><td>${stationSelect(r) || esc(r[2])}</td></tr>`).join('');
  return `<div class="card wide"><div class="dbhead"><div><h2>Recipe table</h2><div class="sub">${rows.length} recipes · click a column to sort · prices in OC at real shop prices and your skill levels</div></div></div>
    <p><input type="search" id="rtQ" value="${esc(RTB.q)}" placeholder="Search recipes or products" aria-label="Search recipes"> <select id="rtSk" aria-label="Skill"><option value="">All skills</option>${skills.map(n => `<option ${n === RTB.sk ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <label><input type="checkbox" data-rtopt="can" ${RTB.can ? 'checked' : ''}> only what my levels allow</label> <label><input type="checkbox" data-rtopt="sellOnly" ${RTB.sellOnly ? 'checked' : ''}> only what shops buy</label></p>
    <details ${own ? 'open' : ''}><summary>Only workstations I own${own ? ' · ' + own.size + ' picked' : ''}</summary><p class="facts">${types.map(t => `<label><input type="checkbox" data-rtown="${esc(t)}" ${own && own.has(t) ? 'checked' : ''}> ${esc(t)}</label>`).join(' ')}</p><button type="button" class="dbmore" data-rtownclear>Show every workstation</button></details>
    ${pg.bar}<div class="tblwrap"><table class="tbl"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
    ${pg.bar}
    <p class="muted">Change your skill levels under <a href="#/db/skills">Your skills</a>. The workstation picker in each row changes that recipe's quality and fail chance. Fail is your chance of losing the craft at your level.</p></div>`;
};
document.addEventListener('click', e => {
  if (e.target.closest('[data-xsreset]')) { XS = {}; xsSave(); xpPools = null; XM = 'Back to the defaults.'; renderDetail(); return; }
  const cc = e.target.closest('[data-crcol]'); if (cc) { const k = cc.dataset.crcol; if (CR.sort === k) { CR.dir = -CR.dir; CR.dirSet = 1; } else { CR.sort = k; CR.dir = k === 'name' ? 1 : -1; CR.dirSet = 0; } crSave(); renderDetail(); return; }
  const c = e.target.closest('[data-rtcol]'); if (c) { const k = c.dataset.rtcol; if (RTB.col === k) RTB.dir = -RTB.dir; else { RTB.col = k; RTB.dir = k === 'n' || k === 'sk' || k === 'f' || k === 't' || k === 'cost' ? 1 : -1; } rtSave(); renderDetail(); return; }
  if (e.target.closest('[data-rtownclear]')) { RTB.own = null; rtSave(); renderDetail(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (V.sec !== 'rtable') return;
  if (t.id === 'rtSk') RTB.sk = t.value; else if (t.dataset.rtopt) RTB[t.dataset.rtopt] = t.checked; else if (t.dataset.rtown) { const o = new Set(RTB.own || []); t.checked ? o.add(t.dataset.rtown) : o.delete(t.dataset.rtown); RTB.own = o.size ? [...o] : null; } else return;
  RTB.lim = 150; rtSave(); renderDetail();
});
let rtTimer = 0;
document.addEventListener('input', e => { if (e.target.id !== 'rtQ') return; RTB.q = e.target.value; clearTimeout(rtTimer); rtTimer = setTimeout(() => { RTB.lim = 150; renderDetail(); const i = $('#rtQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
// --- Game sync (optional): with the Live link running, take what you carry and your skill levels straight from the game ---
const GS = { on: !!lsGet('obs-gsync', false), ok: false, tries: 0, at: 0, timer: 0, sig: '', cfgSig: '' };
function gsApply(j) {
  if (typeof DB === 'undefined' || !DB || !DB.recipes) return;
  let inv = false, sk = false;
  if (typeof j.inv === 'string' && j.inv !== GS.sig) { const p = parseInv('OBS-INV1:' + j.inv); if (p) { GS.sig = j.inv; invData = Object.assign(p, { at: 'right now, from the game', live: true }); lsSet('obs-inv', invData); inv = true; } }
  if (j.skills && typeof j.skills === 'object') {
    const used = new Set(DB.recipes.map(r => r[3]));
    for (const [k, v] of Object.entries(j.skills)) if (used.has(k) && typeof v === 'number') { const lv = Math.max(0, Math.min(10, Math.floor(v + 1e-6))); if (skillLv[k] !== lv) { skillLv[k] = lv; sk = true; } }
    if (sk) lsSet('obs-skills', skillLv);
  }
  let cf = false;
  if (j.cfg && typeof j.cfg === 'object') { const sig = JSON.stringify(j.cfg); if (sig !== GS.cfgSig) { GS.cfgSig = sig; cf = xsFromLive(j.cfg) > 0; if (cf) xpPools = null; } }
  if (!inv && !sk && !cf) return;
  clearRP();
  const keep = $('#dbDetail'), top = keep ? keep.scrollTop : 0, wy = window.scrollY;
  if (sk && (V.sec === 'recipes' || V.sec === 'items' || V.sec === 'rtable')) renderList();
  if ((sk || cf) && ['recipes', 'items', 'rtable'].includes(V.sec)) renderList();
  if ((cf && ['xp', 'recipes', 'items', 'rtable', 'level'].includes(V.sec)) || (sk && ['recipes', 'items', 'rtable', 'skills', 'best', 'list', 'level', 'now'].includes(V.sec)) || (inv && ['now', 'list'].includes(V.sec))) { renderDetail(); const k2 = $('#dbDetail'); if (k2) k2.scrollTop = top; window.scrollTo(0, wy); }
}
async function gsPoll() {
  clearTimeout(GS.timer); if (!GS.on) return;
  let wait = 5000;
  try {
    const r = await fetch('http://127.0.0.1:' + ((typeof LIVE !== 'undefined' && LIVE.port) || 17871) + '/state', { cache: 'no-store' });
    const j = await r.json(); GS.tries = 0; GS.at = Date.now();
    if (j.ready) { GS.ok = true; gsApply(j); wait = 3000; } else wait = 1200;   // the first answer only wakes the mod up
  } catch (e) { GS.ok = false; GS.tries++; }
  gsUi();
  if (GS.on) GS.timer = setTimeout(gsPoll, wait);
}
function gsSet(on) {
  GS.on = on; lsSet('obs-gsync', on); clearTimeout(GS.timer); GS.ok = false; GS.tries = 0; GS.sig = '';
  if (on) gsPoll(); else gsUi();
  if (V.sec === 'now' || V.sec === 'skills') renderDetail();
}
const gsText = () => !GS.on ? '' : GS.ok ? '<span class="good">● Connected: what you carry and your skill levels follow the game.</span>' : (GS.tries > 2 ? '<span class="muted">Not finding the game yet. It needs the game running with Loot Map 0.8.7 or newer.</span>' : '<span class="muted">Connecting…</span>');
function gsUi() { document.querySelectorAll('[data-gsstatus]').forEach(e => { e.innerHTML = gsText(); }); }
const gsBar = what => `<p class="gsbar"><label><input type="checkbox" data-gsync ${GS.on ? 'checked' : ''}> <b>Sync ${what} from the game</b></label> <span data-gsstatus>${gsText()}</span><br><small class="muted">Optional. Uses the Live link of the Loot Map mod on this computer (nothing is uploaded). If your browser asks to allow access to devices on your local network, allow it.</small></p>`;
document.addEventListener('change', e => { if (e.target.closest('[data-gsync]')) gsSet(e.target.checked); if (e.target.closest('[data-iq]')) { IQ = +e.target.value; try { localStorage.setItem('obs-iq', String(IQ)); } catch (_) {} clearRP(); if (V.sec === 'recipes' || V.sec === 'items' || V.sec === 'rtable') renderList(); renderDetail(); } if (e.target.closest('[data-useinv]')) { lsSet('obs-useinv', e.target.checked); renderDetail(); } });
if (GS.on) setTimeout(gsPoll, 1500);
// --- What can I craft now: your inventory, pasted from the mod's "Copy inventory for the website" button ---
let invData = lsGet('obs-inv', null), invMsg = '', invOnlyMine = true;
function parseInv(text) {
  const m = /OBS-INV1:([0-9=,.\-]*)/.exec(text || ''); if (!m) return null;
  const items = {}; m[1].split(',').forEach(p => { const [a, b] = p.split('='); if (a && +b > 0) items[+a] = +b; });
  return { at: new Date().toLocaleString(), items };
}
const invHave = (id, inv) => { const g = DB.items[id] && DB.items[id][6]; let n = inv[id] || 0; if (g && g.length) g.forEach(m => { n += inv[m] || 0; }); return n; };
EXTRA.now = function () {
  const head = `<div class="card"><h2>What can I craft now</h2><div class="sub">Recipes you can make with what you carry</div>
    ${gsBar('your inventory')}
    ${GS.on && GS.ok ? '' : `<p>Or, in the game, open the Loot Map window and press <b>Copy inventory for the website</b>, then paste it here. It stays in this browser and is never uploaded.</p>
    <textarea id="invText" rows="3" style="width:100%" placeholder="Paste the inventory here (it starts with OBS-INV1:)"></textarea>
    <p><button type="button" class="dbmore" data-invload>Load inventory</button> ${invData ? `<button type="button" class="dbmore" data-invclear>Forget it</button>` : ''} ${invMsg ? `<span class="good">${esc(invMsg)}</span>` : ''}</p>`}`;
  if (!invData) return head + '<p class="muted">No inventory loaded yet.</p></div>';
  const inv = invData.items, rows = [], near = [];
  for (const r of DB.recipes) {
    if (!r[7].length || !r[8].length) continue;
    if (invOnlyMine && r[3] && r[3] !== 'None' && (r[4] || 0) > lvlOf(r[3])) continue;
    let n = Infinity, miss = [];
    for (const [id, a] of r[7]) { const need = Math.max(a / X.div(r, id), 0.0001), have = invHave(id, inv); const k = Math.floor(have / need + 1e-9); if (k < 1) miss.push([id, Math.max(0, need - have)]); n = Math.min(n, k); }
    if (!miss.length) rows.push({ r, n }); else if (miss.length === 1) near.push({ r, miss: miss[0] });
  }
  const pf = x => { const p = realProfit(x.r[0]); return p.sellable ? p.profit : X.RC[x.r[0]].profit; };
  rows.forEach(x => { x.p = pf(x); }); rows.sort((a, b) => b.p - a.p);
  near.forEach(x => { x.p = pf(x); }); near.sort((a, b) => b.p - a.p);
  const have = Object.keys(inv).length;
  return head + `<p class="muted">Loaded ${esc(invData.at)} - ${have} kinds of item. <label><input type="checkbox" id="invMine" ${invOnlyMine ? 'checked' : ''}> Only recipes at my skill levels</label></p>
    <h3>You can make now - ${rows.length}</h3>${rows.length ? `<div class="facts">${rows.slice(0, 60).map(x => `<span>${rIco(x.r[0])}${link('recipes', x.r[0], x.r[1])}<br><small class="muted">up to ${x.n >= 1e6 ? 'any number' : x.n} craft${x.n === 1 ? '' : 's'} - ${esc(x.r[2])}</small></span><span class="${x.p > 0 ? 'good' : 'bad'}">${x.p >= 0 ? '+' : ''}${fmt(x.p)} OC<br><small class="muted">per craft</small></span>`).join('')}</div>${rows.length > 60 ? `<p class="muted">Showing the 60 with the best profit.</p>` : ''}` : '<p class="muted">Nothing yet.</p>'}
    <h3>One ingredient short - ${near.length}</h3>${near.length ? `<div class="facts">${near.slice(0, 40).map(x => `<span>${rIco(x.r[0])}${link('recipes', x.r[0], x.r[1])}</span><span><small class="muted">needs ${num(x.miss[1])} more</small> ${il(x.miss[0])}</span>`).join('')}</div>` : '<p class="muted">None.</p>'}</div>`;
};

// ---------- Best alcohol: each good drink traced back to the crops it is made from, priced at the quality your levels give ----------
// Quality carries down the chain (the game's CraftingBase.GetQualityFactor): crop -> mash -> wine -> spirit. The water you mash with multiplies it too.
const ALC_WATER = [['1', 'Clean water', 1], ['2', 'Pure water', 2], ['3', 'Spring water', 2.75], ['0', 'Dirty water', 0.65]];
const ALC_MADE = new Set(['Mashing', 'Fermenter', 'Distillery', 'Malting']);
const ALC_YEAST = new Set([17310, 19670]), ALC_WATERID = 14880;
let alcOpt = lsGet('obs-alc', { w: '1', sort: 'harvest', all: false });
const clampQ = q => Math.max(0.05, Math.min(2, q));
// How to get one unit of an item: grow it, make it, or buy it. crops = units of each crop needed per unit (fail losses counted).
function alcRoute(id, water, seen) {
  if (seen.has(id)) return null;
  seen = new Set(seen).add(id);
  const it = DB.items[id]; if (!it) return null;
  const found = [];
  for (const rid of X.makes[id] || []) {
    const r = X.R[rid], out = r[8].find(x => x[0] === id); if (!out) continue;
    const x = r[13] || [1, 1, 0], fail = failNow(r);
    if (/^Grow/.test(r[2])) {   // planting: quality comes from your Farming level, not from what you plant
      found.push({ crops: { [id]: 1 }, grow: { [id]: { rid, n: out[1] * (1 - fail) } }, buys: [], needs: { [r[3]]: r[4] || 0 }, q: hasQuality(id) ? clampQ(lvlOf(r[3]) * 0.2 * x[0] * (1 - (r[5] || 0)) * x[1]) : null });
      continue;
    }
    if (!ALC_MADE.has(r[2]) || mainOut(r) !== id || fail >= 1) continue;
    const node = { crops: {}, grow: {}, buys: [], needs: { [r[3]]: r[4] || 0 }, q: null }, qs = [];
    let wet = 1, ok = true, watered = false;
    for (const [iid, a] of r[7]) {
      if (iid === ALC_WATERID) { wet = water; watered = true; continue; }
      if (ALC_YEAST.has(iid)) continue;
      const c = alcRoute(iid, water, seen); if (!c) { ok = false; break; }
      const per = a / X.div(r, iid) / (out[1] * (1 - fail));
      for (const k in c.crops) node.crops[k] = (node.crops[k] || 0) + c.crops[k] * per;
      Object.assign(node.grow, c.grow);
      for (const b of c.buys) if (!node.buys.includes(b)) node.buys.push(b);
      for (const k in c.needs) node.needs[k] = Math.max(node.needs[k] || 0, c.needs[k]);
      if (c.q != null) qs.push([c.q, isLiquid(iid) ? 1 : a]);   // the game averages per item; a liquid input counts as one
    }
    if (!ok) continue;
    if (watered) qs.push([1, 1]);   // the water itself counts as a plain-quality ingredient, its kind multiplies the result
    const avg = qs.length ? qs.reduce((a, b) => a + b[0] * b[1], 0) / qs.reduce((a, b) => a + b[1], 0) : 1;
    if (hasQuality(id)) node.q = x[2] > 0 ? x[2] : clampQ(lvlOf(r[3]) * 0.2 * x[0] * (1 - (r[5] || 0)) * eqOf(r) * x[1] * wet * avg);
    found.push(node);
  }
  for (const m of it[6] || []) { const c = alcRoute(m, water, seen); if (c) found.push(c); }   // any member of an item group will do
  if (!found.length) return { crops: {}, grow: {}, buys: [id], needs: {}, q: hasQuality(id) ? 1 : null };
  const units = n => Object.values(n.crops).reduce((a, b) => a + b, 0), met = n => Object.entries(n.needs).every(([k, v]) => k === 'None' || lvlOf(k) >= v);
  return found.sort((a, b) => a.buys.length - b.buys.length || met(b) - met(a) || (b.q || 0) - (a.q || 0) || units(a) - units(b))[0];
}
function alcRows() {
  const water = (ALC_WATER.find(w => w[0] === alcOpt.w) || ALC_WATER[0])[2], rows = [];
  for (const [key, it] of Object.entries(DB.items)) {
    const id = +key;
    if (!it[2].includes('Alcohol') || !(alcOpt.all || it[2].includes('Alcohol Good'))) continue;
    if (![...(X.makes[id] || [])].some(rid => ALC_MADE.has(X.R[rid][2]))) continue;
    const n = alcRoute(id, water, new Set()); if (!n) continue;
    const q = n.q == null ? 1 : n.q, perL = it[1] * (n.q == null ? 1 : qualityValue(q));
    // the main crop is the one that asks for the most Farming; the others are listed as plants needed beside it
    // one entry per plant: a juniper tree gives berries and branches, so it needs only as many trees as the scarcer of the two asks for
    const by1 = {};
    for (const c in n.crops) { const g = n.grow[c], units = n.crops[c], o = by1[g.rid]; if (!o || units / g.n > o.units / o.yield) by1[g.rid] = { rid: g.rid, units, yield: g.n }; }
    const crops = Object.values(by1).sort((a, b) => (X.R[b.rid][4] || 0) - (X.R[a.rid][4] || 0) || b.units / b.yield - a.units / a.yield);
    const main = crops[0], litres = main ? main.yield / main.units : null;
    const short = Object.entries(n.needs).filter(([k, v]) => k !== 'None' && lvlOf(k) < v);
    rows.push({ id, n, q, perL, crops, litres, harvest: main && !n.buys.length ? litres * perL : null, short });
  }
  const by = alcOpt.sort === 'litre' ? (a, b) => b.perL - a.perL : (a, b) => (b.harvest ?? -1) - (a.harvest ?? -1) || b.perL - a.perL;
  return rows.sort(by);
}
EXTRA.alc = function () {
  const rows = alcRows(), can = rows.filter(x => !x.short.length), later = rows.filter(x => x.short.length);
  const plant = x => !x.crops.length ? 'nothing to plant' : x.crops.map((c, i) => `${i ? num(Math.ceil(c.units * x.litres / c.yield * 10) / 10) : 1}× ${link('recipes', c.rid, X.R[c.rid][1])}${(X.R[c.rid][10] || []).length ? ` (${X.R[c.rid][10].join(', ')})` : ''}`).join(' + ');
  const row = x => `<span>${iIco(x.id)}${link('items', x.id, iname(x.id))}<br><small class="muted">Plant: ${plant(x)}${x.n.buys.length ? ' · buy ' + x.n.buys.map(b => link('items', b, iname(b))).join(', ') : ''}<br>Needs ${Object.entries(x.n.needs).filter(([k, v]) => k !== 'None' && v > 0).map(([k, v]) => `<span class="${lvlOf(k) >= v ? '' : 'bad'}">${esc(k)} ${v}</span>`).join(', ') || 'no level'}</small></span><span><b class="good">${x.harvest != null ? fmt(Math.round(x.harvest)) + ' OC' : fmt(Math.round(x.perL)) + ' OC/L'}</b><br><small class="muted">${x.harvest != null ? `${num(Math.round(x.litres * 10) / 10)} L × ${fmt(Math.round(x.perL))} OC · ` : ''}quality ${num(Math.round(x.q * 100) / 100)}</small></span>`;
  const list = a => a.length ? `<div class="facts">${a.map(row).join('')}</div>` : '<p class="muted">None.</p>';
  return `<div class="card"><h2>Best alcohol</h2><div class="sub">What to plant and make, at your skill levels (a skill left alone counts as level 5)</div>
    <p><select id="alcSort" aria-label="Sort by"><option value="harvest" ${alcOpt.sort === 'harvest' ? 'selected' : ''}>Value per harvest</option><option value="litre" ${alcOpt.sort === 'litre' ? 'selected' : ''}>Value per litre</option></select> <select id="alcW" aria-label="Water you mash with">${ALC_WATER.map(w => `<option value="${w[0]}" ${alcOpt.w === w[0] ? 'selected' : ''}>${w[1]}</option>`).join('')}</select> <label><input type="checkbox" id="alcAll" ${alcOpt.all ? 'checked' : ''}> Show all alcohol, not only Alcohol Good</label> <a href="#/db/skills">Set your levels</a></p>
    <h3>You can make now</h3>${list(can)}
    <h3>Needs higher levels</h3>${list(later)}
    <p class="muted">A harvest is one plant of the first crop listed, with enough of the others beside it. Values are the item's base value at the quality you would make, before shop prices. Failed crafts are counted. Yeast and water are not. Growing time is not counted.</p></div>`;
};

// --- Skill levelling guide ---
let lvSk = lsGet('obs-lvsk', '');
// Levels gained by one craft (the game: the station adds 0.1 x gain x fail, the craft roll adds time/1800 x gain x 0.1 on success or 0.05 on failure, all times the fail chance, at least 1%).
const gainPerCraft = r => xpCraft(r, xpOn);
EXTRA.level = function () {
  const names = skillNames(); if (!lvSk || !names.includes(lvSk)) lvSk = names[0];
  const L = lvlOf(lvSk);
  const head = `<div class="card"><h2>Skill levelling guide</h2><div class="sub">The fastest and cheapest ways to raise a crafting skill</div>
    <p><select id="lvSk" aria-label="Skill">${names.map(n => `<option ${n === lvSk ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select> You are level <b>${L}</b> (<a href="#/db/skills">change</a>). The game caps skills at 10.</p><p>${xpToggle()}</p>`;
  if (L >= 10) return head + '<p class="good">This skill is at the maximum.</p></div>';
  const rows = [];
  for (const r of DB.recipes) {
    if (r[3] !== lvSk || !r[8].length || (r[4] || 0) > L || (r[5] || 0) >= 1) continue;
    const f = failNow(r); if (f >= 0.98) continue;
    const g = gainPerCraft(r), crafts = 1 / g, p = realProfit(r[0]), prof = p.sellable ? p.profit : X.RC[r[0]].profit;
    rows.push({ r, f, g, crafts, secs: crafts * (r[6] || 0), net: crafts * prof, prof });
  }
  const row = (x, k) => `<span>${rIco(x.r[0])}${link('recipes', x.r[0], x.r[1])}${x.r[12] ? ' <small class="muted" title="You need to have learned this recipe from a book">book</small>' : ''}<br><small class="muted">${Math.round(x.f * 100)}% fail - ${x.crafts < 10 ? fmt(x.crafts) : Math.round(x.crafts)} crafts per level - ${esc(x.r[2])}</small></span><span>${k === 'time' ? tmTxt(x.secs) : (x.net >= 0 ? '+' : '') + fmt(x.net) + ' OC'}<br><small class="muted">${k === 'time' ? (x.net >= 0 ? '+' : '') + fmt(x.net) + ' OC' : tmTxt(x.secs)} per level</small></span>`;
  const fast = [...rows].filter(x => x.secs > 0).sort((a, b) => a.secs - b.secs).slice(0, 10);
  const cheap = [...rows].sort((a, b) => b.net - a.net).slice(0, 10);
  return head + `<p class="muted">Each craft trains the skill by an amount that grows with the recipe's fail chance and its craft time, so recipes near your minimum level train fastest and recipes that never fail train almost nothing. Counted for ${rows.length} recipes you can make at level ${L}. The game does not show the exact gain of a station upgrade, which is not counted.</p>
    <h3>Fastest to the next level</h3>${fast.length ? `<div class="facts">${fast.map(x => row(x, 'time')).join('')}</div>` : '<p class="muted">No recipes.</p>'}
    <h3>Cheapest (or most profitable) to the next level</h3>${cheap.length ? `<div class="facts">${cheap.map(x => row(x, 'net')).join('')}</div>` : '<p class="muted">No recipes.</p>'}</div>`;
};

// --- Tenement cost calculator ---
// Costs per tier from the game's data. Load your save (Globals.tnmt) to fill in what you already have: the building's upgrades are one
// each, apartment upgrades are listed apartment by apartment. The plan is grouped by contractor with the items to bring to each.
let tcSel = lsGet('obs-tc', {}), tcApt = lsGet('obs-tcapt', {});
let tcSave = lsGet('obs-tcsave', null), tcMsg = '';
if (tcSave && !tcSave.apts) tcSave = null;   // saved by an older version of this page: load the save again
const PPL = window.OBS_PEOPLE || {};
const tcTier = (c, u) => c[3][u[1]] || u[2];
// Every place a category can be upgraded: one for the building, one per apartment.
const tcInsts = (c, i) => {
  if (!tcSave) return [{ no: null, cur: (tcSel[i] || [0, 0])[0] || 0 }];
  if (c[0] === 'Tenement') return [{ no: null, cur: tcSave.gen[c[1]] == null ? 0 : tcSave.gen[c[1]] }];
  return tcSave.apts.filter(x => x.t[c[1]] != null).map(x => ({ no: x.no, cur: x.t[c[1]] }));
};
const tcTarget = (i, x) => { const o = x.no != null ? tcApt[x.no + '|' + i] : null; return o != null ? o : ((tcSel[i] || [0, 0])[1] || 0); };
const tcHave = (c, i) => {
  const a = tcInsts(c, i).map(x => x.cur); if (!a.length) return '<span class="muted">none in your tenement</span>';
  if (a.length === 1) return esc(c[3][a[0]] || 'tier ' + a[0]);
  const n = {}; a.forEach(t => { n[t] = (n[t] || 0) + 1; });
  return a.length + ' apartments: ' + Object.keys(n).sort((x, y) => x - y).map(t => `${esc(c[3][t] || 'tier ' + t)} x${n[t]}`).join(', ');
};
function tcPlan() {
  const steps = []; let oc = 0, rm = 0, hrs = 0; const mat = {};
  TU.cats.forEach((c, i) => {
    const insts = tcInsts(c, i);
    upBy(i).filter(u => u[1] > 0).forEach(u => {
      const hit = insts.filter(x => x.cur < u[1] && u[1] <= tcTarget(i, x)); if (!hit.length) return;
      const n = hit.length; steps.push({ i, c, u, n, nos: hit.map(x => x.no).filter(x => x != null) });
      oc += u[4] * n; rm += u[5] * n; hrs += (u[3] || 0) * n;
      u[6].forEach(x => { mat[x[0]] = (mat[x[0]] || 0) + x[1] * n; });
    });
  });
  // Pick one contractor per step: keep a category with the same contractor, otherwise the one who can build the most of the plan.
  const cover = TU.con.map((_, k) => steps.filter(s => s.u[8].includes(k)).length), last = {};
  steps.forEach(s => {
    if (!s.u[8].length) { s.k = -1; return; }
    s.k = s.u[8].includes(last[s.i]) ? last[s.i] : s.u[8].reduce((p, q) => cover[q] > cover[p] ? q : p, s.u[8][0]);
    last[s.i] = s.k;
  });
  return { steps, oc, rm, hrs, mat };
}
const tcPrice = (id, n) => { const s = sellersOf(+id)[0]; return s ? ` <small class="muted">${fmt(s.p * n)} OC at ${esc(s.v.n)}</small>` : ' <small class="muted">no shop sells it</small>'; };
const tcWhere = s => s.nos.length ? ' <small class="muted">(apartment' + (s.nos.length > 1 ? 's ' : ' ') + s.nos.map(n => '#' + n).join(', ') + ')</small>' : '';
EXTRA.tcalc = function () {
  const P = tcPlan(), cats = TU.cats.map((c, i) => ({ c, i, t: upBy(i).filter(u => u[1] > 0) })).filter(x => x.t.length);
  const rowsH = cats.map(({ c, i, t }) => {
    const [a, b] = tcSel[i] || [0, 0], mine = P.steps.filter(s => s.i === i), apt = c[0] !== 'Tenement';
    const o = mine.reduce((z, s) => z + s.u[4] * s.n, 0), r = mine.reduce((z, s) => z + s.u[5] * s.n, 0);
    const opt = v => t.map(u => `<option value="${u[1]}" ${u[1] === v ? 'selected' : ''}>${esc(tcTier(c, u))} (${u[1]})</option>`).join('');
    const haveCell = tcSave ? tcHave(c, i) : `<select data-tc="${i}" data-w="0" aria-label="Current tier of ${esc(c[1])}"><option value="0" ${!a ? 'selected' : ''}>none</option>${opt(a)}</select>`;
    const who = [...new Set(mine.map(s => s.k))].map(k => k < 0 ? '<span class="failtag">nobody</span>' : esc(TU.con[k])).join(', ');
    return `<tr><td>${link('upgrades', i, c[1])}${c[2] ? ' <small class="muted">raises rent</small>' : ''}${tcSave && apt ? ' <small class="muted">all apartments</small>' : ''}</td><td>${haveCell}</td>
      <td><select data-tc="${i}" data-w="1" aria-label="Target tier of ${esc(c[1])}"><option value="0" ${!b ? 'selected' : ''}>no change</option>${opt(b)}</select></td>
      <td>${o ? coinBox(o, 'OC') : ''} ${r ? coinBox(r, 'RM') : ''}${mine.length ? `<br><small class="muted">${mine.length} step${mine.length > 1 ? 's' : ''}${mine.some(s => s.n > 1) ? ', several places' : ''}</small>` : ''}</td><td>${who || '<span class="muted">-</span>'}</td></tr>`;
  });
  // one card per contractor: what they build, and the items to bring them
  let bringOC = 0, noShop = 0, bringKinds = 0;
  const conCards = TU.con.map((name, k) => ({ k, name, steps: P.steps.filter(s => s.k === k) })).filter(x => x.steps.length).map(x => {
    const need = {}; x.steps.forEach(s => s.u[6].forEach(m => { need[m[0]] = (need[m[0]] || 0) + m[1] * s.n; }));
    const have = (tcSave && tcSave.stored && tcSave.stored[x.name]) || {};
    const rows = Object.entries(need).sort((p, q) => iname(p[0]).localeCompare(iname(q[0]))).map(([id, n]) => {
      const h = Math.min(n, have[id] || 0), br = n - h;
      if (br > 0) { bringKinds++; const s = sellersOf(+id)[0]; if (s) bringOC += s.p * br; else noShop++; }
      return `<span>${il(+id)}</span><span>need ${num(n)}${tcSave ? `, they hold ${num(h)}, <b>bring ${num(br)}</b>` : ''}${br > 0 ? tcPrice(id, br) : ' <small class="muted">nothing to bring</small>'}</span>`;
    });
    const o = x.steps.reduce((z, s) => z + s.u[4] * s.n, 0), r = x.steps.reduce((z, s) => z + s.u[5] * s.n, 0), slug = (PPL[x.name] || [])[0];
    return `<div class="tier"><div class="tierhead"><b>${esc(x.name)}</b> ${slug ? mapBtn(slug, '', 'Find on the map: ' + sceneName(slug)) : ''}<span class="grow"></span>${o ? coinBox(o, 'OC') : ''} ${r ? coinBox(r, 'RM') : ''}</div>
      <div class="tiermeta">${x.steps.map(s => `${esc(s.c[1])}: ${esc(tcTier(s.c, s.u))}${tcWhere(s)} <small class="muted">(${bhrs(s.u[3])}${s.u[7].length ? ', needs ' + s.u[7].map(q => esc(reqName(q))).join(', ') : ''})</small>`).join('<br>')}</div>
      <div class="facts">${rows.join('')}</div></div>`;
  });
  const orphans = P.steps.filter(s => s.k < 0);
  // apartment by apartment
  let aptSec = '';
  if (tcSave) {
    const aptCats = TU.cats.map((c, i) => ({ c, i })).filter(x => x.c[0] !== 'Tenement' && upBy(x.i).some(u => u[1] > 0) && tcSave.apts.some(a => a.t[x.c[1]] != null));
    aptSec = `<h3>Apartment by apartment</h3><p class="muted">Each cell shows what that apartment has now. "As above" follows the target you picked for the whole category in the first table; pick a tier to change only that apartment, or "no change" to leave it out.</p>
      <div class="tblwrap"><table class="tbl up"><thead><tr><th>Apartment</th>${aptCats.map(x => `<th>${esc(x.c[1].replace(/^Apartment /, ''))}</th>`).join('')}</tr></thead><tbody>${tcSave.apts.map(a => `<tr><td><b>#${a.no}</b> <small class="muted">floor ${esc(a.floor)}${a.size ? ', ' + esc(a.size) : ''}${a.who ? ', ' + esc(a.who) : ''}</small></td>${aptCats.map(({ c, i }) => {
        const cur = a.t[c[1]]; if (cur == null) return '<td class="muted">-</td>';
        const key = a.no + '|' + i, ov = tcApt[key], tiers = upBy(i).filter(u => u[1] > cur);
        if (!tiers.length) return `<td>${esc(c[3][cur] || 'tier ' + cur)}<br><small class="muted">top tier</small></td>`;
        return `<td>${esc(c[3][cur] || 'tier ' + cur)}<br><select data-apt="${esc(key)}" aria-label="Target for ${esc(c[1])} in apartment ${esc(a.no)}"><option value="-1" ${ov == null ? 'selected' : ''}>as above</option><option value="0" ${ov === 0 ? 'selected' : ''}>no change</option>${tiers.map(u => `<option value="${u[1]}" ${ov === u[1] ? 'selected' : ''}>${esc(tcTier(c, u))}</option>`).join('')}</select></td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  const saveBox = tcSave
    ? `<p><b>Loaded:</b> ${esc(tcSave.character)} / ${esc(tcSave.slot)}${tcSave.date ? ', saved ' + esc(new Date(tcSave.date).toLocaleString()) : ''}${tcSave.version ? ' (game ' + esc(tcSave.version) + ')' : ''}. "You have" comes from the save. <button type="button" class="dbmore" data-tcclear>Forget the save</button></p>`
    : `<p>Load your save to fill in what you already have and what each contractor is holding for you. Choose <b>Globals.tnmt</b> from your save folder. The file is read in your browser and never uploaded.</p>
       <p class="muted">Usually <code>C:\\Users\\&lt;you&gt;\\AppData\\LocalLow\\Loiste Interactive\\Obenseuer\\Saves\\&lt;character&gt;\\&lt;slot&gt;\\Globals.tnmt</code></p>`;
  return `<div class="card wide"><h2>Tenement cost calculator</h2><div class="sub">What it costs to take each category from one tier to another, who builds it and what to bring</div>
    <div class="tcsave">${saveBox}<p><input type="file" id="tcFile" accept=".tnmt,.json,.txt" aria-label="Load Globals.tnmt">${tcMsg ? ` <span class="muted">${esc(tcMsg)}</span>` : ''}</p></div>
    <p class="muted">Pick the tier you want for each category. Costs are the game's, per tier, and materials are priced at the cheapest shop that sells them.</p>
    <div class="tblwrap"><table class="tbl up"><thead><tr><th>Category</th><th>You have</th><th>You want</th><th>Cost</th><th>Contractor</th></tr></thead><tbody>${rowsH.join('')}</tbody></table></div>
    ${aptSec}
    <h3>Total</h3><dl class="kv"><dt>Money</dt><dd>${coinBox(P.oc, 'OC')} ${coinBox(P.rm, 'RM')}</dd><dt>Build time</dt><dd>${bhrs(Math.round(P.hrs))} <small class="muted">if built one after another</small></dd>
    <dt>Items to bring</dt><dd>${bringKinds} kinds, about ${fmt(bringOC)} OC to buy${noShop ? ` <small class="muted">(${noShop} not sold in shops)</small>` : ''}</dd><dt>All together</dt><dd>${coinBox(P.oc + bringOC, 'OC')} ${P.rm ? coinBox(P.rm, 'RM') : ''}</dd></dl>
    ${conCards.length ? `<h3>Who to go to</h3><p class="muted">Each upgrade goes to one contractor, chosen to keep the number of visits low. Bring them the items listed; the game takes the money when you start the upgrade.</p>${conCards.join('')}` : ''}
    ${orphans.length ? `<p><span class="failtag">No contractor builds:</span> ${orphans.map(s => esc(s.c[1] + ' ' + tcTier(s.c, s.u))).join(', ')}</p>` : ''}
    <p><button type="button" class="dbmore" data-tcmax>Set every target to the top tier</button> <button type="button" class="dbmore" data-tcreset>Reset</button></p></div>`;
};

// --- Loot ranking: which places hold the most, from how many placed containers can drop each item ---
let lootSc = lsGet('obs-lootsc', ''), lootBy = 'count';
const lootTables = () => {
  if (X.sceneTables) return X.sceneTables;
  const m = {}; for (const [n, sc] of Object.entries(X.tableScenes)) for (const [slug, k] of sc) (m[slug] = m[slug] || []).push([n, k]);
  return X.sceneTables = m;
};
const tableAvg = n => { const t = DB.loot[n]; if (!t) return 0; const ids = (t[1] || []).concat(t[2] || []).filter(i => DB.items[i]); return ids.length ? ids.reduce((s, i) => s + DB.items[i][1], 0) / ids.length : 0; };
EXTRA.loot = function () {
  const T = lootTables(), scenes = Object.keys(T).map(slug => { const l = T[slug]; const cnt = l.reduce((s, [, k]) => s + k, 0), val = l.reduce((s, [n, k]) => s + k * tableAvg(n), 0); return { slug, cnt, val, per: cnt ? val / cnt : 0 }; }).filter(x => x.cnt >= 3);
  const top = [...scenes].sort((a, b) => b.val - a.val).slice(0, 15);
  const head = `<div class="card wide"><h2>Loot ranking</h2><div class="sub">Where the most and the best loot is</div>
    <p class="muted">Counts come from the containers placed in each scene. A scene's loot value adds up, for every container, the average base value of the items its loot table can drop. It is a guide, not a drop chance: the game's per-item weights are not in the data.</p>
    <h3>Richest places</h3><div class="facts">${top.map(x => `<span>${mapBtn(x.slug, '', sceneName(x.slug))}</span><span>${num(x.cnt)} containers<br><small class="muted">about ${fmt(x.per)} OC each, ${num(Math.round(x.val))} OC in all</small></span>`).join('')}</div>`;
  const opts = scenes.sort((a, b) => sceneName(a.slug).localeCompare(sceneName(b.slug)));
  let body = '';
  if (lootSc && T[lootSc]) {
    const per = {}; for (const [n, k] of T[lootSc]) { const t = DB.loot[n]; if (!t) continue; for (const [i, rare] of (t[1] || []).map(i => [i, 0]).concat((t[2] || []).map(i => [i, 1]))) { if (!DB.items[i]) continue; const o = per[i] = per[i] || { c: 0, r: 0 }; o.c += k; if (rare) o.r += k; } }
    const list = Object.entries(per).map(([i, o]) => ({ i, c: o.c, v: DB.items[i][1], rare: o.r === o.c })).sort((a, b) => lootBy === 'value' ? b.v - a.v || b.c - a.c : b.c - a.c || b.v - a.v).slice(0, 40);
    body = `<h3>Items in ${esc(sceneName(lootSc))}</h3><p class="muted">Sorted by <select id="lootBy"><option value="count" ${lootBy === 'count' ? 'selected' : ''}>how many containers can hold it</option><option value="value" ${lootBy === 'value' ? 'selected' : ''}>its value</option></select></p>
      <div class="facts">${list.map(x => `<span>${il(+x.i)}${x.rare ? ' <small class="muted">rare</small>' : ''}</span><span>${x.c} container${x.c > 1 ? 's' : ''}<br><small class="muted">${fmt(x.v)} OC each</small></span>`).join('')}</div>${mapBtn(lootSc, '', 'Open this place on the map')}`;
  }
  return head + `<h3>Look inside a place</h3><p><select id="lootSc" aria-label="Place"><option value="">Choose a place...</option>${opts.map(x => `<option value="${esc(x.slug)}" ${x.slug === lootSc ? 'selected' : ''}>${esc(sceneName(x.slug))} (${x.cnt})</option>`).join('')}</select></p>${body}</div>`;
};

// --- Power planner ---
let pwRows = lsGet('obs-power', []);
const wTxt = n => n >= 1000 ? +(n / 1000).toFixed(2) + ' kW' : Math.round(n) + ' W';
const powerOf = f => (f[5] || []).filter(e => e[1] > 0 && e[6] <= 0 && !(e[1] === 30 && e[2] < 0));   // exactly 30 W with no idle value is the game's default, not a real figure
// --- Skill XP page: the settings and what they mean for levelling ---
let XM = '';   // message after loading config files
const xsField = (g, r) => { const id = g.g + '/' + r[0], d = r[1], v = xv(id), ch = String(v) !== String(d);
  const inp = typeof d === 'boolean' ? `<input type="checkbox" data-xs="${id}" ${xb(id) ? 'checked' : ''}>` : typeof d === 'number' ? `<input type="number" step="any" data-xs="${id}" value="${esc(v)}" style="width:6.5em">` : `<input type="text" data-xs="${id}" value="${esc(v)}" style="width:12em">`;
  return `<label class="xsrow${ch ? ' chg' : ''}"><span>${esc(r[2])}${r[3] ? `<br><small class="muted">${esc(r[3])}</small>` : ''}</span><span>${inp}<br><small class="muted">default ${esc(d === '' ? 'empty' : d)}</small></span></label>`; };
const xsGroup = g => { const n = g.rows.filter(r => String(xv(g.g + '/' + r[0])) !== String(r[1])).length; return `<details class="xsgrp"${n ? ' open' : ''}><summary>${esc(g.title)}${n ? ` <b>${n} changed</b>` : ''}</summary><div class="xsgrid">${g.rows.map(r => xsField(g, r)).join('')}</div></details>`; };
const xlv = n => n >= 100 ? Math.round(n).toLocaleString() : n >= 10 ? (+n.toFixed(1)).toString() : (+n.toFixed(2)).toString();
const xCnt = (xp, per) => xp > 0 ? xlv(per / xp) : '-';
// XP of the n-th action of the day when each one pays a bit less than the one before
const xNth = (xp, d, n) => xp / (1 + d * (n - 1));
EXTRA.xp = function () {
  const N = xn, glob = XPT.glob, miss = [];
  const rowA = (what, xp, per, d, note) => `<tr><td>${what}${note ? `<br><small class="muted">${note}</small>` : ''}</td><td class="num">${xlv(xp)}</td><td class="num">${xCnt(xp, per)}</td>${d != null ? `<td class="num">${d > 0 ? xlv(xNth(xp, d, 10)) + ' / ' + xlv(xNth(xp, d, 25)) : 'same'}</td>` : '<td class="num">-</td>'}</tr>`;
  const head = '<thead><tr><th>Action</th><th class="num">XP</th><th class="num">Actions per level</th><th class="num">10th / 25th of the day</th></tr></thead>';
  // custom skills: level = 1 + XP / 1000, up to level 10
  const hm = N('hg/Skill.XpMultiplier'), hp = N('hg/Skill.XpPerTrade') * hm, hd = N('hg/Skill.DailyDiminishing');
  const sm = N('sl/Skill.XpMultiplier'), sT = N('sl/Skill.XpPerTheft') * sm, sL = N('sl/Skill.XpPerLockpick') * sm, ss = N('sl/Skill.XpWhenSeenShare'), sd = N('sl/Skill.DailyDiminishing'), sTr = N('sl/Skill.XpPerTrespassMinute') * sm;
  const cm = N('sv/Skill.XpMultiplier'), cp = N('sv/Skill.XpPerTrashContainer') * cm;
  const wH = N('wc/Skill.XpPerHit'), wW = N('wc/Skill.XpPerWood'), wL = N('wc/Skill.XpPerLevel'), wM = N('wc/Skill.MaxLevel');
  const bf = N('br/Rewards.XpFactor'), bff = N('br/Rewards.FailureXpFactor'), bFail = 0.65;
  const bOk = bf * 0.1 * bFail * glob, bNo = bf * 0.05 * bFail * bff * glob;
  const lpS = N('lp/Learning.SuccessMultiplier'), lpF = N('lp/Learning.FailureShare');
  const mine = 0.005 * N('xt/Activities.Mining') * glob;
  const act = [['Mining and chopping', 'xt/Activities.Mining', 'the game gives 0.005 levels per hit'], ['Jobs', 'xt/Activities.Jobs', 'more on top for jobs that need a higher skill'], ['Sauna', 'xt/Activities.Sauna', 'while you are in a hot sauna'], ['Drinking', 'xt/Activities.Drinking', 'drinks with alcohol'], ['Building', 'xt/Activities.Building', 'finishing a furniture blueprint']];
  const changed = xChanged(), live = GS.on && GS.ok;
  return `<div class="card wide"><h2>Skill XP</h2><div class="sub">XP settings of the Skills Pack and the skill mods, and what they mean for levelling</div>
    <p class="muted">These numbers are in the mods' config files (BepInEx\\config), not in your save, so a save cannot give them. Load them from the game while it runs, from the .cfg files, or type them in. They also drive the XP shown on recipe pages once <b>Skills Pack: XP Tiers</b> is switched on.</p>
    ${gsBar('XP settings')}
    <p><label class="dbmore" style="cursor:pointer">Load config files… <input type="file" id="xsFile" accept=".cfg,text/plain" multiple hidden></label> <button type="button" class="dbmore" data-xsreset ${changed ? '' : 'disabled'}>Reset all to defaults${changed ? ' (' + changed + ' changed)' : ''}</button> ${xpToggle()}</p>
    ${XM ? `<p class="muted" role="status">${esc(XM)}</p>` : ''}
    <p class="muted">Config files are in <code>Obenseuer\\BepInEx\\config</code>: JuanBerta.Obenseuer.XPTiers.cfg, Haggling, Stealth, Scavenger, BriberyPlus, LockpickLearning and com.juanberta.obenseuer.woodcutting.cfg. Pick all you have at once.</p>
    ${XSET.map(xsGroup).join('')}
    <h3>Skills with their own XP</h3>
    <p class="muted">Haggling, Stealth and Scavenging level by XP: 1000 XP is a level, from level 1 to level 10 (9000 XP). Fresh numbers: the first action of an in-game day, not drunk. Valuable or hard things pay up to 3 times the base.</p>
    <h4>Haggling</h4><div class="tblwrap"><table class="tbl">${head}<tbody>${rowA('A trade, smallest', hp, 1000, hd)}${rowA('A trade, biggest', hp * 3, 1000, hd)}</tbody></table></div>
    <h4>Stealth</h4><div class="tblwrap"><table class="tbl">${head}<tbody>${rowA('Theft, unseen, cheap item', sT * 0.5, 1000, sd)}${rowA('Theft, unseen, valuable item', sT * 3, 1000, sd)}${rowA('Theft, seen', sT * ss, 1000, sd, 'cheap item')}${rowA('Lockpick, unseen, easy lock', sL * 0.5, 1000, null)}${rowA('Lockpick, unseen, hard lock', sL * 3, 1000, null)}${rowA('Lockpick, seen', sL * 0.5 * ss, 1000, null, 'easy lock')}${rowA('A minute of trespassing unseen', sTr, 1000, null, `up to ${xlv(N('sl/Skill.MaxTrespassXpPerArea') * sm)} XP per area each day`)}</tbody></table></div>
    <h4>Scavenging</h4><div class="tblwrap"><table class="tbl">${head}<tbody>${rowA('A trash container, easy (trash can)', cp * 0.75, 1000, null, 'first time you open it that day')}${rowA('A trash container, hard (dumpster)', cp * 1.25, 1000, null)}</tbody></table></div>
    <h4>Woodcutting</h4><p>${xlv(wH)} XP for each hit and ${xlv(wW)} XP each time a tree or log gives wood. A level is ${xlv(wL)} XP, up to level ${wM}. That is ${xCnt(wH, wL)} hits per level when you only count hits, and about ${xlv((wM - 1) * wL / wH)} hits to reach level ${wM}.</p>
    <h3>The game's own skills, changed by the mods</h3>
    <div class="tblwrap"><table class="tbl"><thead><tr><th>Activity</th><th class="num">Times the game's XP</th><th>Note</th></tr></thead><tbody>${act.map(([n, id, note]) => `<tr><td>${n}</td><td class="num">${xlv(N('xt/' + id.split('/').pop()) * glob)}</td><td><small class="muted">${note}</small></td></tr>`).join('')}</tbody></table></div>
    <p>Mining and chopping: ${xlv(mine)} levels per hit, so about <b>${xCnt(mine, 1)} hits</b> raise the skill by a level.${glob !== 1 ? ` (Includes the global multiplier ${xlv(glob)}.)` : ''}</p>
    <p><b>Bribery:</b> at a 65% fail chance a success gives about ${xlv(bOk)} levels (${xCnt(bOk, 1)} tries per level) and a refusal ${xlv(bNo)} (${xCnt(bNo, 1)}). <b>Lockpicking:</b> opening a lock pays ${xlv(lpS)} times the game's XP, and every broken pick pays ${xlv(lpF)} of what a success pays (the game alone: 0.2).</p>
    <p class="muted">Crafting XP per recipe is on each recipe page and in the Levelling guide (switch on Skills Pack: XP Tiers).</p></div>`;
};
// --- Crime: washing stolen items (what the dishwashers do, per Dishwasher.cs) ---
let CR = lsGet('obs-crime', null) || {}; CR = { dw: CR.dw || '', sort: CR.sort || 'worth', dir: CR.dir === 1 ? 1 : -1, q: CR.q || '', n: +CR.n || 0, lim: 80 };
const crSave = () => lsSet('obs-crime', CR);
const crWashers = () => Object.entries(DB.furniture).filter(([, f]) => f[10] && f[10].d).sort((a, b) => a[1][10].d[1] - b[1][10].d[1]);
const crWash = (item, d, stk) => {
  const v = item[1], time = Math.max(d[2], Math.min(d[3], Math.floor(v * d[0]))), base = Math.max(0, Math.min(0.99, v * d[1]));
  const fail = failNow([0, '', 'Washing', 'Cleaning', 0, base, 0, [], [], [], [], [], 0, [1, 1, 0]]);
  return { v, time, base, fail, stk, worth: v * stk };
};
const CHARGEABLE = new Set([10570, 10590, 10720, 13980, 15250, 19180]);   // battery devices a Charger recharges
EXTRA.osrat = function () {
  const O = window.OBS_OSRAT, I = window.OBS_INDEX;
  if (!O || !I) return '<div class="card"><h2>OSRAT guide</h2><p class="muted">No OSRAT data loaded.</p></div>';
  const nameOf = {}; I.scenes.forEach(sc => { nameOf[sc.slug] = sc.name; });
  const places = Object.entries(O.nodes).map(([slug, ns]) => ({ slug, name: nameOf[slug] || slug, glows: ns.filter(n => n[2] === 0), story: ns.filter(n => n[2] === 2) }));
  const totalG = places.reduce((a, p) => a + p.glows.length, 0), totalS = places.reduce((a, p) => a + p.story.length, 0);
  const pl = p => `<a class="dbl" href="#/${encodeURIComponent(p.slug)}">${esc(p.name)}</a>`;
  let h = `<div class="card"><h2>OSRAT guide</h2>
  <p>The ${link('items', '10720', 'Osrat')} is a handheld device that picks up signals from the "other side". Near a signal it beeps and its lights climb; use it there and you cross into the wasteland, where something is waiting.</p>
  <h3>What it needs</h3><ul>
  <li>The Osrat itself, with charge in its AA batteries. When it runs low, recharge it in a ${link('furniture', '203', 'Charger')} (the same works for flashlights and other battery devices).</li>
  <li>The <b>Black amulet</b>, a task item. You find it in the same place as the Osrat, so pick up both (the Osrat's item page shows where). Krista Annina also offers an amulet in one of her conversations. Without the amulet the Osrat stays silent.</li>
  <li>The Osrat in your hands: it only reacts while it is equipped and visible.</li></ul>
  <h3>Red things: ${totalG} of them, each −10 SMV</h3>
  <p>A red thing (the game calls it a wasteland glow) is a small red light. Touch it once to lower your SMV by 10; then it is gone for good, and the game counts how many you collected. Each one has its own Osrat signal, so the Osrat beeps as you get close. On the map they are the red dots (layer "OSRAT: glows and signals").</p>
  <p>${places.filter(p => p.glows.length).sort((a, b) => b.glows.length - a.glows.length || a.name.localeCompare(b.name)).map(p => `${pl(p)} ×${p.glows.length}`).join(' · ')}</p>
  <h3>Signal spots with something on the other side: ${totalS}</h3>
  <p>These signals are part of the story: people and places you can only reach through the Osrat, such as the dead. Purple dashed circles on the map; the circle is about where the Osrat starts to react.</p>
  <ul>${places.flatMap(p => p.story.map(n => `<li><b>${esc(n[5])}</b> · ${pl(p)}</li>`)).join('')}</ul>
  <p class="muted">Names of the story spots come from the game files, not from the dialogue, so a few are rough (for example "Shadow blob"). Positions and counts are from the game data; some spots only switch on at a certain point of the story.</p></div>`;
  return h;
};
// Readable book kind: "Cooking Basic (Levels 0-3) (2)" -> "Cooking Basic (skill 0-3)"
const bookKind = nm => nm.replace(/_/g, ' ').replace(/(\s*\(\d+\)|\s+\d+)+$/, '').replace(/\(Levels (\d+-\d+)\)/, '(skill $1)').replace(/^\w/, c => c.toUpperCase());
let RSQ = '';
document.addEventListener('input', e => { if (e.target.id !== 'rsQ') return; RSQ = e.target.value; clearTimeout(rsT); rsT = setTimeout(() => { renderDetail(); const i = $('#rsQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
let rsT;
EXTRA.rsrc = function () {
  const B = DB.rb || [], C = DB.rc || {};
  const foc = (x, y, z) => '@' + x + ',' + z + (y != null ? ',' + y : '');
  const at = (sl, x, y, z, t) => `<a href="#" class="dbl" data-map="${esc(sl)}" data-q="" data-focus="${foc(x, y, z)}">${esc(t || 'map')}</a>`;
  const own = ow => ow ? ` <small class="bad">${/^(\?|Default .*)$/.test(ow) ? 'owned' : 'owned by ' + esc(ow)}, stealing</small>` : '';
  const chance = (mx, n) => mx > 0 && mx < n ? `1 random recipe out of ${n}` : `all ${n} recipes`;
  const pct = (mx, n) => mx > 0 && mx < n ? ` <small class="muted">(${Math.max(1, Math.round(mx / n * 100))}% chance it is this one)</small>` : '';
  // every way to learn one recipe
  const waysOf = rid => {
    const w = [];
    const cs = {}; (C[rid] || []).forEach(c => (cs[c[0]] = cs[c[0]] || []).push(c));
    Object.entries(cs).forEach(([sl, l]) => w.push({ sure: 1, sl, h: `<b>Card</b> in ${esc(sceneName(sl))}${l.length > 1 ? ' ×' + l.length : ''} · ${l.map(([, x, z, ow], i) => at(sl, x, null, z, l.length > 1 ? 'map ' + (i + 1) : 'map') + own(ow)).join(' · ')}` }));
    B.filter(b => b[7].includes(rid)).forEach(([sl, x, y, z, ow, nm, mx, ids]) => w.push({ sure: mx > 0 && mx < ids.length ? 0 : 1, sl, h: `<b>${esc(bookKind(nm))} book</b> in ${esc(sceneName(sl))} · ${at(sl, x, y, z)}${own(ow)} <small class="muted">· ${chance(mx, ids.length)}</small>${pct(mx, ids.length)}` }));
    spotsFor(rid).forEach(sp => w.push({ sure: 0, sl: sp[0], h: `<b>Daily spot</b> in ${esc(sceneName(sp[0]))} · ${at(sp[0], sp[1], sp[2], sp[3])}${own(sp[4])} <small class="muted">· ${dayPct(spotOdds(sp, rid))} chance a day it is this one</small>` }));
    (X.R[rid][16] || []).forEach(([bk, n, mx]) => w.push({ sure: mx > 0 && mx < n ? 0 : 1, sl: '', h: `<b>Read</b> ${il(bk)} <small class="muted">${mx > 0 && mx < n ? `teaches ${mx} random recipes out of ${n}` : 'teaches it'} · find or buy it, its page says where</small>` }));
    return w.sort((p, q) => q.sure - p.sure || sceneName(p.sl).localeCompare(sceneName(q.sl)));
  };
  const recBlock = rid => { if (!X.R[rid][12]) return `<li>${rl(rid)} <small class="good">no need to learn it: every workstation of its type shows it from the start</small></li>`; const w = waysOf(rid); return `<li>${rl(rid)}${w.length ? `<ul>${w.map(x => `<li>${x.h}</li>`).join('')}</ul>` : ' <small class="muted">no book, card or magazine found: it comes from a dialogue, mail or a task</small>'}</li>`; };
  const learnable = Object.values(X.R).filter(r => r[12]);
  let h = `<div class="card"><h2>Recipe sources</h2>
  <p>Recipes marked "must be learned" only appear at a workstation once you know them. There are four ways to learn one:</p>
  <ul><li><b>Recipe card</b>: lying somewhere, teaches one recipe for sure.</li>
  <li><b>Recipe book</b>: lying somewhere, teaches <b>one random recipe</b> from a list. The pick is redone each time the book respawns, so you can come back. Many lists also hold recipes everyone has from the start, which teach nothing new.</li>
  <li><b>Daily recipe spot</b>: a table or shelf where a new card or book appears about once a day (usually 80% chance), one random pick from its own list. These are the best places to farm a recipe.</li>
  <li><b>Book or magazine</b> you carry and read from your inventory.</li></ul>
  <p>Owned ones count as stealing. Each "map" link opens the place and zooms to the exact spot. Search a recipe below to see every place it comes from.</p>
  <p><input id="rsQ" type="search" placeholder="Where do I learn… e.g. certificate, soup, beer" value="${esc(RSQ)}" autocomplete="off" aria-label="Search a recipe" style="width:min(100%,32em)"></p>`;
  const q = RSQ.trim().toLowerCase();
  if (q) {
    const hits = Object.values(X.R).filter(r => r[1].toLowerCase().includes(q)).sort((a, c) => c[12] - a[12] || a[1].localeCompare(c[1]));
    h += `<h3>${hits.length} recipe${hits.length === 1 ? '' : 's'} matching "${esc(RSQ)}"</h3>${hits.length ? `<ul>${hits.slice(0, 60).map(r => recBlock(r[0])).join('')}</ul>${hits.length > 60 ? '<p class="muted">First 60 shown; type more to narrow it down.</p>' : ''}` : '<p class="muted">No recipe matches.</p>'}`;
    return h + '</div>';
  }
  // certificates first
  const CERT = learnable.filter(r => /Certificate of Authenticity/.test(r[1])).map(r => r[0]);
  if (CERT.length) {
    const fb = B.filter(b => b[7].some(i => CERT.includes(i)));
    const fs = (DB.rsp || []).filter(sp => CERT.some(i => spotOdds(sp, i) > 0));
    h += `<h3>Certificates of Authenticity (forgery)</h3><p>Some shops only buy gold and silver items with a ${link('items', '19030', 'Certificate of Authenticity')}. You forge them at a paperwork station with the Special modifier. All ${CERT.length} recipes come from these places:</p><ul>`;
    fs.forEach(sp => { const pc = CERT.reduce((a, i) => a + spotOdds(sp, i), 0); h += `<li><b>Daily spot</b> in ${esc(sceneName(sp[0]))}${own(sp[4])} ${at(sp[0], sp[1], sp[2], sp[3])}<br><small class="muted">a new ${esc(spotDesc(sp))} about once a day; about ${dayPct(pc)} chance a day of a certificate recipe.</small></li>`; });
    fb.forEach(([sl, x, y, z, ow, nm, mx, ids]) => { h += `<li><b>${esc(bookKind(nm))} book</b> in ${esc(sceneName(sl))}${own(ow)} ${at(sl, x, y, z)}<br><small class="muted">teaches ${chance(mx, ids.length)}; ${ids.filter(i => CERT.includes(i)).length} of them are certificates (all ${CERT.length}). It picks again when it respawns, so you can come back for others.</small></li>`; });
    const mags = {}; CERT.forEach(id => (X.R[id][16] || []).forEach(([bk, n, mx]) => { (mags[bk] = mags[bk] || { n, mx, c: 0 }).c++; }));
    Object.entries(mags).forEach(([bk, o]) => { h += `<li><b>Read</b> ${il(bk)}<br><small class="muted">teaches ${o.mx} random recipes out of ${o.n}; ${o.c} of them are certificates (silver only).</small></li>`; });
    const cm = learnable.find(r => r[1] === 'Counterfeit Money');
    if (cm && (C[cm[0]] || []).length) h += `<li><b>Related:</b> the ${rl(cm[0])} recipe is a one-time card (Printing Plates) in ${C[cm[0]].map(([sl, x, z]) => esc(sceneName(sl)) + ' ' + at(sl, x, null, z)).join(', ')}.</li>`;
    h += `</ul><p class="muted">Search "certificate" above for each recipe one by one.</p>`;
  }
  // by place
  const places = {};
  const P = sl => places[sl] || (places[sl] = { cards: [], books: [] });
  Object.entries(C).forEach(([id, cs]) => cs.forEach(([sl, x, z, ow]) => { if (X.R[id]) P(sl).cards.push([+id, x, z, ow]); }));
  B.forEach(b => P(b[0]).books.push(b));
  (DB.rsp || []).forEach(sp => (P(sp[0]).spots = P(sp[0]).spots || []).push(sp));
  h += `<h3>By place</h3><p class="muted">Open a place to see each card and book in it. Cards tell you the exact recipe; books list what they might teach.</p>`;
  Object.keys(places).sort((a, c) => sceneName(a).localeCompare(sceneName(c))).forEach(sl => {
    const pc = places[sl];
    const parts = [pc.cards.length ? pc.cards.length + ' card' + (pc.cards.length > 1 ? 's' : '') : '', pc.books.length ? pc.books.length + ' book' + (pc.books.length > 1 ? 's' : '') : '', pc.spots ? pc.spots.length + ' daily spot' + (pc.spots.length > 1 ? 's' : '') : ''].filter(Boolean).join(', ');
    h += `<details><summary><b>${esc(sceneName(sl))}</b> · ${parts}</summary>`;
    if (pc.spots) h += `<p><b>Daily recipe spots</b> <small class="muted">(a new random card or book about once a day)</small></p><ul>${pc.spots.map(sp => { const cs = [...new Set(sp[7].filter(e => e[0] === 'c').map(e => e[1]))].filter(i => X.R[i]); const bs = sp[7].filter(e => e[0] === 'b'); return `<li>${esc(spotDesc(sp))}${own(sp[4])} ${at(sp[0], sp[1], sp[2], sp[3])} <small class="muted">· ${dayPct(sp[5])} a day</small><details><summary><small>Can give</small></summary>${cs.length ? ul(cs.map(rl)) : ''}${bs.map(e => `<p class="muted">${esc(tagName(e[1]))} book: one of</p>${ul(e[3].filter(i => X.R[i] && X.R[i][12]).map(rl))}`).join('')}</details></li>`; }).join('')}</ul>`;
    if (pc.cards.length) h += `<p><b>Recipe cards</b></p><ul>${pc.cards.sort((a, c) => X.R[a[0]][1].localeCompare(X.R[c[0]][1])).map(([id, x, z, ow]) => `<li>${rl(id)}${own(ow)} ${at(sl, x, null, z)}</li>`).join('')}</ul>`;
    if (pc.books.length) h += `<p><b>Recipe books</b> <small class="muted">(each teaches one random recipe from its list)</small></p><ul>${pc.books.map(([, x, y, z, ow, nm, mx, ids]) => { const rs = ids.filter(i => X.R[i]).sort((a, c) => X.R[a][1].localeCompare(X.R[c][1])); const need = rs.filter(i => X.R[i][12]); return `<li>${esc(bookKind(nm))} book${own(ow)} ${at(sl, x, y, z)}<details><summary><small>Can teach ${chance(mx, rs.length)}${need.length < rs.length ? ` · ${need.length} of them must be learned` : ''}</small></summary>${need.length ? ul(need.map(rl)) : '<p class="muted">None that must be learned.</p>'}${need.length < rs.length ? `<p class="muted">The other ${rs.length - need.length} are recipes you already have from the start, so drawing one of them teaches nothing new.</p>` : ''}</details></li>`; }).join('')}</ul>`;
    h += `</details>`;
  });
  // readables
  const rd = {}; Object.values(X.R).forEach(r => (r[16] || []).forEach(([bk, n, mx]) => { (rd[bk] = rd[bk] || { n, mx, c: 0 }).c++; }));
  h += `<h3>Books and magazines to read</h3>${ul(Object.entries(rd).sort((a, c) => c[1].c - a[1].c).map(([bk, o]) => `${il(bk)} <small class="muted">${o.mx > 0 && o.mx < o.c ? `teaches ${o.mx} random recipes out of ${o.c}` : `teaches ${o.c} recipes`}</small>`))}`;
  h += `<p class="muted">From the game files (every recipe book and card placed in the scenes). Recipes given by dialogue, mail or tasks are not in this data.</p>`;
  return h + '</div>';
};
EXTRA.crime = function () {
  const ws = crWashers(); if (!ws.length) return '<div class="card"><h2>Crime</h2><p class="muted">No dishwasher data found.</p></div>';
  const cur = ws.find(([id]) => id === CR.dw) || ws[0], d = cur[1][10].d, [per, , mn, mx, wl, bl, powder] = d;
  const pid = DB.items[powder] ? powder : null, pOC = pid ? DB.items[pid][1] : 0;
  const ok = it => it[1] > 0 && !it[2].some(c => bl.includes(c)) && (!wl.length || it[2].some(c => wl.includes(c))) && !it[2].includes('Money');
  const all = Object.entries(DB.items).filter(([, it]) => ok(it)).map(([id, it]) => Object.assign({ id, it }, crWash(it, d, Math.max(1, it[4] || 1))));
  const q = CR.q.trim().toLowerCase(), pool = q ? all.filter(x => x.it[0].toLowerCase().includes(q)) : all;
  const hourOf = x => x.worth * (1 - x.fail) / x.time;
  const cols = { name: ['Item', x => x.it[0].toLowerCase()], v: ['Value', x => x.v], stk: ['Stack', x => x.stk], time: ['Time', x => x.time], fail: ['Fail', x => x.fail], worth: ['Full stack', x => x.worth], hour: ['Per hour', hourOf] };
  const col = cols[CR.sort] || cols.worth, dir = CR.sort === 'name' && CR.dirSet !== 1 ? 1 : CR.dir;
  const sorted = pool.slice().sort((a, b) => { const x = col[1](a), y = col[1](b); return (x < y ? -1 : x > y ? 1 : 0) * dir || b.worth - a.worth; });
  const pg = pager('cr', sorted.length, JSON.stringify([CR.sort, dir, CR.q, CR.dw]));
  const rows = sorted.slice(pg.a, pg.b);
  const pick = CR.n ? all.find(x => x.id === String(CR.n)) : null;
  const cmp = ws.map(([id, f]) => `<span>${link('stations', id, f[0])}</span><span>fails ${+(f[10].d[1] * 100).toFixed(3)}% per OC of item value${id === cur[0] ? ' · <b>picked</b>' : ''}</span>`).join('');
  const calc = `<h3>Wash calculator</h3><p><select id="crItem" aria-label="Item to wash"><option value="">Pick an item…</option>${all.slice().sort((a, b) => a.it[0].localeCompare(b.it[0])).map(x => `<option value="${x.id}" ${pick && pick.id === x.id ? 'selected' : ''}>${esc(x.it[0])}</option>`).join('')}</select></p>${pick ? (() => { const a = pick, w = crWash(a.it, d, 1);
    return `<div class="facts"><span>Item value</span><span>${num(a.v)} OC each, ${num(a.stk)} in a full stack (${num(a.worth)} OC)</span><span>Time</span><span>${hrs(a.time)} for the whole stack, however many you put in</span><span>Fail chance</span><span>${Math.round(a.base * 1000) / 10}% base, <b>${Math.round(a.fail * 1000) / 10}%</b> at your Cleaning ${lvlOf('Cleaning')}</span><span>Powder</span><span>1 ${pid ? il(pid) : 'Dishwasher powder'}${pOC ? ` (worth ${num(pOC)} OC)` : ''} for each wash</span>${a.fail > 0 ? `<span>Washes to clean one stack</span><span>about ${+(1 / (1 - a.fail)).toFixed(2)} on average</span>` : ''}</div>`; })() : '<p class="muted">Pick an item to see the time and chance for one wash.</p>'}`;
  return `<div class="card wide"><h2>Crime</h2><div class="sub">Washing stolen items</div>
    <h3>How washing works</h3>
    <p>A dishwasher removes the owner from <b>stolen</b> items. Items you own are ignored, and so are ${bl.map(esc).join(' and ') || 'nothing'}.</p>
    <p>Each wash uses 1 ${pid ? il(pid) : 'Dishwasher powder'}, trains Cleaning, and takes the whole stack of one item at once. The stack size does not change the time or the fail chance, only the item's value does.</p>
    <p>Time is ${num(per)} s per OC of the item's value (at least ${hrs(mn)}, at most ${hrs(mx)}). The fail chance is the item's value times a rate per OC, at most 99%.</p>
    <p>A failed wash gives the items back and they stay stolen, so a fail costs you the powder and the time, not the items.</p>
    <h3>Dishwashers</h3><div class="facts">${cmp}</div>
    <p>Calculate for: <select id="crDw" aria-label="Dishwasher">${ws.map(([id, f]) => `<option value="${id}" ${id === cur[0] ? 'selected' : ''}>${esc(f[0])}</option>`).join('')}</select> · Your Cleaning: ${skillSelect('Cleaning')}</p>
    ${calc}
    <h3>Which items to wash</h3>
    <p><input id="crQ" type="search" placeholder="Search items…" value="${esc(CR.q)}" autocomplete="off" aria-label="Search items"> <small class="muted">Click a column title to sort. Click it again to flip the order.</small></p>
    ${pg.bar}<div class="tblwrap"><table class="tbl"><thead><tr>${Object.entries(cols).map(([k, c]) => `<th scope="col" class="${k === 'name' ? '' : 'num'}"><button type="button" class="sortb${CR.sort === k ? ' on' : ''}" data-crcol="${k}">${c[0]}${CR.sort === k ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr><td>${il(x.id)}</td><td class="num">${num(x.v)}</td><td class="num">${num(x.stk)}</td><td class="num">${hrs(x.time)}</td><td class="num">${Math.round(x.fail * 100)}%</td><td class="num">${num(x.worth)}</td><td class="num">${num(Math.round(x.worth * (1 - x.fail) / x.time * 3600))}</td></tr>`).join('')}</tbody></table></div>
    ${pg.bar}<p class="muted">Values are the items' base values in OC, which is what the washing time and fail chance use; what a shop pays differs. Worth = value times the biggest stack. Per hour = what a full stack is worth for each hour of washing, counting the washes that fail and have to be repeated. Fail chance uses your Cleaning level and no workstation quality (dishwashers have none).</p>
    <h3>Tips</h3><p>Wash big stacks of cheap items: the time and fail chance follow the price of one item, so 99 cheap items cost the same time and powder as 1.</p><p>Expensive single items take long and fail often. Raise Cleaning first, or use the dishwasher with the lower fail rate.</p><p>Load the washer with several different stolen items: it makes one wash for each, and each needs its own powder.</p><p>A washer is a crafting station, so it also needs the power and space the Workstations page lists for it.</li></p></div>`;
};
EXTRA.power = function () {
  const users = Object.entries(DB.furniture).filter(([, f]) => powerOf(f).length).sort((a, b) => a[1][0].localeCompare(b[1][0]));
  const gens = Object.entries(DB.furniture).filter(([, f]) => (f[5] || []).some(e => e[6] > 0)).sort((a, b) => a[1][0].localeCompare(b[1][0]));
  let use = 0, idle = 0, kwh = 0; const rows = pwRows.filter(p => DB.furniture[p.id]).map((p, i) => {
    const f = DB.furniture[p.id], e = powerOf(f).filter(x => x[0] === 0)[0] || powerOf(f)[0], u = e[1] * p.q, id_ = (e[2] >= 0 ? e[2] : 0) * p.q;
    use += u; idle += id_; kwh += (u * p.h + id_ * (24 - p.h)) / 1000;
    return `<tr><td>${link('furniture', p.id, f[0])}<br><small class="muted">${e[0] === 0 ? 'electric' : 'power'} ${wTxt(e[1])}${e[2] >= 0 ? ', ' + wTxt(e[2]) + ' idle' : ''}</small></td>
      <td><input type="number" min="1" max="99" value="${p.q}" data-pwq="${i}" style="width:5.5em" aria-label="How many"></td>
      <td><input type="number" min="0" max="24" step="0.5" value="${p.h}" data-pwh="${i}" style="width:5.5em" aria-label="Hours running per day"></td>
      <td>${wTxt(u)}</td><td><button type="button" class="dbmore" data-pwdel="${i}" aria-label="Remove">x</button></td></tr>`;
  });
  const gl = gens.map(([id, f]) => { const g = f[5].filter(e => e[6] > 0).reduce((s, e) => s + e[6], 0), e = f[5].find(x => x[6] > 0); return { id, f, g, e }; }).filter(x => x.g > 0);
  const need = use;
  const genRows = gl.map(x => `<span>${link('furniture', x.id, x.f[0])}<br><small class="muted">${KINDS[x.e[0]] || ''} - makes ${wTxt(x.g)}${x.e[3] || (x.e[4] || []).length ? ' - fuel: ' + esc((x.e[4] || []).join(', ') || 'fuel') : ''}</small></span><span>${need > 0 ? Math.ceil(need / x.g) + ' needed' : '-'}</span>`).join('');
  return `<div class="card wide"><h2>Power planner</h2><div class="sub">How much electricity your machines draw and how many generators you need</div>
    <p class="muted">Add the machines you plan to run. Numbers are the game's own use per machine (machines that only carry the game's default 30 W are left out); the in-game price of electricity is not in the game files, so cost is shown as energy only.</p>
    <p><select id="pwAdd" aria-label="Add a machine"><option value="">Add a machine...</option>${users.map(([id, f]) => `<option value="${id}">${esc(f[0])} (${wTxt(powerOf(f)[0][1])})</option>`).join('')}</select></p>
    ${rows.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Machine</th><th>How many</th><th>Hours a day</th><th>Draw</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
    <dl class="kv"><dt>Total draw</dt><dd><b>${wTxt(use)}</b> when everything runs</dd><dt>Idle draw</dt><dd>${wTxt(idle)} when they stand by</dd><dt>Energy per day</dt><dd>${fmt(kwh)} kWh</dd></dl>
    <h3>Generators</h3><div class="facts">${genRows}</div><p class="muted">Counts how many of each generator it takes to cover the total draw.</p>` : '<p class="muted">Nothing added yet.</p>'}</div>`;
};

// --- Patch changes: what changed between two game versions (data/changes.json, written by tools/build_changes.py) ---
let chData;
EXTRA.diff = function () {
  if (chData === undefined) { chData = null; fetch('data/changes.json?v=1').then(r => r.ok ? r.json() : null).then(j => { chData = j || {}; if (V.sec === 'diff') renderDetail(); }).catch(() => { chData = {}; if (V.sec === 'diff') renderDetail(); }); }
  const c = chData;
  if (!c) return '<div class="card"><h2>Patch changes</h2><p class="muted">Loading...</p></div>';
  if (!c.to) return `<div class="card"><h2>Patch changes</h2><p>No game update has been compared yet.</p><p class="muted">When the game updates, the data is rebuilt and compared with the old version, and what was added, removed or changed (items, recipes, shop prices) is listed here.</p></div>`;
  const sec = (title, o) => !o || !(o.added.length + o.removed.length + o.changed.length) ? '' : `<h3>${title}</h3>
    ${o.added.length ? `<p><b>Added - ${o.added.length}</b></p><div class="tags">${o.added.map(a => `<span class="tag">${esc(a[1])}</span>`).join('')}</div>` : ''}
    ${o.removed.length ? `<p><b>Removed - ${o.removed.length}</b></p><div class="tags">${o.removed.map(a => `<span class="tag">${esc(a[1])}</span>`).join('')}</div>` : ''}
    ${o.changed.length ? `<p><b>Changed - ${o.changed.length}</b></p><div class="facts">${o.changed.slice(0, 200).map(x => `<span>${esc(x[1])}</span><span>${x[2].map(d => `<small class="muted">${esc(d[0])}</small> ${esc(d[1])} &rarr; ${esc(d[2])}`).join('<br>')}</span>`).join('')}</div>` : ''}`;
  return `<div class="card wide"><h2>Patch changes</h2><div class="sub">Version ${esc(c.from.version || '?')} to ${esc(c.to.version || '?')}${c.to.updated ? ' - ' + esc(c.to.updated) : ''}</div>${sec('Items', c.items)}${sec('Recipes', c.recipes)}${sec('Furniture', c.furniture)}${sec('Shops', c.vendors)}</div>`;
};
// events for the new pages
document.addEventListener('click', e => {
  if (e.target.closest('[data-invload]')) { const inv = parseInv(($('#invText') || {}).value); if (inv) { invData = inv; lsSet('obs-inv', inv); invMsg = 'Inventory loaded.'; } else invMsg = 'That is not an inventory from the mod.'; renderDetail(); return; }
  if (e.target.closest('[data-invclear]')) { invData = null; invMsg = ''; try { localStorage.removeItem('obs-inv'); } catch (_) {} renderDetail(); return; }
  if (e.target.closest('[data-tcreset]')) { tcSel = {}; tcApt = {}; lsSet('obs-tc', tcSel); lsSet('obs-tcapt', tcApt); renderDetail(); return; }
  if (e.target.closest('[data-tcclear]')) { tcSave = null; tcMsg = ''; try { localStorage.removeItem('obs-tcsave'); } catch (_) {} renderDetail(); return; }
  if (e.target.closest('[data-tcmax]')) { TU.cats.forEach((c, i) => { const t = upBy(i).filter(u => u[1] > 0); if (t.length) tcSel[i] = [(tcSel[i] || [0, 0])[0], t[t.length - 1][1]]; }); lsSet('obs-tc', tcSel); renderDetail(); return; }
  const d = e.target.closest('[data-pwdel]'); if (d) { pwRows.splice(+d.dataset.pwdel, 1); lsSet('obs-power', pwRows); renderDetail(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'invMine') { invOnlyMine = t.checked; renderDetail(); }
  else if (t.id === 'lvSk') { lvSk = t.value; lsSet('obs-lvsk', lvSk); renderDetail(); }
  else if (t.dataset && t.dataset.tc != null) { const i = t.dataset.tc, cur = tcSel[i] || [0, 0]; cur[+t.dataset.w] = +t.value; tcSel[i] = cur; lsSet('obs-tc', tcSel); renderDetail(); }
  else if (t.dataset && t.dataset.apt != null) { const v = +t.value; if (v < 0) delete tcApt[t.dataset.apt]; else tcApt[t.dataset.apt] = v; lsSet('obs-tcapt', tcApt); renderDetail(); }
  else if (t.id === 'tcFile') {
    const f = t.files && t.files[0]; if (!f) return;
    readPicked(f).then(text => { if (!window.TenSave) throw new Error('The save reader did not load. Reload the page.'); tcSave = window.TenSave.parse(text); lsSet('obs-tcsave', tcSave); tcMsg = 'Save loaded.'; })
      .catch(err => { tcMsg = 'Could not read that file: ' + (err && err.message ? err.message : err); }).then(() => renderDetail());
  }
  else if (t.id === 'lootSc') { lootSc = t.value; lsSet('obs-lootsc', lootSc); renderDetail(); }
  else if (t.id === 'lootBy') { lootBy = t.value; renderDetail(); }
  else if (t.dataset && t.dataset.xs) { const id = t.dataset.xs, d = XDEF[id]; XS[id] = typeof d === 'boolean' ? t.checked : typeof d === 'number' ? (isFinite(+t.value) && t.value.trim() !== '' ? +t.value : d) : t.value; xsSave(); xpPools = null; XM = ''; renderDetail(); }
  else if (t.id === 'xsFile') { const fs = Array.from(t.files || []); Promise.all(fs.map(f => f.text().then(x => [f.name, xsFromFile(f.name, x)]))).then(rs => { const ok = rs.filter(r => r[1]), bad = rs.filter(r => !r[1]); xpPools = null; XM = (ok.length ? `Read ${ok.reduce((a, r) => a + r[1], 0)} settings from ${ok.length} file${ok.length > 1 ? 's' : ''}. ` : '') + (bad.length ? `Not recognised: ${bad.map(r => r[0]).join(', ')}.` : ''); renderDetail(); }); }
  else if (t.id === 'crDw') { CR.dw = t.value; crSave(); renderDetail(); }
  else if (t.id === 'crItem') { CR.n = +t.value || 0; crSave(); renderDetail(); }
  else if (t.id === 'crQ') { CR.q = t.value; crSave(); renderDetail(); }
  else if (t.id === 'pwAdd') { if (t.value) { pwRows.push({ id: t.value, q: 1, h: 8 }); lsSet('obs-power', pwRows); renderDetail(); } }
  else if (t.dataset && t.dataset.pwq != null) { pwRows[+t.dataset.pwq].q = Math.max(1, Math.min(99, Math.round(+t.value || 1))); lsSet('obs-power', pwRows); renderDetail(); }
  else if (t.dataset && t.dataset.pwh != null) { pwRows[+t.dataset.pwh].h = Math.max(0, Math.min(24, +t.value || 0)); lsSet('obs-power', pwRows); renderDetail(); }
});

// ---------- routing ----------
const isDb = () => /^#\/db(\/|$)/.test(location.hash);
async function route() {
  if (!isDb()) { document.body.classList.remove('dbmode'); return; }
  document.body.classList.add('dbmode');
  $('#dbBtn').classList.add('on');
  const raw = location.hash.slice(2), qi = raw.indexOf('?'), qs = qi < 0 ? '' : raw.slice(qi + 1);
  const [, sec, key] = (qi < 0 ? raw : raw.slice(0, qi)).split('/').map(decodeURIComponent);
  const s = SECTIONS.some(x => x[0] === sec) ? sec : 'items';
  if (!DB) { $('#dbDetail').innerHTML = '<div class="card"><p>Opening the files…</p></div>'; try { await load(); } catch (e) { $('#dbDetail').innerHTML = '<div class="card"><h2>Could not load data/db.js</h2><p class="muted">Run tools/build_db.py.</p></div>'; return; } }
  const changed = s !== V.sec || !V.init, bare = BARE.has(s);
  V.sec = s; V.key = key ?? null;
  document.body.classList.toggle('dbpick', V.key != null || bare);   // phones: show the list or the entry, not both
  if (changed) { Object.assign(V, FRESH, SAVED[s] || {}); V.lim = 300; }
  const applied = !!qs && (changed || qs !== qsOf()); if (applied) applyQs(qs);
  V.init = true;
  if (bare || changed || applied || !$('#dbList')) renderSide(); else renderList();
  renderDetail();
  const on = $('#dbList .row.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  document.title = 'Obenseuer Loot Map · ' + SECTIONS.find(x => x[0] === s)[1];
  syncUrl();
}
function leave(slug, q, focus) {
  document.body.classList.remove('dbmode'); $('#dbBtn').classList.remove('on'); document.title = 'Obenseuer Loot Map';
  history.pushState(null, '', '#/' + slug);
  window.OBS_MAP && window.OBS_MAP.show(slug, q, focus);
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-skillreset]')) { skillLv = {}; try { localStorage.removeItem('obs-skills'); } catch (_) {} clearRP(); renderDetail(); return; }
  const cp = e.target.closest('[data-copypage]');
  if (cp) { const u = location.href, done = () => { cp.textContent = 'Link copied'; setTimeout(() => { cp.textContent = 'Copy link'; }, 1800); };
    try { navigator.clipboard.writeText(u).then(done, () => fallbackCopy(u, done)); } catch (_) { fallbackCopy(u, done); } return; }
  const cl = e.target.closest('[data-copylink]');
  if (cl) { const link = shareLink(), done = () => { cl.textContent = 'Link copied'; setTimeout(() => { cl.textContent = 'Copy share link'; }, 1800); };
    try { navigator.clipboard.writeText(link).then(done, () => fallbackCopy(link, done)); } catch (_) { fallbackCopy(link, done); } return; }
  if (e.target.closest('[data-print]')) { window.print(); return; }
  if (e.target.closest('[data-listnew]')) { const n = prompt('Name of the new list'); if (n && n.trim()) { listNew(n); renderDetail(); } return; }
  if (e.target.closest('[data-listren]')) { const L = listsLoad(), n = prompt('New name for this list', L.active), nn = (n || '').trim().slice(0, 40); if (nn && nn !== L.active && !L.lists[nn]) { L.lists[nn] = shopGet(); delete L.lists[L.active]; L.active = nn; shopMem = null; shopSave(); renderDetail(); } return; }
  if (e.target.closest('[data-listdel]')) { const L = listsLoad(); if (confirm('Delete the list "' + L.active + '"?')) { doneClear(); delete L.lists[L.active]; if (!Object.keys(L.lists).length) L.lists['My list'] = {}; L.active = Object.keys(L.lists)[0]; shopMem = null; shopSave(); shopBadge(); renderDetail(); } return; }
  const cm = e.target.closest('[data-copymod]');
  if (cm) { const done = () => { cm.textContent = 'Copied ✓'; setTimeout(() => { cm.textContent = 'Copy list for the mod'; }, 1800); };
    try { navigator.clipboard.writeText(modCode).then(done, () => fallbackCopy(modCode, done)); } catch (_) { fallbackCopy(modCode, done); } return; }
  const fq = e.target.closest('[data-fcq]');
  if (fq) { e.preventDefault(); fcSet(fq.dataset.fcq, fcQty(fq.dataset.fcq) + (+fq.dataset.d || 1)); renderDetail(); return; }
  const sb = e.target.closest('[data-shop]');
  if (sb) {
    e.preventDefault(); const v = sb.dataset.shop;
    if (v === 'clear') { doneClear(); shopMem = {}; shopSave(); shopBadge(); } else shopChange(v, +sb.dataset.d || 1);
    if (V.sec === 'list') renderDetail(); else document.querySelectorAll('.shopwrap').forEach(w => { if (w.dataset.rid === v) w.innerHTML = shopCtl(v); });
    return;
  }
  const ko = e.target.closest('[data-pref]');
  if (ko) { const [id, how] = ko.dataset.pref.split(':'); shopOpt().pref[id] = how; optSave(); renderDetail(); return; }
  const sc = e.target.closest('[data-col]');
  if (sc) { const k = sc.dataset.col; if (V.col === k) V.dir = -V.dir; else { V.col = k; V.dir = k === 'name' ? 1 : -1; } renderDetail(); syncUrl(); return; }
  const tr = e.target.closest('tr[data-go]');
  if (tr && !e.target.closest('a')) { location.hash = '#/db/items/' + tr.dataset.go; return; }
  const m = e.target.closest('[data-map]'); if (m) { e.preventDefault(); leave(m.dataset.map, m.dataset.q, m.dataset.focus); return; }
  const c = e.target.closest('#dbDetail [data-cat]');
  if (c) { e.preventDefault(); V.sec = 'items'; V.q = ''; V.f = c.dataset.cat; V.e = ''; V.e2 = ''; V.min = ''; if (['eh', 'el', 'ep'].includes(V.sort)) V.sort = 'name'; V.key = null; history.pushState(null, '', '#/db/items'); renderSide(); renderDetail(); }
});
// Region tabs leave the database and go back to the map.
$('#regionTabs').addEventListener('click', e => { if (isDb() && e.target.closest('[data-region]')) { document.body.classList.remove('dbmode'); $('#dbBtn').classList.remove('on'); history.replaceState(null, '', '#/'); } }, true);
function fallbackCopy(t, ok) { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok(); } catch (_) { } a.remove(); }
document.addEventListener('change', e => { const q = e.target.closest('[data-shopset]'); if (q) { shopSet(q.dataset.shopset, q.value); if (V.sec === 'list') renderDetail(); else document.querySelectorAll('.shopwrap').forEach(w => { if (w.dataset.rid === q.dataset.shopset) w.innerHTML = shopCtl(q.dataset.shopset); }); return; }
  const bsk = e.target.closest('#bestSk'); if (bsk) { bestSk = bsk.value; renderDetail(); return; }
  const alc = e.target.closest('#alcSort, #alcW, #alcAll');
  if (alc) { alcOpt = { w: $('#alcW').value, sort: $('#alcSort').value, all: $('#alcAll').checked }; lsSet('obs-alc', alcOpt); renderDetail(); return; }
  const bse = e.target.closest('#bestEst'); if (bse) { bestEst = bse.checked; renderDetail(); return; }
  const sk = e.target.closest('[data-skill]'); if (sk) { setSkill(sk.dataset.skill, +sk.value); return; }
  const stn = e.target.closest('[data-station]'); if (stn) { setStation(stn.dataset.station, stn.value); return; }
  if (e.target.closest('[data-xptiers]')) { setXpOn(e.target.checked); return; }
  const mo = e.target.closest('[data-modon]'); if (mo) { setMod(mo.dataset.modon, mo.checked); return; }
  if (e.target.closest('[data-knownonly]')) { knownOnly = e.target.checked; try { localStorage.setItem('obs-known', knownOnly ? '1' : '0'); } catch (x) {} clearRP(); if (V.sec === 'recipes' || V.sec === 'items' || V.sec === 'rtable') renderList(); renderDetail(); return; }
  const hl = e.target.closest('[data-hagl]'); if (hl) { setHagLvl(Math.max(0, Math.min(10, Math.round(+hl.value || 0)))); return; }
  const si = e.target.closest('[data-skillin]'); if (si) { setSkill(si.dataset.skillin, Math.max(0, Math.min(10, Math.round(+si.value || 0)))); return; }
  const sf = e.target.closest('[data-saveinput]'); if (sf) { if (sf.files.length) loadSaves([...sf.files]); return; }
  const lp = e.target.closest('[data-listpick]'); if (lp) { listSwitch(lp.value); renderDetail(); return; } const dn = e.target.closest('[data-done]'); if (dn) { setDone(dn.dataset.done, dn.checked); renderDetail(); return; } const sa = e.target.closest('[data-shopalts]'); if (sa) { shopOpt().alts = +sa.value; optSave(); renderDetail(); return; } const pz = e.target.closest('[data-prison]'); if (pz) { prisonOk = pz.checked; try { localStorage.setItem('obs-prison', prisonOk ? '1' : '0'); } catch (_) {} for (const k in sellersMemo) delete sellersMemo[k]; for (const k in buyersMemo) delete buyersMemo[k]; clearRP(); renderDetail(); return; } const sd = e.target.closest('[data-shopday]'); if (sd) { shopOpt().day = +sd.value; optSave(); renderDetail(); return; } const sh = e.target.closest('[data-shophour]'); if (sh) { shopOpt().hour = +sh.value; optSave(); renderDetail(); return; } const sb = e.target.closest('[data-shopbuy]'); if (sb) { shopOpt().shop = sb.value; optSave(); renderDetail(); return; } const ss = e.target.closest('[data-shopstops]'); if (ss) { shopOpt().stops = ss.value; optSave(); renderDetail(); return; } const rp = e.target.closest('[data-recpick]'); if (rp) { shopOpt().rec[rp.dataset.recpick] = rp.value; optSave(); renderDetail(); return; } const sv = e.target.closest('[data-shopview]'); if (sv) { const so = shopOpt(); so.view = sv.value; optSave(); renderDetail(); return; } const m = e.target.closest('[data-shopmode]'); if (m) { shopOpt().mode = m.value; optSave(); renderDetail(); } });
window.addEventListener('hashchange', () => { route(); setReport(); });
// footer: game version, theme switch
fetch('data/meta.json?v=1').then(r => r.json()).then(m => {
  const g = $('#gver'); if (g && m.version) g.textContent = ' · Game version ' + m.version + (m.build ? ' (Steam build ' + m.build + (m.updated ? ', ' + m.updated : '') + ')' : '');
}).catch(() => {});
const themeBtn = $('#themeBtn');
function paintTheme() { const l = document.documentElement.dataset.theme === 'light'; if (themeBtn) { themeBtn.textContent = l ? 'Dark theme' : 'Light theme'; themeBtn.setAttribute('aria-pressed', l); } }
if (themeBtn) themeBtn.onclick = () => { const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = t; try { localStorage.setItem('obs-theme', t); } catch (e) {} paintTheme(); };
paintTheme(); setReport();
route();
// The number-of-crafts box: it says what is wrong as you type, and only a whole number from 1 to 99 is applied.
document.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-fcin]'); if (!el) return; const m = fcCheck(el), er = $('#fcErr'); el.classList.toggle('bad', !!m); el.setAttribute('aria-invalid', m ? 'true' : 'false'); if (er) er.textContent = m; });
document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-fcin]'); if (!el) return; if (fcCheck(el)) return; fcSet(el.dataset.fcin, +el.value.trim()); renderDetail(); });

// ---------- Food planner: which foods keep their mood benefit, and how many different ones to rotate ----------
// From the game's code: each point of nutrition (food + drink) you take from an item removes 2% of that item's mood benefit; it recovers about 1% per game hour.
// So an item can give about FOOD_CAP nutrition points a day at full benefit. Only foods that lower depression are affected.
const FOOD_CAP = 12, FOOD_MAXN = 3000;
let foodSt = lsGet('obs-food', { need: 186, thirst: 280, shop: true });
if (!foodSt || typeof foodSt !== 'object') foodSt = { need: 186, thirst: 280, shop: true };
const foodHrs = h => h >= 48 ? +(h / 24).toFixed(1) + ' days' : Math.round(h) + ' h';
function foodRows() {
  const out = [];
  for (const [k, it] of Object.entries(DB.items)) {
    const s = it[9]; if (!s || !(s.dep < 0) || s.alc > 0 || s.high > 0 || s.nic > 0 || s.smv > 0) continue;
    const n = Math.abs((s.nut || 0) + (s.thi || 0)); if (!(n > 0)) continue;
    const m = -s.dep; out.push({ id: +k, m, n, r: m / n, day: FOOD_CAP * m / n, every: 2 * n, drink: (s.thi || 0) > (s.nut || 0), sold: X.sold.has(+k) });
  }
  return out;
}
const foodPlan = (rows, need) => { const k = Math.max(1, Math.ceil(need / FOOD_CAP)), pick = rows.slice().sort((a, b) => b.r - a.r || a.n - b.n).slice(0, k); return { k, pick }; };
function foodTable(pick) {
  if (!pick.length) return '<p class="muted">Nothing matches. Turn off "Only things you can buy" to include foods you find or craft.</p>';
  const tm = pick.reduce((a, x) => a + x.day, 0), tn = pick.reduce((a, x) => a + Math.min(FOOD_CAP, x.n * x.day / x.m), 0);
  return ul(pick.map(x => `<span>${il(x.id)} <small class="muted">${x.sold ? 'sold in shops' : 'not sold'}</small></span><small>mood −${fmt(x.m)} · ${fmt(x.n)} nutrition · one every ${foodHrs(x.every)} · ${fmt(x.day)} mood a day</small>`))
    + `<p class="muted">Together: about ${fmt(tn)} nutrition and ${fmt(tm)} mood points a day at full benefit.</p>`;
}
EXTRA.food = function () {
  const all = foodRows(), pool = rows => foodSt.shop ? rows.filter(x => x.sold) : rows;
  const fd = all.filter(x => !x.drink), dr = all.filter(x => x.drink), pf = foodPlan(pool(fd), foodSt.need), pd = foodPlan(pool(dr), foodSt.thirst);
  const inp = (key, label, hint) => `<label class="shopopt">${label} <input type="number" class="fcin" data-foodin="${key}" min="20" max="${FOOD_MAXN}" step="1" value="${foodSt[key]}" inputmode="numeric" aria-label="${label}" aria-describedby="foodErr"> <small class="muted">${hint}</small></label>`;
  const top = pool(all).slice().sort((a, b) => b.r - a.r || a.n - b.n).slice(0, 25);
  return `<div class="card wide"><h2>Food planner</h2><div class="sub">Keep the mood benefit of what you eat and drink</div>
    <h3>How it works</h3>
    <p class="muted">Eating or drinking the same thing again lowers how much it cheers you up: each nutrition point you take from an item removes 2% of its mood benefit, and it comes back at about 1% per game hour. Only foods that lower depression are affected. Each item can therefore give about ${FOOD_CAP} nutrition points a day at full benefit, so one 33-nutrition meal needs about 3 days to recover, a 5-nutrition cake about 10 hours. Your expectations also drift: great food slowly makes all food feel a little worse, poor food makes everything feel better. These numbers come from the game's code, not from testing in game, and assume the default difficulty.</p>
    <h3>Your daily needs</h3>
    ${inp('need', 'Nutrition per day', 'about 186 at the default difficulty: 10 an hour awake, a third of that asleep')}
    ${inp('thirst', 'Drink per day', 'about 280: 15 an hour awake')}
    <p id="foodErr" class="fcerr" role="alert" aria-live="polite"></p>
    <label class="shopopt"><input type="checkbox" data-foodshop ${foodSt.shop ? 'checked' : ''}> Only things you can buy in shops</label>
    <h3>Foods to rotate · ${pf.pick.length} of about ${pf.k}</h3>
    <p class="muted">To take all ${num(foodSt.need)} nutrition a day from foods at full benefit you need about ${pf.k} different ones. With fewer, or with other food filling the gap (food with no mood effect does not matter), you still get most of it as long as no single food is eaten more than its share.</p>${foodTable(pf.pick)}
    <h3>Drinks to rotate · ${pd.pick.length} of about ${pd.k}</h3>${foodTable(pd.pick)}
    <h3>Best small foods and drinks</h3><p class="muted">Mood gained per nutrition point, the best use of the benefit that can recover each day.</p>
    ${ul(top.map(x => `<span>${il(x.id)}</span><small>${fmt(x.m / x.n * 100)} mood per 100 nutrition · mood −${fmt(x.m)} · ${fmt(x.n)} nutrition</small>`))}</div>`;
};
document.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-foodin]'); if (!el) return; const t = el.value.trim(), n = +t, er = $('#foodErr');
  const m = el.validity && el.validity.badInput ? 'Use digits only.' : t === '' ? 'Enter a number from 20 to ' + FOOD_MAXN + '.' : !/^\d+$/.test(t) ? 'Use a whole number.' : n < 20 ? 'At least 20.' : n > FOOD_MAXN ? 'At most ' + FOOD_MAXN + '.' : '';
  el.classList.toggle('bad', !!m); el.setAttribute('aria-invalid', m ? 'true' : 'false'); if (er) er.textContent = m; });
document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-foodin]'); if (el) { const t = el.value.trim(), n = +t; if (!/^\d+$/.test(t) || n < 20 || n > FOOD_MAXN) return; foodSt[el.dataset.foodin] = n; lsSet('obs-food', foodSt); renderDetail(); return; }
  const sh = e.target.closest && e.target.closest('[data-foodshop]'); if (sh) { foodSt.shop = sh.checked; lsSet('obs-food', foodSt); renderDetail(); } });

})();

// Press / to jump to the search box (like most sites), unless you are already typing.
document.addEventListener('keydown', e => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
  const q = (/^#\/db(\/|$)/.test(location.hash) && document.getElementById('dbQ')) || document.getElementById('q'); if (!q || q.offsetParent === null) return;
  e.preventDefault(); q.focus(); q.select();
});

