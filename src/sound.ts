import { closetLines } from "./dialogue";
import { voiceRate } from "./pacing";
import { lineIndex } from "./adventure/world";
import reactions from "./adventure/cues.json" with { type: "json" };

export const lines: Record<string, string> = { ...closetLines, ...lineIndex, ...reactions };
let player: HTMLAudioElement | undefined;
let cancel: (() => void) | undefined;
let generation = 0;
let playing = "";
const listeners = new Set<() => void>();
export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function activeClip() {
  return playing;
}
function updateClip(key: string) {
  playing = key;
  for (const listener of listeners) listener();
}

export function quiet() {
  ++generation;
  player?.pause();
  cancel?.();
}

export function position(id: string) {
  return playing === id && player && !player.paused ? Math.round(player.currentTime * 1000) : -1;
}

const isSound = (id: string) => /^phonics-[a-z]+(?:-[a-z]+)?$/.test(id);
const isStory = (id: string) => id.startsWith("trail-") || id.startsWith("friend-");
// Adventure is recorded at the learning tempo. Stretching an already slow
// young voice a second time makes consonants and breaths flutter.
export function narrationRate(id: string, speed: number, factor = 1) {
  if (isSound(id)) return 1;
  if (isStory(id)) return Math.max(0.82, (speed < 0.75 ? 0.88 : speed === 0.75 ? 1 : 1.1) * factor);
  return Math.max(0.58, speed * factor);
}
function playOne(id: string, rate: number) {
  return new Promise<void>((resolve) => {
    if (!lines[id] && !isSound(id)) return resolve();
    const audio = (player ??= new Audio());
    const done = () => {
      if (cancel !== done) return;
      clearTimeout(timer);
      audio.onended = audio.onerror = null;
      cancel = undefined;
      updateClip("");
      resolve();
    };
    cancel = done;
    updateClip(id);
    const timer = window.setTimeout(() => {
      audio.pause();
      done();
    }, 18000 / rate);
    audio.defaultPlaybackRate = rate;
    audio.preload = "auto";
    audio.src = isSound(id) ? "/sounds/phonics/" + id.slice(8) + ".mp3" : "/mia/" + id + ".mp3";
    audio.preservesPitch = true;
    audio.playbackRate = rate;
    audio.onended = audio.onerror = done;
    audio.play().catch(done);
  });
}

export function breath(delay?: number) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      if (cancel === done) cancel = undefined;
      resolve();
    };
    const timer = window.setTimeout(done, delay ?? (voiceRate() < 1 ? 430 : 230));
    cancel = done;
  });
}

export async function say(
  ids: string | string[],
  enabled: boolean,
  factor = 1,
  onClip?: (index: number) => void,
) {
  quiet();
  if (!enabled) return;
  const now = generation;
  const speed = voiceRate();
  const queue = [ids].flat();
  for (const [i, id] of queue.entries()) {
    if (now !== generation) return;
    if (i > 0) {
      const blending = isSound(queue[i - 1]);
      await breath(blending ? (isSound(id) ? 165 : 400) : isStory(id) ? 285 : undefined);
    }
    if (now !== generation) return;
    onClip?.(i);
    await playOne(id, narrationRate(id, speed, factor));
  }
}

export function playPrize() {
  quiet();
  const id = generation;
  return new Promise<boolean>((resolve) => {
    const audio = document.createElement("audio");
    audio.src = "/mia/prize.mp3";
    audio.volume = 0.84;
    const finish = () => {
      if (cancel !== finish) return;
      clearTimeout(timer);
      cancel = undefined;
      audio.onended = audio.onerror = null;
      audio.pause();
      resolve(id === generation);
    };
    cancel = finish;
    audio.onended = audio.onerror = finish;
    const timer = window.setTimeout(finish, 3200);
    audio.play().catch(finish);
  });
}

/** My voice always plays the original. A tap on Echo changes only this playback. */
export function playRecording(clip: import("./recording").Recording, effect?: "shell") {
  quiet();
  const id = generation;
  return new Promise<boolean>((resolve) => {
    let ctx: AudioContext | undefined;
    let sound: AudioBufferSourceNode | undefined;
    let timer: number | undefined;
    const finish = () => {
      if (cancel !== finish) return;
      cancel = undefined;
      clearTimeout(timer);
      if (sound) {
        sound.onended = null;
        try {
          sound.stop();
        } catch {}
        sound.disconnect();
        sound.buffer = null;
      }
      void ctx?.close().catch(() => {});
      resolve(id === generation);
    };
    cancel = finish;
    try {
      ctx = new AudioContext();
      const buffer = ctx.createBuffer(1, clip.samples.length, clip.rate);
      buffer.getChannelData(0).set(clip.samples);
      sound = ctx.createBufferSource();
      sound.buffer = buffer;
      let peak = 0;
      for (const value of clip.samples) peak = Math.max(peak, Math.abs(value));
      const speaker = ctx.createGain();
      speaker.gain.value = peak > 0.003 ? Math.min(3.5, Math.max(1, 0.46 / peak)) : 1;
      speaker.connect(ctx.destination);
      if (effect === "shell") {
        // Mix a light slapback delay with the pitched voice on the playback
        // graph only. Keep the original samples for comparison and scoring.
        sound.playbackRate.value = 1.21;
        const dry = ctx.createGain(),
          delay = ctx.createDelay(0.3),
          tail = ctx.createGain();
        dry.gain.value = 0.84;
        delay.delayTime.value = 0.155;
        tail.gain.value = 0.16;
        sound.connect(dry).connect(speaker);
        sound.connect(delay).connect(tail).connect(speaker);
        sound.onended = () => {
          if (cancel === finish) {
            clearTimeout(timer);
            timer = window.setTimeout(finish, 180);
          }
        };
      } else {
        sound.connect(speaker);
        sound.onended = finish;
      }
      timer = window.setTimeout(finish, buffer.duration * 1000 + 1400);
      sound.start();
      void ctx.resume().catch(finish);
    } catch {
      finish();
    }
  });
}
