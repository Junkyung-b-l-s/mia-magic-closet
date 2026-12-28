"""Render the offline wardrobe English dialogue before bundling.
Python 3.12, kokoro-onnx 0.7.0, numpy, onnxruntime 1.32.0 and lameenc.
Use the model-files-v1.0 release from github.com/thewh1teagle/kokoro-onnx.
No network calls, microphone, child data or runtime voice service.
"""

from pathlib import Path
import argparse, json, time
from concurrent.futures import ThreadPoolExecutor

base = Path(__file__).resolve().parents[1]


def manifest():
    scripts = [json.loads((base / "src" / f).read_text()) for f in ("lines.json", "new-lines.json")]
    assert not scripts[0].keys() & scripts[1].keys()
    return scripts[0] | scripts[1]


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("model", type=Path)
    a.add_argument("--workers", type=int, default=2)
    a.add_argument("--threads", type=int, default=2)
    a.add_argument("--dest", type=Path, default=base / "public/mia")
    a.add_argument("--subset", type=Path)
    a.add_argument("--speed", type=float, default=0.94)
    a.add_argument("--voice", default="af_heart")
    a.add_argument("--limit", type=int)
    cfg = a.parse_args()
    keys = manifest()
    if cfg.subset:
        wanted = set(cfg.subset.read_text().splitlines())
        keys = {k: s for k, s in keys.items() if k in wanted}
    import onnxruntime as rt, numpy as np, lameenc
    from kokoro_onnx import Kokoro

    cache = cfg.dest.parent.parent / ".voice-cache"
    cache.mkdir(exist_ok=True)
    cfg.dest.mkdir(exist_ok=True, parents=True)
    opts = rt.SessionOptions()
    opts.intra_op_num_threads = cfg.threads
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
    session = rt.InferenceSession(
        str(cfg.model / "kokoro-v1.0.onnx"), sess_options=opts, providers=["CPUExecutionProvider"]
    )
    k = Kokoro.from_session(session, str(cfg.model / "voices-v1.0.bin"))
    # A slightly tighter delivery of isolated words avoids a false leading
    # article in the local decoder. The in-game playback speed is independent.
    rates = {"blue": 0.98, "word-heart": 0.99, "magic-sparkles": 0.98, "short-kitten": 1.05}

    def params(key):
        text = keys[key]
        if key == "short-kitten":
            text = text.replace("!", ".")
        speed = rates.get(key, cfg.speed) if cfg.speed == 0.94 else cfg.speed
        return text, cfg.voice, speed

    def signature(key):
        return str(params(key))

    def to_build(key):
        note = cache / (key + ".txt")
        return not (
            (cfg.dest / (key + ".mp3")).is_file() and note.is_file() and note.read_text() == signature(key)
        )

    batch = [key for key in keys if to_build(key)][: cfg.limit]

    def render(key):
        line, voice, rate = params(key)
        wav, sr = k.create(line, voice=voice, speed=rate, lang="en-us")
        assert sr == 24000 and np.all(np.isfinite(wav)) and 0.19 < len(wav) / sr < 8.1, (
            key,
            line,
            len(wav) / sr,
        )
        wav = wav * (0.86 / np.max(np.abs(wav)))
        wav = np.pad(wav, (1680, 2880))
        enc = lameenc.Encoder()
        enc.set_bit_rate(32)
        enc.set_in_sample_rate(sr)
        enc.set_quality(2)
        enc.set_channels(1)
        audio = enc.encode((wav * 32767).astype("<i2").tobytes()) + enc.flush()
        tmp = cache / (key + ".tmp")
        tmp.write_bytes(audio)
        tmp.replace(cfg.dest / (key + ".mp3"))
        (cache / (key + ".txt")).write_text(signature(key))
        return len(wav) / sr

    begin = time.monotonic()
    print("Rendering", len(batch), "of", len(keys))
    with ThreadPoolExecutor(max_workers=cfg.workers) as pool:
        duration = 0
        for i, seconds in enumerate(pool.map(render, batch), 1):
            duration += seconds
            if i % 100 == 0 or i == len(batch):
                print(
                    i,
                    round(duration, 1),
                    "s audio /",
                    round(time.monotonic() - begin, 1),
                    "s elapsed",
                    flush=True,
                )
