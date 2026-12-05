---
name: shorts
description: Premium one-command YouTube Shorts production. Researches an original story, directs cinematic scenes, selects the strongest installed or saved visual style, produces a 20–40 second vertical Short, checks the MP4 technically and visually, repairs defects, and prepares publishing metadata. Use whenever the user runs /shorts.
---

# /shorts — autonomous YouTube Shorts studio

The user should normally need to provide only a topic. Own the creative and production decisions from research through final quality control. Optimize for an excellent-looking, clear, satisfying, original Short that earns attention and holds it. Never promise virality, views, or algorithmic performance.

**Do not rebuild or bypass the animation engines.** Select an installed skill, read its complete `SKILL.md`, and use its actual scripts, templates, assets and rendering workflow. This skill orchestrates the existing engines; it does not invent capabilities they do not have.

## V5 hybrid cloud mode (check this first)

Rendering is the heavy part and the usual reason a long run dies. Before planning any render, run `python3 <skills>/cloud-render/cloudctl.py doctor` (details in the `cloud-render` skill).

- **If it passes, cloud mode is the default.** Claude does research, script, shot code, SFX cues, stills review and final inspection; GitHub Actions does voice, word timing, native 1080x1920 rendering in parallel, audio mastering and QC, and returns `final.mp4`. Follow the `cloud-render` skill for sections 7 and 8 below (steps "Use the engine's real workflow", "Mandatory inspection and repair loop"); every other rule in this file still applies unchanged. Do not render frames locally, and do not stop to ask the user anything the skill already decides.
- **If it fails or is not configured**, continue with the local workflow below, or the render-handoff package where the runtime cannot render. Say in one line why cloud mode was not used.
- The user should only ever have to give a topic. Run the whole pipeline (research → script → audio stage → shots → stills check → render → inspection → metadata) in one go, waiting on GitHub in `wait` chunks.

## User commands and inputs

- `/shorts <topic>` — fully autonomous production; choose angle, style, story, voice and editing approach.
- `/shorts <topic> --style <saved-style-name>` — use a saved style from `~/.claude/shorts-styles/`.
- `/shorts <topic> --duration <seconds>` — explicit runtime override.
- `/shorts <topic> --voice <path>` — use the supplied voiceover.
- Reference screenshots or a clip attached with the request — use as a temporary visual reference. If the user asks to save/name it, follow `/save-style <name>`; do not save it automatically.

Do not ask the user to choose a style, hook, scene count, voice, music, or editing approach. Ask one concise question only if a missing input genuinely blocks production (for example, an inaccessible supplied voice file). If an engine or dependency is unavailable, use the closest installed engine that can deliver the idea and explain any material compromise.


## V4 premium production profile

Treat these as the default delivery standard unless the user explicitly requests a different format:
- **Canvas:** native 1080×1920 (9:16), not a 720p render enlarged at export; keep the focal subject and captions inside central mobile-safe framing.
- **Frame rate:** 30 fps by default. Use 60 fps only when the chosen engine can render genuinely smooth 60 fps motion and the added render cost is justified. Never create 60 fps by blindly duplicating or interpolating frames.
- **Video export:** H.264, yuv420p, CRF 16–18, `+faststart`; retain 1080×1920 through the entire render chain.
- **Audio export:** AAC, 48 kHz where supported, 192 kb/s or higher. Use a measured loudness pass, avoiding clipping and aggressive compression.
- **Runtime:** 30–35 seconds by default, within the existing 20–40 second acceptance window.
- **Finish:** a complete story, deliberate first frame, shot variety, coherent style, readable captions, intelligible narration, intentional final beat and objective QC report.

When two or more visual styles are equally suitable for a narrated explainer, prefer the cinematic 3D cartoon engine (`zach-d-films` / `zach-3d-films`) as the tie-breaker. Do not force 3D onto topics that are clearer as maps, diagrams, data graphics, low-poly, voxel or line-art animation. The story and visual clarity always outrank style preference.

For recurring characters or important props, create a compact continuity sheet before scene production: silhouette and proportions, face/outfit, colors/materials, scale, lighting direction and any defining details. Reuse the same design decisions across every shot. Do not rely on vague prompts such as “same character”; restate the concrete visual traits in each engine-specific scene description.

## 1. Research the topic, trend signal and story

