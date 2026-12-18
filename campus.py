#!/usr/bin/env python3
"""Make src/js/campus.js: the real Takshashila campus (DAVV, Indore) for the map board in the shooter.
Downloads building outlines, grounds and roads from OpenStreetMap (© OpenStreetMap contributors, ODbL) once.
Coordinates are metres from IIPS: x to the east, y to the north. Run again only to refresh the map."""
import json, math, pathlib, time, urllib.parse, urllib.request

IIPS = (22.68838, 75.87624)  # the IIPS node on OpenStreetMap
BOX = (-700, -1000, 760, 330)  # west, south, east, north, in metres from IIPS
K = 111320 * math.cos(math.radians(IIPS[0]))
lat = lambda y: IIPS[0] + y / 110574
lon = lambda x: IIPS[1] + x / K
bbox = f'{lat(BOX[1]):.5f},{lon(BOX[0]):.5f},{lat(BOX[3]):.5f},{lon(BOX[2]):.5f}'
query = f'''[out:json][timeout:90];(
  way["building"]({bbox}); relation["building"]({bbox});
  way["landuse"]["name"]({bbox}); way["leisure"]({bbox}); relation["leisure"]({bbox});
  way["highway"~"^(trunk|primary|secondary|tertiary|trunk_link|residential)$"]({bbox});
  node(id:1802074259,1802074287);
);out tags geom;'''
req = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': query}).encode(),
                             headers={'User-Agent': 'dosti-khatam-campus-map/1.0'})
for wait in (10, 30, 0):  # the public server is often busy: try three times
    try:
        data = json.load(urllib.request.urlopen(req, timeout=120))['elements']
        break
    except OSError as e:
        if not wait: raise
        print('OpenStreetMap busy, trying again:', e)
        time.sleep(wait)

# What the board calls things, and how far to move each name (metres east, north) so names do not overlap.
# Keyed by OpenStreetMap id, so no downloaded text ends up in the game.
LABEL = {700508249: ('IIPS', 0, 0), 700400012: ('RNT Hostel', 175, 0), 700400011: ('J.C. Bose Hostel', -120, 40),
         700506231: ('IET Hostels', -60, -70), 1802074259: ('Indian Coffee House', -40, -40), 1802074287: ('Auditorium', 0, 0),
         700521096: ('Central Library', 0, 0), 764345481: ('Babool Ka Ped', 0, -60), 191964597: ('IET DAVV', 0, 150),
         191943526: ('IT Park Square', -80, -20)}
HOSTEL = {700400012, 700400011, 700506231, 10074322, 700506232, 700506282, 362609951, 642184100, 700408499, 700408516}
CAMPUS = {1026694535, 191964597, 1026694538, 1027657742}  # Takshashila, IET and the two staff colonies

def xy(p):
    return round((float(p['lon']) - IIPS[1]) * K), round((float(p['lat']) - IIPS[0]) * 110574)

def thin(pts, tol=2.0):  # Douglas-Peucker: drop points that bend the line by less than tol metres
    if len(pts) < 3: return pts
    (ax, ay), (bx, by) = pts[0], pts[-1]
    L = math.hypot(bx - ax, by - ay) or 1
    d = [abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / L for x, y in pts[1:-1]]
    i = max(range(len(d)), key=d.__getitem__)
    if d[i] < tol: return [pts[0], pts[-1]]
    return thin(pts[:i + 2], tol)[:-1] + thin(pts[i + 1:], tol)

def rings(e):
    if e.get('geometry'): return [e['geometry']]
    return [m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]

def inside(x, y, poly):
    c = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): c = not c
    return c

flat = lambda pts: [v for p in pts for v in p]
land = {e['id']: [xy(p) for p in rings(e)[0]] for e in data if e['id'] in CAMPUS and rings(e)}
out = {'box': BOX, 'land': [], 'pitch': [], 'b': [], 'hostel': [], 'iips': [], 'road': [], 'label': [], 'spot': {}}
SPOT = {700400012: 'RNT Hostel', 700508249: 'IIPS'}  # the two ends of the fight: a star on the board
for i, poly in land.items(): out['land'].append(flat(thin(poly, 3)))
for e in data:
    t = e.get('tags', {})
    for g in rings(e):
        pts = [xy(p) for p in g]
        cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        if e['id'] in SPOT: out['spot'][SPOT[e['id']]] = [round(cx), round(cy)]
        if e['id'] in LABEL:
            n, dx, dy = LABEL[e['id']]
            out['label'].append([round(cx + dx), round(cy + dy), n])
        if 'highway' in t:
            w = 9 if t['highway'].startswith('trunk') or t['highway'] == 'primary' else 6 if t['highway'] in ('secondary', 'tertiary') else 4
            out['road'].append([w] + flat(thin(pts, 3)))
        elif t.get('leisure') in ('pitch', 'park', 'track') and any(inside(cx, cy, l) for l in land.values()):
            out['pitch'].append(flat(thin(pts)))
        elif 'building' in t:
            kind = 'iips' if e['id'] == 700508249 else 'hostel' if e['id'] in HOSTEL or t.get('tourism') == 'hostel' else 'b'
            if kind == 'b' and not any(inside(cx, cy, l) for l in land.values()): continue  # town houses around the campus
            out[kind].append(flat(thin(pts)))
    if e['type'] == 'node' and e['id'] in LABEL:
        (x, y), (n, dx, dy) = xy(e), LABEL[e['id']]
        out['label'].append([x + dx, y + dy, n])
# one label per place (a relation can come with several rings)
seen = set()
out['label'] = [l for l in out['label'] if not (l[2] in seen or seen.add(l[2]))]
js = ('// Made by campus.py from OpenStreetMap: © OpenStreetMap contributors, ODbL. The real Takshashila campus for the\n'
      '// map board in the shooter. Metres from IIPS, x to the east, y to the north. Do not edit: run campus.py again.\n'
      f'const CAMPUS = {json.dumps(out, separators=(",", ":"))};\n')
pathlib.Path(__file__).with_name('src').joinpath('js', 'campus.js').write_text(js)
print(f"campus.js {len(js) / 1e3:.0f} kB: {len(out['b'])} buildings, {len(out['hostel'])} hostels, {len(out['road'])} roads, "
      f"{len(out['label'])} labels")
