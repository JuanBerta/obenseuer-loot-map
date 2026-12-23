using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;

namespace ObenseuerLootMap
{
    // Alcohol view of the big window (same logic as the website's "Best alcohol" page):
    // each drink is traced back to the crops it is made from and priced at the quality your skill levels give.
    public partial class LootMapPlugin
    {
        // one way to get one unit of an item: grow it, make it, or buy it
        class ARoute
        {
            public Dictionary<int, float> crops = new Dictionary<int, float>();            // units of each crop needed per unit
            public Dictionary<int, (string key, float n)> grow = new Dictionary<int, (string key, float n)>();   // crop -> planting recipe and average harvest
            public List<int> buys = new List<int>();                                        // ingredients nothing grows or makes
            public Dictionary<string, int> needs = new Dictionary<string, int>();           // highest level needed per skill
            public float? q;                                                                // quality, null for items without one
            public string key;                                                              // the last recipe, for the Craft button
        }
        class ARow
        {
            public int id; public string key, plants, buys, needs; public float q, perL; public float? litres, harvest; public bool can;
        }

        // Mashing water multiplies the quality of everything made from the mash (values from the game's water item group)
        static readonly (string name, float f)[] AlcWater = { ("Clean water", 1f), ("Pure water", 2f), ("Spring water", 2.75f), ("Dirty water", 0.65f) };
        const int AlcWaterGroup = 14880;
        int alcWater; bool alcByLitre, alcAll; List<ARow> alcRows; string alcSig; ARow alcPickCraft, alcPickFind;

        static float ClampQ(float q) => Mathf.Clamp(q, 0.05f, 2f);
        bool HasQ(int id) => Db.ItemField(id, 3).Contains("ItemQualityData");
        static float TradeF(JArray r, int i, float fallback) => r.Count > i ? Convert.ToSingle(r[i]) : fallback;
        static bool Meets(ARoute a, Func<string, float> skill) => a.needs.All(kv => kv.Key == "None" || skill(kv.Key) >= kv.Value);

        ARoute AlcRoute(int id, float water, HashSet<int> seen)
        {
            if (seen.Contains(id) || !Db.items.TryGetValue(id.ToString(), out var item)) return null;
            seen = new HashSet<int>(seen) { id };
            var found = new List<ARoute>();
            foreach (string key in RecipesFor(id))
            {
                var r = Db.trade[key];
                var outs = (JArray)r[5];
                float made = outs.Where(x => (int)x[0] == id).Sum(x => (float)x[1]);
                string station = (string)r[1] ?? "", skill = r.Count > 6 ? (string)r[6] : "None";
                int minLv = Mathf.RoundToInt(TradeF(r, 11, 0f));
                float baseFail = (float)r[3], fail = FailNow(r, baseFail);
                float sf = TradeF(r, 7, 1f), qf = TradeF(r, 8, 1f), fixedQ = TradeF(r, 9, 0f);
                if (station.StartsWith("Grow"))   // planting: quality comes from your Farming level, not from what you plant
                {
                    var g = new ARoute { key = key, q = HasQ(id) ? ClampQ(MySkill(skill) * 0.2f * sf * (1f - baseFail) * qf) : (float?)null };
                    g.crops[id] = 1f; g.grow[id] = (key, made * (1f - fail)); g.needs[skill] = minLv;
                    found.Add(g); continue;
                }
                if (station != "Mashing" && station != "Fermenter" && station != "Distillery" && station != "Malting") continue;
                // only the recipe's main output counts, so a by-product is never a "way" to make something
                int main = (int)outs.OrderByDescending(x => Db.ValueOf((int)x[0]) * (float)x[1]).First()[0];
                if (main != id || fail >= 1f) continue;
                var node = new ARoute { key = key }; node.needs[skill] = minLv;
                var qs = new List<(float q, float w)>(); float wet = 1f; bool watered = false, ok = true;
                foreach (JArray x in (JArray)r[4])
                {
                    int inId = (int)x[0]; float a = (float)x[1];
                    if (inId == AlcWaterGroup) { wet = water; watered = true; continue; }
                    if (inId == 17310 || inId == 19670) continue;   // the two yeast groups
                    var c = AlcRoute(inId, water, seen); if (c == null) { ok = false; break; }
                    float per = a / (r.Count > 10 && Convert.ToInt32(r[10]) == 1 ? Mathf.Max(1, Db.UsesOf(inId)) : 1) / (made * (1f - fail));
                    foreach (var kv in c.crops) { node.crops.TryGetValue(kv.Key, out var had); node.crops[kv.Key] = had + kv.Value * per; }
                    foreach (var kv in c.grow) node.grow[kv.Key] = kv.Value;
                    foreach (var b in c.buys) if (!node.buys.Contains(b)) node.buys.Add(b);
                    foreach (var kv in c.needs) { node.needs.TryGetValue(kv.Key, out var had); node.needs[kv.Key] = Mathf.Max(had, kv.Value); }
                    if (c.q.HasValue) qs.Add((c.q.Value, Db.IsLiquid(inId) ? 1f : a));   // the game averages per item; a liquid input counts as one
                }
                if (!ok) continue;
                if (watered) qs.Add((1f, 1f));   // the water itself counts as a plain-quality ingredient, its kind multiplies the result
                float avg = qs.Count > 0 ? qs.Sum(t => t.q * t.w) / qs.Sum(t => t.w) : 1f;
                if (HasQ(id)) node.q = fixedQ > 0f ? fixedQ : ClampQ(MySkill(skill) * 0.2f * sf * (1f - baseFail) * EqOf(r) * qf * wet * avg);
                found.Add(node);
            }
            // an item group (malts, for example): any member will do
            if (item.Count > 6 && item[6] is JArray members)
                foreach (var m in members) { var c = AlcRoute((int)m, water, seen); if (c != null) found.Add(c); }
            if (found.Count == 0) { var buy = new ARoute { q = HasQ(id) ? 1f : (float?)null }; buy.buys.Add(id); return buy; }
            return found.OrderBy(n => n.buys.Count).ThenByDescending(n => Meets(n, MySkill)).ThenByDescending(n => n.q ?? 0f).ThenBy(n => n.crops.Values.Sum()).First();
        }

