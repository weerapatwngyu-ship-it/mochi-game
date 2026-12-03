"""Records Chinese / Japanese voice files for words that don't have one yet, on any computer (no Windows needed).

Same job as tools/make-voice.ps1, but with Microsoft's online neural voices (the edge-tts package) instead of
the voices installed in Windows, so it can run on GitHub Actions (.github/workflows/make-voice.yml).
It only fills in MISSING files: existing recordings are never replaced, unless --force.

    pip install edge-tts          (and ffmpeg on the PATH)
    python tools/make-voice-cloud.py --lang zh
    python tools/make-voice-cloud.py --lang ja
    python tools/make-voice-cloud.py --lang zh --dry-run      # only list what is missing
"""
import argparse
import asyncio
import glob
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public")
VOICES = {"zh": "zh-CN-XiaoxiaoNeural", "ja": "ja-JP-NanamiNeural"}   # clear standard female voices, like the Windows ones
PAIR = re.compile(r'"((?:[^"\\]|\\.)+)"\s*:\s*"([^"]+)"')


def file_name(word_id: str) -> str:
    """Same rule as js/app.js audioName and make-voice.ps1."""
    return re.sub(r"[^a-z0-9]+", "-", word_id.lower()).strip("-")


def read_words(lang: str) -> dict:
    """english key -> text to say. Chinese: the characters. Japanese: the kana reading, so kanji are never misread."""
    pattern = "extra-[0-9]*.js" if lang == "zh" else "extra-ja-*.js"
    words = {}
    for path in sorted(glob.glob(os.path.join(ROOT, "packs", pattern))):
        with open(path, encoding="utf-8") as f:
            for key, value in PAIR.findall(f.read()):
                parts = value.split("|")
                words[key] = parts[1] if lang == "ja" and len(parts) > 1 and parts[1] else parts[0]
    return words


async def record(text: str, voice: str, dest: str) -> None:
    import edge_tts  # imported here so --dry-run works without it

    with tempfile.TemporaryDirectory() as tmp:
        mp3 = os.path.join(tmp, "v.mp3")
        await edge_tts.Communicate(text, voice, rate="-10%").save(mp3)
        # same format as the Windows recordings: AAC in .m4a, mono, 22.05 kHz, 32 kbit/s
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", mp3, "-ac", "1", "-ar", "22050", "-c:a", "aac", "-b:a", "32k", dest],
            check=True,
        )


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", choices=["zh", "ja"], required=True)
    ap.add_argument("--force", action="store_true", help="record again even when the file exists")
    ap.add_argument("--dry-run", action="store_true", help="only list the missing files")
    args = ap.parse_args()

    out_dir = os.path.join(ROOT, "audio", args.lang)
    os.makedirs(out_dir, exist_ok=True)
    words = read_words(args.lang)
    todo = [(k, t) for k, t in sorted(words.items())
            if file_name(k) and (args.force or not os.path.exists(os.path.join(out_dir, file_name(k) + ".m4a")))]
    print(f"{args.lang}: {len(words)} words, {len(todo)} without a recording")
    if args.dry_run:
        for k, t in todo:
            print(f"  {file_name(k)}.m4a  <- {t}")
        return 0

    failed = 0
    for i, (key, text) in enumerate(todo, 1):
        dest = os.path.join(out_dir, file_name(key) + ".m4a")
        try:
            await record(text, VOICES[args.lang], dest)
            print(f"  [{i}/{len(todo)}] {os.path.basename(dest)}  {text}")
        except Exception as e:  # keep going: one bad word should not stop the rest
            failed += 1
            print(f"  FAILED {key}: {e}", file=sys.stderr)
            if os.path.exists(dest):
                os.remove(dest)
    print(f"done: {len(todo) - failed} made, {failed} failed")
    return 1 if failed and failed == len(todo) else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
