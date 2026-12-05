---
name: save-style
description: Turns user-provided screenshots from a Short into a named, reusable visual style profile for /shorts. Use when the user runs /save-style or asks to save a Shorts style from reference screenshots.
---

# /save-style — save a reusable reference style

The user provides screenshots from a Short they like and runs `/save-style <name>`. Your job is to extract the transferable visual direction into a reusable style profile—not to copy the creator's exact video, script, characters, branding, watermark, or distinctive assets.

## 1. Check the input

- Require at least one screenshot. Three to eight screenshots from the same Short, ideally from different moments, are much more useful.
- If no screenshots are attached or accessible, ask the user to attach them. Do not invent what the style looks like.
- Use the supplied name. Convert it to a filesystem-safe lowercase slug for the folder, while preserving the display name in the profile. If no name was supplied, ask one concise question for the name.
- If screenshots appear to be from different videos/styles, ask which set should form the style, rather than blending unrelated references blindly.

## 2. Analyze the references

Describe only visible/evidenced characteristics. Separate observed facts from reasonable inferences. Extract:
- overall visual identity and mood;
- palette, contrast, lighting and texture;
- 2D/3D/live-action/graphic treatment and level of detail;
- subject, character, prop and environment design;
- framing, camera angles, depth and composition;
- motion language and likely camera movement (mark uncertain inferences as such);
- editing rhythm and transition patterns (only infer what the screenshots support; ask for a short clip if timing cannot be determined);
- typography, caption placement, size, emphasis and safe-area behaviour;
- recurring layout rules and visual motifs;
- what makes the reference visually effective;
- what should be adapted or avoided for other topics.

Do not claim to infer audio, exact timing, animation behaviour or transitions from still images alone. Note those as unknown unless the user supplies a clip or additional description. Do not reproduce logos, watermarks, exact characters, exact compositions frame-for-frame, or another creator's proprietary assets. Build an original implementation using general visual principles.

## 3. Save it persistently

Create this folder if it does not exist:

`~/.claude/shorts-styles/<style-slug>/`

Save:
- `STYLE.md` — the reusable visual style guide;
- `references/` — copies of the user's supplied screenshots, using clear sequential filenames;
- `manifest.json` — display name, slug, creation date, screenshot filenames, and a short summary.

Use the actual accessible attachment paths/IDs. If screenshots cannot be copied, do not claim they were saved; still save the written profile if possible and explain the limitation. Never overwrite an existing named style silently. If the folder already exists, ask whether to replace it or choose another name.

## 4. STYLE.md structure

Include these sections:
1. Name and one-line description
2. Visual identity
3. Colour, lighting and materials
4. Subjects, characters and environments
5. Composition and camera
6. Motion and editing (mark unknowns clearly)
7. Captions and typography
8. Sound direction (unknown unless provided)
9. Reusable rules for future topics
10. Adaptation rules: preserve the visual language, but invent topic-specific scenes, original assets and compositions
11. Reference limitations and uncertain inferences

Make the guide actionable: a future `/shorts` run should be able to use it without asking the user to explain the screenshots again.

## 5. Confirm

Tell the user the exact saved style name and folder path, summarize its key visual traits in a few bullets, and show the exact reuse syntax:

`/shorts <topic> --style <style-slug>`

Do not claim a style was saved unless `STYLE.md` and the available reference images were actually written to disk.
