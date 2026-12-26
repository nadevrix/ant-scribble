"""Draws pencil strokes over the three plain renders of ant.py: hatching that follows the light, a sketchy
outline and paper grain. The strokes change every few frames, like a cartoon drawn by hand.

python pencil.py <folder with renders> <animation.webp> [size] [frames per second] [--still file.png]
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

GRAPHITE = np.array([38, 38, 46], np.float32)


SCALE = 1.0


def noise(shape, cell, seed):
    cell = max(1, round(cell * SCALE))
    rng = np.random.default_rng(seed)
    h, w = shape
    small = rng.random((max(2, h // cell + 2), max(2, w // cell + 2)), np.float32)
    return cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC)


def hatch(shape, angle, gap, seed, wobble):
    """Slightly crooked parallel strokes; returns 0 where the pencil presses and 1 on bare paper."""
    h, w = shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    a = np.deg2rad(angle)
    along, across = x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a)
    across = across + (noise(shape, 26, seed) - 0.5) * wobble
    wave = 0.5 + 0.5 * np.cos(2 * np.pi * across / gap)
    pressure = 0.65 + 0.7 * noise(shape, 11, seed + 1)
    return 1 - np.clip((wave - 0.32) * 2.2 * pressure, 0, 1), along


def draw(flat, light, normal, boil, scale):
    global SCALE
    SCALE = scale
    alpha = flat[..., 3].astype(np.float32) / 255
    color = flat[..., :3].astype(np.float32)
    shape = alpha.shape
    tone = cv2.GaussianBlur(light[..., 0].astype(np.float32) / 255, (0, 0), 2.2 * scale)
    tone = np.clip((tone - 0.12) / 0.72, 0, 1)
    grain = noise(shape, 2, 5) * 0.6 + noise(shape, 5, 6) * 0.4

    one, _ = hatch(shape, 52, 7.0 * scale, 10 + boil, 7 * scale)
    two, _ = hatch(shape, -38, 7.5 * scale, 20 + boil, 7 * scale)
    three, _ = hatch(shape, 78, 5.0 * scale, 30 + boil, 6 * scale)

    dark = color.max(-1) < 90
    pupil = color.max(-1) < 30
    pale = color.min(-1) > 225
    paper = np.full((*shape, 3), 255, np.float32)

    # the ant itself: graphite on white paper, more strokes where there is less light
    cover = 0.40 + 0.60 * (1 - one)
    cover = np.where(tone < 0.72, np.maximum(cover, 0.62 + 0.38 * (1 - two)), cover)
    cover = np.where(tone < 0.42, np.maximum(cover, 0.82 + 0.18 * (1 - three)), cover)
    shine = np.clip((tone - 0.80) / 0.16, 0, 1)
    cover = cover * (1 - 0.62 * shine)
    cover = np.clip(cover * (0.80 + 0.36 * grain), 0, 1)
    body = paper * (1 - cover[..., None]) + GRAPHITE * cover[..., None]

    # colored pencil for props: the color shows the paper through, shade is hatched in a darker tone
    fill = np.clip(0.80 + 0.32 * grain, 0, 1)[..., None]
    tinted = paper * (1 - fill) + color * fill
    shade = np.clip((0.62 - tone) / 0.4, 0, 1) * (1 - one)
    tinted = tinted * (1 - 0.42 * shade[..., None])
    white_shade = np.clip((0.40 - tone) / 0.4, 0, 1) * (1 - one) * 0.35
    whites = paper * (1 - white_shade[..., None])

    out = np.where(dark[..., None], body, tinted)
    out = np.where(pale[..., None], whites, out)
    out = np.where(pupil[..., None], GRAPHITE * 0.55, out)

    # outline: where the color, the surface direction or the silhouette jumps
    def edges(channel, threshold):
        c = cv2.GaussianBlur(channel, (0, 0), 0.8 * scale)
        gx, gy = cv2.Sobel(c, cv2.CV_32F, 1, 0), cv2.Sobel(c, cv2.CV_32F, 0, 1)
        g = np.sqrt(gx * gx + gy * gy)
        return (g.max(-1) if g.ndim == 3 else g) > threshold

    inner = edges(normal[..., :3].astype(np.float32) / 255 * alpha[..., None], 0.62 / scale) & ~pupil & ~pale
    border = edges(alpha, 0.55 / scale)
    tints = edges(color / 255 * alpha[..., None], 0.85 / scale)

    def line(mask, width, seed, wander):
        k = max(1, int(round(width)))
        m = cv2.dilate(mask.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))).astype(np.float32)
        y, x = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
        dx, dy = (noise(shape, 30, seed) - 0.5) * wander, (noise(shape, 30, seed + 1) - 0.5) * wander
        m = cv2.remap(m, x + dx, y + dy, cv2.INTER_LINEAR)
        m = cv2.GaussianBlur(m, (0, 0), 0.6 * scale)
        return np.clip(m * (0.70 + 0.5 * noise(shape, 3, seed + 2)) * (0.75 + 0.5 * noise(shape, 40, seed + 3)), 0, 1)

    strong = np.maximum(line(border | tints, 2.4 * scale, 40 + boil, 4 * scale), 0.55 * line(border, 1.2 * scale, 60 + boil, 11 * scale))
    soft = 0.85 * line(inner, 1.4 * scale, 80 + boil, 3 * scale)
    pen = np.maximum(strong, soft)
    # over the graphite body, inner lines are left as paper so the arms can be told apart from the belly
    light_line = inner & dark
    rim = 0.75 * line(light_line, 1.6 * scale, 90 + boil, 2.5 * scale)
    out = out * (1 - rim[..., None]) + 255 * rim[..., None]
    pen = np.where(dark, strong, pen)
    out = out * (1 - pen[..., None]) + GRAPHITE * 0.7 * pen[..., None]
    a = np.clip(np.maximum(alpha, strong), 0, 1)
    return np.dstack([np.clip(out, 0, 255), a * 255]).astype(np.uint8)


def load(folder, i, name):
    return np.array(Image.open(folder / f'{i:03}-{name}.png').convert('RGBA'))


def main():
    folder, target = Path(sys.argv[1]), Path(sys.argv[2])
    size = int(sys.argv[3]) if len(sys.argv) > 3 else 384
    fps = float(sys.argv[4]) if len(sys.argv) > 4 else 12
    # drawn on twos, like cartoons on paper: half the frames, and it feels more hand made
    numbers = sorted(int(p.name[:3]) for p in folder.glob('*-flat.png'))[:: 1 if folder.name.startswith('march') or 'all' in sys.argv else 2]
    frames = []
    for i in numbers:
        flat = load(folder, i, 'flat')
        picture = draw(flat, load(folder, i, 'light'), load(folder, i, 'normal'), (i // 4) % 3 * 100, flat.shape[0] / 512)
        frames.append(Image.fromarray(picture))
    # one square crop for the whole clip, so the ant does not jump around
    boxes = np.array([f.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox() for f in frames])
    left, top, right, bottom = boxes[:, 0].min(), boxes[:, 1].min(), boxes[:, 2].max(), boxes[:, 3].max()
    side = int(max(right - left, bottom - top) * 1.04)
    x, y = int((left + right - side) / 2), int(bottom + side * 0.02 - side)
    frames = [f.crop((x, y, x + side, y + side)).resize((size, size), Image.LANCZOS) for f in frames]
    if target.suffix == '.png':
        frames[0].save(target)
    else:
        frames[0].save(target, save_all=True, append_images=frames[1:], duration=round(1000 / fps), loop=0, quality=58, alpha_quality=70, method=6)
    print(target, len(frames), 'frames', target.stat().st_size // 1024, 'KB')


main()
