"""Gera assets v4: variantes da nave por arma, projéteis, ícones e camadas do mapa.

Não sobrescreve os assets pintados existentes de drones/inimigos.
Saída: assets/ship-*.png, assets/projectile-plasma.png, assets/weapon-*.png,
assets/bg-layer-*.png e assets/fx-arc-impact.png.
"""
from __future__ import annotations

import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
S = 512
R = random.Random(42)


def clear_edges(im, px=3):
    w, h = im.size
    a = im.getchannel("A")
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rectangle((px, px, w - px - 1, h - px - 1), fill=255)
    a = Image.composite(a, Image.new("L", (w, h), 0), mask)
    im.putalpha(a)
    return im


def feather_edges(im, px=90):
    w, h = im.size
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rectangle((px, px, w - px - 1, h - px - 1), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(px * 0.55))
    a = Image.composite(im.getchannel("A"), Image.new("L", (w, h), 0), mask)
    im.putalpha(a)
    return im


def glow_layer(size, primitives, blur=18):
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for p in primitives:
        color = p["color"]
        if p["kind"] == "ellipse":
            d.ellipse(p["box"], fill=color)
        elif p["kind"] == "line":
            d.line(p["points"], fill=color, width=p.get("width", 2))
        elif p["kind"] == "polygon":
            d.polygon(p["points"], fill=color)
    return layer.filter(ImageFilter.GaussianBlur(blur))


def ship_variant(style):
    base = Image.open(os.path.join(ASSETS, "ship-player.png")).convert("RGBA")
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    colors = {
        "pulse": (79, 227, 255),
        "spread": (255, 190, 90),
        "lance": (199, 155, 255),
        "plasma": (109, 255, 176),
        "arc": (220, 250, 255),
    }
    c = colors[style]
    bright = (min(255, c[0] + 80), min(255, c[1] + 60), min(255, c[2] + 40), 235)
    dim = (c[0], c[1], c[2], 115)
    glow = []

    if style == "pulse":
        # dois pods compactos e limpos: a variante base
        for y in (148, 364):
            d.rounded_rectangle((250, y - 12, 330, y + 12), radius=6, fill=(12, 28, 38, 235), outline=(*c, 170), width=2)
            d.rectangle((320, y - 4, 386, y + 4), fill=(20, 48, 60, 255))
            d.ellipse((378, y - 6, 394, y + 6), fill=bright)
            glow.append({"kind": "ellipse", "box": (366, y - 14, 402, y + 14), "color": (*c, 130)})
    elif style == "spread":
        # asa larga em leque, três bocais por lado
        for y in (124, 388):
            d.polygon([(130, y), (286, y - 20), (342, y - 6), (342, y + 6), (286, y + 20)],
                      fill=(18, 26, 30, 238), outline=(*c, 190))
            for k in range(3):
                yy = y + (k - 1) * 11
                d.rectangle((320, yy - 2, 400, yy + 2), fill=(30, 36, 30, 255))
                d.ellipse((394, yy - 5, 406, yy + 5), fill=bright)
            glow.append({"kind": "ellipse", "box": (384, y - 30, 420, y + 30), "color": (*c, 100)})
    elif style == "lance":
        # rail central longo no nariz; asas só com prongs violetas
        d.rounded_rectangle((242, 244, 474, 268), radius=7, fill=(22, 18, 40, 242), outline=(*c, 210), width=3)
        d.rectangle((350, 252, 474, 260), fill=(*c, 240))
        d.ellipse((464, 246, 486, 266), fill=bright)
        for y in (146, 366):
            d.polygon([(170, y), (248, y - 10), (248, y + 10)], fill=(*c, 120), outline=(*c, 190))
        glow.append({"kind": "line", "points": [(300, 256), (486, 256)], "color": (*c, 180), "width": 10})
    elif style == "plasma":
        # tanques verdes na raiz das asas e um emissor no nariz
        for y in (154, 358):
            d.ellipse((126, y - 34, 216, y + 34), fill=(10, 34, 30, 242), outline=(*c, 210), width=3)
            d.ellipse((152, y - 15, 190, y + 15), fill=bright)
            d.ellipse((126, y - 34, 216, y + 34), outline=(*c, 90), width=1)
            glow.append({"kind": "ellipse", "box": (112, y - 50, 230, y + 50), "color": (*c, 120)})
        d.ellipse((426, 236, 484, 276), fill=(12, 30, 26, 235), outline=(*c, 220), width=3)
        d.ellipse((444, 246, 466, 266), fill=bright)
        glow.append({"kind": "ellipse", "box": (418, 226, 492, 286), "color": (*c, 150)})
    elif style == "arc":
        # garfos brancos nas pontas e arcos fora do casco
        for y in (112, 400):
            d.line([(96, y + 28), (136, y - 28), (166, y + 22), (202, y - 26)],
                   fill=bright, width=5)
            d.ellipse((194, y - 12, 218, y + 12), fill=(*c, 240))
            d.polygon([(96, y + 34), (150, y + 14), (150, y + 26), (96, y + 48)],
                      fill=(14, 20, 26, 240), outline=(*c, 210))
            glow.append({"kind": "line", "points": [(96, y + 28), (136, y - 28), (166, y + 22), (202, y - 26), (218, y)],
                         "color": (*c, 190), "width": 10})
        d.rounded_rectangle((206, 248, 340, 264), radius=5, fill=(16, 24, 30, 235), outline=(*c, 190), width=2)

    # marca de identificação na asa, mantendo o casco central limpo
    for y in (96, 416):
        d.polygon([(128, y), (174, y - 9), (174, y + 9)], fill=(*c, 150), outline=(*c, 220))

    gl = glow_layer(base.size[0], glow, 16)
    base = Image.alpha_composite(base, gl)
    base = Image.alpha_composite(base, overlay)
    clear_edges(base, 3)
    out = os.path.join(ASSETS, "ship-%s.png" % style)
    base.save(out)
    return out


