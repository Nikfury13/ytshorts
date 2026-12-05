---
name: cloud-render
description: Hybrid production mode. Claude does the thinking (research, script, shot code, inspection) while GitHub Actions does the heavy work (voice, word timing, 1080x1920 frame rendering in parallel, audio mastering, QC) and sends back the MP4. Use whenever /shorts or any animation skill must produce an MP4 and the local sandbox is slow, limited, or has no GPU; whenever the user mentions GitHub Actions, cloud render, or a render that hit limits; and by default for /shorts when `cloudctl.py doctor` passes.
---

# cloud-render: Claude thinks, GitHub renders

A 1080x1920 frame of the 3D engine costs ~17-20 s on a chat sandbox (1 CPU, no GPU): a 30 s short is ~4.5 h of rendering, which is why local renders hit limits. In this mode **Claude never renders locally.** It writes small text files, pushes them to the user's GitHub repo, and a workflow renders in parallel (up to 20 machines), stitches without re-encoding, masters audio, runs QC, and publishes to a Release. Everything is resumable: if this chat ends mid-render the run continues, and a new chat can `status` + `fetch`.

```
CLAUDE (this chat)                              GITHUB ACTIONS
research, script, shots.js, SFX cues   ──push──▶ audio:  voice + word timings
view stills / frames, fix, decide      ◀─fetch── stills: look before the long render
                                        ──push──▶ render: N parallel shards ▶ stitch ▶ master ▶ QC
final review, title/description        ◀─fetch── final.mp4 + qc.json + contact sheet + review frames
```

## 0. Preflight (once per chat)
```bash
CC="<this skill folder>/cloudctl.py"        # the folder that contains this SKILL.md
export GH_TOKEN=...                          # from the user's project instructions / environment. NEVER print it, never write it into a file
export GH_REPO=owner/name                    # likewise, or set in cloud.config.json
export CLOUD_WORK=/home/claude/cloud-work    # (Claude Code: any folder)
python3 $CC doctor
```
If `doctor` fails, fix what it says (it names the missing token/permission/file). If cloud is genuinely not configured, say so in one sentence and fall back to the render-handoff behaviour in `/shorts`. Do not attempt a full local render of the 3D or stick engines.

First time on a repo: `python3 $CC doctor --smoke` (about 5-10 min once; it also fills the model cache). It prints seconds-per-frame; if > 8, set `--set frames_per_shard=30` on render jobs.

## 1. Division of labour
| Claude does | GitHub does |
|---|---|
| research, hook, script, scene plan, continuity sheet | voice (Kokoro, free) or use the user's recording; Parakeet word timings |
| writes `project/script.json`, `src/shots.js` (zach) / `web/shots.js` + `audio.py` (stick) / `spec.json` (quick skills) | renders stills, then all frames at native 1080x1920, CRF 17, 30 fps |
| views stills and review frames, repairs the source | joins shards by stream copy (no quality loss), two-pass loudness to -14 LUFS / -1.5 dBTP, AAC 192k 48 kHz, `+faststart` |
| decides pass/fail, writes metadata | `quality_check.py` report, contact sheet, 12 review frames |

## 2. Commands (each call stays under ~4 min on purpose; chat sandboxes kill longer commands)
- `new <id> --engine zach-d-films|stick-figure|graph|map-route|minimalistic-graphics|dan-koe|breakdown|kurzgesagt|low-poly|minecraft [--voice kokoro|supplied|elevenlabs]` creates `$CLOUD_WORK/<id>/` (job.json + editable template copied from the repo). id: lowercase, digits, dashes, with a date suffix, e.g. `cats-landing-1205`.
- `lint <id>` local syntax check (free). `submit` runs it automatically.
- `submit <id> --stage audio|stills|render [--set key=value ...]` pushes, starts, and waits up to 200 s.
- **If it prints `STILL RUNNING`/exit code 3: just call `wait <id>` again** (each call waits up to 240 s). A render takes roughly 6-15 min of wall time. Do nothing else heavy while waiting; do not poll faster.
- `fetch <id> --stage S`, `logs <id>` (why did it fail), `status`, `clean <id>` (delete branch/release when the user has the MP4).
- `job.json` knobs (edit with `--set`): `stills` (list of seconds), `frames_per_shard` (default 45, lower = more parallel), `max_shards` (20), `shards` (stick, 8), `fps` (30), `qc.min_duration/max_duration`, `voice.voice/speed`.

Overlay rule: files under `$CLOUD_WORK/<id>/project/` replace the engine's file at the same path in the cloud. To change an engine file (e.g. add a prop to `src/props.js`), copy it from the repo's engine folder into `project/` at the same relative path and edit it there.

