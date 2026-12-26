#!/usr/bin/env python3
"""Finishes the launcher's backgrounds: wall.py RENDERS_DIR (full_night.png ... made by silk.py in Blender).
Our own renders, free to use anywhere."""
import pathlib, sys
import numpy as np
from PIL import Image, ImageFilter
OUT = pathlib.Path(__file__).resolve().parent / "app/wall"
W, H = 1920, 1080
y, x = np.mgrid[0:H, 0:W].astype("f4")
def spot(cx, cy, rx, ry): return np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))[..., None]
rng = np.random.default_rng(7)
def save(a, path, q):
    # The TV panel shows 8 bits: a grain of one step keeps the dark gradients from turning into bands.
    a = a * 255 + rng.triangular(-1, 0, 1, a.shape[:2])[..., None]
    Image.fromarray(np.clip(a + .5, 0, 255).astype("uint8")).save(path, quality=q, subsampling=0)
def sat(a, k):
    l = (a @ [.2126, .7152, .0722])[..., None]
    return np.clip(l + (a - l) * k, 0, 1)
for name in ("night", "day", "dawn", "evening"):
    im = np.asarray(Image.open(pathlib.Path(sys.argv[1]) / f"full_{name}.png").convert("RGB")).astype("f4") / 255
    im = sat(im, 1.18)
    # Quiet places for the clock (left) and the weather (right); the light stays in the middle.
    # A curve, not plain dimming: pale light turns into deep colour instead of grey.
    im = sat(im, 1 + .5 * spot(1840, 60, 520, 240))
    im = im ** (1 + .5 * spot(230, 130, 520, 230) + 1.5 * spot(1820, 100, 460, 230) + 1.3 * spot(1730, 225, 330, 110)) * (1 - .35 * spot(1840, 60, 480, 230))
    save(im, OUT / f"{name}.jpg", 93)
    # The same picture behind frosted glass; the TV's old browser cannot blur live.
    g = np.asarray(Image.fromarray((np.clip(im, 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(52)).resize((960, 540), Image.LANCZOS)).astype("f4") / 255
    save(sat(g, 1.15) * .60 + np.array([.075, .085, .12]) * .40, OUT / f"{name}-glass.jpg", 93)
