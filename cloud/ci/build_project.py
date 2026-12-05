#!/usr/bin/env python3
"""Builds jobs/<id>/build = the engine's template + the job's overlay (jobs/<id>/project).
Any file present in project/ replaces the engine's file of the same path.
    build_project.py <job_id>
"""
import os, shutil, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from engines import ENGINES, canonical  # noqa: E402
import json

ROOT = Path(__file__).resolve().parents[2]


def main(job_id):
    jd = ROOT / 'jobs' / job_id
    job = json.loads((jd / 'job.json').read_text())
    eng = canonical(job['engine'])
    spec = ENGINES[eng]
    if spec['kind'] == 'hf':
        return
    dst = jd / 'build'
    if dst.exists():
        shutil.rmtree(dst)
    ignore = shutil.ignore_patterns('node_modules', 'audio', 'seg', 'stills', 'silent.mp4', '.work', '__pycache__')
    shutil.copytree(ROOT / spec['dir'], dst, ignore=ignore)
    ov = jd / 'project'
    if ov.exists():
        shutil.copytree(ov, dst, dirs_exist_ok=True)
    # lean mode: no hand-written audio.py, use the generic cue-driven one (reads project/cues.json)
    lean = ROOT / spec['dir'] / 'lean' / 'audio_lean.py'
    if spec['kind'] == 'canvas' and job.get('lean') and not (ov / 'audio.py').exists() and lean.exists():
        shutil.copy(lean, dst / 'audio.py')
    if spec['kind'] == 'three':
        link = dst / 'node_modules'
        if link.exists() or link.is_symlink():
            link.unlink()
        os.symlink('../../../kit/node_modules', link)   # jobs/<id>/build -> repo/kit/node_modules
    print(f'built {dst} ({eng})')


if __name__ == '__main__':
    main(sys.argv[1])
