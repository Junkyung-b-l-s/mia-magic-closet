import { emblems as icons } from "./print";
import { useEffect, useRef, useState } from "react";
import { Sheet } from "./Closet";
import { Icon, Star } from "./Icon";
import { Princess } from "./Princess";
import { useTalk } from "./useTalk";
import { Replay } from "./Replay";
import { ListeningControls, Caption } from "./TalkButton";
import {
  completeDesign,
  designGrammar,
  colors,
  describe,
  line,
  motifs,
  places,
  slots,
  type Kind,
  type Spec,
} from "./design";
import { label } from "./items";
import { collected, studioPrices, type State } from "./wardrobe";
import type { Piece, StudioState } from "./useStudio";
import "./studio.css";

const picture: Record<Kind, string> = {
  dress: "dress-blue",
  crown: "crown-gold",
  wand: "wand-star",
  necklace: "necklace-heart",
  wings: "wings-fairy",
  place: "place-garden",
};
const sceneIcons = ["🏰", "🏝️", "🌷", "🌲", "🏛️", "🌤️", "🌊", "🪩", "🏔️", "⛲", "🪐", "🌼"];
function Swipe({ type, chosen, pick }: { type: keyof Spec; chosen: string; pick: (value: string) => void }) {
  const options =
    type === "slot" ? slots : type === "color" ? Object.keys(colors) : type === "scene" ? places : motifs;
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rail.current,
      selected = el?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && selected) {
      const center = () => {
        const left = selected.offsetLeft;
        if (left < el.scrollLeft || left + selected.offsetWidth > el.scrollLeft + el.clientWidth)
          el.scrollLeft = left - (el.clientWidth - selected.offsetWidth) / 2;
      };
      center();
      const resized = new ResizeObserver(center);
      resized.observe(el);
      return () => resized.disconnect();
    }
  }, [chosen]);
  const more = (direction: number) =>
    rail.current?.scrollBy({
      left: direction * rail.current.clientWidth * 0.8,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  const name = { slot: "Item", scene: "Place", color: "Color", motif: "Pattern" }[type];
  return (
    <div className={"design-rail " + type} role="group" aria-label={name}>
      <button aria-label={"Previous " + name} onClick={() => more(-1)}>
        <Icon name="prev" size={16} />
      </button>
      <div ref={rail}>
        {options.map((option, i) => {
          const key = option as Kind;
          const title = option === "place" ? "Scene" : label(option);
          return (
            <button
              key={option}
              aria-pressed={option === chosen}
              aria-label={title}
              onClick={() => pick(option)}
            >
              {type === "slot" ? (
                <img alt="" src={(option === "place" ? "/places/" : "/outfits/") + picture[key] + ".webp"} />
              ) : type === "color" ? (
                <i
                  style={{
                    background:
                      option === "rainbow"
                        ? "linear-gradient(125deg,#f55778,#fda936,#f9e562,#43c991,#649deb,#9c52cc)"
                        : colors[option as keyof typeof colors],
                  }}
                />
              ) : (
                <span aria-hidden>{(type === "scene" ? sceneIcons : icons)[i]}</span>
              )}
              <b>{title}</b>
            </button>
          );
        })}
      </div>
      <button aria-label={"More " + name} onClick={() => more(1)}>
        <Icon name="next" size={16} />
      </button>
    </div>
  );
}

export function Studio({
  studio,
  state,
  buy,
  wearing,
  sound,
  close,
}: {
  studio: StudioState;
  state: State;
  buy: (p: Piece) => boolean;
  wearing: State["wearing"];
  sound: boolean;
  close: () => void;
}) {
  const { job, pieces, custom } = studio;
  const talk = useTalk();
  const spec = talk.live ? describe(talk.live, studio.spec).spec : studio.spec;
  const [rack, toRack] = useState(false);
  const [chosen, show] = useState<string>();
  const [speech, setSpeech] = useState("");
  const [remove, confirm] = useState(false);
  const [error, problem] = useState("");
  const current = job?.kind === "ready" ? job.id : chosen;
  const selection = pieces.find((i) => i.id === current);
  const busy = job?.kind === "making";
  const cost = selection && !collected(state, selection) ? (selection.price ?? 0) : 0;
  const display = selection ? { ...custom, [selection.spec.slot]: selection } : custom;
  const isWorn = selection && custom[selection.spec.slot]?.id === selection.id;
  const active = talk.phase !== "idle";
  function select(p?: Piece) {
    if (!busy) studio.stop();
    talk.discard();
    confirm(false);
    problem("");
    show(p?.id);
    toRack(false);
    setSpeech("");
    if (p) studio.describe(p.spec);
  }
  function library() {
    select();
    toRack(true);
  }
  function edit(patch: Partial<Spec>) {
    talk.discard();
    setSpeech("");
    if (job?.kind === "problem") studio.stop();
    studio.describe({ ...spec, ...patch });
  }
  function listen() {
    if (active) {
      talk.discard();
      return;
    }
    setSpeech("");
    if (job?.kind === "problem") studio.stop();
    void talk.design(
      {
        grammar: designGrammar,
        valid: completeDesign,
        canSubmit: (phrase) => describe(phrase).found,
        received: (text) => {
          const result = describe(text, spec);
          if (result.found) {
            studio.describe(result.spec);
            setSpeech("“" + label(text.replace(/\[unk\]/g, "…")) + "”");
          } else setSpeech("Tap a picture or try again.");
        },
      },
      sound,
    );
  }
  const saved = selection && job?.kind === "ready";
  return (
    <Sheet
      name="studio"
      title="Magic studio"
      close={close}
      tools={
        <div className="design-tabs">
          <button aria-pressed={!rack && !selection} disabled={busy} onClick={() => select()}>
            Create
          </button>
          <button aria-pressed={!!(rack || selection)} disabled={busy} onClick={library}>
            My designs {pieces.length || ""}
          </button>
        </div>
      }
    >
      <section className="atelier">
        <div className="atelier-preview" data-pose={saved ? "happy" : talk.phase}>
          <Princess wearing={wearing} custom={display} />
          {busy && (
            <div className="weaving">
              <Icon name="wand" size={35} />
            </div>
          )}
          <Replay talk={talk} />
        </div>
        <div className="design-controls">
          {busy ? (
            <div className="painting">
              <div className="palette-sparks">
                <Icon name="sparkle" size={52} />
              </div>
              <h3>Making magic…</h3>
              <p>{line(job.spec)}</p>
              <p lang="ko">다른 놀이를 해도 괜찮아요. 다 만들면 지팡이에 별이 떠요.</p>
              <button className="primary" onClick={close}>
                Keep playing
              </button>
              <button className="studio-link" onClick={studio.stop}>
                Cancel
              </button>
            </div>
          ) : rack ? (
            <div className="design-shelf">
              {pieces.length === 0 ? (
                <div className="empty-studio">
                  <Icon name="wand" size={56} />
                  <h3>Make your first design!</h3>
                  <button className="primary" onClick={() => select()}>
                    Let’s make one
                  </button>
                </div>
              ) : (
                pieces.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => select(p)}
                    aria-pressed={custom[p.spec.slot]?.id === p.id}
                  >
                    <img data-kind={p.spec.slot} src={p.url} alt="" />
                    <b>
                      {label(p.spec.color + " " + (p.spec.slot === "place" ? p.spec.scene : p.spec.slot))}
                    </b>
                    {!collected(state, p) && <span className="design-tag">★ {p.price}</span>}
                    {custom[p.spec.slot]?.id === p.id && <Icon name="check" size={20} />}
                  </button>
                ))
              )}
            </div>
          ) : selection ? (
            <div className="design-result">
              <h3>{saved ? "Look what you made!" : "Made by me"}</h3>
              <img
                data-kind={selection.spec.slot}
                src={selection.url}
                alt={
                  "My " + selection.spec.color + " " + selection.spec.slot + " with " + selection.spec.motif
                }
              />
              <p>{line(selection.spec)}</p>
              {selection.temporary && (
                <p lang="ko" role="alert">
                  이 기기에 저장하지 못했어요. 미리 보기만 가능해요. 별은 쓰지 않아요.
                </p>
              )}
              {!remove ? (
                <>
                  {cost > 0 ? (
                    <>
                      <div className="design-price">
                        <span>
                          My stars <Star count={state.stars} />
                        </span>
                        {state.stars < cost && (
                          <span>
                            {cost - state.stars} more {cost - state.stars === 1 ? "star" : "stars"}
                          </span>
                        )}
                      </div>
                      <button
                        className="primary"
                        disabled={state.stars < cost || !!selection.temporary}
                        onClick={() => {
                          if (buy(selection)) close();
                          else problem("Could not save this design. You still have your stars.");
                        }}
                      >
                        Keep for <Star count={cost} />
                      </button>
                      {state.stars < cost && (
                        <button className="design-later" onClick={close}>
                          Play to earn stars
                        </button>
                      )}
                      {error && <p role="alert">{error}</p>}
                    </>
                  ) : (
                    <button
                      className="primary"
                      onClick={() => {
                        if (isWorn) studio.takeOff(selection.spec.slot);
                        else studio.wear(selection);
                        close();
                      }}
                    >
                      <Icon name={isWorn ? "repeat" : "check"} />
                      {isWorn ? "Take off" : selection.spec.slot === "place" ? "Go there!" : "Wear it!"}
                    </button>
                  )}
                  <div className="design-ops">
                    <button
                      onClick={() => {
                        studio.describe(selection.spec);
                        select();
                      }}
                    >
                      Make another
                    </button>
                    <button onClick={() => confirm(true)}>Delete</button>
                  </div>
                </>
              ) : (
                <>
                  <p>Delete this design?</p>
                  <div className="design-ops">
                    <button onClick={() => confirm(false)}>Keep it</button>
                    <button
                      onClick={async () => {
                        if (await studio.remove(selection)) library();
                        else problem("Couldn’t delete. Try again.");
                      }}
                    >
                      Yes, delete
                    </button>
                  </div>
                  {error && <p role="alert">{error}</p>}
                </>
              )}
            </div>
          ) : (
            <>
              <h3 className="design-line" aria-live="polite">
                {line(spec)}
              </h3>
              <div className="design-captions" role="status">
                {talk.live ? (
                  <Caption text={talk.live} />
                ) : (
                  talk.notice || speech || (active ? "Take your time…" : "Tell me your idea or tap below.")
                )}
              </div>
              <Swipe type="slot" chosen={spec.slot} pick={(value) => edit({ slot: value as Kind })} />
              {spec.slot === "place" && (
                <Swipe type="scene" chosen={spec.scene} pick={(scene) => edit({ scene })} />
              )}
              <Swipe type="color" chosen={spec.color} pick={(color) => edit({ color })} />
              <Swipe type="motif" chosen={spec.motif} pick={(motif) => edit({ motif })} />
              <div className="make-tools">
                {talk.phase === "listening" ? (
                  <ListeningControls talk={talk} />
                ) : (
                  <button className="primary" onClick={listen} aria-label={active ? "Cancel" : "Say my idea"}>
                    <Icon name={active ? "stop" : "mic"} size={21} />
                    {active ? "Getting ready" : "Say my idea"}
                  </button>
                )}
                {!active && (
                  <button
                    className="primary make"
                    disabled={!studio.enabled}
                    onClick={() => {
                      talk.discard();
                      void studio.make();
                    }}
                  >
                    <Icon name="wand" size={22} />
                    Make it!
                  </button>
                )}
              </div>
              {!studio.enabled ? (
                <p lang="ko" className="send-note">
                  보호자 설정에서 그림 만들기를 켜 주세요.
                </p>
              ) : job?.kind === "problem" ? (
                <p role="alert" className="send-note">
                  {job.text}
                </p>
              ) : (
                <p lang="ko" className="send-note">
                  <b>미리 보기 무료 / 소장 {studioPrices[spec.slot]}별</b>　이 기기에서 만들어요.
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </Sheet>
  );
}
