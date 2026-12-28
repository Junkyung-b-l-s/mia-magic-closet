"""Build the English targets offline with pronunciada==1.6.0. No recordings are needed."""

from pathlib import Path
from runpy import run_path
from importlib.metadata import version
import json, re
from pronunciada.core import phones_for

assert version("pronunciada") == "1.6.0"
root = Path(__file__).resolve().parents[1]
lines = json.loads((root / "src/lines.json").read_text())
words = set(
    "a an the i want like see am wearing with please mine both was my is one it it's this that can have may could will would i'd love get choose picked take me to let let's go wear give he she he's she's and there yes in here has favorite colour color pretty big little small really best went at found we are do me chose had wore white cat kitten dog puppy rabbit bunny kitty unicorn stars flowers pearls rainbows hearts star flower pearl rainbow heart sparkles sparkles sparkle".split()
)
chapters = json.loads((root / "src/adventure/chapters.json").read_text())
models = [line for ch in chapters for card in ch["cards"] for line in card["lines"]]
added = run_path(str(root / "scripts/narrate.py"))["dialogue"]()
extras = json.loads((root / "src/new-lines.json").read_text())
for line in [*extras.values(), *lines.values(), *models, *added.values()]:
    words.update(re.findall("[a-z]+(?:'[a-z]+)?", line.lower()))
targets = {}
for word in sorted(words):
    target = phones_for(word, "en")
    if not target["warnings"] and len(target["words"]) == 1:
        targets[word] = target["words"][0]


# Manually checked English prompts omitted from the built-in dictionary.
# Reuse the component syllables and their variants for names on shop cards.
def syllable(source, stress):
    unit = phones_for(source, "en")["words"][0]["syllables"][0]
    return {**unit, "stress": stress}


for word, parts in {
    "hanbok": [syllable("han", 1), syllable("bok", 0)],
    "sparkler": phones_for("sparkler", "en")["words"][0]["syllables"],
}.items():
    targets[word] = {
        **targets["star"],
        "text": word,
        "char_span": [0, len(word)],
        "syllables": parts,
        "alternatives": [],
    }
# The air moving in the sky, and the verb in "the tracks lead to the trees".
targets["wind"]["syllables"][0]["phones"][1] = syllable("win", 1)["phones"][1]
targets["lead"]["syllables"][0]["phones"][1] = syllable("leap", 1)["phones"][1]
assert not words - set(targets), sorted(words - set(targets))

(root / "public/sounds/lexicon.json").write_text(
    json.dumps(targets, ensure_ascii=False, separators=(",", ":")) + "\n"
)
print(len(targets), "words. Missing:", sorted(words - set(targets)))