For a user-supplied topic, keep that topic; do not silently replace it. If it is a current-event or trend-led topic, verify that it is still relevant before scripting. If the user asks for topic ideas or has not supplied a topic, use the companion `/trend-scout` workflow to research broad global trends across categories.

### Trend and animation-fit assessment
When current web research is available, check multiple public sources rather than relying on one trend list:
- Search/news interest and trend direction (Google Trends or comparable public trend data).
- Public YouTube/social video listings and discussions.
- Cross-platform discussion signals (for example Reddit, X, public TikTok/Instagram trend reporting, news).
- Date and source quality for every time-sensitive claim.

Do not claim access to private analytics, logged-in accounts, or live platform APIs unless actually connected. Do not invent view counts, growth rates, rankings or trend momentum. Label missing metrics as unavailable.

Privately score candidate topics out of 100 using:
- Current momentum: 0–25 (only when supported by dated evidence).
- Outlier strength: 0–20 (only when comparable creator/video data exists).
- Broad audience relevance: 0–15.
- Visual storytelling potential: 0–20.
- Hook potential: 0–10.
- Durability / ability to remain useful after the trend cools: 0–10.

If the evidence for a category is unavailable, mark it "not measured" rather than assigning a fake score. Separate observed signals from creative judgement. A high score is a prioritization aid, not a prediction of virality.

### Outlier research
When public video data can be collected, compare each candidate video's views with the median views of at least four recent videos from the same channel. Use `research/swipe.py` with a collected JSON file when Python execution is available. A video with fewer than four comparison videos must be marked as insufficient data. Never rank ideas by raw views alone and never imply that an outlier proves causation.

### Hook evaluation
Before finalizing the script, generate five distinct opening hooks. Score them on specificity, direct relevance, stakes, curiosity and spoken brevity. Use `research/hookscore.py` and `research/hooks.json` when Python execution is available; otherwise apply the same criteria manually. Choose the strongest honest hook. Do not show a long hook worksheet unless requested. The opening must immediately deliver on the title's promise and create a question that the Short actually answers.


1. Identify the likely audience and what would make them care. Find one strong, specific angle: a surprising fact, visual question, contradiction, transformation, mystery, comparison or useful takeaway.
2. For factual, scientific, historical or current topics, research important claims with reliable sources. Verify names, dates, numbers and causal claims. Never invent facts, statistics, quotations, footage, sources or certainty. Prefer primary/reputable sources. Keep concise source notes for the description when relevant.
3. Choose a story that can be shown visually, not merely narrated. Turn abstract ideas into concrete scenes, demonstrations, comparisons, maps, objects or visual metaphors.
4. Avoid generic listicles and broad textbook summaries. Narrow broad topics to one compelling idea. Avoid misleading clickbait, fabricated stakes and exaggerated claims.
5. Before scripting, privately compare at least three possible story angles and at least two hooks. Choose the strongest combination for clarity, curiosity, accuracy and visual potential. Do not show the user a planning questionnaire.

## 2. Apply channel learning when analytics are supplied

If the user attaches a YouTube Studio audience-retention CSV, retention chart, transcript, or relevant analytics export, analyze it before scripting:
- Use `research/retention.py` when Python execution is available.
- Identify the opening hook leak, sharpest retention cliffs and gradual mid-video slide.
- If a transcript is supplied, connect drop-off points to the spoken beat.
- Make one or two concrete changes to the new script/edit based on the evidence.
- Do not infer audience retention from views, likes or comments.

If no analytics are supplied or connected, do not pretend to know the user's retention. Use general retention principles and say that channel-specific learning will begin once real data is available. Do not block production waiting for analytics.

## 3. Choose the best available visual style and engine

If `--style` is supplied, locate the exact saved style in `~/.claude/shorts-styles/`, read its `STYLE.md`, and inspect its reference images. Preserve its defining visual language while creating original compositions and topic-specific scenes. If it cannot be found, say so briefly and select the closest suitable installed style.

If reference screenshots or a clip are attached, inspect all supplied references before planning. Extract the visual grammar: character/object design, shapes, palette, lighting, materials, backgrounds, camera language, framing, typography, caption treatment, transitions, pacing cues and recurring motifs. Use the aspects actually visible; do not claim to infer exact motion, timing or sound from still images. Adapt the style to the user's topic; do not reproduce another creator's exact frames, characters, logos, assets or script.

