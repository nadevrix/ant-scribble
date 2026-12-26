"""Cuts every icon of Ant Scribble from the drawing in ant/portrait.png.   python brand/icons.py"""
from pathlib import Path

from PIL import Image, ImageDraw

here = Path(__file__).parent
ant = Image.open(here / 'ant/portrait.png').convert('RGBA')
BLUE = '#2F6BFF'


def icon(size, zoom, x, y, background=BLUE, radius=0.0):
    big = 1024
    canvas = Image.new('RGBA', (big, big), background or (0, 0, 0, 0))
    face = ant.resize((round(big * zoom),) * 2, Image.LANCZOS)
    layer = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    layer.paste(face, (round(big * x), round(big * y)))
    canvas.alpha_composite(layer)
    if radius:
        mask = Image.new('L', (big, big), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), big * radius, fill=255)
        canvas.putalpha(mask)
    return canvas.resize((size, size), Image.LANCZOS)


FULL = (1.25, -0.125, -0.205)
icon(1024, *FULL).convert('RGB').save(here / 'icon.png')
icon(512, *FULL, radius=0.22).save(here / 'icon-rounded.png')
icon(192, *FULL, radius=0.22).save(here / 'icon-192.png')
icon(64, *FULL, radius=0.2).save(here / 'favicon.png')
# Android cuts the icon in many shapes: only the middle 66 % is always visible
icon(1024, 0.80, 0.10, -0.03, background=None).save(here / 'icon-foreground.png')
print('icons ready')
