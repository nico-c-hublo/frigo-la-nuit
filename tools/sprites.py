"""Écrit public/sprites/<personnage>-<pose>.svg et public/sprites/decor/<objet>.svg."""
import pathlib
from characters import CH, INK, char, dead2

OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'sprites'
STYLE = 'stroke-linecap="round" stroke-linejoin="round"'

DECOR = {
    'glacons': (72, 66, '<rect x="4" y="26" width="34" height="34" rx="7" fill="#8FD6F2"/><rect x="34" y="6" width="32" height="32" rx="7" fill="#C9EEFB"/><path d="M12 36 v8 M42 15 v7"/>'),
    'grille': (88, 58, '<rect x="4" y="4" width="80" height="48" rx="9" fill="#7C95A0"/><path d="M20 14 v28 M33 14 v28 M46 14 v28 M59 14 v28" stroke="#29424E"/><path d="M84 8 v36 a8 8 0 0 1 -8 8 h-36 c6 -8 12 -4 18 -12 c4 -8 12 -6 14 -16 c2 -8 6 -8 12 -16 z" fill="#E9F8FE"/><path d="M14 52 v4 M74 52 v4"/>'),
    'thermostat': (58, 66, '<rect x="4" y="4" width="50" height="58" rx="10" fill="#fff"/><path d="M15 30 a14 14 0 0 1 28 0" stroke="#3FA9D6" stroke-width="6"/><circle cx="29" cy="32" r="9" fill="#9DB4BE"/><path d="M29 32 l5 -6"/><path d="M17 51 h24"/>'),
    'ampoule': (64, 80, '<path d="M20 54 c0 -10 -14 -14 -14 -30 a26 22 0 0 1 52 0 c0 16 -14 20 -14 30 z" fill="#FFD54A"/><path d="M22 64 h20 M26 74 h12"/>'),
    'bocaux': (90, 70, '<rect x="4" y="18" width="36" height="46" rx="8" fill="#E4572E"/><rect x="8" y="6" width="28" height="12" rx="3" fill="#fff"/><rect x="50" y="28" width="34" height="36" rx="8" fill="#F2B705"/><rect x="54" y="16" width="26" height="12" rx="3" fill="#fff"/>'),
    'ventilateur': (78, 78, '<circle cx="38" cy="38" r="34" fill="#DCE9EE"/><path d="M38 38 C30 14 50 8 54 18 C56 28 46 34 38 38 C62 36 66 54 56 58 C46 60 42 48 38 38 C28 58 12 54 12 44 C12 34 26 34 38 38" fill="#7C95A0"/><circle cx="38" cy="38" r="5" fill="#10242E"/>'),
    'minuteur': (100, 112, '<path d="M50 6 C78 6 92 44 92 66 C92 94 74 106 50 106 C26 106 8 94 8 66 C8 44 22 6 50 6 z" fill="#FFB703"/><path d="M9 64 h82"/><path d="M50 64 v-14 M28 64 v-8 M72 64 v-8"/><circle cx="36" cy="80" r="3" fill="#10242E"/><circle cx="64" cy="80" r="3" fill="#10242E"/><path d="M42 88 q8 7 16 0"/>'),
    'perimes': (86, 72, '<rect x="6" y="34" width="40" height="34" rx="6" fill="#8FC7A6"/><rect x="42" y="26" width="38" height="42" rx="6" fill="#fff"/><path d="M42 38 h38" stroke="#E63B30" stroke-width="6"/><path d="M52 50 h18 M52 58 h11"/><path d="M14 34 v-14 a7 7 0 0 1 7 -7 h10 a7 7 0 0 1 7 7 v14 z" fill="#FFB703"/><path d="M26 13 v-7"/>'),
    'joint': (56, 92, '<rect x="4" y="4" width="48" height="84" rx="10" fill="#DCE9EE"/><path d="M15 78 V24 a9 9 0 0 1 9 -9 h8 a9 9 0 0 1 9 9 v18" stroke="#5E7580" stroke-width="8"/><path d="M41 46 c10 4 -4 12 5 20" stroke="#5E7580" stroke-width="7"/>'),
    'ecoulement': (76, 50, '<ellipse cx="38" cy="25" rx="34" ry="21" fill="#9DB4BE"/><ellipse cx="38" cy="25" rx="25" ry="14" fill="#29424E"/><path d="M27 20 h.1 M38 18 h.1 M49 20 h.1 M31 29 h.1 M45 29 h.1" stroke="#9DB4BE"/><path d="M52 34 l8 -5 l4 7 z" fill="#F28C28" stroke-width="3"/>'),
    'oeufs': (96, 70, '<path d="M26 6 c14 0 20 18 20 28 a20 20 0 0 1 -40 0 c0 -10 6 -28 20 -28 z" fill="#fff"/><path d="M70 6 c14 0 20 18 20 28 a20 20 0 0 1 -40 0 c0 -10 6 -28 20 -28 z" fill="#F0C9A0"/><path d="M2 40 h92 v18 a8 8 0 0 1 -8 8 h-76 a8 8 0 0 1 -8 -8 z" fill="#9DB4BE"/>'),
    'moteur': (88, 74, '<rect x="4" y="16" width="66" height="46" rx="12" fill="#7C95A0"/><path d="M70 30 h14 v18 h-14 M18 28 v22 M32 28 v22 M46 28 v22 M14 62 v8 M60 62 v8"/>'),
    'restes': (96, 72, '<path d="M6 36 h84 c0 22 -14 32 -42 32 s-42 -10 -42 -32 z" fill="#fff"/><path d="M14 34 c4 -24 24 -10 32 -22 c10 -10 32 0 34 22 z" fill="#E98AA8"/>'),
    'bouteilles': (116, 138, '<path d="M18 4 h16 v26 c0 8 12 12 12 26 v70 a8 8 0 0 1 -8 8 h-24 a8 8 0 0 1 -8 -8 v-70 c0 -14 12 -18 12 -26 z" fill="#5BA36B"/><rect x="6" y="72" width="40" height="28" fill="#fff"/><path d="M78 26 h20 v18 l12 18 v64 a8 8 0 0 1 -8 8 h-28 a8 8 0 0 1 -8 -8 v-64 l12 -18 z" fill="#fff"/><path d="M66 86 h44"/>'),
    'poignee': (24, 72, '<rect x="14" y="3" width="8" height="66" rx="3" fill="#DCE9EE"/><path d="M14 14 H10 Q4 14 4 21 V51 Q4 58 10 58 H14" fill="#E63B30"/>'),
    'radis': (76, 72, '<path d="M38 30 C20 26 14 14 18 4 C30 6 36 14 38 28 C40 12 48 4 60 4 C62 16 54 26 40 30 Z" fill="#7CC36A"/><path d="M38 28 C56 26 66 36 62 48 C58 60 46 62 40 70 C32 62 18 60 14 48 C10 36 20 26 38 28 Z" fill="#E8517E"/><path d="M22 42 q2 -6 8 -7" stroke="#fff"/>'),
}