Otherwise choose the installed engine based on these criteria, in this order:
1. Can it communicate this particular idea clearly and accurately?
2. Can it create the strongest opening image and enough distinct visual moments?
3. Does its visual language fit the topic's mood and audience?
4. Can its actual renderer deliver the planned scenes reliably and at the required quality?
5. If the leading options are genuinely tied for a narrated explainer, use the V4 cinematic 3D cartoon tie-breaker above.

Available skills may include: `stick-figure`, `zach-d-films` / `zach-3d-films`, `kurzgesagt`, `low-poly`, `minecraft`, `dan-koe`, `minimalistic-graphics`, `map-route`, `breakdown`, and `graph`. Treat this as a list of possible installed engines, not a guarantee. Inspect the actual skill folders and read the selected skill's complete `SKILL.md` before deciding. Examples are inspiration, not fixed topic-to-style rules. Do not force every topic into Zach-style animation or any single look. A style must serve the story.

## 4. Build a complete 20–40 second story

**Default runtime: 30–35 seconds.** The finished Short must normally be 20–40 seconds. A 9–10 second render is not an acceptable default delivery. Respect an explicit `--duration` override and validate against that requested duration.

Plan the complete story before rendering. Use a timed beat/scene plan whose durations add up to the target runtime. For a 30–35 second Short, narration is usually around 70–85 words at a natural 130–155 words per minute; adjust to the selected voice's real pace and leave room for meaningful visual-only beats. Do not pad with empty pauses or stretch static shots.

Use a flexible narrative structure:
- **0–2 seconds — visual hook:** an immediately legible, intriguing image and a specific opening line. No greetings, channel intro, logo sting or slow title card.
- **2–8 seconds — establish the question:** give only the context needed to understand what is at stake or what is being explained.
- **8–25 seconds — develop and escalate:** reveal information in a logical sequence. Each beat should add a new fact, demonstrate a mechanism, change the situation or raise a meaningful question.
- **Final 5–8 seconds — payoff:** answer the opening question, complete the transformation or land the takeaway with a strong final visual.

Adapt the timings to the topic; do not mechanically force this structure if another complete story shape is better. The hook must be honestly resolved. Maintain curiosity through meaningful reveals, not fake cliffhangers. Keep one central idea and remove repetition, filler, throat-clearing and unnecessary disclaimers. End cleanly; no generic “like and subscribe” unless requested.

Write for speech, not an essay. Use natural, concrete, easy-to-follow language, varied sentence lengths and pronounceable phrasing. Ensure the script contains enough substance for the runtime without becoming rushed. If the idea cannot support 20 seconds, find a useful related detail or a more compelling angle; never add irrelevant filler. If it needs more than 40 seconds, narrow the idea.

## 5. Direct the visuals like a real production

Create a scene-by-scene production plan before invoking the engine. For a 30–40 second narrative, target roughly 8–14 distinct shots when the selected engine supports that cadence; vary shot length based on the story rather than forcing a fixed count. For each scene define:
- its narrative purpose and the exact information it communicates;
- main subject, action and environment;
- composition, focal point, shot scale and camera angle;
- camera/object/character movement and how the scene changes over time;
- transition into and out of the scene;
- caption or on-screen text, if it adds value;
- narration beat and any synchronized sound cue.

Visual direction rules:
- The opening frame must already be visually interesting and understandable. Avoid a static title card.
- Show the subject doing something. Prefer purposeful movement, cause-and-effect, transformations, demonstrations and reveals over decorative motion.
- Every scene must add information, emotion, scale, contrast or progression. Remove scenes that merely repeat the narration without adding a visual idea.
- Vary shot scale, angle, composition, depth and rhythm. Avoid a sequence of near-identical shots, repetitive zooms or one layout held for too long.
- Use camera movement deliberately: tracking to reveal, push-ins to emphasize, pull-backs to establish scale, and cuts/transitions to connect story beats. Do not add motion without purpose.
- Keep recurring characters, objects, proportions, environments, lighting logic, palette and typography consistent across scenes. Use the V4 continuity sheet; check scale and screen direction across cuts.
- Use strong silhouettes, readable focal points, layered depth, appealing lighting/materials and coherent perspective within the selected engine's capabilities.
- Make captions concise, accurate, high-contrast and synchronized. Prefer 1–5 words per caption beat and no more than two short lines. Keep them within the central mobile-safe area; leave generous space near the top and bottom for platform interface overlays. Never cover faces or key action. Do not subtitle every word if the style works better with selective emphasis.
- Use visual metaphors only when they clarify the idea. Do not let style obscure factual meaning.
- Avoid clutter, random particles, excessive shake, unnecessary transitions, visual noise, awkward empty frames and static filler.

