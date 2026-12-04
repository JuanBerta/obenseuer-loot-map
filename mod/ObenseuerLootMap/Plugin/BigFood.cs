using System;
using System.Collections.Generic;
using System.Linq;
using OS.Items;
using UnityEngine;

namespace ObenseuerLootMap
{
    // 0.8.4: the Food tab of the big window. What each food and drink you carry does for your mood right now, how much of its benefit repeating it has worn away,
    // when it comes back, and how many different ones you need to rotate. Numbers are the game's own (the same call the item tooltip uses).
    //
    // From the game's code (PlayerStatsMentalHealth): taking nutrition from an item adds 3600 * nutrition / 5 to its "used" counter; a benefit (a negative depression
    // value) is cut by used / 36000, and the counter falls by 0.1 per game second (360 an hour). So each nutrition point costs 2% of the benefit and 1% comes back per hour.
    public partial class LootMapPlugin
    {
        class FoodRow { public int id, amount; public float baseDep, now, nut, worn, hours; public bool drink; }

        readonly List<FoodRow> foodRows = new List<FoodRow>();
        float foodNext; Vector2 foodScroll; string foodMsg = "";
        const float FoodUsedMax = 36000f, FoodPerHour = 360f, FoodCap = 12f;   // FoodCap: nutrition points a day one item can give at full benefit

        void FoodRefresh()
        {
            foodRows.Clear(); foodMsg = "";
            try
            {
                if (PlayerStats.instance == null || Inventory.instance == null) { foodMsg = "Load a game to see your food."; return; }
                var used = PlayerStats.instance.mentalHealth.usedItems;
                var byId = new Dictionary<int, FoodRow>();
                foreach (var d in Inventory.instance.GetInventoryItemData())
                {
                    try
                    {
                        var item = d.item; if (item == null) continue;
                        var cons = item.GetActionOfType<ItemConsumable>() as ItemConsumable;
                        if (cons == null || (cons.Type != ItemConsumable.ConsumableType.Food && cons.Type != ItemConsumable.ConsumableType.Drink)) continue;
                        if (cons.Depression == 0f) continue;
                        int id = item.ID;
                        var per = Item.GetMetaOfType<ItemPerishabledata>(d.meta);
                        float now = cons.GetMentalHealt(id, per);
                        FoodRow r;
                        if (!byId.TryGetValue(id, out r))
                        {
                            float u; used.TryGetValue(id, out u);
                            r = new FoodRow { id = id, baseDep = cons.Depression, now = now, nut = Mathf.Abs(cons.GetAmountOfNutrition()), drink = cons.Type == ItemConsumable.ConsumableType.Drink };
                            r.worn = cons.Depression < 0f ? Mathf.Clamp01(u / FoodUsedMax) : 0f;
                            r.hours = u > 0f ? u / FoodPerHour : 0f;
                            byId[id] = r;
                        }
                        else if (now < r.now) r.now = now;   // several stacks (fresher or older): show the best one
                        r.amount += Mathf.Max(0, d.amount);
                    }
                    catch (Exception) { }
                }
                foodRows.AddRange(byId.Values);
            }
            catch (Exception e) { foodMsg = "Could not read your inventory: " + e.Message; }
        }

        static string FoodHours(float h) { return h >= 48f ? (h / 24f).ToString("0.#") + " days" : Mathf.Round(h) + " h"; }

