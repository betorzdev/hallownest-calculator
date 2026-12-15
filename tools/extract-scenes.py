#!/usr/bin/env python3
"""tools/extract-scenes.py — what each room of the game holds, read from its files: writes
js/scene-objects.js, for the Map (js/app-map.js) and the save (js/progress.js).

Needs the game installed and UnityPy, like tools/extract-map.py (run once per game patch; it
reads every scene, some minutes):

    python3 tools/extract-scenes.py [path/to/hollow_knight_Data]

What it reads, per scene (level<N>, in BuildSettings' order):
  · its tile map's size, the tilemap the game reads (as tools/extract-map.py's Scenes): a point in
    the scene goes on the map by the game's rule for it (GameMap's compass: js/walk.js mapPoint);
  · its enemies: every object with the game's EnemyDeathEffects, and its playerDataName, the
    Hunter's Journal entry it counts for (killed<X>); read with UnityPy's TypeTreeGenerator over
    the game's own Managed/ assemblies. Grouped per entry: how many, and their middle. One parked
    off the scene (PARKED past its tilemap's edge: a gauntlet's waves at (200, 100), the hatchlings
    a cage keeps at (100, 100) or (-100, 101) until their mother or hive lets them out) is moved
    in at run time: it counts, but isn't where the group stands; a group with every one parked
    stands at the scene's middle (a fight's own scene, Crossroads_10_boss…, has its room's
    tilemap);
  · what breaks and stays broken, by the name the save keeps it under (sceneData's
    persistentBoolItems: the object's name): breakable walls, floors you break or that give way,
    one-way walls, and the masks over hidden places (they lift once you've found them). Not one
    the scene ships switched off (it, or a parent, inactive): it's never there, and the save never
    keeps it (Crossroads_27's "Break Wall 2", Fungus1_24's mask). A wall whose FSM
    (breakable_wall_v2) names a "PlayerData Bool" is opened by it too: breaking the same passage
    from its other room sets it (Deepnest_01 and Fungus2_20 share deepnestWall), and that room's
    wall then goes away without its own bool ever turning true. A mask whose FSM (unmasker) covers
    again on HERO LEAVE sets its bool back to false once you step out (Fungus1_04's under Hornet's
    floor): the save can't say you found it;
  · its geo rocks (sceneData's geoRocks, by name);
  · and, placed by the community's ItemChanger (its locations.json, the same pinned commit as
    tools/fetch-collectibles.js), the geo chests, the soul totems and the lore tablets, whose
    text key is the one their inspect FSM carries (kb/data/all_text.json names it).
And the Map's pictures the game draws for them (assets/world/): a soul totem and a lore tablet
from their scenes' sprites, and the geo chest from its tk2d sprite collection (TK2D_ART).
`--art` writes only the tk2d ones, without the scenes' pass (js/scene-objects.js untouched):

    python3 tools/extract-scenes.py --art [path/to/hollow_knight_Data]
"""
import json, os, re, struct, sys, urllib.request
from collections import defaultdict
import UnityPy
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
DATA = ARGS[0] if ARGS else os.path.expanduser(
    '~/.local/share/Steam/steamapps/common/Hollow Knight/hollow_knight_Data')
GAME = os.path.dirname(DATA)
OUT_JS = os.path.join(ROOT, 'js', 'scene-objects.js')
OUT_ART = os.path.join(ROOT, 'assets', 'world')
# The Map's pictures for them that the game draws with a plain sprite: a soul totem, lit, and a
# lore tablet (Greenpath's), by their scene and sprite; 128 px tall at most.
ART = {'totem': ('Abyss_04', 'Mini_totems_0002_5'), 'tablet': ('Fungus1_30', 'green_path_lore_tabs_0002_2')}
# The ones drawn with tk2d (a sprite collection over an atlas, as most of the game's animated
# things): the geo chest, closed (design/25-map-secret-icons.html), by its file, collection and sprite.
TK2D_ART = {'chest': ('sharedassets6.assets', 'Chest', 'chest0000')}
TEXT = os.path.join(ROOT, 'kb', 'data', 'all_text.json')
IC_LOCATIONS = ('https://raw.githubusercontent.com/homothetyhk/HollowKnight.ItemChanger/'
                'e57bc4e37bf7297f39b51b17af93f80c1ef8ce9e/ItemChanger/Resources/locations.json')