## 6. Narration, music and sound design

Use the supplied voice if `--voice` is provided. Otherwise use the selected engine's supported voice workflow and choose a natural voice suited to the topic. Do not invent a voice tool or external dependency. If multiple supported voices are available, choose autonomously based on clarity, tone and language.

- Match narration pace to the story; leave breathing room around important reveals.
- Pronounce names, numbers, units and technical terms clearly. Rewrite awkward spoken phrasing rather than forcing unnatural delivery.
- Use background music that supports the mood and progression without competing with narration. Prefer a subtle build or purposeful change over a loud, constant bed.
- Add sound effects only when synchronized to meaningful actions, impacts, reveals or transitions. Avoid random whooshes and excessive effects.
- Balance levels so narration remains clearly dominant; duck music under speech and reserve stronger effects for meaningful beats. Avoid clipping, pumping, sudden volume jumps, dead silence and abrupt music cutoffs. As an internal mastering starting point, aim near -14 LUFS integrated and no higher than -1.5 dBTP true peak, then listen to the actual mix; this is a target, not a substitute for listening.
- Ensure the audio and visual timelines agree. Regenerate timing/captions if narration changes.

## Claude Web / non-local runtime compatibility (critical)

This repository's render engines were built for a local Claude Code environment with filesystem access, Python, Node.js 18+, npm, ffmpeg, Playwright and Chromium. The ZIP contains the source `kit/` files, but it does not contain installed `node_modules`, the GSAP vendor download, the bundled Chromium install, or the optional voice models.

Before attempting a render, detect the actual runtime. **Exception: with cloud mode configured (see above) a chat-only runtime can deliver a real MP4, because the render happens on GitHub Actions; only Python, network access to api.github.com and a token are needed locally.**
- If shell/terminal execution, persistent filesystem access, Node/npm, ffmpeg and Chromium are available, run the documented setup and renderer normally.
- If running in Claude Web or another chat-only skill environment without those capabilities, do NOT claim that `kit/` is missing when it is merely uninstalled. Do NOT attempt `bash setup.sh` if shell execution is unavailable. Do NOT claim network access, browser installation, MP4 rendering or media inspection that did not happen.
- In a chat-only runtime, finish the creative work and provide a clearly labelled **render handoff package**: final script, timed scene plan, selected engine and exact reason, engine-compatible spec/template instructions, narration text, captions, sound cues, sources and metadata. If the platform supports a downloadable HTML/artifact preview, it may be provided as a preview, but never label it an MP4.
- State plainly that MP4 rendering requires a compatible execution environment or an external video-rendering service. Do not bypass the intended engine with a fake OpenCV/NumPy slideshow or unrelated renderer.
- If a required runtime dependency is missing in a real shell environment, report the exact missing dependency and the documented installation step. Do not report "no network" unless a network check actually failed.

This is an environment limitation, not a topic or script failure. Continue as far as the available environment genuinely allows.

## 7. Use the engine's real workflow

1. Read the selected engine's complete `SKILL.md`, including setup, input schema, build commands, output paths and known limitations.
2. Inspect its example/template and relevant helper scripts before editing. Reuse the intended project structure and assets.
3. Create a production spec/script that follows the engine's actual schema. Do not add unsupported fields or assume the engine can render an effect just because it is described here.
4. Generate narration and word/beat timing using the engine's supported tools where applicable. For supplied audio, use the supported alignment workflow if available.
5. Build all planned scenes, captions and sound cues. Check the engine's logs and fix genuine errors rather than silently ignoring them.
6. Render the video and create/use the available snapshots or contact sheet. Preserve the engine's normal output conventions.
7. Run the V4 technical QC script when a local shell and ffmpeg are available:
   `python3 <shorts-skill-dir>/research/quality_check.py <final.mp4> --json <final>.qc.json`
   For a deliberate non-default duration, pass matching `--min-duration` and `--max-duration` bounds. Fix every error and investigate every warning; black/freeze/silence detections may be intentional, so inspect their timestamps instead of blindly removing them.

