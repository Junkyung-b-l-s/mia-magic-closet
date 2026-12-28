"""Pair reviewed letter groups with the same local American English lexicon used for feedback."""

import json
from pathlib import Path
from narrate import root, dialogue

lex = json.loads((root / "public/sounds/lexicon.json").read_text())
splits = (root / "scripts/phonics.txt").read_text().split()
sounds = {
    "aɪ": "igh",
    "aʊ": "ow",
    "dʒ": "j",
    "eɪ": "ay",
    "i": "ee",
    "j": "y",
    "l̴": "ll",
    "oʊ": "oa",
    "tʃ": "ch",
    "u": "oo",
    "æ": "a",
    "ð": "thv",
    "ŋ": "ng",
    "ɑ": "o",
    "ɔ": "aw",
    "ɔɪ": "oi",
    "ə": "uh",
    "ɛ": "e",
    "ɜ˞": "er",
    "ɪ": "i",
    "ɹ": "r",
    "ʃ": "sh",
    "ʊ": "book",
    "θ": "th",
    "ʌ": "u",
}
out = {}
for layout in splits:
    word = layout.replace("-", "")
    queue = []
    for s in lex[word]["syllables"]:
        for p in s["phones"]:
            ipa = p["ipa"]
            if ipa == "ə" and (s["stress"] or word == "up"):
                ipa = "ʌ"
            queue.append(sounds.get(ipa, ipa))
    units = []
    for group in layout.split("-"):
        count = 1
        if (
            group in ("x", "qu")
            or (group == "le" and queue[:2] == ["uh", "ll"])
            or (group == "u" and queue[0] == "y")
            or (group == "zz" and word == "pizza")
        ):
            count = 2
        seq = queue[:count]
        assert len(seq) == count, (word, group)
        del queue[:count]
        units.append([group, "-".join(seq)])
    assert not queue, (word, queue)
    out[word] = units
words = {line.lower().strip(" .!?") for key, line in dialogue().items() if key.endswith("-0")}
assert set(out) == words and len(out) == len(splits)
result = root / "src/adventure/phonics.json"
result.write_text("{\n" + ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in out.items()) + "\n}\n")
print(len(out), "words.")
