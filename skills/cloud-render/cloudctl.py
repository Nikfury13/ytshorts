#!/usr/bin/env python3
"""cloudctl: Claude's remote control for the GitHub Actions render farm. Python standard library only.

  doctor [--smoke]            check token, repo, workflows (and run the cloud self-test / speed benchmark)
  new <id> --engine E         scaffold a job folder (downloads the engine's editable template from your repo)
  lint <id>                   syntax-check the job locally before spending a cloud run
  submit <id> --stage S       push the job to branch job/<id>, start the workflow, wait up to --max-wait seconds
  wait <id>                   keep waiting for the latest run; downloads results when it finishes
  fetch <id> [--stage S]      (re)download a finished stage's outputs
  logs <id>                   explain a failed run (failed steps + error annotations)
  status                      list jobs, releases and recent runs
  clean <id>                  delete the job's branch, release and tag

Stages: smoke | audio | stills | render.   Exit codes: 0 done, 1 error/failed, 3 still running (call wait again).
Env: GH_TOKEN (or `gh auth login`), GH_REPO=owner/name (or cloud.config.json), CLOUD_WORK (default ./cloud-work).
Every call stays under ~4 minutes on purpose: chat sandboxes kill commands that run for 5.
"""
import argparse, base64, io, json, os, re, shutil, subprocess, sys, tempfile, time, zipfile
import urllib.error, urllib.parse, urllib.request
from pathlib import Path

API = os.environ.get('GITHUB_API_URL', 'https://api.github.com').rstrip('/')
WORKFLOW = 'cloud-render.yml'
HERE = Path(__file__).resolve().parent
ID_RE = re.compile(r'^[a-z0-9][a-z0-9-]{2,60}$')
HF = ['graph', 'map-route', 'minimalistic-graphics', 'dan-koe', 'breakdown', 'kurzgesagt', 'low-poly', 'minecraft']
ENGINES = ['zach-d-films', 'zach-3d-films', 'stick-figure'] + HF
TEMPLATES = {
    'zach-d-films': ('skills/zach-d-films/engine/', r'^(src/[^/]+\.js|index\.html|captions\.py)$'),
    'stick-figure': ('skills/stick-figure/engine/template/', r'^(web/(?!words\.js|warp\.js)[^/]+\.js|web/index\.html|audio\.py|script\.json|captions\.json)$'),
}


class Err(SystemExit):
    pass


def die(msg, code=1):
    print(f'ERROR: {msg}', file=sys.stderr)
    raise Err(code)


