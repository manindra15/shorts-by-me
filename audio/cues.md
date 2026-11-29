# The Bridge That Fell for a Song - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,240,000 samples = 67.500 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-15.0 LUFS**, true peak **-1.2 dBTP**, LRA 1.9 LU, max momentary -11.0 LUFS, max short-term -14.0 LUFS
- Stems: voice -14.9 LUFS, music -25.4 LUFS, sfx -37.6 LUFS (voice gain +5.53 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 2.06 dB, active (>0.1 dB) on 10.01 % of samples, >0.5 dB on 2.96 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -15.0 LUFS
    Threshold: -25.5 LUFS
  Loudness range:
    LRA:         1.9 LU
    Threshold: -35.4 LUFS
    LRA low:   -16.4 LUFS
    LRA high:  -14.5 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook (1) | 0.00-5.00 | -15.6 | -25.3 | -43.5 | -25.2 | 9.6 | 9.8 | 4.5 |
| dark (2) | 5.00-9.33 | -14.5 | -25.0 | -40.9 | -24.8 | 10.4 | 10.2 | 6.3 |
| heat (3) | 9.33-13.33 | -14.3 | -24.5 | -39.2 | -24.4 | 10.0 | 9.9 | 6.2 |
| white (4) | 13.33-17.33 | -15.0 | -25.0 | -39.3 | -24.8 | 9.8 | 9.3 | 6.5 |
| trick (5) | 17.33-21.67 | -15.0 | -25.5 | -44.6 | -25.5 | 10.5 | 9.9 | 4.7 |
| inspect (6) | 21.67-26.67 | -14.3 | -24.9 | -34.8 | -24.5 | 10.2 | 11.1 | 2.9 |
| fleet (7) | 26.67-31.33 | -14.9 | -26.0 | -42.0 | -25.9 | 10.9 | 10.6 | 6.5 |
| outro (8) | 31.33-40.00 | -15.6 | -26.6 | -46.1 | -26.5 | 10.9 | 11.8 | 7.9 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, dark -10.5, heat -10.0, white -10.0, trick -10.5, inspect -10.5, fleet -11.0, outro -11.0. Applied section gains (dB): hook -12.3, dark -8.3, heat -6.6, white -8.6, trick -8.4, inspect -3.4, fleet -10.5, outro -10.5.

Rides (music only, dB): 3.50-4.20 s -2.5, 12.50-13.30 s -2.5, 26.00-27.00 s -2.5 - so quiet sentence-final words stay on top and the band blooms in the gaps after them. The hook's last two footfalls (3.5, 4.0) are also 3 dB lower in the SFX for '...walking across it.'

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: upbeat theme A1-A2 |
| 5.20 | 156 | story bed: light oompah + vibes/glock |
| 26.67 | 800 | golden outro: swung vibes + walking pizzicato |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -14.9 LUFS integrated). Column sounds also get the camera-distance low-pass and more valley reverb.

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_tarmac (bed, integrated) | open tarmac breeze across 40 s | -30 | -30.0 | -44.9 | +0.00 |
| 2 | 5.000 | 150.0 | whoosh_flash | white flash transition into 1950s apron | -12 | -12.0 | -26.9 | +0.00 |
| 3 | 9.333 | 280.0 | kick_1 | impact accent at 9.33s | -11 | -11.0 | -25.9 | +0.00 |
| 4 | 13.333 | 400.0 | kick_2 | impact accent at 13.33s | -11 | -11.0 | -25.9 | +0.00 |
| 5 | 13.333 | 400.0 | whoosh_4 | camera transition into shot 4 | -14 | -14.0 | -28.9 | +0.00 |
| 6 | 21.667 | 650.0 | whoosh_6 | camera transition into shot 6 | -14 | -14.0 | -28.9 | +0.00 |
| 7 | 23.667 | 710.0 | kick_3 | impact accent at 23.67s | -11 | -11.0 | -25.9 | +0.00 |
| 8 | 26.667 | 800.0 | whoosh_7 | camera transition into shot 7 | -14 | -14.0 | -28.9 | +0.00 |
