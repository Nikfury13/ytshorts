#!/usr/bin/env python3
"""Validates a job and writes the GitHub outputs (matrix of shards etc.).  Env: JOB_ID, STAGE."""
import json, math, os, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from engines import ENGINES, canonical  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]


def err(msg):
    print(f'::error::{msg}')
    sys.exit(1)


def out(k, v):
    line = f'{k}={v if isinstance(v, str) else json.dumps(v, separators=(",", ":"))}'
    print(line)
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
            f.write(line + '\n')


def default_stills(dur):
    t, res = 0.4, []
    while t < dur - 0.1 and len(res) < 14:
        res.append(round(t, 2)); t += 2.5
    return res or [0.4]


def main():
    job_id, stage = os.environ.get('JOB_ID', ''), os.environ.get('STAGE', '')
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]{2,60}', job_id):
        err(f"bad job id '{job_id}' (lowercase letters, digits, dashes; 3-61 chars)")
    if stage not in ('smoke', 'audio', 'stills', 'render'):
        err(f"bad stage '{stage}'")
    out('job_id', job_id); out('stage', stage)
    jd = ROOT / 'jobs' / job_id
    if stage == 'smoke' and not (jd / 'job.json').exists():
        out('kind', 'three'); out('engine', 'zach-d-films'); out('matrix', [{'i': 0}]); return
    if not (jd / 'job.json').exists():
        err(f'jobs/{job_id}/job.json not found on this branch; was the job submitted?')
    job = json.loads((jd / 'job.json').read_text())
    eng = canonical(job.get('engine', ''))
    kind = ENGINES[eng]['kind']
    fps = int(job.get('fps', 30))
    qc = job.get('qc', {})
    voice = job.get('voice', {})
    out('engine', eng); out('kind', kind); out('fps', str(fps))
    out('qc_min', str(qc.get('min_duration', 20))); out('qc_max', str(qc.get('max_duration', 40)))
    out('voice_mode', voice.get('mode', 'kokoro'))
    out('voice_name', voice.get('voice', 'am_michael')); out('voice_speed', str(voice.get('speed', 1.12)))
    ov = jd / 'project'
    matrix = [{'i': 0}]
    stills = job.get('stills')
    total = 0

    if kind == 'three':
        shots = ov / 'src' / 'shots.js'
        if not shots.exists():
            shots = ROOT / ENGINES[eng]['dir'] / 'src' / 'shots.js'
        m = re.search(r'export\s+const\s+DURATION\s*=\s*([0-9.]+)', shots.read_text())
        if not m:
            err('src/shots.js has no "export const DURATION = <seconds>;"')
        dur = float(m.group(1))
        total = math.floor(dur * fps)
        out('duration', str(dur)); out('total_frames', str(total))
        stills = stills or default_stills(dur)
        if stage == 'render':
            if not (ov / 'audio' / 'vo.wav').exists():
                err('no voiceover in the job (project/audio/vo.wav). Run stage "audio", fetch it, then submit again.')
            cap = int(job.get('max_shards', 20))
            fps_shard = max(1, int(job.get('frames_per_shard', 45)))
            n = max(1, math.ceil(total / fps_shard))
            if n > cap:
                n = cap
            size = math.ceil(total / n)
            matrix = [{'i': i, 'start': i * size, 'end': min(total, (i + 1) * size)} for i in range(n) if i * size < total]
    elif kind == 'canvas':
        shots = ov / 'web' / 'shots.js'
        if not shots.exists():
            shots = ROOT / ENGINES[eng]['dir'] / 'web' / 'shots.js'
        n_shots = shots.read_text().count('SHOTS.push')
        if n_shots < 1:
            err('web/shots.js has no SHOTS.push(...) entries')
        out('n_shots', str(n_shots))
        stills = stills or [0.5, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33]
        if stage in ('stills', 'render') and not (ov / 'web' / 'words.js').exists():
            err('no word timings in the job (project/web/words.js). Run stage "audio", fetch it, then submit again.')
        if stage == 'render':
            if not (ov / 'audio' / 'vo.wav').exists():
                err('no voiceover in the job (project/audio/vo.wav). Run stage "audio" first.')
            k = min(n_shots, int(job.get('shards', 8)))
            matrix = [{'i': g, 'ids': ','.join(str(x) for x in range(g, n_shots, k))} for g in range(k)]
    else:
        if not (jd / 'spec.json').exists():
            err('jobs/<id>/spec.json missing (the skill\'s JSON spec)')
        stills = stills or [0.5, 1.5, 2.5, 3.5]
    out('stills', ','.join(str(x) for x in stills))
    out('matrix', matrix)
    out('shards', str(len(matrix)))
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f:
            f.write(f'**{job_id}** · stage `{stage}` · engine `{eng}` · {len(matrix)} shard(s) · {total or "-"} frames\n')


if __name__ == '__main__':
    main()
