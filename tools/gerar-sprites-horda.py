"""Gera sprites placeholder top-down para a horda e os drones aliados.

Uso: python tools/gerar-sprites-horda.py
Saída: tools/placeholders/ally-drone-*.png e tools/placeholders/enemy-*.png

Os PNGs finais ficam em assets/ e podem ser arte pintada gerada pelos prompts
(PROMPTS-CODEX-v3.txt). Este script NUNCA escreve em assets/ para não
sobrescrever a arte final.
"""
from __future__ import annotations

import math
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "tools", "placeholders")
S = 1024
OUT = 256


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def gradient(size, top, bottom):
    w, h = size
    img = Image.new("RGBA", (1, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        px[0, y] = lerp(top, bottom, t) + (255,)
    return img.resize((w, h), Image.BILINEAR)


def polygon_mask(points, size=S, radius=0):
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.polygon(points, fill=255)
    if radius:
        mask = mask.filter(ImageFilter.GaussianBlur(radius))
    return mask


def composited_body(base, points, top, bottom, outline, outline_width=5):
    mask = polygon_mask(points)
    grad = gradient((S, S), top, bottom)
    grad.putalpha(mask)
    base.alpha_composite(grad)
    d = ImageDraw.Draw(base)
    d.line(list(points) + [points[0]], fill=outline, width=outline_width, joint="curve")
    return base


def add_glow(base, shape, color, blur=34, alpha=130):
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if len(shape) == 2:
        d.ellipse(shape, fill=color + (alpha,))
    else:
        d.polygon(shape, fill=color + (alpha,))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(layer)
    return base


def rounded(draw, box, radius, fill, outline=None, width=3):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def panel_line(d, points, fill=(8, 20, 26, 170), width=3):
    d.line(points, fill=fill, width=width, joint="curve")


def save(img, name):
    img = img.resize((OUT, OUT), Image.LANCZOS)
    path = os.path.join(ASSETS, name)
    img.save(path, "PNG")
    print("ok", name, img.size)


def friendly_canvas():
    return Image.new("RGBA", (S, S), (0, 0, 0, 0))


def cockpit(base, center, color, r=34):
    d = ImageDraw.Draw(base)
    x, y = center
    for k in range(4, 0, -1):
        d.ellipse((x - r * k / 4, y - r * k / 4, x + r * k / 4, y + r * k / 4),
                  fill=color + (int(24 + 45 * (4 - k)),))
    d.ellipse((x - r, y - r, x + r, y + r), fill=(235, 255, 255, 235), outline=color + (255,), width=4)
    d.ellipse((x - r * 0.42, y - r * 0.42, x + r * 0.42, y + r * 0.42), fill=(255, 255, 255, 255))


def engine(base, x, y, color, size=44):
    d = ImageDraw.Draw(base)
    d.ellipse((x - size, y - size * 0.55, x + size, y + size * 0.55), fill=color + (55,))
    d.ellipse((x - size * 0.55, y - size * 0.3, x + size * 0.55, y + size * 0.3), fill=(230, 255, 255, 230))
    d.line((x - size * 1.4, y, x - size * 0.4, y), fill=color + (150,), width=10)


# ---------------------------------------------------------------- drones

def ally_combat():
    base = friendly_canvas()
    accent = (79, 227, 255)
    body = [(320, 512), (430, 452), (620, 424), (754, 482), (684, 512), (754, 542), (620, 600), (430, 572)]
    add_glow(base, body, accent, 38, 110)
    composited_body(base, body, (236, 250, 255), (58, 104, 122), (168, 244, 255), 5)
    d = ImageDraw.Draw(base)
    # canhões gêmeos
    rounded(d, (560, 452, 762, 474), 10, (28, 58, 72, 255), accent + (210,), 3)
    rounded(d, (560, 550, 762, 572), 10, (28, 58, 72, 255), accent + (210,), 3)
    d.ellipse((744, 456, 758, 470), fill=(240, 255, 255, 255))
    d.ellipse((744, 554, 758, 568), fill=(240, 255, 255, 255))
    panel_line(d, [(420, 500), (590, 480), (660, 512)], (12, 32, 42, 150), 4)
    panel_line(d, [(420, 524), (590, 544), (660, 512)], (12, 32, 42, 150), 4)
    cockpit(base, (610, 512), accent, 28)
    engine(base, 328, 512, accent, 34)
    d = ImageDraw.Draw(base)
    d.line((450, 470, 520, 470), fill=(255, 255, 255, 150), width=4)
    d.line((450, 554, 520, 554), fill=(255, 255, 255, 150), width=4)
    save(base, "ally-drone-combat.png")


def ally_shield():
    base = friendly_canvas()
    accent = (121, 200, 255)
    pts = []
    for i in range(6):
        a = math.radians(60 * i)
        pts.append((512 + math.cos(a) * 205, 512 + math.sin(a) * 205))
    add_glow(base, pts, accent, 40, 120)
    composited_body(base, pts, (238, 250, 255), (46, 92, 120), (168, 244, 255), 5)
    d = ImageDraw.Draw(base)
    d.ellipse((392, 392, 632, 632), outline=accent + (220,), width=6)
    d.arc((354, 354, 670, 670), 300, 60, fill=(168, 244, 255, 210), width=5)
    rounded(d, (612, 470, 806, 554), 30, (22, 52, 70, 255), accent + (230,), 4)
    d.ellipse((774, 482, 814, 542), fill=(220, 250, 255, 235), outline=accent + (255,), width=3)
    panel_line(d, [(410, 512), (620, 512)], (10, 28, 38, 170), 4)
    cockpit(base, (632, 512), accent, 24)
    engine(base, 320, 512, accent, 32)
    save(base, "ally-drone-shield.png")


def ally_repair():
    base = friendly_canvas()
    accent = (109, 255, 176)
    body = [(410, 400), (614, 400), (614, 466), (680, 466), (680, 558), (614, 558),
            (614, 624), (410, 624), (410, 558), (344, 558), (344, 466), (410, 466)]
    add_glow(base, body, accent, 38, 110)
    composited_body(base, body, (230, 255, 244), (42, 100, 76), (168, 255, 210), 5)
    d = ImageDraw.Draw(base)
    d.ellipse((430, 430, 594, 594), fill=(12, 42, 30, 220), outline=accent + (230,), width=5)
    d.ellipse((456, 456, 568, 568), fill=(20, 66, 46, 255), outline=(200, 255, 225, 230), width=3)
    # cruz de reparo
    d.rounded_rectangle((492, 452, 532, 572), 8, fill=accent + (255,))
    d.rounded_rectangle((452, 492, 572, 532), 8, fill=accent + (255,))
    rounded(d, (648, 476, 788, 548), 22, (16, 48, 36, 255), accent + (220,), 4)
    d.ellipse((752, 492, 794, 534), fill=(225, 255, 240, 255), outline=accent + (255,), width=3)
    engine(base, 340, 512, accent, 30)
    save(base, "ally-drone-repair.png")


def ally_laser():
    base = friendly_canvas()
    accent = (199, 155, 255)
    body = [(300, 512), (442, 436), (690, 466), (842, 500), (862, 512), (842, 524), (690, 558), (442, 588)]
    add_glow(base, body, accent, 38, 110)
    composited_body(base, body, (236, 246, 255), (52, 48, 100), (218, 190, 255), 5)
    d = ImageDraw.Draw(base)
    rounded(d, (600, 486, 856, 538), 12, (22, 32, 62, 255), accent + (240,), 4)
    d.ellipse((838, 498, 864, 526), fill=(255, 255, 255, 255))
    panel_line(d, [(420, 512), (600, 512)], (10, 22, 40, 190), 4)
    for x in (470, 520, 570):
        d.line((x, 468, x, 556), fill=(218, 190, 255, 80), width=3)
    cockpit(base, (650, 512), accent, 26)
    engine(base, 312, 512, accent, 30)
    save(base, "ally-drone-laser.png")


def ally_missile():
    base = friendly_canvas()
    accent = (255, 180, 84)
    body = [(340, 474), (620, 458), (754, 492), (754, 532), (620, 566), (340, 550)]
    add_glow(base, body, accent, 38, 100)
    composited_body(base, body, (238, 248, 250), (66, 74, 72), (255, 210, 150), 5)
    d = ImageDraw.Draw(base)
    rounded(d, (470, 424, 748, 474), 18, (30, 54, 62, 255), (255, 210, 150, 230), 4)
    rounded(d, (470, 550, 748, 600), 18, (30, 54, 62, 255), (255, 210, 150, 230), 4)
    for y in (449, 575):
        d.ellipse((736, y - 12, 760, y + 12), fill=(255, 230, 180, 255), outline=(255, 180, 84, 255), width=2)
    cockpit(base, (640, 512), accent, 24)
    engine(base, 352, 512, accent, 32)
    panel_line(d, [(430, 512), (600, 512)], (10, 26, 32, 170), 4)
    save(base, "ally-drone-missile.png")


def ally_collector():
    base = friendly_canvas()
    accent = (154, 123, 255)
    d = ImageDraw.Draw(base)
    add_glow(base, (330, 330, 694, 694), accent, 44, 100)
    d.ellipse((330, 330, 694, 694), fill=(10, 16, 36, 190), outline=accent + (230,), width=9)
    d.ellipse((376, 376, 648, 648), outline=(168, 244, 255, 210), width=5)
    d.ellipse((440, 440, 584, 584), fill=(18, 28, 60, 245), outline=(210, 190, 255, 240), width=4)
    d.ellipse((492, 492, 532, 532), fill=(220, 250, 255, 255))
    # três garras
    for a in (90, 210, 330):
        ar = math.radians(a)
        x = 512 + math.cos(ar) * 210
        y = 512 + math.sin(ar) * 210
        d.line((512 + math.cos(ar) * 150, 512 + math.sin(ar) * 150, x, y),
               fill=accent + (230,), width=12)
        d.ellipse((x - 18, y - 18, x + 18, y + 18), fill=(230, 250, 255, 235), outline=accent + (255,), width=4)
    d.arc((360, 360, 664, 664), 20, 140, fill=(168, 244, 255, 220), width=6)
    save(base, "ally-drone-collector.png")


# ---------------------------------------------------------------- enemies

def enemy_canvas():
    return Image.new("RGBA", (S, S), (0, 0, 0, 0))


def enemy_swarm():
    base = enemy_canvas()
    accent = (255, 79, 123)
    # três dardos pequenos = leitura de enxame, não de unidade única
    for cx, cy, scale in ((410, 512, 1.0), (548, 462, 0.82), (548, 562, 0.82)):
        body = [
            (cx - 62 * scale, cy),
            (cx + 22 * scale, cy - 30 * scale),
            (cx + 80 * scale, cy),
            (cx + 22 * scale, cy + 30 * scale),
        ]
        add_glow(base, body, accent, 30, 100)
        composited_body(base, body, (110, 40, 54), (24, 8, 14), (255, 150, 180), 5)
    d = ImageDraw.Draw(base)
    for cx, cy in ((410, 512), (548, 462), (548, 562)):
        d.ellipse((cx + 4, cy - 9, cx + 24, cy + 9), fill=(255, 79, 123, 235))
        d.ellipse((cx + 10, cy - 4, cx + 20, cy + 4), fill=(255, 255, 255, 255))
    d.line((402, 512, 472, 512), fill=(255, 180, 200, 180), width=4)
    save(base, "enemy-swarm.png")


def enemy_spitter():
    base = enemy_canvas()
    accent = (255, 138, 92)
    add_glow(base, (300, 380, 700, 644), accent, 40, 90)
    d = ImageDraw.Draw(base)
    d.ellipse((300, 380, 700, 644), fill=(52, 26, 14, 255), outline=(255, 190, 130, 225), width=6)
    d.ellipse((350, 414, 650, 610), fill=(34, 16, 10, 255), outline=(255, 138, 92, 220), width=4)
    d.ellipse((430, 450, 570, 574), fill=(92, 34, 18, 255), outline=(255, 210, 150, 190), width=4)
    rounded(d, (610, 470, 830, 554), 28, (38, 18, 10, 255), (255, 190, 130, 230), 5)
    d.ellipse((800, 488, 842, 536), fill=(255, 220, 170, 255), outline=accent + (255,), width=3)
    for x in (380, 430, 480):
        d.arc((x, 420, x + 100, 604), 80, 280, fill=(255, 138, 92, 130), width=4)
    d.ellipse((470, 486, 530, 538), fill=(255, 79, 123, 220))
    save(base, "enemy-spitter.png")


def enemy_charger():
    base = enemy_canvas()
    accent = (255, 92, 92)
    body = [(300, 512), (470, 430), (760, 486), (830, 512), (760, 538), (470, 594)]
    add_glow(base, body, accent, 38, 115)
    composited_body(base, body, (104, 34, 38), (24, 8, 10), (255, 160, 160), 6)
    d = ImageDraw.Draw(base)
    d.polygon([(720, 512), (860, 472), (810, 512), (860, 552)], fill=(255, 100, 100, 230), outline=(255, 200, 200, 200))
    d.ellipse((500, 480, 566, 544), fill=(255, 60, 70, 240), outline=(255, 210, 210, 230), width=4)
    d.ellipse((518, 498, 548, 526), fill=(255, 245, 245, 255))
    panel_line(d, [(400, 512), (700, 512)], (20, 6, 8, 180), 5)
    d.line((400, 466, 560, 450), fill=(255, 140, 140, 140), width=4)
    d.line((400, 558, 560, 574), fill=(255, 140, 140, 140), width=4)
    save(base, "enemy-charger.png")


def enemy_healer():
    base = enemy_canvas()
    accent = (255, 122, 217)
    add_glow(base, (330, 330, 694, 694), accent, 46, 105)
    d = ImageDraw.Draw(base)
    # parasita de suporte hostil: núcleo com tentáculos, sem cruz de cura
    d.ellipse((352, 352, 672, 672), fill=(46, 10, 40, 235), outline=(255, 180, 240, 235), width=6)
    d.ellipse((394, 394, 630, 630), outline=accent + (210,), width=5)
    d.ellipse((442, 442, 582, 582), fill=(72, 16, 58, 255), outline=(255, 210, 250, 235), width=4)
    d.ellipse((488, 488, 536, 536), fill=(255, 79, 180, 255), outline=(255, 255, 255, 230), width=3)
    # quatro tentáculos de drenagem
    for a in (45, 135, 225, 315):
        ar = math.radians(a)
        x1 = 512 + math.cos(ar) * 150
        y1 = 512 + math.sin(ar) * 150
        x2 = 512 + math.cos(ar) * 238
        y2 = 512 + math.sin(ar) * 238
        d.line((x1, y1, x2, y2), fill=accent + (200,), width=9)
        d.ellipse((x2 - 13, y2 - 13, x2 + 13, y2 + 13), fill=(255, 220, 250, 235))
    d.arc((370, 370, 654, 654), 40, 140, fill=(255, 180, 240, 190), width=5)
    save(base, "enemy-healer.png")


if __name__ == "__main__":
    os.makedirs(ASSETS, exist_ok=True)
    ally_combat()
    ally_shield()
    ally_repair()
    ally_laser()
    ally_missile()
    ally_collector()
    enemy_swarm()
    enemy_spitter()
    enemy_charger()
    enemy_healer()
    print("sprites da horda gerados em", ASSETS)
