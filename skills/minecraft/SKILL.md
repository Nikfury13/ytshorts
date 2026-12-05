---
name: minecraft
description: Makes a short Minecraft-inspired blocky voxel build sting. The included template is a 4-second self-building cottage sequence, not a general-purpose multi-scene explainer or 20–40 second story engine. Use for compact build/payoff animations; do not select it alone for long What If stories. Use when the user runs /minecraft or asks for a Minecraft-style, voxel or blocky animation, or a build-it-block-by-block visual.
---

# /minecraft

```
┌──────────────────────┐
│ ▀▀▀  ▀▀▀▀   ▀▀       │  flat blocky clouds
│      home.           │  pixel-font caption (line two slams in)
│        ▄█▄  ▓        │  the chimney lands last, smoke puffs
│      ▄█████▄         │  stepped roof, plank walls, log corners
│ ▓▓   █ ▣ ▣ █   ▓▓    │  the windows light up warm
│ ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒   │  terraced grass hill, flowers, trees
└──────────────────────┘
```

## First use
This skill's folder is the "Base directory" Claude Code shows when it loads it.
```bash
SKILL_DIR="<base directory of this skill>"
KIT=$(python3 -c 'import os,sys;print(os.path.realpath(os.path.join(sys.argv[1],"..","..","kit")))' "$SKILL_DIR")
[ -s "$KIT/vendor/gsap.min.js" ] && [ -d "$KIT/node_modules/three" ] || bash "$KIT/setup.sh"
```
Needs ffmpeg and Node.

## Scope and story limitation

The bundled `template.html` and `build.py` render a 4-second cottage build. They do not implement a general scene timeline, character acting, physics demonstrations or a 20–40 second narrated story.

- For a short cottage/build reveal, use this engine as documented.
- For a `/shorts` request that needs a full 20–40 second story (for example, "What If Minecraft Physics Were Real?"), do not stretch, loop or pad this 4-second template.
- Select another installed explainer engine only if it can communicate the idea accurately; describe the visual style honestly (for example, an original 3D explainer with block-inspired props is not a full Minecraft-world animation).
- If the user explicitly requires a full Minecraft-world animation and no suitable custom story template exists, create a render handoff spec/storyboard and state that a custom multi-scene Minecraft template is required. Do not claim the cottage template can do it.

## Steps
1. **Words.** A short build line and a one-word payoff ("block by block" / "home."). Lowercase works best in the pixel font.
2. **Spec.** Write `<name>.minecraft.json` (below).
3. **Build.** Run `python3 "$SKILL_DIR/build.py" <spec.json>`. It takes about 1.5 minutes (WebGL in headless Chrome). Add `--snap 2.9` for a quick PNG.
4. **Check** the sheet: the house sits inside the red frame and the last frames show the lit windows and smoke.
5. **Hand over** the mp4 path.

## Spec
```json
{"lines": ["block by block", "home."]}
```
- **`lines`**: line one drops in letter by letter at 0.3 s and fades at 2.6 s. Line two slams in with the chimney at 2.7 s. Keep line one under ~17 characters and line two under ~9.
- **`hold`** (optional): extra seconds at the end. **`out`** (optional): the output path.

## Make another build
The cottage is a list of blocks with a drop time each. To build something else (a tower, a portal, a ship), copy `template.html` next to the spec, set `"template": "my-build.html"`, and change the block list: keep the order foundation, walls, roof, last block, and keep each block's position and scale a function of time only, so the video can be rendered from any frame.

## Taste
- One satisfying build with one payoff, not a whole world.
- Every texture is drawn in code on a 16x16 canvas with nearest-neighbour filtering. Don't use Mojang's textures, logos or characters.
- Named after the look of Minecraft; not affiliated with Mojang or Microsoft.