def plasma_projectile():
    im = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for r, a in ((54, 12), (40, 22), (28, 45), (17, 120), (8, 220)):
        d.ellipse((64 - r, 64 - r, 64 + r, 64 + r), fill=(109, 255, 176, a))
    d.ellipse((44, 44, 84, 84), fill=(210, 255, 235, 245))
    d.ellipse((55, 55, 73, 73), fill=(255, 255, 255, 255))
    im = im.filter(ImageFilter.GaussianBlur(4))
    out = os.path.join(ASSETS, "projectile-plasma.png")
    im.save(out)
    return out


def arc_impact():
    im = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx = cy = 64
    for k in range(12):
        a = k / 12 * math.tau
        x = cx + math.cos(a) * R.uniform(25, 58)
        y = cy + math.sin(a) * R.uniform(25, 58)
        d.line([(cx, cy), (x, y)], fill=(168, 244, 255, 170), width=2)
    d.ellipse((44, 44, 84, 84), fill=(220, 255, 255, 230))
    im = im.filter(ImageFilter.GaussianBlur(3))
    out = os.path.join(ASSETS, "fx-arc-impact.png")
    im.save(out)
    return out


def weapon_icon(style):
    im = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    colors = {
        "pulse": (79, 227, 255),
        "spread": (79, 227, 255),
        "lance": (199, 155, 255),
        "plasma": (109, 255, 176),
        "arc": (168, 244, 255),
    }
    c = colors[style]
    d.rounded_rectangle((14, 14, 114, 114), radius=18, fill=(4, 14, 20, 220), outline=(*c, 150), width=2)
    if style == "pulse":
        d.rectangle((38, 58, 90, 70), fill=(*c, 220))
        d.polygon([(90, 52), (108, 64), (90, 76)], fill=(*c, 240))
    elif style == "spread":
        for dy in (-22, 0, 22):
            d.line([(38, 64), (100, 64 + dy)], fill=(*c, 210), width=5)
            d.ellipse((98, 61 + dy, 106, 69 + dy), fill=(*c, 240))
    elif style == "lance":
        d.polygon([(28, 58), (104, 64), (28, 70)], fill=(*c, 230))
        d.line([(56, 64), (112, 64)], fill=(*c, 250), width=3)
    elif style == "plasma":
        d.ellipse((34, 34, 94, 94), fill=(*c, 60), outline=(*c, 200), width=2)
        d.ellipse((54, 54, 74, 74), fill=(*c, 245))
        d.ellipse((60, 60, 68, 68), fill=(255, 255, 255, 255))
    elif style == "arc":
        d.line([(30, 82), (52, 44), (68, 82), (92, 42), (104, 70)], fill=(*c, 240), width=5)
        d.ellipse((96, 62, 112, 78), fill=(*c, 240))
    out = os.path.join(ASSETS, "weapon-%s.png" % style)
    im.save(out)
    return out


def map_layer(name, palette, blobs, stars, blur, alpha_scale=1.0):
    w, h = 1920, 1080
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for _ in range(blobs):
        x = R.randint(-180, w + 180)
        y = R.randint(-120, h + 120)
        rx = R.randint(100, 420)
        ry = R.randint(70, 280)
        col = palette[R.randrange(len(palette))]
        a = int(R.randint(6, 22) * alpha_scale)
        d.ellipse((x - rx, y - ry, x + rx, y + ry), fill=(*col, a))
    im = im.filter(ImageFilter.GaussianBlur(blur))
    d = ImageDraw.Draw(im)
    for _ in range(stars):
        x = R.randrange(w)
        y = R.randrange(h)
        r = R.choice([1, 1, 1, 2])
        a = R.randint(30, 110)
        d.ellipse((x - r, y - r, x + r, y + r), fill=(190, 245, 255, a))
    out = os.path.join(ASSETS, name)
    im = feather_edges(im, 90)
    im = clear_edges(im, 2)
    im.save(out)
    return out


def main():
    os.makedirs(ASSETS, exist_ok=True)
    made = []
    for style in ("pulse", "spread", "lance", "plasma", "arc"):
        made.append(ship_variant(style))
        made.append(weapon_icon(style))
    made.append(plasma_projectile())
    made.append(arc_impact())
    made.append(map_layer("bg-layer-far.png", [(20, 60, 100), (10, 90, 100), (30, 40, 80)], 15, 240, 85, 0.7))
    made.append(map_layer("bg-layer-mid.png", [(20, 100, 120), (90, 60, 140), (130, 70, 90)], 20, 180, 45, 1.0))
    made.append(map_layer("bg-layer-near.png", [(30, 150, 170), (160, 90, 120), (200, 130, 80)], 12, 110, 24, 1.35))
    made.append(map_layer("bg-layer-dust.png", [(120, 230, 240), (255, 180, 84), (255, 120, 150)], 8, 90, 10, 1.8))
    for p in made:
        print(os.path.basename(p), os.path.getsize(p))


if __name__ == "__main__":
    main()