        List<ARow> BuildAlcohol()
        {
            var rows = new List<ARow>();
            float water = AlcWater[alcWater].f;
            foreach (string s in Db.items.Keys)
            {
                if (!int.TryParse(s, out int id)) continue;
                var cats = Db.ItemField(id, 2).ToList();
                if (!cats.Contains("Alcohol") || !(alcAll || cats.Contains("Alcohol Good"))) continue;
                if (!RecipesFor(id).Any(k => { var st = (string)Db.trade[k][1]; return st == "Mashing" || st == "Fermenter" || st == "Distillery"; })) continue;
                var n = AlcRoute(id, water, new HashSet<int>()); if (n == null) continue;
                float q = n.q ?? 1f, perL = Db.ValueOf(id) * (n.q.HasValue ? QualityValue(q) : 1f);
                // one entry per plant: a juniper tree gives berries and branches, so it needs only as many trees as the scarcer of the two asks for
                var plants = new Dictionary<string, (string name, float units, float yield, int lv, string cond)>();
                foreach (var kv in n.crops)
                {
                    var g = n.grow[kv.Key]; var r = Db.trade[g.key]; string name = (string)r[0];
                    var cond = r.Count > 13 && r[13] is JArray ca && ca.Count > 0 ? " (" + string.Join(", ", ca.Select(x => (string)x)) + ")" : "";
                    if (!plants.TryGetValue(name, out var o) || kv.Value / g.n > o.units / o.yield) plants[name] = (name, kv.Value, g.n, Mathf.RoundToInt(TradeF(r, 11, 0f)), cond);
                }
                // the crop that asks for the most Farming leads; the others are listed as plants needed beside it
                var list = plants.Values.OrderByDescending(p => p.lv).ThenByDescending(p => p.units / p.yield).ToList();
                float? litres = list.Count > 0 ? list[0].yield / list[0].units : (float?)null;
                var row = new ARow { id = id, key = n.key, q = q, perL = perL, litres = litres, can = Meets(n, MySkill) };
                row.harvest = litres.HasValue && n.buys.Count == 0 ? litres.Value * perL : (float?)null;
                row.plants = list.Count == 0 ? "nothing to plant" : string.Join(" + ", list.Select((p, i) => (i == 0 ? "1" : (Mathf.Ceil(p.units * litres.Value / p.yield * 10f) / 10f).ToString("0.#")) + "× " + Loc.T(p.name) + p.cond));
                row.buys = n.buys.Count > 0 ? "  ·  buy " + string.Join(", ", n.buys.Select(b => Db.ItemName(b))) : "";
                row.needs = string.Join(", ", n.needs.Where(kv => kv.Key != "None" && kv.Value > 0).Select(kv => MySkill(kv.Key) >= kv.Value ? kv.Key + " " + kv.Value : kv.Key + " " + kv.Value + " (you have " + MySkill(kv.Key).ToString("0.#") + ")"));
                rows.Add(row);
            }
            return alcByLitre ? rows.OrderByDescending(x => x.perL).ToList() : rows.OrderByDescending(x => x.harvest ?? -1f).ThenByDescending(x => x.perL).ToList();
        }