# ---------------------------------------------------------------- config / auth
def token():
    for k in ('GH_TOKEN', 'GITHUB_TOKEN'):
        if os.environ.get(k, '').strip():
            return os.environ[k].strip()
    p = Path.home() / '.config' / 'cloud-render' / 'token'
    if p.exists() and p.read_text().strip():
        return p.read_text().strip()
    if shutil.which('gh'):
        r = subprocess.run(['gh', 'auth', 'token'], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip():
            return r.stdout.strip()
    die('no GitHub token. Set GH_TOKEN (fine-grained token: Actions RW + Contents RW on your render repo) or run `gh auth login`.')


def repo():
    r = os.environ.get('GH_REPO', '').strip()
    if not r:
        for c in (Path.cwd() / 'cloud.config.json', HERE / 'cloud.config.json'):
            if c.exists():
                r = json.loads(c.read_text()).get('repo', '').strip()
                if r and not r.startswith('OWNER'):
                    break
                r = ''
    if not r:
        g = subprocess.run(['git', 'remote', 'get-url', 'origin'], capture_output=True, text=True)
        m = re.search(r'github\.com[:/]([^/]+/[^/.\s]+)', g.stdout or '')
        r = m.group(1) if m else ''
    if '/' not in r:
        die('GitHub repo unknown. Set GH_REPO=owner/name or edit skills/cloud-render/cloud.config.json.')
    return r


def work_root():
    return Path(os.environ.get('CLOUD_WORK', 'cloud-work')).resolve()


def jobdir(jid):
    if not ID_RE.match(jid):
        die(f"bad job id '{jid}': lowercase letters, digits and dashes, 3-61 chars (e.g. cats-landing-1205)")
    return work_root() / jid


# ---------------------------------------------------------------- http
def _req(method, url, body=None, headers=None, auth=True):
    h = {'User-Agent': 'cloudctl/1', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}
    if auth:
        h['Authorization'] = f'Bearer {token()}'
    h.update(headers or {})
    data = json.dumps(body).encode() if body is not None else None
    if data:
        h['Content-Type'] = 'application/json'
    return urllib.request.Request(url, data=data, method=method, headers=h)


def api(method, path, body=None, ok=(200, 201, 202, 204), allow=()):
    url = path if path.startswith('http') else f'{API}{path}'
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(_req(method, url, body), timeout=60) as r:
                raw = r.read()
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as e:
            raw = e.read().decode('utf-8', 'replace')
            if e.code in allow:
                return None
            if e.code >= 500 and attempt < 3:
                time.sleep(2 * (attempt + 1)); continue
            hint = {401: 'token invalid or expired', 403: 'token lacks permission (needs Actions: RW and Contents: RW) or rate limited',
                    404: 'not found (wrong repo name, or token cannot see the repo)'}.get(e.code, '')
            die(f'{method} {path} -> HTTP {e.code} {hint}\n{raw[:400]}')
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            last = e
            time.sleep(2 * (attempt + 1))
    die(f'network error calling GitHub ({last}). If this is a chat sandbox, allow api.github.com and release-assets.githubusercontent.com.')


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def download_asset(asset_id, dest):
    """GitHub answers with a redirect to a signed URL; that URL must NOT receive our Authorization header."""
    url = f'{API}/repos/{repo()}/releases/assets/{asset_id}'
    req = _req('GET', url, headers={'Accept': 'application/octet-stream'})
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        resp = opener.open(req, timeout=120)
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303, 307, 308):
            resp = urllib.request.urlopen(urllib.request.Request(e.headers['Location'], headers={'User-Agent': 'cloudctl/1'}), timeout=300)
        else:
            die(f'download failed: HTTP {e.code}')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with resp, open(dest, 'wb') as f:
        shutil.copyfileobj(resp, f)


# ---------------------------------------------------------------- repo content helpers
def default_branch():
    return api('GET', f'/repos/{repo()}')['default_branch']


def fetch_template(engine):
    root, rx = TEMPLATES[engine]
    br = default_branch()
    tree = api('GET', f'/repos/{repo()}/git/trees/{br}?recursive=1')['tree']
    out = {}
    for t in tree:
        if t['type'] == 'blob' and t['path'].startswith(root) and re.match(rx, t['path'][len(root):]):
            blob = api('GET', f'/repos/{repo()}/git/blobs/{t["sha"]}')
            out[t['path'][len(root):]] = base64.b64decode(blob['content'])
    if not out:
        die(f'template {root} not found in {repo()}@{br}. Is the full plugin pushed to that repo?')
    return out


def collect_files(jd):
    files = {}
    for p in sorted(jd.rglob('*')):
        rel = p.relative_to(jd)
        if p.is_dir() or rel.parts[0] in ('out', 'build', '__pycache__') or p.name in ('state.json',) or p.suffix in ('.zip',):
            continue
        if rel.parts[0] not in ('job.json', 'spec.json', 'project') and not (len(rel.parts) == 1 and p.suffix == '.json'):
            continue
        files[f'jobs/{jd.name}/{rel.as_posix()}'] = p.read_bytes()
    return files


def push_branch(jid, files):
    """Stateless: one fresh commit on top of the default branch containing only jobs/<id>/..., force-updating job/<id>."""
    r, br = repo(), default_branch()
    head = api('GET', f'/repos/{r}/git/ref/heads/{br}')['object']['sha']
    base_tree = api('GET', f'/repos/{r}/git/commits/{head}')['tree']['sha']
    entries = []
    for path, data in files.items():
        try:
            entries.append({'path': path, 'mode': '100644', 'type': 'blob', 'content': data.decode('utf-8')})
        except UnicodeDecodeError:
            b = api('POST', f'/repos/{r}/git/blobs', {'content': base64.b64encode(data).decode(), 'encoding': 'base64'})
            entries.append({'path': path, 'mode': '100644', 'type': 'blob', 'sha': b['sha']})
    tree = api('POST', f'/repos/{r}/git/trees', {'base_tree': base_tree, 'tree': entries})['sha']
    commit = api('POST', f'/repos/{r}/git/commits', {'message': f'cloud-render job {jid}', 'tree': tree, 'parents': [head]})['sha']
    ref = f'heads/job/{jid}'
    if api('PATCH', f'/repos/{r}/git/refs/{ref}', {'sha': commit, 'force': True}, allow=(404, 422)) is None:
        api('POST', f'/repos/{r}/git/refs', {'ref': f'refs/{ref}', 'sha': commit})
    return commit


