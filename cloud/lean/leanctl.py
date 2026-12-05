#!/usr/bin/env python3
"""leanctl: the tiny remote control for /shorts lean mode. Python standard library + git only.
  ref  <dir>           estimate word timings for <dir>/script.json -> <dir>/audio/words_ref.json (write shots against these)
  go   <id> <dir>      push <dir> (script.json, web/shots.js, cues.json, captions.json?) as jobs/<id>/project, start the pipeline
  wait <id> [--max N]  wait up to N s (default 230) for the MP4. exit 0 = done, 3 = still running, 1 = failed (prints why)
  get  <id> <outdir>   download final.mp4 + QC report from the release
  logs <id>            last lines of the failing step
Env: GH_TOKEN, GH_REPO=owner/name. The token is never printed or written to disk (it is passed to git via a header).
"""
import argparse, io, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request, urllib.error, zipfile
from pathlib import Path
HERE = Path(__file__).resolve().parent
TOKEN, REPO = os.environ.get('GH_TOKEN', ''), os.environ.get('GH_REPO', '').replace('https://github.com/', '').strip('/')
if not TOKEN or not REPO: sys.exit('set GH_TOKEN and GH_REPO (owner/name)')
API = 'https://api.github.com'

def call(path, method='GET', data=None, raw=False):
    req = urllib.request.Request(path if path.startswith('http') else API + path, method=method,
        data=json.dumps(data).encode() if data is not None else None,
        headers={'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r: b = r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f'GitHub HTTP {e.code} on {method} {path.split("?")[0]}: ' + ('token expired/invalid' if e.code == 401 else 'token lacks Actions/Contents write or repo not granted' if e.code in (403, 404) else e.read()[:200].decode()))
    return b if raw else (json.loads(b) if b else {})

def cmd_ref(a):
    subprocess.check_call([sys.executable, str(HERE / 'estimate_ref.py'), a.dir])

def git(*args, cwd):
    env = dict(os.environ, GIT_TERMINAL_PROMPT='0')
    import base64
    hdr = 'AUTHORIZATION: basic ' + base64.b64encode(f'x-access-token:{TOKEN}'.encode()).decode()
    subprocess.check_call(['git', '-c', f'http.extraheader={hdr}', *args], cwd=cwd, env=env, stdout=subprocess.DEVNULL)

def cmd_go(a):
    jid, src = a.id, Path(a.dir)
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]{2,60}', jid): sys.exit('id: lowercase letters, digits, dashes, 3-61 chars')
    for f in ('script.json', 'web/shots.js'):
        if not (src / f).exists(): sys.exit(f'missing {src/f}')
    sh = (src / 'web/shots.js').read_text()
    if 'SHOTS.push' not in sh: sys.exit('web/shots.js has no SHOTS.push entries')
    if subprocess.run(['node', '--check', str(src / 'web/shots.js')], capture_output=True).returncode:
        print('note: node --check reported a syntax problem; fix it before pushing:'); subprocess.call(['node', '--check', str(src / 'web/shots.js')]); sys.exit(1)
    tmp = tempfile.mkdtemp(); repo = Path(tmp) / 'r'
    git('clone', '--depth', '1', f'https://github.com/{REPO}.git', str(repo), cwd=tmp)
    jd = repo / 'jobs' / jid; shutil.rmtree(jd, ignore_errors=True); (jd / 'project').mkdir(parents=True)
    title = a.title or jid
    (jd / 'job.json').write_text(json.dumps({'id': jid, 'engine': 'stick-figure', 'title': title, 'fps': 30, 'lean': True, 'auto_render': True,
        'voice': {'mode': 'kokoro', 'voice': 'am_michael', 'speed': 1.12}, 'qc': {'min_duration': 35, 'max_duration': 50}, 'shards': 8}, indent=1))
    for f in ('script.json', 'captions.json', 'cues.json', 'web/shots.js', 'audio/words_ref.json'):
        if (src / f).exists():
            (jd / 'project' / f).parent.mkdir(parents=True, exist_ok=True); shutil.copy(src / f, jd / 'project' / f)
    git('config', 'user.name', 'lean', cwd=repo); git('config', 'user.email', 'lean@users.noreply.github.com', cwd=repo)
    git('add', '-f', 'jobs', cwd=repo); git('commit', '-m', f'lean job {jid}', cwd=repo); git('push', 'origin', 'HEAD', cwd=repo)
    shutil.rmtree(tmp, ignore_errors=True)
    old = release(jid)                      # a stale release from an earlier attempt must never be mistaken for the new result
    if old:
        call(f"/repos/{REPO}/releases/{old['id']}", 'DELETE')
        try: call(f'/repos/{REPO}/git/refs/tags/job-{jid}', 'DELETE')
        except SystemExit: pass
    call(f'/repos/{REPO}/actions/workflows/make-audio.yml/dispatches', 'POST', {'ref': 'main', 'inputs': {'job_id': jid}})
    print(f'started. voice -> render -> MP4. When done: https://github.com/{REPO}/releases/tag/job-{jid}')

def release(jid):
    try: return call(f'/repos/{REPO}/releases/tags/job-{jid}')
    except SystemExit: return None

def runs(jid):
    out = []
    for wf in ('make-audio.yml', 'cloud-render.yml'):
        for r in call(f'/repos/{REPO}/actions/workflows/{wf}/runs?per_page=15').get('workflow_runs', []):
            if jid in (r.get('display_title') or '') or jid in (r.get('name') or ''): out.append((wf, r))
    return sorted(out, key=lambda x: x[1]['created_at'])

def state(jid):
    rel = release(jid); assets = {x['name']: x for x in (rel or {}).get('assets', [])}
    rs = runs(jid)
    last = {}
    for wf, r in rs: last[wf] = r
    ma = last.get('make-audio.yml'); cr = last.get('cloud-render.yml')
    fresh = 'final.mp4' in assets and ma and assets['final.mp4']['updated_at'] > ma['created_at'] and (not cr or cr['status'] == 'completed')
    if fresh: return 'done', assets, last
    for wf, r in last.items():
        if r['status'] == 'completed' and r['conclusion'] not in ('success', 'skipped'): return 'failed', assets, last
    if 'make-audio.yml' in last and last['make-audio.yml']['status'] == 'completed' and 'cloud-render.yml' not in last:
        return 'waiting-render-start', assets, last
    return 'running', assets, last

def cmd_wait(a):
    t0 = time.time()
    while True:
        s, assets, last = state(a.id)
        if s == 'done': print('DONE: final.mp4 is ready. run: leanctl get', a.id, '<outdir>'); return
        if s == 'failed': print('FAILED. run: leanctl logs', a.id); sys.exit(1)
        if time.time() - t0 > a.max:
            print('STILL RUNNING (' + ', '.join(f"{wf.split('.')[0]}:{r['status']}" for wf, r in last.items()) + '). call wait again'); sys.exit(3)
        time.sleep(15)

def cmd_get(a):
    s, assets, last = state(a.id)
    if 'final.mp4' not in assets: sys.exit('no final.mp4 yet')
    Path(a.outdir).mkdir(parents=True, exist_ok=True)
    for n in ('final.mp4', 'final.qc.json', 'final.sheet.jpg'):
        if n in assets:
            (Path(a.outdir) / n).write_bytes(call(f"/repos/{REPO}/releases/assets/{assets[n]['id']}" , raw=True) if False else
                urllib.request.urlopen(urllib.request.Request(assets[n]['url'], headers={'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/octet-stream'}), timeout=300).read())
    q = Path(a.outdir) / 'final.qc.json'
    if q.exists():
        j = json.loads(q.read_text()); print('QC:', j.get('status'), 'errors:', j.get('errors'), 'warnings:', j.get('warnings'))
    print('saved to', a.outdir)

def cmd_logs(a):
    s, assets, last = state(a.id)
    for wf, r in last.items():
        if r['status'] == 'completed' and r['conclusion'] not in ('success', 'skipped'):
            for j in call(f"/repos/{REPO}/actions/runs/{r['id']}/jobs").get('jobs', []):
                if j['conclusion'] == 'failure':
                    bad = [st['name'] for st in j['steps'] if st['conclusion'] == 'failure']
                    print(f"[{wf}] job '{j['name']}' failed at: {bad}")
                    for an in call(f"/repos/{REPO}/check-runs/{j['id']}/annotations"):
                        if an['annotation_level'] == 'failure' and 'exit code' not in an['message']: print('ERROR:', an['message'][:1500].replace('|', '\n  '))
            rel = release(a.id) or {}
            for x in rel.get('assets', []):
                if re.fullmatch(r'shard-\d+\.log\.txt', x['name']) or x['name'] in ('render.log.txt', 'audio.log.txt'):
                    t = urllib.request.urlopen(urllib.request.Request(x['url'], headers={'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/octet-stream'}), timeout=60).read().decode(errors='replace')
                    if x['name'].startswith('shard-') or len(t) > 40: print('---', x['name']); print(t[-2500:]); break
            return
    print('no failed run found for', a.id)

p = argparse.ArgumentParser(); sp = p.add_subparsers(dest='c', required=True)
x = sp.add_parser('ref'); x.add_argument('dir'); x.set_defaults(f=cmd_ref)
x = sp.add_parser('go'); x.add_argument('id'); x.add_argument('dir'); x.add_argument('--title'); x.set_defaults(f=cmd_go)
x = sp.add_parser('wait'); x.add_argument('id'); x.add_argument('--max', type=int, default=230); x.set_defaults(f=cmd_wait)
x = sp.add_parser('get'); x.add_argument('id'); x.add_argument('outdir'); x.set_defaults(f=cmd_get)
x = sp.add_parser('logs'); x.add_argument('id'); x.set_defaults(f=cmd_logs)
a = p.parse_args(); a.f(a)
