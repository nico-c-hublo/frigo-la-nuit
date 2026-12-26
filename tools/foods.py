"""Écrit public/characters/foods.js : les personnages de characters.py, découpés en morceaux que l'on peut animer."""
import json, pathlib, re
import xml.etree.ElementTree as ET
from characters import CH, MOULD, dead2

OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'characters' / 'foods.js'

# For each one: the shapes that move apart from the body, the one that is its outline, and the point the first ones turn around.
PARTS = {
    'carotte': ({0: 'top'}, 3, (100, 60)),
    'oeuf': ({}, 2, (100, 60)),
    'lait': ({0: 'top', 1: 'top', 5: 'slosh'}, 7, (112, 40)),
    'tomate': ({4: 'top'}, 2, (100, 72)),
    'fromage': ({}, 7, (100, 60)),
    'aubergine': ({4: 'top', 5: 'top', 6: 'top'}, 2, (103, 72)),
    'brocoli': ({3: 'top', 4: 'top', 5: 'top', 6: 'top'}, 2, (100, 112)),
    'yaourt': ({6: 'lid', 7: 'lid', 8: 'lid'}, 4, (44, 79)),
    'maki': ({6: 'roe0', 9: 'roe0', 7: 'roe1', 10: 'roe1', 8: 'roe2', 11: 'roe2'}, 2, (100, 80)),
    'chocolat': ({}, 6, (100, 60)),
}
n = lambda v: round(float(v), 2)

def shapes(svg):
    out = []
    def walk(node, turn):
        t = re.match(r'rotate\((\S+) (\S+) (\S+)\)', node.get('transform', ''))
        turn = [n(v) for v in t.groups()] if t else turn
        tag = node.tag
        if tag in ('path', 'ellipse', 'circle'):
            a = node.attrib
            s = {'d': a['d']} if tag == 'path' else {'e': [n(a['cx']), n(a['cy']), n(a.get('rx', a.get('r'))), n(a.get('ry', a.get('r')))]}
            if a.get('fill', 'none') != 'none': s['fill'] = a['fill']
            if a.get('stroke', 'none') != 'none': s['stroke'], s['w'] = a['stroke'], n(a['stroke-width'])
            if turn: s['turn'] = turn
            out.append(s)
        for child in node: walk(child, turn)
    walk(ET.fromstring(f'<g>{svg}</g>'), None)
    return out

foods = {}
for k, (name, _, main, draw, (fx, fy, gap), (al, ar, ay), (ll, lr, ly), mouth_colour, mouth, brow) in CH.items():
    parts, outline, pivot = PARTS[k]
    body = shapes(draw())
    for i, part in parts.items(): body[i]['part'] = part
    body[outline]['outline'] = True
    foods[k] = dict(id=k, name=name, main=main, face=[fx, fy, gap], arms=[al, ar, ay], legs=[ll, lr, ly], mouth=mouth,
                    mouthColour=mouth_colour, brow=brow, pivot=pivot, patches=MOULD[k], body=body, dead=shapes(dead2(k)))
lines = ',\n'.join(f'  {k}: {json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in foods.items())
OUT.write_text(f'// Written by tools/foods.py, from tools/characters.py: do not edit.\nexport const FOODS = {{\n{lines},\n}};\n')
