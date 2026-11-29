# Synthesized SFX stem for WhitePlanesShort (40.0 s):
# outdoor tarmac air ambience, camera whooshes on shot transitions, and subtle impact thuds on kicks.
import numpy as np
from dsp import SR, ns, rng, pan, place, fades, dbg, lp, hp, integrated, momentary_max, make_ir, convolve_st
import timeline as T
import sfx_gen as G

N = ns(T.DUR)


class Cue:
    def __init__(self, t, name, desc, gen, applied, kind="event", p=0.0, lpf=None, send=0.25, cut=None):
        self.t, self.name, self.desc, self.gen, self.applied = t, name, desc, gen, applied
        self.naive = applied
        self.kind, self.p, self.lpf, self.send, self.cut = kind, p, lpf, send, cut
        self.measured = None


def _env(fn, dur, a=0.05, r=0.05):
    def g():
        x, anc = fn()
        return fades(x, a, r), anc
    return g


def cues():
    out = []
    add = out.append
    rr = lambda: rng(1000 + len(out))

    # Tarmac outdoor air bed (shots 1-8)
    def amb_tarmac(dur, seed=1):
        def g():
            r = rng(seed)
            x = G.breeze(dur, r, 0.85, 0.12, 700)
            return fades(x, 0.4, 0.5), 0.0
        return g

    add(Cue(0.0, "amb_tarmac", "open tarmac breeze across 40 s", amb_tarmac(T.DUR, seed=7), -30, "bed", send=0.0))

    # Flash / white reveal whoosh
    add(Cue(T.FLASH, "whoosh_flash", "white flash transition into 1950s apron",
            lambda: (G.whoosh(0.38, rr(), 0.19, 180, 900), 0.19), -12.0, p=0.0, send=0.25))

    # Camera whooshes at key shot transitions
    for idx, t in [(4, T.shot_t(4)[0]), (6, T.shot_t(6)[0]), (7, T.shot_t(7)[0])]:
        add(Cue(t, f"whoosh_{idx}", f"camera transition into shot {idx}",
                lambda r_=rr: (G.whoosh(0.34, r_(), 0.17, 160, 750), 0.17), -14.0, p=0.0, send=0.2))

    # Subtle impact thuds on camera kicks (280f heat, 400f white reveal, 710f crack found)
    for k, tk in enumerate(T.KICKS):
        add(Cue(tk, f"kick_{k+1}", f"impact accent at {tk:.2f}s",
                lambda r_=rr: (G.push_thump(r_()), 0.01), -11.0, p=0.0, send=0.15))

    return out


def render(v_ref, on_event=None):
    C = cues()
    out = np.zeros((2, N))
    send = np.zeros(N)
    for c in C:
        x, anchor = c.gen()
        x = np.asarray(x, float)
        x = pan(x, c.p) if x.ndim == 1 else x
        if c.cut is not None:
            k = ns(c.cut - (c.t - anchor))
            if 0 < k < x.shape[1]:
                x = fades(x[:, :k], 0.0, 0.02)
        tgt = v_ref + c.applied
        cur = momentary_max(x) if c.kind == "event" else integrated(x)
        if np.isfinite(cur):
            x = x * dbg(tgt - cur)
        if c.lpf:
            x = lp(x, c.lpf, 1)
        c.measured = momentary_max(x) - v_ref if c.kind == "event" else integrated(x) - v_ref
        t0 = c.t - anchor
        place(out, x, t0)
        if on_event:
            on_event(c, x, t0)
        if c.send > 0:
            G._place_mono(send, c.send * x.mean(0), t0)
    air_ir = make_ir(0.9, 77, pre=0.01, hf=1.6, early=[(0.08, 0.4, -0.4), (0.15, 0.25, 0.5)])
    out += 0.45 * convolve_st(send, air_ir)
    out = hp(out, 25, 2)
    end = ns(T.DUR - 0.12)
    out[:, end:] *= np.linspace(1, 0, N - end)[None, :] ** 2
    return out, C
