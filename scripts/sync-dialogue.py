"""Sync word highlighting to the packaged narration, checking every source digest.

Supply a Vosk evidence directory produced by decode-islands.mjs and, if needed,
additional evidence from that command with VOICE_RATIO set. Pitched re-listens are
used only to locate word boundaries. An optional forced alignment directory from
align-voice.mjs supplies verified timings when the decoder missed a function word.
"""

from pathlib import Path
import argparse
import collections
import hashlib
import json
import math
import re
from narrate import root, dialogue

ad = root / "src/adventure"
script = {
    k: v for k, v in dialogue().items() if k.startswith("trail-") and not k.endswith(("-start", "-end"))
}


def valid(times, tokens, duration):
    return len(times) == len(tokens) and all(
        math.isfinite(t) and 0 <= t < duration * 1000 and (not i or times[i - 1] < t)
        for i, t in enumerate(times)
    )


def align(key, phrase, folders, forced):
    src = root / "public/mia" / (key + ".mp3")
    if not src.is_file():
        return None, "missing"
    digest = hashlib.sha256(src.read_bytes()).hexdigest()
    target = re.findall("[a-z]+(?:'[a-z]+)?", phrase.lower().replace("’", "'"))
    assert len(target) == len(phrase.split()), phrase
    issue = "no decoder evidence"
    duration = None
    for folder in folders:
        file = folder / (key + ".json")
        if not file.is_file():
            continue
        row = json.loads(file.read_text())
        if row["key"] != key or row["phrase"] != phrase or not row["hash"].startswith(digest):
            issue = "stale evidence"
            continue
        duration = row["duration"]
        tokens = row.get("result", [])
        if not row["match"] or not row["exact"] or [t["word"] for t in tokens] != target:
            issue = "different reading"
            continue
        # The browser prepends 3520 zero samples at 16 kHz. Re-listening
        # at another pitch changes only the speech after this .22 s lead.
        ratio = float(row.get("ratio", 1))
        assert 0.65 <= ratio <= 1.25
        starts = [max(0, round((token["start"] - 0.22) * ratio * 1000)) for token in tokens]
        if valid(starts, target, duration):
            return starts, "Vosk " + str(ratio)
        issue = "invalid timing"
    if forced and duration is not None and (forced / (key + ".json")).is_file():
        row = json.loads((forced / (key + ".json")).read_text())
        words = row["words"]
        if row.get("hash") != digest or row.get("phrase") != phrase or [w["text"] for w in words] != target:
            return None, "stale alignment"
        starts = [round(w["start"] * 1000) for w in words]
        if (
            row["completeness"] >= 0.999
            and row["prob"] >= 0.76
            and all(not w["omitted"] and w["end"] > w["start"] for w in words)
            and valid(starts, target, duration)
        ):
            return starts, "phoneme alignment"
        issue = "retake"
    return None, issue


def sync(opts):
    hist = collections.Counter()
    times = {}
    issues = {}
    for key, phrase in script.items():
        starts, status = align(key, phrase, opts.evidence, opts.forced)
        hist[status] += 1
        if starts:
            times[key] = starts
        else:
            issues[key] = status
    print(
        "Checked",
        len(script),
        "clips.",
        len(times),
        "aligned.",
        sum(map(len, times.values())),
        "word starts.",
        dict(hist),
    )
    if opts.report:
        opts.report.write_text(json.dumps(dict(summary=hist, issues=issues), indent=2) + "\n")
    if opts.scan:
        return
    if issues:
        raise SystemExit(str(list(issues.items())[:8]))
    # Preserve six listening corrections only for the same reviewed recordings.
    reviewed = json.loads((root / "scripts/reviewed-onsets.json").read_text())
    for key, record in reviewed.items():
        if key not in times:
            continue
        clip = root / "public/mia" / (key + ".mp3")
        if hashlib.sha256(clip.read_bytes()).hexdigest() == record["sha256"]:
            starts = record["starts"]
            if len(starts) != len(times[key]) or starts != sorted(set(starts)) or min(starts) < 0:
                raise ValueError("Invalid reviewed word starts for " + key)
            times[key] = starts
    (ad / "timings.json").write_text(json.dumps(times, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("evidence", type=Path, nargs="+")
    p.add_argument("--report", type=Path)
    p.add_argument("--forced", type=Path)
    p.add_argument("--scan", action="store_true", help="Assess readiness without replacing the timing file")
    sync(p.parse_args())