# How far past its scene's tilemap an enemy may stand before it's taken as parked there (units).
PARKED = 2
HOST = lambda scene: re.sub(r'_boss(_defeated)?$', '', scene)

# What breaks and stays broken, by the start of the object's name (a copy's " (2)" aside).
SECRET = [
    ('wall', re.compile(r'^(Breakable Wall|Break Wall|Hive Break Wall|Zote_Break_wall|break_wall_masks|Breakable Grate)', re.I)),
    ('floor', re.compile(r'^(Quake Floor|mine_1_quake_floor|Break Floor|Fungus Break Floor|Collapser)', re.I)),
    ('oneway', re.compile(r'^One Way Wall', re.I)),
    ('hidden', re.compile(r'^Secret Mask', re.I)),
]

# Grimm's four fights carry an EnemyDeathEffects whose playerDataName the game ships as "Hornet"
# (the raw component in level392/393/443/444 holds 06 00 00 00 "Hornet": not a misread typetree).
# It never fires: their HealthManager has hasSpecialDeath, and HealthManager.Die returns through
# NonFatalHit before EnemyDeathEffects.RecieveDeathEvent, which records the Journal kill. The game
# marks them otherwise: Grimm_Main_Tent's "Defeated NPC" FSM sets killedGrimm, and Grimm_Nightmare's
# "Grimm Control" FSM calls EnemyDeathEffects.RecordKillForJournal("NightmareGrimm") (checked on
# patch 1.5.12620). So the entry they count for is named by their scene.
JOURNAL_BY_SCENE = {'Grimm_Main_Tent_boss': 'Grimm', 'GG_Grimm': 'Grimm',
                    'Grimm_Nightmare': 'NightmareGrimm', 'GG_Grimm_Nightmare': 'NightmareGrimm'}

def pd_bool(raw):
    """A breakable_wall_v2 FSM's "PlayerData Bool" string variable, or None. Read from its raw
    data (UnityPy's typetree doesn't fit the game's PlayMaker): the variable's last mention is its
    declaration, an FsmString laid out as name, tooltip, showInInspector, networkSync, value."""
    key = struct.pack('<i', 15) + b'PlayerData Bool'
    at = raw.rfind(key)
    if at < 0:
        return None
    p = (at + len(key) + 3) & ~3
    p += 4 + 4 + 4                       # an empty tooltip, then the two flags, 4 bytes each
    n = struct.unpack_from('<i', raw, p)[0]
    v = raw[p + 4:p + 4 + n].decode('ascii', 'replace') if 0 < n < 64 else ''
    return v if re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', v) else None

def comps(go):
    return [c.component if hasattr(c, 'component') else c for c in go.m_Components]

