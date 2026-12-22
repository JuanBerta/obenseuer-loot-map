"""Adds opening hours to the shops in data/db.js that the game opens and closes with a separate weekday timer.

Most shops keep their hours on the shop itself (Trade.openingTimes), and the extractor already reads those.
Some don't: a RelayWeekdays timer next to the stallholder, or on the shop's street door, does the opening and closing.
Nothing in the files says which shop a timer belongs to, so SHOPS below pairs them up by hand.
The hours themselves are read from the game, so after a game update just run this again (also after build_db.py).
    python tools/patch_hours.py <Obenseuer_Data dir>"""
import sys, os, json
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import usf, ser, extract

# (site page, shop name) -> (scene number, end of the timer's path in that scene)
TEN, BAZ, MALL = 2, 112, 118
SHOPS = {
    ('open-sewer-tenement', "Teuvo's alcohol stall"): (TEN, 'Market/Teuvo Skogman'),
    ('open-sewer-tenement', "Henning's shop"): (TEN, 'Market/Henning Torskvær'),
    ('open-sewer-tenement', 'Kurahaara Brothers'): (TEN, 'Lönkka Kurahaara/Open'),
    ('open-sewer-tenement', "Petro's Log and Block"): (TEN, 'Market/Petro Blokuvati'),
    ('open-sewer-tenement', 'Rihkama & Trinkets'): (TEN, 'Market/Gift Shop'),
    ('open-sewer-tenement', 'Shop'): (TEN, 'Market/Eija Lurppu'),
    ('interior-tenement-deekula-c', 'Möbelmann Furnitures'): (10, 'Möbelmann/RelayWeekdays'),
    ('open-sewer-bazaar', "Björn's Grill"): (BAZ, 'SlumGrill/OpeningTimes'),
    ('open-sewer-bazaar', 'Obenseuer Recycling'): (BAZ, 'TrashTrader/OpeningTimes'),
    ('open-sewer-bazaar', 'Rocket Ramen'): (BAZ, '_NoodleShopLogic/OpeningTimes'),
    ('interior-bazaar-noodle-shop', 'Rocket Ramen'): (BAZ, '_NoodleShopLogic/OpeningTimes'),
    ('interior-bazaar-alco', 'Alco'): (BAZ, '_UnsortedStuff/ALCO_open'),
    ('interior-bazaar-ankea', 'Ankea'): (BAZ, '_Ankea/Ankea_open'),
    ('interior-bazaar-general-store', 'General Trader'): (BAZ, 'Bazaar_Shop_Generalstore/Trader Open'),
    ('interior-bazaar-painting-shop', 'Rosso Instant Art'): (BAZ, '_SmallShop/Rosso_Open'),
    ('interior-bazaar-gold-shop', 'Shop'): (BAZ, 'Bazaar_Porvaritalo_002/Goldhsop_opening'),
    ('interior-bazaar-pawn', 'Pawn Shop'): (BAZ, 'PawnDoor/OpeningTimes'),
    ('interior-bazaar-bakery', "Gustav's Bakery"): (BAZ, 'BakeryDoor/Open'),
    ('interior-bazaar-o-iron', 'O-Iron'): (BAZ, 'Group/O-Iron open'),
    ('interior-bazaar-butchershop', 'Butchershop'): (98, '_Market/OpeningTimes'),
    ('interior-bazaar-restaurant', 'Tonie Savisaar'): (109, 'Customers/RestaurantOpeningTimes'),
    ('interior-bazaar-pontikka', 'The Garden Bar'): (116, 'Garden_Bar/Opening_Times'),
    ('interior-mines-canteen', 'Shop'): (111, 'Canteen Times'),
    ('interior-bazaar-mallment', 'Fisk og Torsk'): (MALL, '_NPC/FishStall/OpeningTimes'),
    ('interior-bazaar-mallment', 'Torget Café'): (MALL, '_NPC/CafeStall/OpeningTimes'),
    ('interior-bazaar-mallment', 'Sykkel Cyckel'): (MALL, '_NPC/CycleStall/Opening Times'),
    ('interior-bazaar-mallment', 'Commercial Furniture Shop'): (MALL, 'RelayWeekdays_furniture'),
    ('interior-bazaar-murju-a', 'Flea Market'): (121, '_NPC/FleaMarket/OpeningTimes'),
}
DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

def timers(level):
    """{path: [[opens, closes] x 7]} for every weekday timer in a scene."""
    sf = usf.load('level%d' % level); path_of = extract.scene(sf)[4]; out = {}
    for pid, (o, sz, c) in sf.objs.items():
        if c != 114: continue
        try: _, go, sc, _ = usf.mb_head(sf, pid); sn = usf.script_name(sf, sc)
        except Exception: continue
        if not sn or sn[2] not in ('RelayWeekdays', 'Logic_openingTimes'): continue
        _, d, _ = ser.read_mb(sf, pid, 'Assembly-CSharp', sn[2])
        t = d['openingTimes']
        out[path_of(go[1])[0]] = [[t['opensOn' + x], t['closesOn' + x]] for x in DAYS]
    usf._cache.pop('level%d' % level, None)
    return out

data_dir = os.path.abspath(sys.argv[1])
usf.D = data_dir.rstrip('/\\') + os.sep; ser.M = os.path.join(data_dir, 'Managed') + os.sep
p = os.path.join(here, '..', 'data', 'db.js')
s = open(p, encoding='utf-8', newline='').read(); a, b = s.index('{'), s.rindex('}') + 1
D = json.loads(s[a:b])
cache = {}; done = set()
for v in D['vendors']:
    key = (v['sc'], v['n'])
    if key not in SHOPS: continue
    level, end = SHOPS[key]
    if level not in cache: cache[level] = timers(level)
    found = [h for path, h in cache[level].items() if path.endswith(end)]
    if len(found) != 1: print('!! %s: %d timers end in %r' % (key, len(found), end)); continue
    done.add(key)
    if 'h' not in v: v['h'] = found[0]; print('%-32s %-28s %s' % (key + (found[0],)))   # hours on the shop itself win
for key in SHOPS.keys() - done: print('!! not filled:', key)
open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[b:])