# ---------------------------------------------------------------- state
def load_state(jid):
    p = jobdir(jid) / 'state.json'
    return json.loads(p.read_text()) if p.exists() else {}


def save_state(jid, st):
    (jobdir(jid) / 'state.json').write_text(json.dumps(st, indent=1))


# ---------------------------------------------------------------- commands
def cmd_new(a):
    jd = jobdir(a.id)
    eng = a.engine
    if eng not in ENGINES:
        die(f'unknown engine {eng}. One of: {", ".join(ENGINES)}')
    if jd.exists():
        die(f'{jd} already exists. Pick another id (add the date) or delete it.')
    (jd / 'project').mkdir(parents=True)
    job = {'id': a.id, 'engine': eng, 'title': a.title or a.id, 'fps': a.fps,
           'voice': {'mode': a.voice, 'voice': 'am_michael', 'speed': 1.12},
           'qc': {'min_duration': 20, 'max_duration': 40}}
    if eng in ('zach-d-films', 'zach-3d-films'):
        job['frames_per_shard'] = 45
        job['max_shards'] = 20
    if eng == 'stick-figure':
        job['shards'] = 8
    (jd / 'job.json').write_text(json.dumps(job, indent=2))
    key = 'zach-d-films' if eng == 'zach-3d-films' else eng
    if key in TEMPLATES and not a.no_template:
        for rel, data in fetch_template(key).items():
            dst = jd / 'project' / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(data)
        print(f'template files copied into {jd}/project (edit them; anything here replaces the engine file in the cloud)')
    else:
        print('no template for this engine: write jobs spec.json as the skill\'s SKILL.md describes')
    print(f'job folder: {jd}\nnext: write project/script.json (list of sentences), then: cloudctl.py submit {a.id} --stage audio')


def cmd_lint(a):
    jd = jobdir(a.id)
    job = json.loads((jd / 'job.json').read_text())
    problems = []
    eng = job['engine']
    node = shutil.which('node')
    if eng in ('zach-d-films', 'zach-3d-films') and node:
        for f in (jd / 'project' / 'src').glob('*.js'):
            with tempfile.TemporaryDirectory() as td:
                m = Path(td) / (f.stem + '.mjs'); m.write_bytes(f.read_bytes())
                r = subprocess.run([node, '--check', str(m)], capture_output=True, text=True)
                if r.returncode:
                    problems.append(f'{f.name}: {r.stderr.strip().splitlines()[-1] if r.stderr.strip() else "syntax error"}\n{r.stderr[:500]}')
        s = jd / 'project' / 'src' / 'shots.js'
        if s.exists():
            t = s.read_text()
            for need in ('export const CAPTIONS', 'export const DURATION', 'export const SHOTS', 'export const FADES'):
                if need not in t:
                    problems.append(f'shots.js lacks "{need}"')
    elif eng == 'stick-figure' and node:
        for f in (jd / 'project' / 'web').glob('*.js'):
            r = subprocess.run([node, '--check', str(f)], capture_output=True, text=True)
            if r.returncode:
                problems.append(f'web/{f.name}: {r.stderr[:500]}')
        au = jd / 'project' / 'audio.py'
        if au.exists():
            r = subprocess.run([sys.executable, '-m', 'py_compile', str(au)], capture_output=True, text=True)
            if r.returncode:
                problems.append(f'audio.py: {r.stderr[:400]}')
    elif eng in HF:
        try:
            json.loads((jd / 'spec.json').read_text())
        except Exception as e:  # noqa: BLE001
            problems.append(f'spec.json: {e}')
    sj = jd / 'project' / 'script.json'
    if sj.exists():
        try:
            assert isinstance(json.loads(sj.read_text()), list)
        except Exception:  # noqa: BLE001
            problems.append('script.json must be a JSON list of sentences')
    if problems:
        print('LINT FAILED:\n- ' + '\n- '.join(problems)); return 1
    print('lint ok'); return 0