# Two layers, so that whoever is thrown out falls between them.
BIN = {
    'poubelle-dos': '<path d="M14 34 L30 8 H118 L134 34 Z" fill="#5E7580"/><path d="M22 40 h104 v20 h-104 z" fill="#29424E"/>',
    'poubelle': '<path d="M14 44 H134 L122 150 C121 156 117 160 110 160 H38 C31 160 27 156 26 150 Z" fill="#9DB4BE"/><path d="M50 62 L55 144 M74 62 V144 M98 62 L93 144" stroke="#5E7580" stroke-width="6"/><path d="M8 36 H140 C146 36 146 50 140 50 H8 C2 50 2 36 8 36 Z" fill="#C4DCE5"/>',
}

(OUT / 'decor').mkdir(parents=True, exist_ok=True)
for who in CH:
    for pose in ('idle', 'walk', 'walk2', 'mould', 'ghost'):
        (OUT / f'{who}-{pose}.svg').write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="250" viewBox="-20 -10 240 250" {STYLE}>{char(who, pose)}</svg>\n')
    # Lying on the ground: raised so that its base sits where the feet would be.
    (OUT / f'{who}-dead.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="250" viewBox="-20 -30 240 250" {STYLE}>{dead2(who)}</svg>\n')
for name, (w, h, shapes) in DECOR.items():
    (OUT / 'decor' / f'{name}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" fill="none" stroke="{INK}" stroke-width="4" {STYLE}>{shapes}</svg>\n')
for name, shapes in BIN.items():
    (OUT / f'{name}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="148" height="164" viewBox="0 0 148 164" fill="none" stroke="{INK}" stroke-width="5" {STYLE}>{shapes}</svg>\n')
print(f'{len(CH) * 6} poses et {len(DECOR)} objets dans {OUT}')
