#!/usr/bin/env python3
"""Objective MP4 quality checks for /shorts (Python stdlib + ffmpeg/ffprobe).

Usage:
  python3 quality_check.py final.mp4
  python3 quality_check.py final.mp4 --min-duration 25 --max-duration 35
  python3 quality_check.py final.mp4 --json report.json

Exit codes: 0 = pass, 1 = warnings, 2 = failed checks/tool error.
The script reports suspicious intervals; it does not decide whether an intentional
fade, freeze or pause is artistically wrong. Always inspect the actual video.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from fractions import Fraction
from pathlib import Path
from typing import Any


def run(cmd: list[str], *, timeout: int | None = None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False)


def parse_rate(value: str | None) -> float | None:
    if not value or value in {"0/0", "N/A"}:
        return None
    try:
        return float(Fraction(value))
    except (ValueError, ZeroDivisionError):
        return None


def add_check(report: dict[str, Any], level: str, message: str) -> None:
    report[level].append(message)


def parse_intervals(log: str, start_key: str, end_key: str, duration_key: str | None = None, tail_end: float | None = None) -> list[dict[str, Any]]:
    starts = list(re.finditer(rf"{re.escape(start_key)}:\s*([0-9.]+)", log))
    out: list[dict[str, float]] = []
    for start in starts:
        tail = log[start.end():start.end() + 500]
        end_match = re.search(rf"{re.escape(end_key)}:\s*([0-9.]+)", tail)
        if end_match:
            item: dict[str, Any] = {"start": float(start.group(1)), "end": float(end_match.group(1))}
            if duration_key:
                dur_match = re.search(rf"{re.escape(duration_key)}:\s*([0-9.]+)", tail)
                if dur_match:
                    item["duration"] = float(dur_match.group(1))
        elif tail_end is not None:
            # ffmpeg may emit only *_start when a freeze/silence reaches EOF.
            start_time = float(start.group(1))
            item = {"start": start_time, "end": tail_end,
                    "duration": max(0.0, tail_end - start_time), "continues_to_end": True}
        else:
            continue
        out.append(item)
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect a rendered Short for technical export issues.")
    parser.add_argument("video", type=Path, help="Rendered MP4 file")
    parser.add_argument("--min-duration", type=float, default=20.0)
    parser.add_argument("--max-duration", type=float, default=40.0)
    parser.add_argument("--min-width", type=int, default=1080)
    parser.add_argument("--min-height", type=int, default=1920)
    parser.add_argument("--min-fps", type=float, default=29.0)
    parser.add_argument("--json", dest="json_path", type=Path, help="Write full report as JSON")
    parser.add_argument("--no-deep-scan", action="store_true", help="Skip black/freeze/silence scan")
    args = parser.parse_args()

    video = args.video.expanduser().resolve()
    report: dict[str, Any] = {
        "file": str(video), "status": "PASS", "errors": [], "warnings": [],
        "metrics": {}, "detected_intervals": {"black": [], "freeze": [], "silence": []},
    }

    if not video.is_file():
        add_check(report, "errors", f"File not found: {video}")
        return finish(report, args.json_path, 2)

    missing = [tool for tool in ("ffprobe", "ffmpeg") if not shutil.which(tool)]
    if missing:
        add_check(report, "errors", f"Missing required command(s): {', '.join(missing)}")
        return finish(report, args.json_path, 2)

    probe = run([
        "ffprobe", "-v", "error", "-show_entries",
        "format=duration,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,pix_fmt,bit_rate,sample_rate,channels",
        "-of", "json", str(video),
    ])
    if probe.returncode != 0:
        add_check(report, "errors", f"ffprobe could not read the video: {probe.stderr.strip()[-1200:]}")
        return finish(report, args.json_path, 2)

    try:
        meta = json.loads(probe.stdout)
    except json.JSONDecodeError as exc:
        add_check(report, "errors", f"Invalid ffprobe JSON: {exc}")
        return finish(report, args.json_path, 2)

    fmt = meta.get("format", {})
    streams = meta.get("streams", [])
    video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    audio_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
    duration = float(fmt.get("duration") or 0)
    report["metrics"]["duration_seconds"] = round(duration, 3)
    report["metrics"]["format_bitrate_bps"] = int(fmt["bit_rate"]) if fmt.get("bit_rate", "N/A") not in ("N/A", None) else None

    if not video_stream:
        add_check(report, "errors", "No video stream found.")
        return finish(report, args.json_path, 2)

    width, height = int(video_stream.get("width") or 0), int(video_stream.get("height") or 0)
    fps = parse_rate(video_stream.get("avg_frame_rate")) or parse_rate(video_stream.get("r_frame_rate"))
    ratio = (width / height) if height else 0
    report["metrics"].update({
        "width": width, "height": height, "aspect_ratio": round(ratio, 5),
        "fps": round(fps, 3) if fps is not None else None,
        "video_codec": video_stream.get("codec_name"),
        "pixel_format": video_stream.get("pix_fmt"),
        "video_bitrate_bps": int(video_stream["bit_rate"]) if video_stream.get("bit_rate", "N/A") not in ("N/A", None) else None,
    })

    if not args.min_duration <= duration <= args.max_duration:
        add_check(report, "errors", f"Duration {duration:.2f}s is outside {args.min_duration:.1f}–{args.max_duration:.1f}s.")
    if abs(ratio - (9 / 16)) > 0.015:
        add_check(report, "errors", f"Frame is not a 9:16 portrait export (actual ratio {ratio:.4f}).")
    if width < args.min_width or height < args.min_height:
        add_check(report, "errors", f"Resolution is {width}x{height}; target is at least {args.min_width}x{args.min_height}. Avoid upscaling a low-resolution render.")
    if fps is None or fps < args.min_fps:
        add_check(report, "errors", f"Frame rate is {fps if fps is not None else 'unknown'}; expected at least {args.min_fps:g} fps.")
    if video_stream.get("codec_name") != "h264":
        add_check(report, "warnings", f"Video codec is {video_stream.get('codec_name')}; H.264 is the compatibility target.")
    if video_stream.get("pix_fmt") != "yuv420p":
        add_check(report, "warnings", f"Pixel format is {video_stream.get('pix_fmt')}; yuv420p is the compatibility target.")

    if not audio_stream:
        add_check(report, "errors", "No audio stream found. A finished Short must include the intended narration and mix.")
    else:
        audio_sr = int(audio_stream.get("sample_rate") or 0)
        report["metrics"].update({
            "audio_codec": audio_stream.get("codec_name"), "audio_sample_rate_hz": audio_sr,
            "audio_channels": int(audio_stream.get("channels") or 0),
        })
        if audio_sr and audio_sr < 44100:
            add_check(report, "warnings", f"Audio sample rate is {audio_sr} Hz; prefer 44,100 Hz or higher.")

        loud = run([
            "ffmpeg", "-hide_banner", "-nostats", "-i", str(video),
            "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-",
        ])
        loud_text = loud.stderr or loud.stdout
        matches = re.findall(r"\{\s*\"input_i\"[\s\S]*?\}", loud_text)
        if matches:
            try:
                loud_data = json.loads(matches[-1])
                report["metrics"]["loudness"] = loud_data
                measured_i = float(loud_data.get("input_i", "nan"))
                measured_tp = float(loud_data.get("input_tp", "nan"))
                if measured_i == measured_i and (measured_i < -18 or measured_i > -9):
                    add_check(report, "warnings", f"Integrated loudness is {measured_i:.1f} LUFS; review narration audibility and music balance (internal target approx. -14 LUFS, with creative headroom).")
                if measured_tp == measured_tp and measured_tp > -1.0:
                    add_check(report, "warnings", f"True peak is {measured_tp:.1f} dBTP; lower peaks to at most -1.0 dBTP to reduce clipping risk.")
            except (ValueError, json.JSONDecodeError):
                add_check(report, "warnings", "Could not parse loudness measurement; inspect audio levels manually.")
        else:
            add_check(report, "warnings", "Loudness measurement unavailable; inspect narration/music balance manually.")

    if not args.no_deep_scan:
        scan = run([
            "ffmpeg", "-hide_banner", "-nostats", "-i", str(video),
            "-vf", "blackdetect=d=1.0:pix_th=0.10,freezedetect=n=-50dB:d=2.0",
            "-af", "silencedetect=noise=-48dB:d=1.5", "-f", "null", "-",
        ])
        log = scan.stderr or scan.stdout
        report["detected_intervals"]["black"] = parse_intervals(log, "black_start", "black_end", "black_duration", duration)
        report["detected_intervals"]["freeze"] = parse_intervals(log, "freeze_start", "freeze_end", "freeze_duration", duration)
        report["detected_intervals"]["silence"] = parse_intervals(log, "silence_start", "silence_end", tail_end=duration)
        for kind, intervals in report["detected_intervals"].items():
            if intervals:
                add_check(report, "warnings", f"Detected {len(intervals)} possible {kind} interval(s); inspect them. These may be intentional transitions or pauses.")
        if scan.returncode != 0:
            add_check(report, "warnings", f"Deep media scan returned code {scan.returncode}; review ffmpeg output if intervals look incomplete.")

    code = 2 if report["errors"] else (1 if report["warnings"] else 0)
    return finish(report, args.json_path, code)


def finish(report: dict[str, Any], json_path: Path | None, code: int) -> int:
    report["status"] = {0: "PASS", 1: "PASS_WITH_WARNINGS", 2: "FAIL"}[code]
    if json_path:
        target = json_path.expanduser().resolve()
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"JSON report: {target}")
    metrics = report.get("metrics", {})
    if metrics:
        print("\nMP4 TECHNICAL REPORT")
        print(f"File:       {report['file']}")
        print(f"Duration:   {metrics.get('duration_seconds', 'n/a')} s")
        print(f"Resolution: {metrics.get('width', 'n/a')}x{metrics.get('height', 'n/a')}")
        print(f"Frame rate: {metrics.get('fps', 'n/a')} fps")
        print(f"Video:      {metrics.get('video_codec', 'n/a')} / {metrics.get('pixel_format', 'n/a')}")
        print(f"Audio:      {metrics.get('audio_codec', 'n/a')} / {metrics.get('audio_sample_rate_hz', 'n/a')} Hz")
        loud = metrics.get("loudness", {})
        if loud:
            print(f"Loudness:   {loud.get('input_i', 'n/a')} LUFS integrated / {loud.get('input_tp', 'n/a')} dBTP true peak")
    for label, key in (("ERROR", "errors"), ("WARNING", "warnings")):
        for message in report.get(key, []):
            print(f"{label}: {message}")
    print(f"\nQC STATUS: {report['status']}")
    return code


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print("QC cancelled.", file=sys.stderr)
        sys.exit(2)
    except (OSError, subprocess.TimeoutExpired) as exc:
        print(f"QC tool error: {exc}", file=sys.stderr)
        sys.exit(2)
