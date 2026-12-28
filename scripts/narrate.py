"""Family game dialogue. macOS arm64, Python 3.12, mlx-audio==0.6.13, mlx==0.33.0, soundfile, lameenc.
Supply a local synthetic VoiceDesign take of sample_text with --reference.
Pass the local MLX Qwen3-TTS-12Hz-1.7B-Base-6bit directory, and a new directory for takes.
"""

from collections import defaultdict
import argparse
import hashlib
import json
from pathlib import Path
import re
import time

root = Path(__file__).resolve().parents[1]
source = root / "src/adventure"
sample_text = "Look, a little puppy! We can help him. Let's build a bridge and cross the river together."


def dialogue():
    def read(name):
        return json.loads((source / name).read_text())

    out = read("cues.json")
    extra = read("islands.json")
    for ch in read("chapters.json") + extra["books"] + read("rescues.json")["books"]:
        prefix = "trail-" + ch["id"] + "-"
        for part in ["start", "end"]:
            out[prefix + part] = ch[part]
        for c in ch["cards"]:
            key = prefix + c["action"] + "-"
            for i, phrase in enumerate(c["lines"]):
                out[key + str(i)] = phrase
            versions = c.get("alternatives", extra["alternatives"].get(c["action"], []))
            for n, other in enumerate(versions, 2):
                for i, phrase in enumerate(other, 1):
                    out[key + str(i) + "-v" + str(n)] = phrase
    return out


def render(cfg):
    import numpy as np
    import soundfile as sf
    import mlx.core as mx
    from mlx_audio.tts.utils import load_model

    start = time.monotonic()
    cfg.takes.mkdir(parents=True, exist_ok=True)
    script = json.loads(cfg.script.read_text()) if cfg.script else dialogue()
    if cfg.subset:
        ids = cfg.subset.read_text().split()
        script = {k: script[k] for k in ids}
    voice, rate = sf.read(cfg.reference, dtype="float32")
    assert rate == 24000 and voice.ndim == 1
    ref = mx.array(voice)
    sig = hashlib.sha256(voice.tobytes()).hexdigest()
    grouped = defaultdict(list)

    def fingerprint(line):
        return json.dumps([line, sig, cfg.seed, cfg.temperature], ensure_ascii=False)

    # Exact duplicates can share a take but keep their own stable in-game identifier.
    for k, v in script.items():
        assert re.fullmatch("[a-z0-9-]+", k)
        note = cfg.takes / (k + ".txt")
        if not (
            note.exists() and (cfg.takes / (k + ".wav")).exists() and note.read_text() == fingerprint(v)
        ):
            grouped[v].append(k)

    def order(text):
        k = grouped[text][0]
        scene = (
            0
            if k.startswith("friend-")
            else 1
            if k.endswith(("-start", "-end"))
            else 2
            if "-v" not in k
            else 3
        )
        return scene, len(text.split()), len(text)

    work = sorted(grouped, key=order)[: cfg.limit]
    print("Unique takes", len(work), "for", len(script), "clips", flush=True)
    if not work:
        return
    model = load_model(str(cfg.model.resolve()))
    mx.set_cache_limit(2_000_000_000)
    # Every line in this process uses exactly the same synthetic reference.
    embedding = model.extract_speaker_embedding(ref)
    model.extract_speaker_embedding = lambda same: embedding
    total = 0
    for n in range(0, len(work), cfg.batch):
        t = time.monotonic()
        texts = work[n : n + cfg.batch]
        seed = int(hashlib.sha256(("|".join(texts) + str(cfg.seed)).encode()).hexdigest()[:7], 16)
        mx.random.seed(seed)
        seen = set()
        cap = min(130, max(36, max(len(s.split()) for s in texts) * 8 + 21))
        for part in model.batch_generate(
            texts=texts,
            ref_audio=ref,
            ref_text=sample_text,
            lang_code="English",
            temperature=cfg.temperature,
            top_p=0.9,
            top_k=33,
            max_tokens=cap,
        ):
            i = part.sequence_idx
            line = texts[i]
            seen.add(i)
            samples = np.array(part.audio).reshape(-1)
            assert len(samples) > 0 and np.isfinite(samples).all() and part.sample_rate == 24000
            total += len(samples) / 24000
            for k in grouped[line]:
                path = cfg.takes / (k + ".wav")
                temp = cfg.takes / (k + ".part.wav")
                sf.write(temp, samples, 24000)
                temp.replace(path)
                (cfg.takes / (k + ".txt")).write_text(fingerprint(line))
        if len(seen) != len(texts):
            print("Missing", [(grouped[x][0], x) for i, x in enumerate(texts) if i not in seen])
        end = time.monotonic()
        print(
            f"{n + len(texts)}/{len(work)} in {end - start:.1f}s, last batch {end - t:.2f}s, audio {total:.1f}s, peak {mx.get_peak_memory() / 1e9:.1f} GB",
            flush=True,
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("model", type=Path)
    p.add_argument("takes", type=Path)
    p.add_argument("--reference", type=Path, required=True)
    p.add_argument("--script", type=Path)
    p.add_argument("--subset", type=Path)
    p.add_argument("--temperature", type=float, default=0.60)
    p.add_argument("--seed", type=int, default=601)
    p.add_argument("--limit", type=int)
    p.add_argument("--batch", type=int, default=24)
    render(p.parse_args())
