"""Check the reviewed showcase snapshot. Requires only Python 3.9+ and Git."""

from pathlib import Path
import gzip
import hashlib
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as xml

from narrate import dialogue, root

public = root / "public"
bundle = public / "mia"


def require(ok, explanation):
    if not ok:
        raise SystemExit(explanation)


def load(relative):
    return json.loads((root / relative).read_text(encoding="utf-8"))


def fingerprint(paths):
    digest = hashlib.sha256()
    for path in sorted(paths, key=lambda x: x.relative_to(root).as_posix()):
        name = path.relative_to(root).as_posix()
        require(not path.is_symlink() and path.is_file(), "Missing or linked asset: " + name)
        digest.update(name.encode() + b"\0")
        digest.update(hashlib.sha256(path.read_bytes()).digest())
    return {"files": len(paths), "sha256": digest.hexdigest()}


def reviewed_assets():
    initial = load("src/lines.json")
    additions = load("src/new-lines.json")
    require(initial.keys().isdisjoint(additions), "Overlapping wardrobe keys")
    wardrobe = initial | additions
    adventure = dialogue()
    require(wardrobe.keys().isdisjoint(adventure), "Overlapping dialogue keys")
    cues = load("src/adventure/cues.json")
    cuts = load("scripts/phonics-cuts.json")
    lessons = {k: v for k, v in adventure.items() if k not in cues and not k.endswith(("-start", "-end"))}
    require((len(wardrobe), len(lessons), len(cues), len(adventure)) == (374, 7293, 37, 7378),
            "Unexpected script sizes")
    require(all(re.fullmatch("[a-z0-9-]+", k) for k in [*wardrobe, *adventure, *cuts]),
            "Unexpected clip name")
    speech = {
        "wardrobe": [bundle / (k + ".mp3") for k in wardrobe],
        "adventure": [bundle / (k + ".mp3") for k in adventure],
        "phonics": [public / "sounds/phonics" / (k + ".mp3") for k in cuts],
        "prize": [bundle / "prize.mp3"],
    }
    expected = {p for group in speech.values() for p in group}
    present = set(public.rglob("*.mp3"))
    require(expected == present, "Missing or extra recordings: " + str(sorted(expected ^ present)[:5]))
    require(len(cuts) == 46, "Unexpected sound inventory")
    stories = load("src/adventure/timings.json")
    closet = load("src/timings.json")
    require(stories.keys() == lessons.keys() and len(closet) == 192 and closet.keys() <= wardrobe.keys(),
            "Read-along index does not match the scripts")
    lines = adventure | wardrobe
    for key, starts in (closet | stories).items():
        tokens = re.findall("[a-z]+(?:'[a-z]+)?", lines[key].lower().replace("’", "'"))
        require(len(tokens) == len(starts) and all(type(t) is int and t >= 0 for t in starts)
                and sorted(set(starts)) == starts, "Invalid word timings for " + key)
    ordered = json.dumps(lines, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return {
        "dialogue": {"keys": len(lines), "sha256": hashlib.sha256(ordered.encode()).hexdigest()},
        **{name: fingerprint(paths) for name, paths in speech.items()},
        "illustrations": fingerprint(list(public.rglob("*.webp")) + list(public.rglob("*.svg"))),
        "screenshots": fingerprint(list((root / "docs/images").glob("*.webp"))),
        "models": fingerprint(list(public.rglob("*.bin")) + list(public.rglob("*.tar.gz"))
                              + [public / "vision/model.json", public / "sounds/lexicon.json"]),
        "timings": fingerprint([root / "src/timings.json", root / "src/adventure/timings.json"]),
    }


def verify_notices():
    for file, notice in [
        ("sounds/zipa.bin", "sounds/CREDITS.txt"),
        ("sounds/english.bin", "sounds/CREDITS.txt"),
        ("vision/model.json", "vision/NOTICE.txt"),
        ("vision/group1-shard1of1.bin", "vision/NOTICE.txt"),
    ]:
        data = (public / file).read_bytes()
        if file.startswith("sounds/"):
            data = gzip.decompress(data)
        require(hashlib.sha256(data).hexdigest() in (public / notice).read_text(encoding="utf-8"),
                "Model notice mismatch: " + file)


def verify_tree():
    # Git's index covers tracked files even if an ignore rule would hide them.
    paths = subprocess.check_output(["git", "ls-files", "-z"], cwd=root).decode().split("\0")
    names = set(filter(None, paths))
    require("package.json" in names, "Run this check from a checkout with a populated Git index")
    blocked = re.compile(
        r"(^|/)(\.env[^/]*|\.voice[^/]*|\.railway|releases|captures|backups|art|secrets?|"
        r"node_modules|dist|test-results|.*capability.*)(/|$)|"
        r"\.(apk|aab|jks|cap|pem|key|p12|keystore|wav|m4a|mov|mp4|pcm|webm|aiff?|dat|zip|log|token|local)$", re.I)
    for name in names:
        p = root / name
        require(not blocked.search(name) and not p.is_symlink(), "Review tracked path: " + name)
        require(p.is_file(), "Missing tracked file: " + name)
        if p.suffix.lower() in (".webp", ".mp3", ".bin", ".gz", ".svg"):
            require(name.startswith("public/") or (name.startswith("docs/images/") and p.suffix == ".webp"),
                    "Unexpected media path: " + name)
        else:
            try:
                text = p.read_text(encoding="utf-8")
            except UnicodeError:
                sys.exit("Unexpected binary: " + name)
            require(not re.search(r"agent_[a-z0-9]{20,}|(?:sk[-_]|ghp_|github_pat_)[A-Za-z0-9_]{20,}|"
                                  r"-----BEGIN [A-Z ]*PRIVATE KEY-----|https?://[^/\s]+\.railway\.app", text),
                    "Review possible credential or distribution URL in " + name)
    for folder in [public, root / "docs/images"]:
        for file in folder.rglob("*"):
            if file.is_file():
                name = file.relative_to(root).as_posix()
                require(name in names, "Untracked asset: " + name)
    manifest = xml.parse(root / "android/AndroidManifest.xml").getroot()
    require(manifest.attrib["package"].endswith(".showcase"), "Family application ID must stay separate")
    key = "{http://schemas.android.com/apk/res/android}name"
    permissions = {entry.attrib[key] for entry in manifest.findall("uses-permission")}
    require(permissions == {"android.permission." + p for p in ("CAMERA", "RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS")},
            "Review permission changes")
    return len(names)


if __name__ == "__main__":
    actual = reviewed_assets()
    expected = load("docs/asset-manifest.json")
    for name in actual.keys() | expected.keys():
        require(expected.get(name) == actual.get(name), "Reviewed assets differ: " + name)
    verify_notices()
    count = verify_tree()
    print(f"{count} tracked files. Asset fingerprints, model notices and Android permissions verified.")
    print("374 wardrobe + 7,378 adventure lines, 46 phonics clips, 1 effect. No extra MP3 files.")
