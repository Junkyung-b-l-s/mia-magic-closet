"""Trim room tone, normalize and encode each whole Qwen performance in one pass.
The status folder is separate from public files. Unfinished takes can be skipped.
"""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import os

import numpy as np
import soundfile as sf
import pyloudnorm as pyln
import lameenc
from scipy.signal import butter, sosfilt, resample_poly
import av

from narrate import root, dialogue

RATE = 24000
meter = pyln.Meter(RATE, block_size=0.3)
highpass = butter(2, 62, btype="highpass", fs=RATE, output="sos")


def clean(samples, lead=60, tail=100):
    x = sosfilt(highpass, samples)
    ms = RATE // 1000
    window = 6 * ms
    level = np.sqrt(np.mean(np.pad(x**2, (0, -len(x) % window)).reshape(-1, window), axis=1))
    audible = np.flatnonzero(level > max(0.00014, level.max() * 0.009))
    if not len(audible) or not np.isfinite(x).all():
        raise ValueError("No speech")
    x = np.pad(x, (lead * ms, tail * ms))
    x = x[audible[0] * window : (audible[-1] + 1) * window + (lead + tail) * ms]
    ramp = min(4 * ms, len(x) // 6)
    x[:ramp] *= np.linspace(0, 1, ramp)
    x[-ramp:] *= np.linspace(1, 0, ramp)
    loudness = meter.integrated_loudness(np.pad(x, (0, max(0, int(RATE * 0.32) - len(x)))))
    x *= min(10 ** ((-18.8 - loudness) / 20.0), 0.845 / np.max(np.abs(x)))
    return x


# Use one continuous take. A modest pitch shift is common to every line.
# Only faster examples need the additional pitch-preserving tempo filter.
def slowed(x, tempo):
    x = resample_poly(x, 25, 23)
    if tempo >= 0.99:
        return x
    f = av.AudioFrame.from_ndarray(x.astype("f4")[None, :], format="flt", layout="mono")
    f.sample_rate = 24000
    g = av.filter.Graph()
    src = g.add_abuffer(sample_rate=24000, format="flt", layout="mono", time_base="1/24000")
    sink = g.add("abuffersink")
    g.link_nodes(src, g.add("atempo", args=f"{tempo:.3f}"), sink)
    g.configure()
    src.push(f)
    src.push(None)
    out = []
    while True:
        try:
            out.append(sink.pull().to_ndarray().ravel())
        except (av.error.EOFError, av.error.BlockingIOError):
            break
    return np.concatenate(out)


def tempo_for(n, length):
    if n <= 2:
        return 1
    # Measured duration without most of the recording-room lead and tail
    return min(1, max(0.815, (length - 0.10) * (2.04 / 0.92) / n))


def encode(x, bitrate=48):
    e = lameenc.Encoder()
    e.set_bit_rate(bitrate)
    e.set_in_sample_rate(RATE)
    e.set_channels(1)
    e.set_quality(1)
    return bytes(e.encode(np.rint(x * 32767).astype("<i2").tobytes())) + bytes(e.flush())


def master(cfg):
    script = dialogue()
    cfg.output.mkdir(parents=True, exist_ok=True)
    cfg.state.mkdir(parents=True, exist_ok=True)
    completed = 0
    selection = cfg.subset.read_text().split() if cfg.subset else script
    for k in selection:
        src = cfg.takes / (k + ".wav")
        note = src.with_suffix(".txt")
        if not note.exists() or not src.exists():
            continue
        assert json.loads(note.read_text())[0] == script[k], k
        dest = cfg.output / (k + ".mp3")
        log = cfg.state / (k + ".json")
        if dest.is_file() and log.is_file() and src.stat().st_mtime_ns < log.stat().st_mtime_ns:
            continue
        raw, rate = sf.read(src)
        assert rate == RATE and raw.ndim == 1, k
        try:
            words = len(script[k].split())
            natural_length = len(clean(raw)) / RATE
            tempo = tempo_for(words, natural_length)
            x = clean(slowed(raw, tempo))
        except ValueError:
            print("Empty performance", k)
            continue
        bitrate = 48 if words <= 2 or k.startswith("friend-") else 40
        mp3 = encode(x, bitrate)
        tmp = dest.with_suffix(".part")
        tmp.write_bytes(mp3)
        os.replace(tmp, dest)
        log.write_text(
            json.dumps(
                dict(
                    key=k,
                    raw=len(raw) / RATE,
                    length=len(x) / RATE,
                    n=words,
                    tempo=tempo,
                    rate=bitrate,
                    sha=sha256(mp3).hexdigest(),
                    peak=float(np.max(np.abs(x))),
                )
            )
        )
        completed += 1
    print("Mastered", completed, "takes")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("takes", type=Path)
    p.add_argument("state", type=Path)
    p.add_argument("--output", type=Path, default=root / "public/mia")
    p.add_argument("--subset", type=Path)
    master(p.parse_args())
