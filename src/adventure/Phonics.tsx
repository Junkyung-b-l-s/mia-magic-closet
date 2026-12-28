import { useEffect, useRef, useState } from "react";
import { cue } from "../phonetics";
import { Sheet } from "../Closet";
import { Icon } from "../Icon";
import { quiet, say } from "../sound";
import { Token } from "./Artwork";
import { keyOf, type Card } from "./world";
import groups from "./phonics.json" with { type: "json" };
import "./phonics.css";

export const soundsFor = (word: string) => (groups as Record<string, string[][]>)[word] ?? [];
const ipa: Record<string, string> = { r: "ɹ", i: "ɪ", oo: "u", ng: "ŋ", ll: "l" };
const guide: Record<string, string> = {
  sh: "조용히 하듯 입술을 모으고 바람을 내요.",
  th: "혀끝을 살짝 내밀고 바람을 내요.",
  thv: "혀끝을 살짝 내밀고 목을 울려요.",
  ch: "혀끝으로 바람을 막았다가 톡 터뜨려요.",
  j: "혀끝을 떼면서 목을 울려요.",
  ee: "웃을 때처럼 입꼬리를 옆으로 당겨요.",
  a: "입을 옆으로 벌리고 아래턱을 내려요.",
  oa: "입을 조금 열었다가 둥글게 모아요.",
};
export function SoundButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button className="q-sound-it" aria-label="Phonics" disabled={disabled} onClick={onClick}>
      <span className="q-blocks" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Phonics
    </button>
  );
}
export function Phonics({ card, close, record }: { card: Card; close: () => void; record: () => void }) {
  const units = soundsFor(card.word);
  const full = keyOf(card, 0);
  const [tile, light] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [focus, select] = useState<number>();
  const serial = useRef(0);
  function stop() {
    serial.current++;
    quiet();
    light(-1);
    setPlaying(false);
  }
  function play(which?: number) {
    const token = ++serial.current;
    const sequence = [...units.map(([, id]) => "phonics-" + id), full];
    select(which);
    setPlaying(true);
    void say(which === undefined ? sequence : [sequence[which]], true, 1, (i) => {
      if (token === serial.current) light(which ?? i);
    }).finally(() => {
      if (token !== serial.current) return;
      light(-1);
      setPlaying(false);
    });
  }
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hidden);
    if (!document.hidden) play();
    return () => {
      serial.current++;
      quiet();
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [full]);
  const selected = focus === undefined ? undefined : units[focus]?.[1];
  const tip = selected && (guide[selected] || cue(ipa[selected] ?? selected));
  return (
    <Sheet
      name="q-sounds"
      title="Sound it out"
      close={() => {
        stop();
        close();
      }}
    >
      <div className="q-spell">
        <button
          className="q-spell-word"
          aria-label={"Hear " + card.word + " together"}
          data-on={tile === units.length || undefined}
          onClick={() => play(units.length)}
        >
          <Token word={card.word} />
          <span>
            {card.word}
            <small lang="ko">{card.meaning}</small>
          </span>
          <Icon name="sound" size={26} />
        </button>
        <div className="q-tiles" role="group" aria-label="Sounds in order">
          {units.map(([letters], i) => (
            <button
              key={i}
              className="q-letter"
              aria-label={"Sound " + (i + 1) + " " + letters}
              aria-pressed={tile === i}
              onClick={() => play(i)}
            >
              <span>{letters}</span>
              <i aria-hidden="true" />
            </button>
          ))}
        </div>
        <p lang="ko">{tip || "한 칸씩 눌러 듣고, 이어서 말해 봐요."}</p>
        <div className="q-spell-actions">
          <button
            onClick={() => (playing ? stop() : play())}
            aria-label={playing ? "Stop sounds" : "Blend sounds"}
          >
            <Icon name={playing ? "mute" : "repeat"} size={21} />
            {playing ? "Stop" : "Blend"}
          </button>
          <button
            onClick={() => {
              stop();
              record();
            }}
            aria-label="My turn"
          >
            <Icon name="mic" size={21} />
            My turn
          </button>
        </div>
      </div>
    </Sheet>
  );
}
