# Shorts research utilities

These scripts are adapted from the supplied `youtube-agent-skill-main` ZIP and are included as optional helpers:

- `hookscore.py` + `hooks.json`: scores five hook dimensions and classifies hook patterns.
- `swipe.py`: compares a video's views with its own channel's median. Requires at least four videos per channel.
- `retention.py`: reads a YouTube Studio audience-retention CSV and optionally a transcript.

Examples (in an environment with Python 3):
```bash
python3 hookscore.py --hook "What if Earth stopped spinning?"
python3 swipe.py collected.json --min 2.0
python3 retention.py retention.csv --duration 35
python3 retention.py retention.csv --transcript transcript.srt --duration 35
```

These tools do not fetch YouTube data, access accounts, or guarantee performance. Collect only public video listings for outlier research. Retention analysis requires an export supplied by the channel owner.


V4 adds `quality_check.py` for final MP4 validation:
```bash
python3 quality_check.py output.mp4 --json output.qc.json
```

It checks runtime, portrait aspect ratio, native Full HD resolution, frame rate, H.264/pixel format, the audio stream, sample rate, integrated loudness and true peak. It also flags possible black, frozen and silent intervals for manual review. A warning may be intentional (for example a held frame, fade or deliberate pause); inspect the timestamp rather than blindly changing the edit.
