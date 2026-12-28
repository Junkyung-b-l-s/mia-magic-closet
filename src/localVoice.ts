import type { Model, KaldiRecognizer } from "vosk-browser";
import runtime from "vosk-browser/dist/vosk.js?url";
import { VoiceTake, type Recording } from "./recording";
import { MicLevel } from "./mic";
import { grammar } from "./words";
import { patient, speechReadyMs } from "./pacing";
import { ListeningTurn, caption, type Heard, type Token, type Readiness } from "./turn";

type Library = typeof import("vosk-browser");
type Change = (phase: "preparing" | "listening") => void;
const modelFile = "/models/vosk-en-us-0.15.tar.gz";

let loading: Promise<Model> | undefined;
export function prepare() {
  if (loading) return loading;
  loading = new Promise<Model>((resolve, reject) => {
    let current: Model | undefined;
    let settled = false;
    const timer = window.setTimeout(fail, 35000);
    function fail() {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      current?.terminate();
      reject(new Error("model"));
    }
    function init() {
      if (settled) return;
      try {
        const lib = (window as Window & { Vosk?: Library }).Vosk;
        if (!lib) return fail();
        current = new lib.Model(new URL(modelFile, location.href).href, -2);
        current.on("error", fail);
        current.on("load", (msg) => {
          if (settled) return;
          if (msg.event === "load" && msg.result) {
            settled = true;
            clearTimeout(timer);
            resolve(current!);
          } else fail();
        });
      } catch {
        fail();
      }
    }
    if ("Vosk" in window) return init();
    const script = document.createElement("script");
    script.src = runtime;
    script.onload = init;
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

/** One browser-only recognition window. Stop tracks on every exit, including a late permission response. */
export async function listenLocal(
  ids: string[],
  signal: AbortSignal,
  change: Change,
  level: (n: number) => void,
  show: (text: string) => void,
  done: AbortSignal,
  beginTake?: () => void,
  design?: { grammar: string; valid: (text: string) => Readiness },
  story?: { easy: boolean; longer?: boolean; onVoice: () => void; rescue?: boolean },
) {
  change("preparing");
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw new Error("unsupported");
  const ctx = new AudioContext();
  const take = beginTake ? new VoiceTake(ctx.sampleRate, beginTake) : undefined;
  let stream: MediaStream | undefined;
  let node: AudioWorkletNode | undefined;
  let rec: KaldiRecognizer | undefined;
  let timer: number | undefined;
  let finished = false;
  let finishNow: (() => void) | undefined;
  let interval: number | undefined;
  let fail: ((error: Error) => void) | undefined;
  function release() {
    if (finished) return;
    finished = true;
    take?.clear();
    if (node) {
      node.port.onmessage = null;
      node.disconnect();
    }
    stream?.getTracks().forEach((track) => {
      track.onended = null;
      if (track.readyState !== "ended") track.stop();
    });
    clearTimeout(timer);
    clearInterval(interval);
    if (finishNow) done.removeEventListener("abort", finishNow);
    rec?.remove();
    void ctx.close().catch(() => {});
    level(0);
  }
  const abort = () => {
    release();
    fail?.(new DOMException("Stopped", "AbortError"));
  };
  // Permission prompts and a suspended audio context can otherwise wait indefinitely.
  function bounded<T>(pending: Promise<T>, limit: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      fail = reject;
      timer = window.setTimeout(() => reject(new Error("timeout")), limit);
      pending.then(resolve, reject);
    }).finally(() => {
      clearTimeout(timer);
      fail = undefined;
    });
  }
  try {
    if (signal.aborted) throw new DOMException("Stopped", "AbortError");
    signal.addEventListener("abort", abort, { once: true });
    const [model] = await bounded(
      Promise.all([prepare(), ctx.resume(), ctx.audioWorklet.addModule("/voice-input.js")]),
      37000,
    );
    if (signal.aborted) throw new DOMException("Stopped", "AbortError");
    const permission = navigator.mediaDevices
      .getUserMedia({
        audio: { channelCount: 1, noiseSuppression: true, autoGainControl: true, echoCancellation: true },
        video: false,
      })
      .then((input) => {
        if (finished || signal.aborted) {
          input.getTracks().forEach((track) => track.stop());
          throw new DOMException("Stopped", "AbortError");
        }
        stream = input;
        return input;
      });
    stream = await bounded(permission, 60000);
    if (signal.aborted) throw new DOMException("Stopped", "AbortError");
    const source = ctx.createMediaStreamSource(stream);
    node = new AudioWorkletNode(ctx, "local-voice");
    rec = new model.KaldiRecognizer(ctx.sampleRate, design?.grammar ?? grammar(ids));
    rec.setWords(true);
    // A brief lead-in lets the decoder align a short initial "I" even on an immediate reply.
    rec.acceptWaveformFloat(new Float32Array(Math.floor(ctx.sampleRate * 0.22)), ctx.sampleRate);
    return await new Promise<Heard & { clip?: Recording; tokens: Token[]; voiced: boolean }>(
      (resolve, reject) => {
        fail = reject;
        const mic = story?.rescue ? new MicLevel(ctx.sampleRate) : undefined;
        const turn = new ListeningTurn(
          ids,
          patient(),
          design?.valid,
          story?.easy,
          story?.longer,
          story?.rescue,
        );
        let closing = false;
        let previous = "";
        const start = performance.now();
        const elapsed = () => performance.now() - start;
        const report = () => {
          if (finished) return;
          const text = caption(turn.text);
          if (previous !== text) show((previous = text));
        };
        const complete = () => {
          if (finished) return;
          const heard = turn.result();
          resolve({
            ...heard,
            tokens: mic && !mic.speechLike ? [] : turn.confirmed,
            voiced: turn.hasSpeech,
            clip:
              mic && !mic.speechLike
                ? undefined
                : take?.finish(heard.text ? 65 : story && turn.hasSpeech ? speechReadyMs : 200),
          });
        };
        const end = () => {
          if (closing || finished) return;
          closing = true;
          clearInterval(interval);
          node!.port.onmessage = null;
          stream?.getTracks().forEach((track) => {
            track.onended = null;
            track.stop();
          });
          // Only the decoder can confirm words. A partial alone must never earn stars.
          timer = window.setTimeout(complete, 2300);
          rec!.retrieveFinalResult();
        };
        finishNow = end;
        done.addEventListener("abort", end, { once: true });
        rec!.on("error", () => reject(new Error("model")));
        rec!.on("partialresult", (event) => {
          if (event.event !== "partialresult" || closing || finished) return;
          turn.partial(elapsed(), event.result.partial);
          report();
        });
        rec!.on("result", (event) => {
          if (event.event !== "result" || finished) return;
          turn.segment(elapsed(), event.result);
          report();
          if (closing) {
            // An endpoint may already be in the worker queue just ahead of the explicit flush.
            clearTimeout(timer);
            timer = window.setTimeout(complete, 100);
          }
        });
        stream!.getAudioTracks()[0].onended = () => reject(new Error("ended"));
        node!.port.onmessage = (event) => {
          const frames = event.data as Float32Array;
          const rms = Math.sqrt(frames.reduce((sum, sample) => sum + sample * sample, 0) / frames.length);
          const raw = take && mic ? frames.slice() : frames;
          const levelForSpeech = mic?.process(frames, rms) ?? rms;
          level(Math.min(1, levelForSpeech * 16));
          const ready = turn.hasSpeech;
          turn.hear(elapsed(), levelForSpeech, (1000 * frames.length) / ctx.sampleRate, mic?.speechLike);
          if (!ready && turn.hasSpeech) story?.onVoice();
          // Keep only the short lead-in until real speech starts. A running
          // fan must not fill the replay with the entire waiting period.
          take?.push(raw, mic && !mic.speechLike ? 0 : levelForSpeech);
          rec!.acceptWaveformFloat(frames, ctx.sampleRate);
        };
        source.connect(node!);
        node!.connect(ctx.destination);
        change("listening");
        interval = window.setInterval(() => {
          if (turn.due(elapsed())) end();
        }, 95);
      },
    );
  } finally {
    signal.removeEventListener("abort", abort);
    release();
  }
}
