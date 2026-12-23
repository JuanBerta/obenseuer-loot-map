# Changelog - Loot Map (in-game mod)

## 0.9.0
- Fix (mod): brought back the 0.8.9 fix that was missing from this source. The big window now opens only while you walk around, so pressing Home over a menu or while writing no longer leaves menus unusable.
- Fix (mod, craft plan): amounts for drinks were far too small (a craft of 0.4 L or 0.1 L counted as 1). The quantity now says liters, the station list is folded to the one in use so "What you need" is visible, and Esc closes the big window.
- Fix (mod): the shopping list and craft plan now count Malts, Yeast and Water you own (any kind of each), including the backpack and bank; the plan only makes what you are missing, and shows what shops pay for the result instead of its plain base value.
- **Alcohol tab** (mod, big window): the same list in game, using your live skill levels, with Craft and Find buttons.
- **Best alcohol** (website, new Database page): every Alcohol Good drink traced back to what you plant, priced at the quality your skill levels, workstation and mash water give, split into what you can make now and what needs higher levels.
- Haggling price settings are now on the Skill XP page with the other mod settings: Discount per level and Sell bonus per level (type them, or load them from your Haggling .cfg file or the live game). Item and recipe prices use your numbers.
- Item pages: a Skills Pack **Haggling** switch and level above the shop lists. When on, every shop price (Where to buy, Where to sell, price by quality) counts your Haggling bonus (1.2% per level, up to 12% at level 10). It is the same setting as on the Your skills page.
- Where to buy / Where to sell: each shop also shows its price range by quality (from the lowest to the highest quality the item can have), for items whose quality changes the price.
- Item and furniture pages: each shop under Where to buy / Where to sell (and Sold by / Bought by) has a tag with its currency: "pay in OC" / "pay in RM" for buying, "pays OC" / "pays RM" for selling.
- Fix: byproducts (Slag and the like) no longer show up as top "Best craft profit" / "Cheapest to make" items. A recipe's cost and profit now count only for its main output, the one worth the most.
- Skills Pack 1.8.0 XP Tiers: crafting XP is now counted as drunk > high fail chance > failed craft > success (new defaults Success 1.5, Failed 2, new DrunkBonus and IgnoreDrunkness settings on the Skill XP page). Recipe pages note how much more a drunk craft pays.
- **Daily recipe spots**: 129 tables and shelves where a new recipe card or book appears about once a day (80% chance), found in the game files. Shown on the Recipe sources page, on recipe pages and on the map as a yellow star. Certificates of Authenticity come from 9 of them, e.g. Eliana Passmore's place in Kolhola (owned, so stealing). 124 "cards" that were only those spots' previews were removed.
- Map: new **Recipe cards & books** layer (Layers menu, on by default). Cards are a small "R" card, books a brown book; hover for what it teaches. Owned ones have a red border.
- New **Recipe sources** page (Database): every recipe book and recipe card lying in the world, and the magazines that teach recipes, with "Show" buttons that zoom the map to the spot. Forged Certificates of Authenticity come first (the Forgery book in Mentti A, next to Passmore's Contrabands, and the Open Sewer Magazine). Recipe pages now list the recipe books that can teach them too.
- Workstations now show **Efficiency** (as the game calls it, e.g. "Efficiency 150%") on the list, on each station page and in the recipe workstation picker; sort and filter by it.
- Ingredients a recipe takes by the use (charges) show as uses: "10 uses Stollandia Vodka · of 15" instead of "10×". Fixed: in the "How to craft" box on item pages every ingredient wrongly said "comes back".
- Liquid amounts are shown in liters ("1 L Water", "1.5 L Plörö") instead of a count, in recipe ingredients and results, shopping lists, trade routes and furniture crafting.
- Battery devices (Osrat, flashlights, Detonator, Camera) say they can be recharged in a Charger; the Charger page lists them, and the OSRAT guide mentions it.
- Mod 0.9.0: OSRAT markers in the loaded area: red things (-10 SMV; touched ones show as empty) and story signal spots. Search "red thing", "smv" or "osrat".
- OSRAT guide (Database › Reference): what the Osrat needs (AA batteries, and the Black amulet that lies where you find the Osrat), all 114 red things that lower SMV by 10 by place, and the 14 story signal spots. New map layer "OSRAT: glows and signals": red dots for red things, dashed circles for signal spots.
- Mod 0.8.9: ore and rock spots are found live in the loaded area (what each gives, empty or not, and whether it is owned right now), so the map shows them where you are. Searching "gold" lists them.
- Mod: ore and rock spots are now in the in-game Loot Map data too (for other areas). Searching "iron ore", "gold", "asbestos", "limestone" or "fatberg" marks the pickaxe spots (one marker per spot, clusters merged), as pickups. Owned spots are marked as stealing.
- Website: 4 ore spots in the mines (120 nodes) belong to someone. Two of them are marked owned on the map (dashed ring, "owned" label) and their details say mining them is theft; the game can hand them over through an event (likely the mining permit). The other two give you permission to take what you mine.
- Website: items now show their **quality**. Each item page has a Quality section: whether it has a quality tag (376 items do; the rest are always the same), its default quality, whether it is fixed, what the quality changes (price, depression, health...), the range loot containers give it, the 0.05 to 2 range when crafted, and the lowest and highest overall. The Items list has "Has quality" and "No quality" filters, and the table view has Min quality and Max quality columns you can sort. Read from the game's files by tools/scan_quality.py.
- Website: the Items table, Recipe table and Crime page now use **pages** instead of "Show more". Pick the page with Previous/Next, the page box or First/Last, and set how many rows go on a page (5 to 1000, default 50). The setting is shared by the three tables and kept in your browser.

## 0.8.9
- Fixed: pressing Home (the big window key) while a menu was open, a note was being written or the game was paused left menus and text boxes unusable. The window now opens only while you walk around, and Home keeps working as a text key in notes.
- The big window no longer switches the game's UI input off and on.
- The Live link and the Skill XP upload are included in this build again.

## 0.8.8
- Website: new **Skill XP** page. Every XP setting of the Skills Pack and the skill mods (XP Tiers, Haggling, Stealth, Scavenging, Bribery+, Lockpick Learning, Woodcutting) with its default, editable, loadable from the mods' .cfg files or from the running game (Live), and what they mean: XP per action and actions per level for the skills that level by XP, hits per level for mining, and the activity multipliers. The recipe XP (Skills Pack: XP Tiers) now uses your tier multipliers, cutoffs, overrides, success/fail multipliers and global multiplier.
- Mod 0.8.8: the Live link also sends those config files (only while the website asks, and only the skill mods' files) so the Skill XP page can read your settings. Settings are not in saves, so this and the .cfg upload are the ways to load them.
- Workstation pages now show **Capacity**: liters of liquid per batch (mashing, fermenting and distilling stations: Fermenting Container 50 L, Barrel 100 L, Bucket 10 L, Mashing Kettle 30 L, Copper Still 70 L), item slots and growing spots, read from the game's files.
- Dishwashers (Dishwasher, Commercial Dishwasher) are now workstations, with how washing works (powder, Cleaning skill, time and fail chance per OC of item value).
- New **Crime** page: the dishwashers compared, a wash calculator (time, fail chance at your Cleaning level) and a table of which items are worth washing, sortable by any column (biggest first).
- Website: a "Quality of the ingredients" setting (recipe pages and Your skills). The game multiplies what a craft makes by the average quality of the ingredients that have one (crops, mash, wine), and the profit and price-by-quality figures now follow it. Planting is not affected: the game sets a harvest's quality from your skill and the planter.
- Website: growing recipes that plant the crop itself (carrot, tomato, mushrooms, fish eggs and so on) now count in the shopping list and the crafting plans, and are the default over planting seeds. The Recipe picker on each step switches between the crop and the seeds.
- Website: optional "Sync from the game" for What can I craft now and Your skills (needs Loot Map 0.8.7 or newer with the Live link).
- Website: the shopping list can subtract what you carry, and the trade run starts from where you stand while Live is on.
- Website: Print and Copy as text on lists, recipes and tables; mobile layout fixes; a Spanish switch (ES) for headings, buttons and labels.
- Mod 0.8.7: the Live link also serves /state (what you carry and your skill levels), only while the website asks for it.

- **Loot Map 0.8.6, markets**: Empty Syringe now shows at Skeida Pharmacy. The pharmacy sells Syringe Packs and you take the syringes out of the pack, so a single item taken from a pack is listed at the pack's price divided by how many it holds, marked "from a pack" (also Facemask Pack, Egg Carton, Toilet Paper 6 Pack, Osmo cases). Markets no longer list the loot of their trash bins, dumpsters and bottle bins as for sale.
- Website: a recipe that hands an ingredient back (the Empty Syringe in the mushroom extract recipes, Poisoned Socca, Glowing Rat and others) now says so: the item is tagged "comes back" in the recipe card, it is no longer listed under "Sell what it makes", and under "Buy the ingredients" it says to buy it once. The profit no longer counts buying and selling it every craft. Where a syringe can be taken from a Syringe Pack, that option is listed with its price too.

- Self-service markets (pharmacy, O-Market, J-Kiosk, Internet Cafe and others): Empty Syringe is now listed at Skeida Pharmacy. The pharmacy sells Syringe Packs, and you take the syringes out of the pack (4 per pack), so the site now lists the single item with the pack's price divided by how many it holds, and says to take it from the pack. The same applies to Facemask Pack, Egg Carton, Toilet Paper 6 Pack and the Osmo cases. Markets also no longer list what their trash bins, dumpsters and bottle bins can hold (Shit, Crumpled Paper, Fake Money, Teddy Bear and the like were shown as for sale: the pharmacy goes from 33 listed items to its 11 real shelf items plus the 2 from packs). New tools/patch_market_items.py does this on the data files.

- Website: optional "Skills Pack: XP Tiers" toggle (Your skills > Mods, and on the Skill levelling guide). When on, recipe pages show the skill XP per craft and the recipe's XP tier (1 to 4, from the value of its main output compared with the other recipes of the same skill: cheapest 40% / next 30% / next 20% / top 10%), and the levelling guide ranks recipes with the mod's XP (success x3, failure x1.8, tier x1 / 1.5 / 2.5 / 4, drunkenness ignored). Off by default, so the numbers stay the game's own. It uses the mod's default settings.

- Website search now finds minerals: searching "gold ore", "iron", "asbestos", "limestone", "fatberg" or "rock" adds an "Ore and rock to mine" list (places, spots, nodes), and the matching nodes are drawn with a red ring and a name on the map even when the Ore layer is off. Clicking a result opens the place at the first spot.

- Website: ore and rocks now show their name on the map next to the one you tap (and next to every one when you zoom in close), not only in the details panel. Taps on small rocks are easier to land.

- Website: the map repaints a few times right after a place finishes loading (layout, fonts and pictures settle), to fix an empty map that only appeared after the first drag.

- Website: rocks and ore on the map can now be clicked (the details panel shows what it is, how many spots and nodes are in the area, and links to the item). Ore is shown per spot: the game files list up to 30 nodes at one position, so the old counts (for example 4,267 iron nodes in the mines) were far too high; the layer text now says spots and gives the node count in brackets.
- Website (phone): the Layers, Live and fit buttons no longer sit on top of the place title.

- **Certificate shops on recipe pages**: a recipe whose item a shop only buys with a Certificate of Authenticity now has a "Shops that want a certificate" section: what that shop pays (and how that compares with the ordinary buyer), which forge recipe makes the certificate, and whether your save has learned it. The Recipe table marks these recipes with "cert". With "Only count recipes I have learned" ticked, an item that can only be sold with a certificate you cannot forge counts as unsellable.

- **Learned recipes from your save**: loading Globals.tnmt on the Your skills page now reads which recipes you have learned. A new box, "Only count recipes I have learned", makes shops that want a Certificate of Authenticity count only the forge recipes you actually know (prices, profits and trade runs follow), and the Recipe table hides recipes you cannot craft yet. Recipe pages that need learning say whether you have learned them.

- **Live link** (needs Loot Map 0.8.0): the website can follow you in the game. Press Live on the map: a blue "you are here" dot with your facing direction, the map switches to the area you walk into, the nearest shops show distance, estimated walking time and open/closed by the game clock (green and red rings on the map), and "Second screen window" opens a map-only window to keep on another monitor. The mod serves a read-only snapshot on 127.0.0.1 only; nothing is sent over the internet. Can be turned off in the mod's config ([Live] Enabled).

- **Ore and rock layer** on the map (Layers → Ore and rock): every pickaxe node read from the game files, coloured by kind (iron, asbestos, gold, limestone, fatberg, rock pile), with counts per area and a tooltip. 4,267 iron, 1,260 asbestos and 20 gold nodes in the mines alone. Data from `tools/extract_ore.py`.

- **Recipe table** (Database → Recipe table): every recipe in one sortable table with fail chance, time, cost, revenue, profit and profit per hour at real shop prices and your skill levels. Search, filter by skill, "only what my levels allow", "only what shops buy", "only workstations I own", and pick the workstation per row.
- Website: picking a save no longer ends in "Unexpected end of JSON input" with no explanation. The page now checks the file first and says when the phone gave an empty file or one that is cut off (a half-copied save), and it reads the file a second way when the first returns nothing. Applies to the tenement cost calculator and the Your skills page.
- Website: on phones the shop lists (Where to buy and similar) show the shop name on its own line with the place and price under it. Before, a long name like "Gustav's Bakery" was squeezed into a one-letter-wide column.
- Website: the "Other places" lists are laid out cleanly: the item on its own line with one place per line under it, instead of squeezed into a narrow column.
- Website: the shopping list and Furniture crafting now show more than one place for each item. Under the buy and sell stops, "Other places" lists the next best shops with their price, stock and opening hours, in case the first one is closed or out of stock. A new "Places per item" setting (best only, or best and 1, 2 or 4 more; 3 by default) controls how many.
- Website: the Gatehouse shop is inside the tenement prison, where walking in gets you arrested, so shopping lists and trade runs no longer pick it to sell or buy. A new "Include the prison shop" box puts it back, and its shop page says how it works.
- Website: "Show the shop" now opens the map on the floor the shop is on. Before, a search term (like Salmon) could leave the map on another floor of the building, so the shop was hidden.
- Website: a Mods section on the Your skills page. Loading your save (Globals.tnmt) ticks the mods it finds: Artisan Pay (read from a marker the mod writes into the save, with its settings) and Haggling (from its skill XP). Ticked mods change the profit shown on recipe pages and in What to craft: sale prices, output, saved ingredients and Masterwork for Artisan Pay, buy and sell prices for Haggling. The shopping list and shop pages keep the game's own prices.
- Mod: a Food tab in the big window (Home key): for every food and drink you carry, its mood now, how much of its benefit repeating it has worn away, when it is fully back, the best one to eat now, and how many different ones you need to rotate. Uses the game's own numbers.
- New "Food planner" section (Plan group): how repeating a food wears down its mood benefit (2% per nutrition point, about 1% back per game hour), how many different foods and drinks to rotate for your daily needs, how often to eat each one, and the best small foods by mood per nutrition. The daily amounts are editable and checked (20 to 3000).
- New "Furniture crafting" section (Plan group): all 126 blueprint pieces with the material cost, time, skill and level, a number-of-crafts stepper, the crafts you do first, and the shops to buy the rest from (same shop choice and fewer-stops setting as the shopping list). Filter by blueprint group and skill, sort by cost or time.
- Furniture crafting: the number of crafts is now an input box (1 to 99) that says what is wrong with an invalid entry and only applies a valid whole number; the − and + buttons still work.
- Furniture and Workstation pages with a blueprint get a "Plan crafting" button; the Furniture list has a "Has a blueprint" filter.
- Furniture and workstations: 126 pieces can be crafted from a furniture blueprint, and the page now says so (ingredients, skill and level, time, which blueprint group, how many places spawn them). This fills the "no place to buy it" gap for 22 unsold pieces such as the Large Flowerpot With Support. A "Has a blueprint" filter was added to Workstations. Eight workstations have no source at all in the game files (Hydroponic Farm, Hydroponic Farm With Support, Vertical Farm, Vertical Farm Box, Mushroom Growing Cabinet, Fume Cabinet, Commercial Stove, Typewriter).
- Tools: scan_blueprints.py and add_blueprints.py read the blueprints from the game.
- O-Market, the Mine Market and J-Kiosk now list Spring Water and Cooking Oil as always stocked (seen in game), so shopping lists can buy them there.
- Shopping list: the trade run now picks a few shops that cover the whole list instead of the cheapest shop for every item (for example, Minced Meat Pizza goes from 6 buy stops to 3). It says how many stops it saved and any extra cost. A new "Stops" setting switches back to the cheapest shop for each item.
- Website: new look. Floating rounded panels on a near-black ground, a slim header with a region switcher, the Geist typeface and one amber accent. The map, places list and details are separate cards; floors sit as a switcher on the map; the phone header fits all four regions. Light theme follows the same layout. (The in-game panel is unchanged.)
- Website database: new layout. A grouped section menu (Browse, Plan, Reference) on the left, the list and filters next to it, and a roomier item page. Calculator and guide pages use the full width.

## 0.8.3
- Mod panel: long buttons (shop rows, "Ingredients for my marked recipes") and long checkbox labels now wrap inside the panel instead of running past its border, also after typing in the search box.
- Website: in the shopping list, the "Find on the map", "Find the shop" and "Find it instead" buttons no longer sit on top of each other. They wrap under the item, on a phone too.
- Website map: searching for a container by its own name ("Chest", "Wardrobe") now lists the places that have one, with how many, at the top of the results. Before, only furniture for sale showed up. The list of places comes from a new `names` field in the scene index (tools/patch_names.py, also written by build_data.py).
- Website: a furniture or workstation page now has a Price line in OC and RM (1 RM = 10 OC), and each shop that sells it shows the price beside its name.
- Shopping list, crafting view: the "Craft these first" rows now show the name and what it makes on two lines with the recipe picker under them, liquid amounts show in liters (for example "8 liters Sugar Beet Juice"), and a free source such as a water tap no longer shows Infinity or NaN.
- Website: the shopping list has a Plan for choice. Trading keeps what it had (profit, the trade run). Crafting only drops the money side and shows what you need to make the list: the skills with the level each recipe asks for (checked against your own levels from the Your skills page), the workstation picked for each recipe with how many crafts and how long, the total crafting time, then the ingredients to get. The choice is saved in this browser. Also fixed an "Infinity h" crafting time when the list used a free source such as a water tap.
- Website/data: items lying in the world. About 15,000 items are placed by hand in the scenes (a bowl of soup, a Backpack on a shelf, bottles on a table) and were not in the data, which only knew the random container spots. An item's page now has "Lying in the world": how many there are, which places hold them (with a button for each), whether they come back after you take them (about daily) and whether taking them is stealing. This gives a source to Backpack, Rucksack, Cooler Bag, Mushroom Cinnamon Roll, Rat Trap With Bait, Geostash, Urn and 20 more items that had none.
- Website: a short list of sources reported from play (tools/known_sources.json), shown as such because dialogue is not in the game files. First entry: the Redemption Militia man gives one Pea Soup in a Disposable Bowl per day.
- Website/data: recipe cards lying in the world. 154 cards in the scenes teach recipes when you pick them up (Apple Pie, Meat Pie, the mechanical watches, Counterfeit Money, Vape Liquid, ANFO and more). A recipe's page now lists the places where its card lies (with a button to open the place on the map) and says when the card is owned, so taking it is stealing. Recipes with no book and no card are still waiting on dialogue and mail, which are not in the data.
- Website/data: drinks that come out of a machine or a tap now show where. Soda fountains pour Moca-Cola, Moca-Cola Light, Splurt, Fail Soda, Ice Tea and Septi Max into a plastic cup; cafes and coffee machines pour coffee, milk coffee and tea; bars pour beer, wine, whiskey and the rest into pints and glasses. The liquid's item page says "Poured for you" and where, the shop page lists "Pours", and the map shows the same on the shop.
- Website (map): searching for an item you can only buy now lists the shops, stalls and machines that sell it ("Shops that sell it") instead of saying nothing matches. Click one to open it on the map.
- Website: an item that other items turn into when they spoil (for example Stale Coffee) now says so under Every way to get this.
- Website/data: fruit trees, bushes and vines now show what they give. Apple tree, blackcurrant, raspberry, strawberry and blueberry bushes, white and red grape vines, tomato and bell pepper plants, hops and pea stalks were counted as worth nothing; their growing recipes now list the harvest (for example a grape vine gives 7 bunches, an apple tree 11 apples), so Red Grapes finally have a way to get them: grow a Red Grape Vine. Amounts are what is on the plant when fully grown. How long a plant keeps producing after a harvest is not in the data.
- Website (map): shops that sell from a stock list (Marjan Marja's fruit stall, Brom's, the Bazaar general store, Fredrik, ...) now show what they sell. Their page lists "Usually sells" and "Sometimes sells", and a search for an item (for example White Grapes) highlights those shops.
- Website/data: mercury and sulphuric acid now show where to get them. They are liquids that fill empty bottles and jerrycans, which the old data did not list because liquids are not in a table's common/rare items. Item pages show 35 tables that can hold liquids, including Fredrik (the doctor in Tenement A), the Welhö secret stock, the Bazaar general store, and the Lab, Medical, Chemicals, Fume Cabinet and SafeLab containers. Shop and container pages list "Liquids a bottle can hold", and search finds them as "liquid in a bottle or jerrycan". How often a bottle comes out filled, and whether Welhö only sells it after a quest, is not in the data.

## 0.8.2
- Website (phone): fixed black flickering patches when tapping buttons while the map is still loading (no blur layers over the map, the map is no longer rebuilt every time it is hidden or shown).
- Website: fixed the shopping list freezing the page when several parts were set to Craft and they were made from other craftable parts (the list now stops expanding after a safe limit).
- Website/data: certificate shops. The Gold Shop (level 88) and Mentti A's shop (level 113) only buy an item if you hand over a matching Certificate of Authenticity for each one, so these shops are now in the data with that rule. Profit and the shopping list count the forge steps (Certificate of Authenticity + Bottle of Ink) when selling there is the best option, and shop/item pages say a certificate is needed. Other shops in the game data have no certificate rule.
- Website: the shopping list has a new Cheapest way mode (now the default). For every part it compares buying it at the cheapest shop with crafting it from parts that are themselves bought or crafted the cheapest way, all the way down (for example silver items bought and recycled into bars). It counts your fail chance, treats a part that no shop sells as a last resort, and shows both prices for each part. The profit now uses real shop prices for the parts and what the recipes really sell for (your quality, the best buyer, failed crafts), and recipe pages show the cheaper way to get a part when crafting it beats the shop.
- Website: livelier database. Every section in the menu has its own colour and icon, headings and stat labels (nutrition, health, shelf life, buy, craft...) and item tags carry small icons, cards have an accent edge and rows react to the mouse.
- Website: new Workstations section in the database. Search workstations by name or by what they craft, and filter by type, price (free, OC, RM, or a maximum in OC), equipment quality, whether shops sell it and whether it needs electricity. Sort by price, quality or number of recipes.
- Mod: new Tree debris (axe) toggle in the panel: marks the trees and wood piles you can chop with an axe (56 trees and wood piles in the open map and the second sewer-side area; some only appear after an event). Website: the Tree debris layer now has its data (it was empty) and includes the trees too.
- Website: item pages now show shelf life (how long it stays fresh, in a fridge, what it spoils into). Recipes that must be learned now list the books that teach them (Read: LMAO-Tables, magazines, Myconomicon) with how many recipes a reading gives, and a book's page lists the recipes it can teach. Learning from dialogue, pickups in the world and mail is not in the data yet.
- Website: the shopping list's Trade run now shows the crafting time of the whole list and the profit per hour in OC and RM (crafting time only: no walking, no waiting, no failed crafts).
- Website: the Tenement cost calculator can now load your save (Globals.tnmt, read in the browser, never uploaded). It fills in what you already have and lists the apartments one by one, so each apartment can have its own target tier (or be left out), then groups the plan by contractor: who builds each step, where to find them on the map, and the items to bring (minus what they already hold for you).
- New: a Copy inventory for the website button (in the shopping list panel, under Paste list from the website) copies what you carry. Paste it on the website's new What can I craft now page to see which recipes you can make right now and which are one ingredient short.
- Website: new pages for What can I craft now, a Skill levelling guide (fastest and cheapest recipes to the next level, using the game's own skill-gain formula), a Tenement cost calculator, a Loot ranking, a Power planner and a Patch changes page.
- New: every recipe now lists only the workstations that can really make it. A recipe needs a station of its type with the modifiers it requires and none it excludes (for example Counterfeit Money only works at a Printing Press, Special). The Craft plan shows each usable station with its quality, modifiers, real chance of success, profit and profit per hour, where it is sold and its price, and a Use button to pick the station for that recipe (the choice is saved, setting StationPicks). The profit finder, What to craft and the success chance use the station you picked, or the best quality one until you pick. Before, the best station of the type was assumed even when its modifiers did not match.
- Website: recipe pages and the shopping list got the same station picker and per-station success, profit and profit per hour.
- Limit: modifiers added by station upgrades are not in the data; two recipes have no station with the right modifiers, so all stations of their type are listed.
- New: a What to craft tab in the big window (Home key) recommends what to craft for money with the skills you have: the best recipes by profit per hour and by profit per craft at real shop prices, using your live skill levels, and a Worth levelling for list of recipes up to three levels above yours that would pay more per hour, priced at the level that unlocks them. It can be limited to one skill, hides recipes whose ingredients no shop sells unless you include them, and leaves recipes under a minute out of the per-hour list. Each entry has Craft and Find buttons.
- Website: a new What to craft page with the same three lists, based on the levels you set on the Your skills page.
- Fix: the items fixed in place on shop shelves and market shelves were read as item 0 (the extractor took an empty id field instead of the real one), so many shelves showed nothing. They are now read correctly in 75 scenes. For example the O-Market on Trade Road now lists 176 items instead of 91 (Osmo Olut, cheese, packaged meat, baking yeast, cigarettes, cleaning products, frozen food and more), so the profit finder and the Craft plan can buy them there.

## 0.8.1
- New: recipes (website list and the mod's profit finder) can also be sorted by skill, by station and by lowest or highest fail chance. Each entry shows the skill and level, the station or the fail chance to match the sort.
- New: the profit finder (Home window and the big window) can be filtered by skill and by the skill level a recipe needs (any, none, up to level 1 to 10, or at your own skill levels) and sorted by the highest or lowest level needed. Each entry shows its skill and level. The website's recipe list got the same filter and sort.
- New: shops are chosen by price and availability, not only the lowest price, in the profit finder and the Craft plan. A shop with a fixed list always has the item; one that rolls a stock list only usually or sometimes has it, so its price counts for more. The Craft plan shows how reliably each shop stocks the item. A Shops button switches between price + availability, lowest price only and most reliable stock (setting ShopChoice). The website's trade run got the same choice, and its furniture pages now show descriptions, modifiers, dismantle items and the in-game station names.
- Website: recipe profits and the trade run now show money in both currencies (for example "sell 6 RM" or "30 OC + 204 RM"), with the net result in OC value next to it.
- New: in the Craft plan, every item below the top one has a Method picker (< >) to choose how to get it: buy it from a shop or any of its recipes. Before, it always took the first option. The shopping list follows your picks.
- Fix: shops that deal in Real Money are now handled. The data records, per shop, whether it pays you in RM or charges you in RM (for example the Bazaar Butchershop pays RM for chicken, pig, salmon, perch and pike). The website shows those prices in RM (1 RM = 10 OC), counts RM shops in the cheapest/best-price search, and the mod shows RM in the shop info and profit finder.
- Fix: growing and breeding recipes (fish, chickens, rats, cats, plants) were valued at nothing because they make the live plant or animal. They now count what it yields when harvested (for example a Salmon recipe gives 1 salmon and 1 to 3 salmon eggs), read from the game's prefabs (new tools/extract_grow.py). Plants that keep producing (berry bushes, tomatoes, hops, grapes) are not included yet.
- New: the shopping list shows an estimate of what is still to buy (cheapest shop that sells each missing item).
- New: items stored in the Bank Inventory mod count as owned on the shopping list (setting CountBankInventory).
- New: a Clear list button under the on-screen shopping list when the mouse is free (two clicks).
- New: the Home window profit finder can assume a craft quality (yours, 0.5, 1, 1.5 or 2).
- New: searching an item group by name now works on the map (for example "Metal Recycle" finds containers holding nails or tin cans). Needs the updated lootmap-data.json that ships with this version.
- New: searching a group also marks the shops where its items are sold, and the Obenseuer Recycling shop (Bazaar streets) is marked for the items that can be inside its Trash Bales (nails, tin cans, scrap metal, and so on). The shop sells bales that are filled at random when you buy one; the game data now says so (new "pk" field, read from the game files).
- Website: a group page (for example Metal Recycle) lists where each member is bought, and any shop whose bales can contain it.
- Website: item pages show the shop price by quality, and recipes show the profit by quality.

## 0.8.0
- Fixed: the shopping-list checklist stayed on screen in the main menu; it now only shows in game.
- Changed: the shopping-list checklist moved to the top right (under the clock) so it no longer covers notifications.
- New: a Resume button in the Home window returns to the last recipe you were crafting.
- Home window: A- / A+ buttons (and a BigWindowTextScale setting) change its text size, the Close button says Home / Esc, and "Clear list" on the shopping list now needs a second click to confirm.
- Website: filter and sort menus have names for screen readers, the database has a page heading and main area, the scrolling side panels can be reached with the keyboard, and all tabs and buttons are at least 44 px tall on phones.
- Shops that show their goods on separate shelves (Alco, the butcher shop) now list everything they sell, and empty market shelf slots no longer show as an item. The slow stations (Mashing Barrel/Kettle, Fermenting Barrel/Bucket/Container, distilleries and others) now show the recipes they craft, their power and their upgrades.
- Profit finder (mod and website): liquids are now priced by the container they are sold in. A shop pays for the whole filled container, and each container multiplies the liquid's value (Fancy Glass Bottle x2, Plastic Canister x0.7, and so on). Pick the container with the new "Sell liquids in" button/menu; the default is the best one, and "plain liters" gives the old numbers.
- Liquids (Rice Wine, etc.) on the shopping list and in the Craft view are labelled "(liters)", and the have/need count now includes liquid held in your bottles instead of showing 0.
- Self-service markets (O-Market, Mine Market, and others where you take things from shelves and pay at the register) now count as places that sell items, at the market's own price. They show up as shops in the mod and website and in the cheapest-price, profit and shopping calculations. Markets that charge RM are listed but left out of OC price comparisons.
- Home window: new Craft view for any craftable item (and from the Profit finder). It shows the recipe, station, your skill, fail chance, how many to make, the full chain of what you need (buy / craft / find / already have), the crafting order, the raw items with what you hold, the cost of what you still lack, and buttons to find missing items, find a workstation, copy the plan or use it as your shopping list. Redesigned the window with cards and badges.
- New: press Home anywhere in the game for a big Loot Map window with the Profit finder (top 100, by profit or profit per hour) and an item search. Find marks the result on the map and in the world. Key setting: BigWindowKey.
- Fixed: after pressing Zoom to me you could only zoom in, not out.
- Fixed: long Profit finder lines ran past the right edge of the panel; they now wrap.
- Faster searching: the map is rebuilt at most about twice a second instead of many times in a row while things load.
- The locked-door marking is now an experimental option, off by default (config MarkBehindLockedDoorsExperimental) while a crash is investigated.
- Fixed: searching a single letter (or any search matching hundreds of items) marked the whole map and could crash the game. Searches now need 2+ letters, ask for more letters when too many items match, and the map shows at most 2500 markers.
- Fixed: the locked-door check could freeze or crash the game in big places (like the Bazaar) while typing in the search box. It now only looks about 90 m around you, rescans doors every 20 s, and waits while you type.
- Mod: the in-game panel now scrolls when it is taller than the screen, so the Profit finder and shopping list no longer run off the bottom.
- Fixed two recipes that share an ID in the game data (Apple mash and Green Orb Mash): one of them was dropped from the website and the Profit finder. Items nothing can make, drop or sell (like Sugar Beet Wine in this game version) now say so.
- Website: furniture pages show the machine's stats read from the game files (electricity or fuel use, idle use, what a generator makes, fuel types, upgrade slots, equipment quality).
- Profit now counts the workstation's equipment quality (it multiplies craft quality and lowers the fail chance); pick your station on a recipe, the best one is assumed otherwise. The Profit finder in the mod assumes the best station too.
- Website: every craft profit now uses the same real numbers (shop prices, your skill, quality and fail chance), so a recipe, its item and the "Best craft profit" sort no longer disagree. Base values are only used when no shop buys the product.
- Profit uses the real fail chance at your level (it drops 3 points per skill level above the recipe's minimum, and is far worse below it) and counts what a failed craft sells for. The website warns when your skill is below a recipe's minimum.
- Every multi-use item is now counted per use, not only a few: Glue (10 uses) and about 140 others (soap, cigarettes, medicine, wine bottles, pizzas...). Items that take other items as ammo (flashlights, lighters...) are left alone.
- Searching marks spots behind locked doors: the mod asks the game's pathfinder what you can walk to with locked doors treated as walls, and dims the rest with a purple (lockpick) or brown (key / cannot be opened) edge and a tooltip line. New options: mark them (on) and hide them (off); hidden spots are also left out of planned routes.
- Multi-use items count per use: a Bottle of Ink is 50 uses, so a recipe that spends one use is charged about 1/50 of the bottle in the Profit finder, the website's profit and the shopping list (which buys whole items, rounded up).

## 0.7.6
- Profit counts quality: what you craft is priced by the quality your skill gives it (the Profit finder uses your live skill levels; the website has a "Your skills" page to enter them).
- Profit finder (More tools): ranks every recipe by what it earns at real shop prices (cheapest shop for the ingredients, best buyer for the products, after the fail chance), by profit or by profit per hour, and shows where to buy and sell. "Find" highlights the ingredients and products on the map.
- The website's database gained the same real-price profit: sort recipes by "Best profit at shops" or "Best profit per hour", a "Trade at shops" block on every recipe, ranked "Where to buy" and "Where to sell" lists on items, and a "Trade run" on the shopping list (what to buy where, what to sell where, in walking order).

## 0.6.0
- Doors show whether you can get through: open, locked (lockpick it, with a difficulty hint), locked (needs a key), locked (opens another way) or blocked. The state is read live from the game when you are in that place, so a door you already unlocked shows as open. "Guide me there" prefers open doors and tells you when the route goes through a locked one.
- Containers you have emptied are remembered between places (until they restock), shown hollow, and can be hidden with "Hide emptied containers". The panel says how many are left and when nothing is left to search.
- Find by value: highlight everything that can drop, or that shops sell or buy, above a chosen value.
- Find by effect: nutrition, thirst, depression (lowers), health, hygiene or alcohol above a chosen amount.
- Shopping list: press "Copy list for the mod" on the website's Shopping list, then "Paste list from the website" in the panel. The list (with the full crafting chain) appears as a checklist on screen, counts what is in your inventory, and "Find the missing items" highlights where to get what you still need.
- Route planner: with a search active, "Plan a route" walks you through the matching containers and shops in this place, nearest first, one stop at a time.
- Shops: opening hours (open now / opens at), the price factors (what you pay, what you get) and, when you search one item, its price at each shop, cheapest first.

## 0.5.1
- With Diegetic UI installed (its LootMapPaperLook option on), the panel on the map page uses its paper look: a manila sheet with ink text, cardboard buttons and a white search field. Without it, nothing changes.

## 0.5.0
- Exact search: put a name in quotes or parentheses, like "bottle of ink" or (bottle of ink), to find only that item.
- Furniture shops: search a piece of furniture to see which shops sell it and which buy it, with buy/sell colours on the map.
- Search by skill: typing a skill (for example Carpentry or Machining) finds the workstations and furniture that use it.
- Live furniture stock: in the shop you're in, an "In stock now" section shows the furniture it has right now.
- Recipe Marker: "Ingredients for my marked recipes" now includes marked blueprints, not only recipes.

## 0.4.1
- Trash you've searched today no longer gets an in-world marker; with Trash route on, the world markers show only the trash left to search.
- In-world markers and the guide arrow are hidden in the pause menu.

## 0.4.0
- Scavenger support (needs Scavenger 1.0.0): trash you have searched today is shown as a faded ring, and tooltips say whether a trash container still gives Scavenging XP today.
- New "Trash route" filter: shows only trash on the current map (all buildings), highlighting in olive green the trash you haven't searched today, with a "searched today / left on this map" counter.

## 0.3.3
- Renamed to Loot Map.
- Installs to BepInEx\plugins\LootMap as LootMap.dll. Delete the old BepInEx\plugins\ObenseuerLootMap folder when updating; your settings are kept.

## 0.3.2
- World markers and the guide arrow are hidden while a game menu is open.

## 0.3.1
- When you open a container or shop, slots holding the item you searched get a green frame.

## 0.3.0
- Searching an item colours markers: green = container has it now, blue = shop sells it, orange = shop buys it, purple = both.
- "Shops for this item" shows who sells and who buys it; trader buy rules read from the game files.

## 0.2.3
- Search box is highlighted while you type.

## 0.2.2
- Panel follows the language the game actually shows (English, Finnish).

## 0.2.1
- Fixed: panel and tooltips turning transparent after changing scenes.
- Fixed: Esc leaves the search box and closes the menu in one press.
- Search matches words in any order.

## 0.2.0
- Live container state (contents, empty, restock timers, live ownership), Guide me there, world highlights, door labels, shops, Recipe Marker support, restyled panel with F6 hotkey.

## 0.1.1
- Fixed a short freeze on every keystroke while searching; added Zoom to me.

## 0.1.0
- First release: containers, pickup spots and workstations on the Map tab, tooltips, search, filters.
