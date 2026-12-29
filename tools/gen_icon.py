#!/usr/bin/env python3
"""Regenerates the app icon and the header logo ("Little planet": a pawn standing on a round board).

Writes:
  app/src/main/res/drawable-nodpi/ic_bg.png, ic_fg.png   adaptive icon layers (432 px = 108 dp at 4x)
  app/src/main/res/mipmap-*/ic_launcher.png              legacy icon for Android 7 and older
  app/src/main/assets/www/img/logo.svg                   logo shown beside the title in the top bar

Drawn on the 108-unit adaptive-icon canvas: launchers show the middle 72 units (18..90) through
their mask, and keep everything inside the 66-unit safe circle. Needs: pip install cairosvg
"""
import math, os
import cairosvg

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RES = os.path.join(ROOT, 'app/src/main/res')
SKY, SUN = '#efe6d4', '#e0a43a'
LIGHT, DARK, CORE, INK = '#f0d9b5', '#b07a4f', '#8c3b2f', '#3a2a20'


def pts(ps):
    return ' '.join(f'{x:.2f},{y:.2f}' for x, y in ps)


def planet():
    """Two rings of 14 board squares on the top half of a disc, a core, and a rim."""
    cx, cy, r = 54, 104, 42
    out = []
    for i in range(14):
        a0, a1 = math.radians(180 + i * 180 / 14), math.radians(180 + (i + 1) * 180 / 14)
        for ring, (ro, ri) in enumerate(((r, r - 9), (r - 9, r - 18))):
            ps = [(cx + ro * math.cos(a0), cy + ro * math.sin(a0)), (cx + ro * math.cos(a1), cy + ro * math.sin(a1)),
                  (cx + ri * math.cos(a1), cy + ri * math.sin(a1)), (cx + ri * math.cos(a0), cy + ri * math.sin(a0))]
            out.append(f'<polygon points="{pts(ps)}" fill="{LIGHT if (i + ring) % 2 else DARK}"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r - 18}" fill="{CORE}"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{INK}" stroke-width="2"/>')
    return ''.join(out)


PAWN = (f'<g transform="translate(54 62) scale(.72) translate(-54 -62)" fill="{INK}">'
        '<circle cx="54" cy="32" r="7.5"/><path d="M48 39 H60 L58 43 H50 Z"/>'
        '<path d="M50.5 43 H57.5 C57.5 50 61 55 64 58 H44 C47 55 50.5 50 50.5 43 Z"/>'
        '<rect x="41" y="57" width="26" height="5" rx="2.5"/></g>')

BG = f'<rect width="108" height="108" fill="{SKY}"/>'
FG = f'<circle cx="73" cy="36" r="5" fill="{SUN}"/>' + planet() + PAWN


def svg(body, view='0 0 108 108', size=None, clip=None):
    wh = f' width="{size}" height="{size}"' if size else ''
    if clip:
        body = f'<defs><clipPath id="m">{clip}</clipPath></defs><g clip-path="url(#m)">{body}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}"{wh}>{body}</svg>'


def png(s, path, size):
    cairosvg.svg2png(bytestring=s.encode(), write_to=path, output_width=size, output_height=size)
    print(os.path.relpath(path, ROOT), size)


# Adaptive layers: the whole 108 canvas.
png(svg(BG), os.path.join(RES, 'drawable-nodpi/ic_bg.png'), 432)
png(svg(FG), os.path.join(RES, 'drawable-nodpi/ic_fg.png'), 432)

# Legacy icon and header logo: the visible 72-unit square, rounded.
TILE = '<rect x="18" y="18" width="72" height="72" rx="13"/>'
for d, size in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    png(svg(BG + FG, '18 18 72 72', clip=TILE), os.path.join(RES, f'mipmap-{d}/ic_launcher.png'), size)

logo = os.path.join(ROOT, 'app/src/main/assets/www/img/logo.svg')
os.makedirs(os.path.dirname(logo), exist_ok=True)
with open(logo, 'w') as f:
    f.write(svg(BG + FG, '18 18 72 72', clip=TILE) + '\n')
print(os.path.relpath(logo, ROOT))