def tilemap_size(o):
    """A tk2dTileMap's width and height, in tiles (= units): the pair before its partition size
    (32, 32), as tools/extract-map.py reads it."""
    raw = o.get_raw_data()
    ints = struct.unpack_from('<%di' % (min(len(raw), 2400) // 4), raw)
    for i in range(len(ints) - 3):
        if ints[i + 2] == ints[i + 3] == 32 and 4 <= ints[i] <= 3000 and 4 <= ints[i + 1] <= 3000:
            return [ints[i], ints[i + 1]]
    return None

def tk2d_art():
    """TK2D_ART's pictures: the sprite's rectangle of its collection's atlas (its UVs; turned back
    upright when tk2d stored it flipped), trimmed, 128 px at most."""
    for key, (file, coll, name) in TK2D_ART.items():
        env = UnityPy.load(os.path.join(DATA, file))
        gen = TypeTreeGenerator(env.objects[0].assets_file.unity_version)
        gen.load_local_game(GAME)
        env.typetree_generator = gen
        objs = {o.path_id: o for o in env.objects}
        data = None
        for o in env.objects:
            if o.type.name != 'MonoBehaviour':
                continue
            try:
                d = o.read_typetree()
            except Exception:
                continue
            if d.get('spriteCollectionName') == coll and d.get('spriteDefinitions'):
                data = d
                break
        sd = next(x for x in data['spriteDefinitions'] if x.get('name') == name)
        tex = objs[data['textures'][sd.get('materialId', 0)]['m_PathID']].read().image.convert('RGBA')
        w, h = tex.size
        us, vs = [u['x'] for u in sd['uvs']], [u['y'] for u in sd['uvs']]
        im = tex.crop((round(min(us) * w), round((1 - max(vs)) * h), round(max(us) * w), round((1 - min(vs)) * h)))
        if sd.get('flipped'):
            im = im.rotate(90, expand=True)
        im = im.crop(im.getbbox())
        im.thumbnail((128, 128))
        os.makedirs(OUT_ART, exist_ok=True)
        im.save(os.path.join(OUT_ART, key + '.png'), optimize=True)
        print('assets/world/%s.png %dx%d' % ((key,) + im.size))

def main():
    tk2d_art()
    if '--art' in sys.argv:
        return
    all_text = json.load(open(TEXT, encoding='utf-8'))
    text = set(all_text['EN'])
    # A text of the game's, as the site writes it: its pages as paragraphs, its line breaks kept,
    # curly quotes straight (CLAUDE.md).
    def clean(v):
        v = re.sub(r'<br\s*/?>', '\n', v or '')
        v = '\n\n'.join(x.strip() for x in re.split(r'<page>', v) if x.strip())
        return v.replace('\u2018', "'").replace('\u2019', "'").replace('\u201c', '"').replace('\u201d', '"')
    ic = json.load(urllib.request.urlopen(IC_LOCATIONS))
    by_scene = defaultdict(list)          # scene → [(kind, ItemChanger location)]
    for loc in ic.values():
        for kind, pre in (('chest', 'Geo_Chest-'), ('totem', 'Soul_Totem-'), ('tablet', 'Lore_Tablet-')):
            if loc['name'].startswith(pre) and loc.get('sceneName'):
                by_scene[loc['sceneName']].append((kind, loc))

    gg = UnityPy.load(os.path.join(DATA, 'globalgamemanagers'))
    bs = next(o.read() for o in gg.objects if o.type.name == 'BuildSettings')
    gen = None
    tags = next(o for o in gg.objects if o.type.name == 'TagManager').read_typetree()['tags']
    TILEMAP_TAG = 20000 + tags.index('TileMap')   # a custom tag's id: 20000 + its index
    sizes, enemies, secrets, rocks, chests, totems, tablets = {}, {}, {}, {}, {}, {}, {}
    foe_scenes = []   # (scene, {playerDataName: [points]}): placed once every tilemap is known
    for i, path in enumerate(bs.scenes):
        scene = os.path.splitext(os.path.basename(path))[0]
        env = UnityPy.load(os.path.join(DATA, 'level%d' % i))
        trs = {}
        for o in env.objects:
            if o.type.name in ('Transform', 'RectTransform'):
                try:
                    trs[o.path_id] = o.read()
                except Exception:
                    pass
        def world(t):
            chain = []
            while t is not None:
                chain.append(t)
                t = trs.get(t.m_Father.path_id) if t.m_Father.path_id else None
            x = y = 0.0; sx = sy = 1.0
            for u in reversed(chain):
                q = u.m_LocalPosition
                x, y = x + q.x * sx, y + q.y * sy
                sx, sy = sx * u.m_LocalScale.x, sy * u.m_LocalScale.y
            return [round(x, 2), round(y, 2)]
        def where(go):
            t = next((c for c in comps(go) if c.type.name in ('Transform', 'RectTransform')), None)
            return world(trs.get(t.path_id) or t.read()) if t else None
        # Every object's position by name (the first of that name), for ItemChanger's places.
        named, active = {}, {}
        for o in env.objects:
            if o.type.name == 'GameObject':
                try:
                    g = o.read()
                except Exception:
                    continue
                active[o.path_id] = bool(g.m_IsActive)
                if g.m_Name not in named:
                    named[g.m_Name] = g
        def live(go_id):
            """The object and every parent switched on in the scene as shipped."""
            if not active.get(go_id, True):
                return False
            t = next((x for x in trs.values() if x.m_GameObject.path_id == go_id), None)
            while t is not None and t.m_Father.path_id:
                t = trs.get(t.m_Father.path_id)
                if t is not None and not active.get(t.m_GameObject.path_id, True):
                    return False
            return True
        foes, inspect, tiled = [], [], []
        seen_secret, seen_rock = set(), set()
        found_secrets = []                 # (kind, name, [x, y], its object's path id)
        fsms = defaultdict(list)           # object's path id → its FSMs' raw data
        for o in env.objects:
            if o.type.name != 'MonoBehaviour':
                continue
            try:
                mb = o.read(check_read=False)
                cls = mb.m_Script.read().m_ClassName
            except Exception:
                continue
            if cls == 'tk2dTileMap':
                try:
                    g = mb.m_GameObject.read()
                    t = next(c for c in comps(g) if c.type.name in ('Transform', 'RectTransform'))
                    tiled.append((g, not (trs.get(t.path_id) or t.read()).m_Father.path_id, o))
                except Exception:
                    pass
                continue
            if cls not in ('PersistentBoolItem', 'GeoRock', 'PlayMakerFSM') and not cls.startswith('EnemyDeathEffects'):
                continue
            try:
                g = mb.m_GameObject.read()
            except Exception:
                continue
            name = g.m_Name
            if cls.startswith('EnemyDeathEffects'):
                foes.append((o, g))
            elif cls == 'GeoRock' and name not in seen_rock:
                seen_rock.add(name)
                rocks.setdefault(scene, []).append([name, *where(g)])
            elif cls == 'PersistentBoolItem' and name not in seen_secret:
                base = re.sub(r' ?\(\d+\)$', '', name)
                kind = next((k for k, rx in SECRET if rx.match(base)), None)
                if kind and live(mb.m_GameObject.path_id):
                    seen_secret.add(name)
                    found_secrets.append((kind, name, where(g), mb.m_GameObject.path_id))
            elif cls == 'PlayMakerFSM':
                fsms[mb.m_GameObject.path_id].append(o.get_raw_data())
            if cls == 'PlayMakerFSM' and re.search(r'inspect|tablet', name, re.I):
                # Its text: a key of the game's text (with an underscore: the bare ones are the
                # FSM's events, ENTER, INSPECT…).
                keys = {k for k in (m.decode() for m in re.findall(rb'[A-Z][A-Z0-9_]{3,40}', o.get_raw_data())) if '_' in k} & text
                if keys:
                    inspect.append((where(g), sorted(keys)))
        for kind, name, p, go_id in found_secrets:
            raws = fsms.get(go_id, [])
            pd = next((v for v in (pd_bool(r) for r in raws if b'breakable_wall_v2' in r[:400]) if v), None)
            again = kind == 'hidden' and any(b'unmasker' in r[:400] and b'HERO LEAVE' in r for r in raws)
            secrets.setdefault(scene, []).append([kind, name, *p] + ([pd] if pd else [0] if again else []))
        # The tilemap the game reads (GameManager.RefreshTilemapInfo, Assembly-CSharp, read on
        # 14-Oct-2026): a root object's tagged TileMap, else any object's so tagged, else the one
        # named TileMap.
        size = None
        for ok in (lambda g, r: r and g.m_Tag == TILEMAP_TAG, lambda g, r: g.m_Tag == TILEMAP_TAG, lambda g, r: g.m_Name == 'TileMap'):
            size = next((sz for sz in (tilemap_size(o) for g, r, o in tiled if ok(g, r)) if sz), None)
            if size:
                break
        if size:
            sizes[scene] = size
        for key, (sc, sprite) in ART.items():
            if sc != scene:
                continue
            # Its SpriteRenderer's sprite (kept in the game's shared assets, not the scene's).
            for o in env.objects:
                if o.type.name != 'SpriteRenderer':
                    continue
                r = o.read()
                sp = r.m_Sprite.read() if r.m_Sprite.path_id else None
                if sp and sp.m_Name == sprite:
                    im = sp.image.convert('RGBA')
                    im.thumbnail((128, 128))
                    os.makedirs(OUT_ART, exist_ok=True)
                    im.save(os.path.join(OUT_ART, key + '.png'), optimize=True)
                    break
        # The enemies: their Journal entry (playerDataName), grouped, at their middle.
        if foes:
            if gen is None:
                gen = TypeTreeGenerator(env.objects[0].assets_file.unity_version)
                gen.load_local_game(GAME)
            env.typetree_generator = gen
            group = defaultdict(list)
            for o, g in foes:
                try:
                    pd = o.read_typetree().get('playerDataName')
                except Exception:
                    pd = None
                if pd == 'Hornet' and scene in JOURNAL_BY_SCENE:
                    pd = JOURNAL_BY_SCENE[scene]
                if pd:
                    group[pd].append(where(g))
            if group:
                foe_scenes.append((scene, group))
        # ItemChanger's places in this scene.
        for kind, loc in by_scene.get(scene, ()):
            name = loc.get('objectName')
            if kind == 'tablet':
                # The tablet's own picture (its tag's objectPath), and the inspect region nearest it.
                tag = next((t for t in (loc.get('tags') or []) if t.get('objectPath')), None)
                spot = tag and named.get(tag['objectPath'].split('/')[-1])
                p = where(spot) if spot else None
                if not inspect:
                    print('  no text for', loc['name']); continue
                best = min(inspect, key=lambda r: (r[0][0] - p[0]) ** 2 + (r[0][1] - p[1]) ** 2) if p else inspect[0]
                key = best[1][0]
                tablets.setdefault(scene, []).append([loc['name'].split('-', 1)[1], key, *(p or best[0]),
                                                      {'es': clean(all_text['ES'].get(key)), 'en': clean(all_text['EN'].get(key))}])
                continue
            g = named.get(name)
            if not g:
                print('  not found:', loc['name'], name); continue
            (chests if kind == 'chest' else totems).setdefault(scene, []).append([name, *where(g)])
        print(i, scene, len(enemies.get(scene, [])), len(secrets.get(scene, [])), flush=True)

    # The enemies, per entry, at the middle of those standing in the scene (not parked off it).
    parked_only = []
    for scene, group in foe_scenes:
        size = sizes.get(HOST(scene))
        rows = []
        for pd, ps in sorted(group.items()):
            here = [p for p in ps if not size or (-PARKED <= p[0] <= size[0] + PARKED and -PARKED <= p[1] <= size[1] + PARKED)]
            if not here:
                parked_only.append(scene + ' ' + pd)
                here = [[size[0] / 2, size[1] / 2]]
            rows.append([pd, len(ps), round(sum(p[0] for p in here) / len(here), 2), round(sum(p[1] for p in here) / len(here), 2)])
        enemies[scene] = rows
    print('every one parked off the scene (at its middle):', ', '.join(parked_only))

    def block(name, obj, note):
        rows = ['    %s: %s,' % (json.dumps(k), json.dumps(v, separators=(',', ':'), ensure_ascii=False)) for k, v in sorted(obj.items())]
        return ['  // ' + note, '  const %s = {' % name, *rows, '  };']
    count = lambda d: sum(len(v) for v in d.values())
    lines = [
        "/* js/scene-objects.js — GENERATED by tools/extract-scenes.py from the game's files: don't edit by hand.",
        "   What each room holds, in its scene's own units (x rightwards, y upwards from its bottom-left):",
        "     SIZES    scene → [width, height] of the tile map the game reads (a point → the map: js/walk.js mapPoint)",
        "     ENEMIES  scene → [[playerDataName, how many, x, y]]: the Hunter's Journal entry (killed<X>), at their middle",
        "     SECRETS  scene → [[kind, name, x, y, keep?]]: wall, floor, oneway, hidden (a hidden place's mask); by the",
        "              name the save keeps it under (sceneData.persistentBoolItems). keep, when there: the playerData",
        "              bool that opens it too (a passage broken from its other room), or 0 for a mask the save",
        "              forgets (it covers again once you step out)",
        "     ROCKS    scene → [[name, x, y]]: geo rocks (sceneData.geoRocks)",
        "     CHESTS, TOTEMS  scene → [[name, x, y]]: ItemChanger's geo chests and soul totems",
        "     TABLETS  scene → [[ItemChanger's name, text key, x, y, { es, en }]]: the lore tablets and their text",
        "              (kb/data/all_text.json, the game's own)",
        "   %d enemies' groups, %d secrets, %d rocks, %d chests, %d totems, %d tablets. */" % (
            count(enemies), count(secrets), count(rocks), count(chests), count(totems), count(tablets)),
        '(function () {',
        "  'use strict';",
        '  const HK = globalThis.HK || (globalThis.HK = {});',
        *block('SIZES', sizes, "Each scene's tile map."),
        *block('ENEMIES', enemies, 'The enemies, per Journal entry.'),
        *block('SECRETS', secrets, 'What breaks and stays broken.'),
        *block('ROCKS', rocks, 'Geo rocks.'),
        *block('CHESTS', chests, 'Geo chests.'),
        *block('TOTEMS', totems, 'Soul totems.'),
        *block('TABLETS', tablets, 'Lore tablets.'),
        '  HK.sceneObjects = { SIZES, ENEMIES, SECRETS, ROCKS, CHESTS, TOTEMS, TABLETS };',
        "  if (typeof module !== 'undefined' && module.exports) module.exports = HK.sceneObjects;",
        '})();', '']
    with open(OUT_JS, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    print(next(l for l in lines if 'enemies\' groups' in l))

if __name__ == '__main__':
    main()