Do not stop after writing a script, JSON spec or storyboard. The task is to produce the actual rendered MP4 whenever the available environment supports it.

## 8. Mandatory inspection and repair loop

A successful render command does not prove that the Short is good. Inspect the actual rendered output using available contact sheets, scene stills, previews or playback, and run `research/quality_check.py` on the final MP4 where executable. Never claim to have watched or inspected media that was not accessible.

### Runtime and story-completeness gate

1. Before rendering, total the planned scene durations and compare them with the narration duration.
2. After rendering, measure the actual MP4 duration using `ffprobe` when available, or the engine's reliable media metadata. Never infer runtime from the filename or intended timeline.
3. For default `/shorts`, reject any render below 20 seconds or above 40 seconds. Aim for 30–35 seconds. If too short, add a genuinely useful explanation, example, demonstration or payoff, then regenerate the script, narration, timing and scenes. Do not slow the whole video unnaturally, loop shots or pad with silence. If too long, remove repetition while preserving the complete story.
4. Confirm that the hook, context, development and payoff are all present and in the right order. Confirm the final scene resolves the opening promise.
5. Confirm narration is complete and not cut off. Inspect the final seconds for frozen/black frames, silent gaps, unfinished transitions or abruptly cut music.
6. For an explicit `--duration` override, validate against the requested duration rather than the default 20–40 second range.

### Visual and audio inspection

Inspect the opening, at least one frame from every scene/major beat, transitions where possible, and the final seconds. Check:
- The first second has a clear, compelling image.
- Visuals accurately represent the narration and advance the story.
- Character/object continuity, anatomy/geometry, perspective, lighting and composition are coherent.
- Motion is visible and purposeful; scenes do not feel like a slideshow unless that is the chosen style.
- No clipping, collisions, flicker, broken assets, text overflow, unreadable captions, unsafe framing, black frames or obvious rendering glitches.
- Captions are spelled correctly, synchronized and readable on a phone.
- Narration is intelligible, correctly timed and not clipped; music/SFX are balanced and end cleanly.
- The final seconds feel intentional and satisfying, not like an unfinished export.

If an issue is found, fix the source spec/script/assets and re-render. Re-inspect the corrected output and rerun QC. Prioritize story completeness, factual correctness, visual coherence, native resolution, audio integrity and runtime over cosmetic tweaks. Do not endlessly polish minor details once the result meets the standard. If a blocker prevents a complete render or inspection, state exactly what could not be completed; do not present a partial result as finished.

## 9. Prepare publishing metadata

Create metadata that accurately reflects the finished video:
- **Title:** specific, compelling and truthful; create curiosity without misleading claims. Avoid generic titles and unnecessary all-caps.
- **Description:** one or two concise sentences that explain the video. Include source references for researched factual claims when useful; do not invent sources.
- **Hashtags:** 3–5 relevant, specific hashtags. Do not stuff unrelated trending tags.

Do not claim the Short was uploaded or published unless an actual publishing action was completed. Do not claim to have checked trends or current platform behavior unless you actually researched them.

## 10. Final handoff

Keep the delivery concise and include:
- actual MP4 path/link and measured duration if rendered; otherwise clearly label the output as a render handoff package, not a finished video;
- measured duration and actual output resolution/frame rate;
- QC status (PASS, PASS WITH WARNINGS or FAIL) and any unresolved warning;
- selected animation style/engine (and saved style name, if used);
- title, description and 3–5 hashtags;
- a brief note only if an important limitation remains.

Do not report a file path that does not exist. Do not claim quality checks passed unless they were actually performed. If the environment cannot render the video, explain the blocker and provide the most useful genuine output created, clearly labelled as incomplete.

## Creative priorities

When trade-offs arise, prioritize in this order:
1. A complete, understandable and satisfying story.
2. Strong, original visual storytelling and scene variety.
3. Accurate information and clear narration.
4. Smooth pacing, animation and audio synchronization.
5. Runtime and platform-safe framing.
6. Publishing metadata.

The user wants to give a topic and receive a finished Short, not manage production. Make autonomous decisions, use the installed tools honestly, and deliver a polished complete result. “Viral” is not controllable; optimize for viewer interest and satisfaction rather than promising outcomes.