        void AlcCardRow(ARow x)
        {
            GUILayout.BeginHorizontal(bigCard);
            GUILayout.BeginVertical();
            GUILayout.BeginHorizontal();
            GUILayout.Label(Db.ItemName(x.id), bigName, GUILayout.ExpandWidth(false));
            GUILayout.FlexibleSpace();
            if (x.harvest.HasValue) Badge(Mathf.RoundToInt(x.harvest.Value) + " OC per harvest (" + x.litres.Value.ToString("0.#") + " L)", BigGood);
            Badge(Mathf.RoundToInt(x.perL) + " OC/L", x.harvest.HasValue ? BigInfo : BigGood);
            Badge("quality " + x.q.ToString("0.##"), BigMuted);
            GUILayout.EndHorizontal();
            GUILayout.Label("Plant: " + x.plants + x.buys, smallStyle);
            GUILayout.Label("Needs " + (x.needs.Length > 0 ? x.needs : "no level"), smallStyle);
            GUILayout.EndVertical();
            GUILayout.BeginVertical(GUILayout.Width(74));
            if (x.key != null && GUILayout.Button("Craft", bigPrimary)) alcPickCraft = x;
            if (GUILayout.Button(Loc.T("Find"), btnStyle)) alcPickFind = x;
            GUILayout.EndVertical();
            GUILayout.EndHorizontal();
        }

        void BigAlcohol()
        {
            GUILayout.BeginHorizontal();
            if (GUILayout.Button(alcByLitre ? "Sort: value per litre" : "Sort: value per harvest", bigTabOff)) { alcByLitre = !alcByLitre; alcSig = null; }
            if (GUILayout.Button("Mash with: " + AlcWater[alcWater].name, bigTabOff)) { alcWater = (alcWater + 1) % AlcWater.Length; alcSig = null; }
            if (GUILayout.Button(alcAll ? "All alcohol" : "Alcohol Good only", bigTabOff)) { alcAll = !alcAll; alcSig = null; }
            if (GUILayout.Button("Refresh", bigTabOff)) alcSig = null;
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
            // rebuilt when an option or a skill level changes
            string sig = alcWater + "|" + alcByLitre + "|" + alcAll + "|" + BestSigNow();
            if (alcRows == null || alcSig != sig)
            {
                try { alcRows = BuildAlcohol(); } catch (Exception e) { alcRows = new List<ARow>(); Logger.LogWarning("Alcohol list: " + e); }
                alcSig = sig;
            }
            alcPickCraft = alcPickFind = null;
            bigScroll = GUILayout.BeginScrollView(bigScroll);
            GUILayout.Label("What to plant and make at your current skill levels. A harvest is one plant of the first crop listed. Values are base value at the quality you would make, before shop prices. Growing time is not counted.", smallStyle);
            GUILayout.Label("You can make now", labelStyle);
            foreach (var x in alcRows.Where(r => r.can)) AlcCardRow(x);
            GUILayout.Space(6);
            GUILayout.Label("Needs higher levels", labelStyle);
            foreach (var x in alcRows.Where(r => !r.can)) AlcCardRow(x);
            GUILayout.EndScrollView();
            if (alcPickFind != null) { SetIdSearch(new HashSet<int> { alcPickFind.id }, Db.ItemName(alcPickFind.id)); SetBig(false); }
            if (alcPickCraft != null) OpenCraft(alcPickCraft.id, alcPickCraft.key);
        }
    }
}
