# Cloud rendering setup, A to Z (about 20 minutes, once)

**What you get:** you type `/shorts <topic>`. Claude researches and writes the story, then sends small text files to *your* GitHub repo. GitHub Actions renders the video (voice, up to 20 machines in parallel, native 1080x1920, same engine and quality settings as before), masters the audio, runs the QC and returns the MP4. Claude looks at the stills and final frames, fixes what is wrong, and hands you `final.mp4`. If your Claude limit runs out mid-job, the render keeps going on GitHub and the next chat picks it up.

## What you need
- A GitHub account (free works). A **public** repo gives free unlimited Actions minutes but makes finished videos downloadable by anyone with the link; a **private** repo keeps them private and uses your monthly free minutes (a 30 s 3D short is very roughly 60 to 120 runner-minutes, so about 15 to 30 shorts a month on the free private allowance. This is an estimate, not measured on GitHub's machines; step 7 measures it).
- Claude with code execution and network access (Claude Code, or claude.ai with "code execution and file creation" on).

## Step 1. Put the plugin in your own GitHub repo
```bash
unzip claude-animation-skills-v5-cloud.zip -d animation-render && cd animation-render
# open skills/cloud-render/cloud.config.json and set  "repo": "YOURUSERNAME/animation-render"
git init -b main && git add -A && git commit -m "animation skills v5 cloud"
gh repo create animation-render --private --source . --push
```
No `gh`? Create an empty private repo `animation-render` on github.com, then `git remote add origin https://github.com/YOURUSERNAME/animation-render.git && git push -u origin main`.

## Step 2. Switch Actions on with write access
Repo → **Settings → Actions → General**:
- Actions permissions: *Allow all actions and reusable workflows*.
- Workflow permissions: **Read and write permissions** → Save.

## Step 3. Warm the cache (one click)
Repo → **Actions → warm-cache → Run workflow**. It downloads the 3D tooling and the ~1 GB voice models once (10 to 20 min). It repeats weekly by itself so the cache never expires.

## Step 4. Create the access token
GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
- Repository access: **Only select repositories** → `animation-render`
- Permissions: **Actions: Read and write**, **Contents: Read and write** (Metadata read-only is added automatically)
- Expiration: 90 days (put a reminder in your calendar; when it expires Claude will say "token expired").

Copy the token (it starts with `github_pat_`). It can only touch this one repo.

## Step 5. Give Claude the token and the repo
**Claude Code:** `export GH_TOKEN=github_pat_...` and `export GH_REPO=YOURUSERNAME/animation-render` in your shell profile, or just run `gh auth login`.

**claude.ai:** create a Project for your shorts and paste this into its **Project instructions** (the token stays inside that private project; do not share the project):
```
Shorts pipeline settings:
GH_REPO=YOURUSERNAME/animation-render
GH_TOKEN=github_pat_PASTE_YOURS_HERE
For every /shorts request use the cloud-render skill (GitHub Actions rendering). Never print the token.
```
Then in **Settings → Capabilities** make sure code execution is on and, if network access is restricted, allow these domains: `api.github.com`, `github.com`, `release-assets.githubusercontent.com`.

## Step 6. Install the V5 plugin into Claude
Install this new zip the same way you installed the old one (Claude Code: `./install.sh`, or `/plugin marketplace add YOURUSERNAME/animation-render` then `/plugin install animation-skills@claude-animation-skills`; claude.ai: replace the old plugin/skills with this zip). The new skill is called `cloud-render`; `/shorts` uses it automatically.

## Step 7. Run it
Just type, in that project/chat:
```
/shorts Why do cats always land on their feet?
```
On the very first run Claude does a one-time self-test (`doctor --smoke`: checks GitHub access, the browser, the voice stack and measures how fast a frame renders), then runs the whole pipeline. Expect 20 to 40 minutes from topic to MP4 for a 30 s 3D short, most of it waiting on GitHub; Claude checks in every ~4 minutes, so you can leave. Quick one-spec styles (graph, map-route, and so on) finish in a few minutes.

## What Claude and GitHub each do
| Stage | Where | What happens |
|---|---|---|
| research, script, shot code, sound cues | Claude | text only, light |
| `audio` | GitHub | voice (free Kokoro, or your recording), word timings, captions |
| `stills` | GitHub | a handful of frames so Claude can check composition before the long render |
| `render` | GitHub | frames rendered by up to 20 machines at once, joined by stream copy (no re-encode), loudness mastered, QC |
| inspection, metadata | Claude | looks at the contact sheet and 14 review frames, repairs and re-renders if needed |

## Tuning (optional, in repo Settings → Secrets and variables → Actions → Variables)
- `MAX_PARALLEL` (default 20; free accounts run 20 jobs at once).
- `RENDER_RUNNER`: a larger GitHub runner label (paid plans, e.g. a 16-core `ubuntu-latest-16-cores`) if you want even faster renders. Quality is identical either way.
- Secret `ELEVENLABS_API_KEY`: only if you want ElevenLabs voices instead of the free Kokoro.

## Troubleshooting
| You see | Cause and fix |
|---|---|
| `token invalid or expired` / HTTP 401 | regenerate the token (step 4) and update step 5 |
| HTTP 403 | token lacks Actions or Contents write, or Step 2 workflow permissions are read-only |
| HTTP 404 on the repo | `GH_REPO` typo, or the token was not granted that repo |
| `cloud-render.yml is not on the default branch` | the `.github` folder was not pushed (step 1) |
| run never appears | Actions disabled for the repo (step 2) |
| smoke test fails on the browser | Claude reads the error itself with `cloudctl.py logs`; the workflow already auto-retries with another Chromium |
| render is slow | `frames_per_shard` lower (more parallel), or a bigger runner |
| unpublished videos linger in GitHub | ask Claude to `clean` the job (it deletes the release and branch) |

## Honest limits
- I tested everything that can be tested outside GitHub: the planner, the exact-frame sharding, stitching, audio mastering, QC, the failure guards, and the Claude-side client against a simulated GitHub API. I could **not** run it on GitHub's real runners from here, so the first smoke test (step 7) is the real proof; if GitHub's image differs from what I expect, the failure message is written to the run annotations and Claude reads it. The voice models and the HyperFrames-based quick styles also could not be exercised here (they need downloads this environment blocks).
- Software rendering (no GPU) is slower per frame but produces the same image; parallelism makes up for it.
- No tool can promise a video will perform well; this makes production reliable, not viral.