def find_run(jid, stage, since):
    runs = api('GET', f'/repos/{repo()}/actions/workflows/{WORKFLOW}/runs?branch={urllib.parse.quote("job/" + jid)}&event=workflow_dispatch&per_page=10')
    for r in runs.get('workflow_runs', []):
        name = r.get('display_title') or r.get('name') or ''
        if name.endswith(f'· {stage}') and r['created_at'] >= since:
            return r
    return None


def iso(t):
    return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(t))


def cmd_submit(a):
    jd = jobdir(a.id)
    if not (jd / 'job.json').exists():
        die(f'{jd}/job.json missing: run `new` first')
    for kv in a.set or []:
        k, _, v = kv.partition('=')
        job = json.loads((jd / 'job.json').read_text())
        try:
            v = json.loads(v)
        except json.JSONDecodeError:
            pass
        node = job
        parts = k.split('.')
        for p in parts[:-1]:
            node = node.setdefault(p, {})
        node[parts[-1]] = v
        (jd / 'job.json').write_text(json.dumps(job, indent=2))
    if not a.no_lint and cmd_lint(argparse.Namespace(id=a.id)):
        die('fix the lint problems above (or pass --no-lint)')
    files = collect_files(jd)
    mb = sum(len(v) for v in files.values()) / 1e6
    print(f'pushing {len(files)} files ({mb:.1f} MB) to {repo()} branch job/{a.id}')
    sha = push_branch(a.id, files)
    t0 = time.time() - 5
    api('POST', f'/repos/{repo()}/actions/workflows/{WORKFLOW}/dispatches',
        {'ref': f'job/{a.id}', 'inputs': {'job_id': a.id, 'stage': a.stage}})
    run = None
    for _ in range(20):
        run = find_run(a.id, a.stage, iso(t0))
        if run:
            break
        time.sleep(3)
    if not run:
        die('workflow was dispatched but no run appeared. Check that .github/workflows/cloud-render.yml is on the default branch and Actions is enabled.')
    save_state(a.id, {'run_id': run['id'], 'stage': a.stage, 'url': run['html_url'], 'commit': sha, 'started': iso(t0)})
    print(f'started: {run["html_url"]}')
    if a.no_wait:
        return 3
    return wait_loop(a.id, a.max_wait)


def jobs_of(run_id):
    return api('GET', f'/repos/{repo()}/actions/runs/{run_id}/jobs?per_page=100').get('jobs', [])


def wait_loop(jid, max_wait):
    st = load_state(jid)
    if not st:
        die('no run recorded for this job; use `submit` first')
    t_end = time.time() + max_wait
    last = None
    while True:
        run = api('GET', f'/repos/{repo()}/actions/runs/{st["run_id"]}')
        jobs = jobs_of(st['run_id'])
        done = sum(1 for j in jobs if j['status'] == 'completed')
        running = [j['name'] for j in jobs if j['status'] == 'in_progress']
        line = f'[{st["stage"]}] {run["status"]}: {done}/{len(jobs)} jobs done' + (f'; running: {", ".join(running[:4])}' if running else '')
        if line != last:
            print(line, flush=True); last = line
        if run['status'] == 'completed':
            break
        if time.time() > t_end:
            print(f'STILL RUNNING. Call again: python3 {Path(sys.argv[0]).name} wait {jid}')
            return 3
        time.sleep(float(os.environ.get('CLOUDCTL_POLL', '12')))
    ok = run['conclusion'] == 'success'
    print(f'finished: {run["conclusion"]}  {st["url"]}')
    if not ok:
        explain(jid, st['run_id'], jobs)
        return 1
    time.sleep(2)
    fetch_stage(jid, st['stage'])
    print('DONE')
    return 0


def explain(jid, run_id, jobs=None):
    jobs = jobs or jobs_of(run_id)
    for j in jobs:
        if j['conclusion'] in ('failure', 'cancelled'):
            bad = [s['name'] for s in j.get('steps', []) if s.get('conclusion') == 'failure']
            print(f'- job "{j["name"]}" {j["conclusion"]}; failed step: {", ".join(bad) or "?"}')
            ann = api('GET', f'/repos/{repo()}/check-runs/{j["id"]}/annotations', allow=(404, 403)) or []
            for x in ann:
                if x.get('annotation_level') in ('failure', 'error') or 'error' in (x.get('title') or '').lower():
                    print(f'    {x["message"][:500]}')
    print('full log is in the release asset <stage>.log.txt (fetch it with `fetch`), or open the run URL.')