## 3. Recipe A: /zach-d-films, /zach-3d-films (default for narrated explainers)
1. Read `skills/zach-d-films/SKILL.md` for the style and shot rules (it applies unchanged). `new <id> --engine zach-d-films`.
2. Write `project/script.json` (list of sentences, ~2.5 words/s; 70-90 words for 30-35 s). If the user supplied a voice: `ffmpeg -i take -ac 1 -ar 44100 project/audio/vo.wav` and `--set voice.mode=supplied`.
3. `submit <id> --stage audio` → fills `project/audio/vo.wav`, `vo.words.json`, `captions.txt`.
4. Edit `project/src/shots.js`: paste `captions.txt` (CAPTIONS + DURATION) over the example's, set FADES, write one function per shot and the `SHOTS` list (rules in the zach SKILL; read `project/src/props.js`, `human.js`, `anim.js` for the API). `update(t)` must depend only on `t`.
5. `submit <id> --stage stills --set 'stills=[0.4,3,6.2,...]'` (one time per shot, plus the busiest moments) → **view every still** in `out/stills/`. Fix and repeat; at most ~3 loops. Check: faces/props out of the caption band (y 950-1030 of 1280 → y ~1450-1550 of 1920), nothing cropped, continuity of the same character across shots.
6. `submit <id> --stage render` (+ `wait`). Output in `out/`: `final.mp4`, `final.qc.json`, `final.sheet.jpg`, `frames/` (12 review frames + first + last).
7. Inspect (see section 5). If a defect needs a source fix, repair and re-render (a re-render costs a full run; batch all fixes first).

## 4. Recipe B: /stick-figure
Same loop, with these differences: files are `project/web/shots.js` and `project/audio.py` (SFX/music cues placed in voice seconds); the `audio` stage runs voice → silence trim → alignment and returns `audio/words_new.json`, `web/words.js`, `web/warp.js`. Write shots/cues from `words_new.json`. Render shards are groups of shots; the cloud runs `audio.py` and the final mux exactly as `make.sh` does. Read `skills/stick-figure/SKILL.md` for style rules.

## 5. Recipe C: quick skills (graph, map-route, minimalistic-graphics, dan-koe, breakdown, kurzgesagt, low-poly, minecraft)
`new <id> --engine <skill>`, write `$CLOUD_WORK/<id>/spec.json` exactly as that skill's SKILL.md specifies, optional `submit --stage stills --set 'stills=[1,2.5]'`, then `--stage render`. One job, no sharding. These skills render silent; say so, and do not claim narration or music. Pass `--set qc.min_duration=3` for short clips.

## 6. Inspection and hand-over (mandatory, the V4 gate still applies)
- Open `out/final.qc.json` (`status`, `errors`, `warnings`, detected black/freeze/silence intervals) and view `out/final.sheet.jpg` plus every image in `out/frames/` (first frame, one per major beat, last frame). Judge story completeness, caption spelling/readability, continuity, clipped payoff. Only say you inspected what you actually viewed.
- Fix and re-render when there is a real defect; otherwise stop polishing.
- Deliver: copy `out/final.mp4` to `/mnt/user-data/outputs/<title>.mp4` and present it (Claude Code: give the path). Report measured duration, resolution (1080x1920), fps, QC status, engine, title, description, 3-5 hashtags. Mention that the pipeline ran on GitHub Actions.
- Ask once whether to `clean <id>` (removes the release, so an unpublished video does not linger in the repo).

## 7. Failure handling
| Symptom | Action |
|---|---|
| `lint` problem | fix the file, resubmit (no cloud time wasted) |
| `no voiceover in the job` / `no word timings` | run the audio stage, it fetches into `project/`, then submit again |
| `frame count mismatch` / a shard failed twice | `logs <id>`; usually a bug in a shot function (`update(t)` must be pure in `t`); fix, rerender |
| `picture is shorter than the audio` | DURATION in shots.js is smaller than the voice; use captions.txt's value |
| 401/403/404 from GitHub | token expired or lacks Actions+Contents write; tell the user exactly that |
| run never appears | workflow file not on the default branch, or Actions disabled |
| browser/WebGL errors | `doctor --smoke` shows the fallback result; the workflow already retries with Playwright Chromium |
| cancelled / chat limit hit mid-render | nothing is lost: `status`, then `wait <id>` / `fetch <id> --stage render` in the next chat |

Cost awareness: stills are cheap, full renders are not (a 30 s 3D short is roughly 60-120 runner-minutes in total across shards; public repos are free, private repos draw on the monthly Actions minutes). Never launch two full renders of the same job at once.
