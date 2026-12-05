#!/usr/bin/env python3
"""Estimate word timings from script.json BEFORE any voice exists, so shots.js can be written in one pass.
Usage: python3 estimate_ref.py <project-folder>      (folder holds script.json [+ captions.json])
Writes <project>/audio/words_ref.json (the timing reference). The real voice is later aligned to it by
align.py, which builds audio/warp.json; every shot and audio cue is then warped onto the real voice.
Prints one line per sentence: line index, start, end, text.  Calibrated on a real Kokoro am_michael x1.12 take (+-0.8 s).
"""
import json, os, re, sys
d = sys.argv[1]
lines = json.load(open(os.path.join(d, 'script.json')))
repl = json.load(open(os.path.join(d, 'captions.json'))) if os.path.exists(os.path.join(d, 'captions.json')) else {}
words, t = [], 0.0
for li, L in enumerate(lines):
    for k, v in repl.items(): L = L.replace(k, v)
    for w in L.split():
        core = re.sub(r'[^A-Za-z0-9]', '', w)
        dur = 0.0818 + 0.0465 * len(core) + (0.217 if w[-1] in '.?!' else 0) + (0.162 if w[-1] == ',' else 0)
        words.append({'w': w, 's': round(t, 3), 'e': round(t + dur, 3), 'line': li}); t += dur
os.makedirs(os.path.join(d, 'audio'), exist_ok=True)
json.dump(words, open(os.path.join(d, 'audio', 'words_ref.json'), 'w'), indent=0)
print(f'{len(words)} words, estimated {t:.1f} s (target 40-45 s: aim for 120-135 words)')
for li in range(len(lines)):
    ws = [w for w in words if w['line'] == li]
    if ws: print(f"line {li:2d} {ws[0]['s']:6.2f}-{ws[-1]['e']:6.2f}  {' '.join(w['w'] for w in ws)}")