def release_assets(jid):
    rel = api('GET', f'/repos/{repo()}/releases/tags/job-{jid}', allow=(404,))
    return {x['name']: x['id'] for x in rel['assets']} if rel else {}


def unzip(path, dest):
    with zipfile.ZipFile(path) as z:
        z.extractall(dest)
        return z.namelist()


WANT = {'audio': ['audio-out.zip', 'audio.status.json', 'audio.log.txt'],
        'stills': ['stills.zip', 'stills.status.json', 'stills.log.txt'],
        'render': ['final.mp4', 'final.qc.json', 'final.sheet.jpg', 'final-frames.zip', 'render.status.json', 'render.log.txt'],
        'smoke': ['smoke.json', 'env.txt', 'smoke.status.json', 'smoke.log.txt']}


def fetch_stage(jid, stage):
    jd = jobdir(jid)
    assets = release_assets(jid)
    out = jd / 'out'
    got = []
    for name in WANT[stage]:
        if name not in assets:
            continue
        dest = out / ('logs' if name.endswith('.log.txt') else '') / name
        download_asset(assets[name], dest)
        got.append(name)
        if name == 'audio-out.zip':
            names = unzip(dest, jd / 'project')
            print(f'audio files placed in {jd}/project: {", ".join(names)}')
        elif name == 'stills.zip':
            shutil.rmtree(out / 'stills', ignore_errors=True)
            names = unzip(dest, out / 'stills')
            print(f'{len(names)} stills in {out}/stills (view each one before rendering)')
        elif name == 'final-frames.zip':
            shutil.rmtree(out / 'frames', ignore_errors=True)
            unzip(dest, out / 'frames')
    if not got:
        die(f'no outputs for stage {stage} in release job-{jid}')
    print('downloaded:', ', '.join(got), '->', out)
    if stage == 'audio':
        rp = jd / 'project' / 'audio_report.json'
        if rp.exists():
            print('audio report:', rp.read_text())
        cp = jd / 'project' / 'captions.txt'
        if cp.exists():
            print(f'caption snippet for src/shots.js: {cp}')
    if stage == 'smoke' and (out / 'smoke.json').exists():
        print('smoke:', (out / 'smoke.json').read_text())
    if stage == 'render':
        q = out / 'final.qc.json'
        if q.exists():
            r = json.loads(q.read_text())
            print(f'QC {r.get("status")}: duration {r.get("metrics", {}).get("duration_seconds", r.get("metrics", {}).get("duration", "?"))}')
            for k in ('errors', 'warnings'):
                for m in r.get(k, []):
                    print(f'  {k[:-1]}: {m}')
        print(f'video: {out / "final.mp4"}\ncontact sheet: {out / "final.sheet.jpg"}\nfull-size review frames: {out / "frames"}')


def cmd_wait(a):
    return wait_loop(a.id, a.max_wait)


def cmd_fetch(a):
    st = a.stage or load_state(a.id).get('stage')
    if not st:
        die('pass --stage')
    fetch_stage(a.id, st)
    return 0


def cmd_logs(a):
    st = load_state(a.id)
    if not st:
        die('no run recorded')
    explain(a.id, st['run_id'])
    assets = release_assets(a.id)
    nm = f'{st["stage"]}.log.txt'
    if nm in assets:
        dest = jobdir(a.id) / 'out' / 'logs' / nm
        download_asset(assets[nm], dest)
        print(f'--- last 60 lines of {nm} ---')
        print('\n'.join(dest.read_text(errors='replace').splitlines()[-60:]))
    return 0


def cmd_status(a):
    r = repo()
    refs = api('GET', f'/repos/{r}/git/matching-refs/heads/job/') or []
    rel = {x['tag_name']: x for x in api('GET', f'/repos/{r}/releases?per_page=50')}
    runs = api('GET', f'/repos/{r}/actions/workflows/{WORKFLOW}/runs?per_page=15').get('workflow_runs', [])
    print(f'repo {r}')
    for x in refs:
        jid = x['ref'].split('job/', 1)[1]
        assets = ', '.join(sorted(n['name'] for n in rel.get(f'job-{jid}', {}).get('assets', []))) or '-'
        print(f'- {jid}: assets [{assets}]')
    print('recent runs:')
    for x in runs[:10]:
        print(f'  {x["display_title"]}: {x["status"]}/{x["conclusion"]}  {x["html_url"]}')
    return 0


