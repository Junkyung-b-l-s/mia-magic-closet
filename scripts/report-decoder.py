"""Summarize a first pass over the shipped synthetic lesson clips, without pitch retries."""

import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

from narrate import dialogue, root


def summarize(directory):
    prompts = dialogue()
    timing = json.loads((root / "src/adventure/timings.json").read_text())
    steps = [Counter(total=0, recognized=0, match=0, exact=0) for _ in range(5)]
    examples = []
    for key in sorted(timing):
        row = json.loads((directory / (key + ".json")).read_text())
        digest = hashlib.sha256((root / "public/mia" / (key + ".mp3")).read_bytes()).hexdigest()
        if (row["key"] != key or row["ratio"] != 1 or row["phrase"] != prompts[key]
                or not row["hash"].startswith(digest) or row["step"] not in range(5)):
            raise ValueError("Re-run the original-speed decoder for " + key)
        group = steps[row["step"]]
        group["total"] += 1
        for field in ("recognized", "match", "exact"):
            if type(row[field]) is not bool:
                raise ValueError(key + " has no valid " + field)
            group[field] += row[field]
        if not row["recognized"]:
            examples.append({"clip": key, "script": row["phrase"], "heard": row["text"]})
    return {
        "input": "Packaged synthetic adventure lessons, default speed, scene grammar, no retry",
        "levels": steps,
        "total": sum(steps, Counter()),
        "missedTarget": examples,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evidence", type=Path)
    print(json.dumps(summarize(parser.parse_args().evidence), ensure_ascii=False, indent=2))