        void BigFood()
        {
            if (Time.unscaledTime >= foodNext) { foodNext = Time.unscaledTime + 1f; FoodRefresh(); }
            float exp = 0f, off = 0f, dep = 0f, need = 186f, thirst = 280f;
            try
            {
                var mh = PlayerStats.instance.mentalHealth; exp = mh.expectationLevel; dep = mh.currentStatus; off = PlayerStatsMentalHealth.expectationOffset;
                var ht = PlayerStats.instance.hungerAndThirst;
                need = ht.GetHungerRate() * 16f + ht.GetHungerRate() * 0.33f * 8f; thirst = ht.GetThirstRate() * 16f + ht.GetThirstRate() * 0.33f * 8f;
            }
            catch (Exception) { }
            GUILayout.Label("Eating or drinking the same thing again wears down how much it cheers you up. Each nutrition point you take from an item removes 2% of its benefit, and it comes back at about 1% per game hour.", bigWrap);
            GUILayout.Space(4);
            GUILayout.BeginHorizontal();
            Badge("Expectations " + exp.ToString("0") + " / 100", new Color(0.30f, 0.24f, 0.14f));
            Badge("Everything feels " + Mathf.Abs(off).ToString("0.0") + (off <= 0f ? " better" : " worse"), new Color(0.22f, 0.26f, 0.18f));
            Badge("Depression " + dep.ToString("0"), new Color(0.26f, 0.2f, 0.2f));
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
            GUILayout.Space(4);
            GUILayout.Label("Expectations drift: great food slowly makes all food feel a little worse (up to 1.5 worse at 100), poor food makes everything feel better (1.5 better at 0).", smallStyle);
            GUILayout.Space(6);

            var good = foodRows.Where(r => r.baseDep < 0f).OrderBy(r => r.now).ToList();
            var bad = foodRows.Where(r => r.baseDep > 0f).OrderByDescending(r => r.now).ToList();
            int fresh = good.Count(r => r.worn < 0.25f && r.now < 0f);
            int wantFood = Mathf.CeilToInt(need / FoodCap), wantDrink = Mathf.CeilToInt(thirst / FoodCap);
            var best = good.FirstOrDefault(r => r.now < 0f);

            foodScroll = GUILayout.BeginScrollView(foodScroll);
            if (!string.IsNullOrEmpty(foodMsg)) GUILayout.Label(foodMsg, smallStyle);
            if (best != null)
                GUILayout.Label("<b>Best to eat now:</b> " + Db.ItemName(best.id) + "  (mood " + best.now.ToString("+0.0;-0.0") + ", " + Mathf.RoundToInt((1f - best.worn) * 100f) + "% of its benefit left)", bigWrap);
            else GUILayout.Label("You carry no food or drink that lifts your mood right now.", bigWrap);
            GUILayout.Label("You carry " + fresh + " mood foods that are mostly recovered. To take all your nutrition (about " + Mathf.Round(need) + " a day) from mood foods at full benefit you need about " + wantFood + " different ones, and about " + wantDrink + " drinks for the " + Mathf.Round(thirst) + " you drink. With fewer, extra calories are best covered by food with no mood effect.", bigWrap);
            GUILayout.Space(6);

            Section("Lifts your mood");
            if (good.Count == 0) GUILayout.Label("Nothing in your inventory.", smallStyle);
            foreach (var r in good) FoodLine(r);
            if (bad.Count > 0)
            {
                GUILayout.Space(6);
                Section("Makes you more depressed");
                GUILayout.Label("Repeating these does not make them easier to take.", smallStyle);
                foreach (var r in bad) FoodLine(r);
            }
            GUILayout.Space(8);
            GUILayout.Label("Rule of thumb: small tasty foods (cakes, smoked fish, popcorn) give the most mood per nutrition; use big meals to fill hunger. An item recovers about " + FoodCap + " nutrition points a day, so a 33-nutrition meal needs about 3 days between uses and a 5-nutrition cake about 10 hours.", smallStyle);
            GUILayout.EndScrollView();
        }

        void FoodLine(FoodRow r)
        {
            GUILayout.BeginHorizontal();
            GUILayout.Label(Db.ItemName(r.id) + (r.amount > 1 ? "  ×" + r.amount : ""), bigName, GUILayout.Width(260 * (cfgBigScale != null ? cfgBigScale.Value : 1f)));
            string mood = r.now.ToString("+0.0;-0.0");
            Badge("mood " + mood, r.now < 0f ? new Color(0.20f, 0.38f, 0.22f) : new Color(0.45f, 0.2f, 0.18f));
            Badge(r.nut.ToString("0.#") + " " + (r.drink ? "drink" : "nutrition"), new Color(0.25f, 0.25f, 0.3f));
            if (r.baseDep < 0f)
            {
                int left = Mathf.RoundToInt((1f - r.worn) * 100f);
                Badge(left + "% benefit left", left >= 75 ? new Color(0.2f, 0.34f, 0.22f) : left >= 35 ? new Color(0.45f, 0.35f, 0.12f) : new Color(0.45f, 0.2f, 0.18f));
                if (r.hours > 0.5f) GUILayout.Label("fully back in " + FoodHours(r.hours), smallStyle);
                else GUILayout.Label("ready", smallStyle);
            }
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
        }
    }
}