def cmd_clean(a):
    r = repo()
    rel = api('GET', f'/repos/{r}/releases/tags/job-{a.id}', allow=(404,))
    if rel:
        api('DELETE', f'/repos/{r}/releases/{rel["id"]}')
    api('DELETE', f'/repos/{r}/git/refs/tags/job-{a.id}', allow=(404, 422))
    api('DELETE', f'/repos/{r}/git/refs/heads/job/{a.id}', allow=(404, 422))
    print(f'cleaned job {a.id} (release, tag, branch)')
    return 0


def cmd_doctor(a):
    r = repo()
    info = api('GET', f'/repos/{r}')
    print(f'repo: {r} ({"private" if info["private"] else "PUBLIC: releases with your videos are public"}); default branch {info["default_branch"]}')
    perms = info.get('permissions', {})
    if perms and not perms.get('push'):
        print('WARNING: token cannot push to this repo (needs Contents: Read and write)')
    wf = api('GET', f'/repos/{r}/actions/workflows/{WORKFLOW}', allow=(404,))
    if not wf:
        die(f'{WORKFLOW} is not on {info["default_branch"]}. Push the whole plugin (including .github/) to the repo first.')
    print(f'workflow: {wf["name"]} state={wf["state"]}')
    if wf['state'] != 'active':
        die('workflow is disabled: enable Actions in the repo settings')
    tpl = api('GET', f'/repos/{r}/contents/skills/zach-d-films/engine/render.mjs', allow=(404,))
    print('engine files:', 'present' if tpl else 'MISSING (push the full plugin)')
    print('doctor ok')
    if a.smoke:
        jid = 'smoke-test'
        jd = jobdir(jid)
        jd.mkdir(parents=True, exist_ok=True)
        (jd / 'job.json').write_text(json.dumps({'id': jid, 'engine': 'zach-d-films'}))
        return cmd_submit(argparse.Namespace(id=jid, stage='smoke', set=None, no_lint=True, no_wait=False, max_wait=a.max_wait))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest='cmd', required=True)
    p = sp.add_parser('doctor'); p.add_argument('--smoke', action='store_true'); p.add_argument('--max-wait', type=int, default=200); p.set_defaults(f=cmd_doctor)
    p = sp.add_parser('new'); p.add_argument('id'); p.add_argument('--engine', required=True); p.add_argument('--title')
    p.add_argument('--fps', type=int, default=30); p.add_argument('--voice', default='kokoro', choices=['kokoro', 'supplied', 'elevenlabs']); p.add_argument('--no-template', action='store_true'); p.set_defaults(f=cmd_new)
    p = sp.add_parser('lint'); p.add_argument('id'); p.set_defaults(f=cmd_lint)
    p = sp.add_parser('submit'); p.add_argument('id'); p.add_argument('--stage', required=True, choices=['smoke', 'audio', 'stills', 'render'])
    p.add_argument('--set', action='append', help='edit job.json first, e.g. --set stills=[1.5,8] --set frames_per_shard=30')
    p.add_argument('--no-lint', action='store_true'); p.add_argument('--no-wait', action='store_true'); p.add_argument('--max-wait', type=int, default=200); p.set_defaults(f=cmd_submit)
    p = sp.add_parser('wait'); p.add_argument('id'); p.add_argument('--max-wait', type=int, default=240); p.set_defaults(f=cmd_wait)
    p = sp.add_parser('fetch'); p.add_argument('id'); p.add_argument('--stage'); p.set_defaults(f=cmd_fetch)
    p = sp.add_parser('logs'); p.add_argument('id'); p.set_defaults(f=cmd_logs)
    p = sp.add_parser('status'); p.set_defaults(f=cmd_status)
    p = sp.add_parser('clean'); p.add_argument('id'); p.set_defaults(f=cmd_clean)
    a = ap.parse_args()
    try:
        sys.exit(a.f(a) or 0)
    except Err as e:
        sys.exit(e.code)


if __name__ == '__main__':
    main()
