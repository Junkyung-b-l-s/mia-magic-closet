import { useRef, useState, useCallback } from "react";
import { cancelAnalysis } from "./assess";
import type { Comparison } from "./hearing";
import { breath, playRecording, playPrize, lines, quiet, say } from "./sound";
import { replayMode, type Recording, waveform } from "./recording";

export type Speaker = "me" | "mia" | "both" | "echo";
type Pair = Comparison & { key: string };
type Display = ReturnType<typeof waveform> & { example?: string; pair?: Pair };
export function useReview() {
  const take = useRef<Recording>();
  const [review, show] = useState<Display>();
  const [playing, mark] = useState<Speaker>();
  const serial = useRef(0);
  const win = useRef(false);
  const award = () => {
    win.current = true;
  };
  const queued = useRef(false);
  const halt = useCallback(() => {
    ++serial.current;
    mark(undefined);
    quiet();
  }, []);
  const forget = useCallback(() => {
    cancelAnalysis();
    win.current = false;
    queued.current = false;
    take.current?.samples.fill(0);
    take.current = undefined;
    show(undefined);
  }, []);
  function remember(clip?: Recording, example?: string, mayAutoPlay = true, pair?: Pair) {
    if (!clip) return;
    forget();
    take.current = clip;
    show({ ...waveform(clip), pair, example: example && lines[example] ? example : undefined });
    queued.current = mayAutoPlay && replayMode() === "auto";
  }
  // When the child confirms by touch, offer the model without treating the tap as speech.
  function helpReplay(key: string, word: string, isolated: boolean) {
    const clip = take.current;
    if (!clip || !lines[key]) return;
    const seconds = clip.samples.length / clip.rate;
    const pair = isolated && seconds <= 1.9 ? { key, word, from: 0, to: seconds } : undefined;
    show({ ...waveform(clip), example: key, pair });
  }
  async function play(who: Speaker) {
    const clip = take.current;
    if (!clip) return false;
    const token = ++serial.current;
    mark(who);
    if (who === "me") await playRecording(clip);
    else if (who === "echo" && replayMode() !== "off") await playRecording(clip, "shell");
    else if (who === "both" && review?.pair) {
      const { key, from, to } = review.pair;
      await playRecording({
        rate: clip.rate,
        samples: clip.samples.subarray(Math.floor(from * clip.rate), Math.ceil(to * clip.rate)),
      });
      if (token !== serial.current) return false;
      await breath();
      if (token !== serial.current) return false;
      await say(key, true, 0.89);
    } else if (review?.example) await say(review.example, true);
    if (token !== serial.current) return false;
    mark(undefined);
    return true;
  }
  async function speak(ids: string | string[], sound: boolean) {
    const prize = win.current,
      automatic = queued.current;
    win.current = false;
    queued.current = false;
    if (prize && sound && !(await playPrize())) return;
    if (automatic) {
      if (sound && !(await play("me"))) return;
    }
    await say(ids, sound);
  }
  return { award, review, playing, play, remember, speak, halt, forget, helpReplay };
}
