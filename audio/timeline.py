# Picture timeline mirrored from src/videos/whiteplanes/story.ts (1200 frames = 40.0 s @ 30 fps)
import json

FPS = 30
TOTAL = 1200
DUR = TOTAL / FPS  # 40.0 s exactly
fr = lambda f: f / FPS

FLASH = fr(150)
KICKS = [fr(280), fr(400), fr(710)]

# id: (first frame, end frame, light, crowd)
SHOTS = {
    1: (0, 150, "day", "ground"),
    2: (150, 280, "day", "ground"),
    3: (280, 400, "day", "none"),
    4: (400, 520, "day", "none"),
    5: (520, 650, "day", "ground"),
    6: (650, 800, "day", "ground"),
    7: (800, 940, "golden", "ground"),
    8: (940, TOTAL, "golden", "none"),
}
XFADE = {4: 8, 7: 10, 8: 10}


def shot_t(i):
    a, b = SHOTS[i][:2]
    return fr(a), fr(b)


def shot_at(t):
    f = t * FPS
    for i, (a, b, *_r) in SHOTS.items():
        if a <= f < b:
            return i
    return 8


def words(path):
    return json.load(open(path, encoding="utf-8"))
