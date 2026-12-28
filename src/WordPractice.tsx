import { useEffect, useRef, useState } from "react";
import { type ReviewCard, reviewTake } from "./reviewWords";
import { type Take, localDay } from "./growth";
import { Sheet, Picture } from "./Closet";
import { Icon, Star } from "./Icon";
import { Phonics, SoundButton } from "./adventure/Phonics";
import { useFlow } from "./adventure/useFlow";
import { Token } from "./adventure/Artwork";
import { Radio } from "./TalkButton";
import { useTalk } from "./useTalk";
import { caption } from "./turn";
import { lines } from "./sound";
import { Prize } from "./Prize";
import type { Reply } from "./adventure/speech";

type Props = {
  cards: ReviewCard[];
  stars: number;
  sound: boolean;
  close: () => void;
  extend: () => void;
  submit: (card: ReviewCard, take?: Take, uncertain?: boolean) => boolean;
};

// A small optional recall break. Story, stars from a prior scene, its
// countdown and its automatic level cannot be consumed by this activity.
export function WordPractice({ cards, stars, sound, close, submit, extend }: Props) {
  const [index, move] = useState(0);
  const card = cards[index];
  const talk = useTalk();
  const flow = useFlow();
  const [sounds, showSounds] = useState(false);
  const [shown, reveal] = useState(false);
  const [missed, miss] = useState(false);
  const [answer, show] = useState<Reply>();
  const [gain, credit] = useState(0);
  const [cheer, celebrate] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    if (!cheer) return;
    const timer = setTimeout(() => celebrate(0), 1650);
    return () => clearTimeout(timer);
  }, [cheer]);
  const offerMore = gain === 1;
  const example = card.card ? card.example : offerMore ? card.sentence : card.example;
  const label = lines[example];
  const assisted = shown || !!(card?.prior.peek && localDay(card.prior.peek) === localDay(Date.now()));
  function leave() {
    flow.stay();
    generation.current++;
    talk.discard();
    close();
  }
  function next() {
    flow.stay();
    generation.current++;
    talk.discard();
    if (index + 1 === cards.length) {
      close();
      return;
    }
    move(index + 1);
    show(undefined);
    miss(false);
    reveal(false);
    credit(0);
    celebrate(0);
  }
  function listen() {
    flow.stay();
    talk.stop();
    if (!answer) {
      submit(card);
      reveal(true);
    }
    void talk.speak(
      offerMore && !card.card ? card.sentence : card.step ? [card.wordKey, card.example] : card.wordKey,
      true,
    );
  }
  function record() {
    flow.stay();
    const id = ++generation.current;
    void talk.adventure(
      {
        grammar: card.grammar,
        valid: card.valid,
        assess: card.assess,
        canRetry: card.canRetry,
        target: () => ({ word: card.word, wordKey: card.wordKey, example }),
        received: (reply, _sample, voiced) => {
          if (document.hidden || id !== generation.current) return;
          if (!reply || (reply.keyOnly && !card.card)) {
            if (voiced && !answer) {
              miss(true);
              if (card.card) flow.follow(talk.speak(card.wordKey, sound), next, true);
            }
            return;
          }
          if (!answer) {
            const first = reviewTake(card, reply, assisted, Date.now());
            if (submit(card, first, missed || !!reply.keyOnly)) {
              const value = first.sentence ? 2 : 1;
              credit(value);
              celebrate(value);
              talk.award();
            }
          } else if (offerMore && reply.form === "sentence") {
            // The extra star is just an award. The first recall and its date are final.
            extend();
            credit(2);
            celebrate(1);
            talk.award();
          }
          show(reply);
          if (card.card) flow.follow(talk.speak("friend-wonderful", sound), next);
          else void talk.speak(reply.form === "sentence" ? "wonderful" : card.sentence, sound);
        },
      },
      sound,
    );
  }
  const success = !!answer;
  return (
    <Sheet
      name="q-review"
      title="Remember?"
      close={leave}
      tools={
        <span className="wallet" aria-label="Stars">
          <Star count={stars} />
        </span>
      }
    >
      <div className="g-questions">
        <div className="g-picture quest-stage">
          {card.card && (
            <SoundButton
              disabled={talk.phase !== "idle"}
              onClick={() => {
                flow.stay();
                talk.stop();
                if (!answer) {
                  submit(card);
                  reveal(true);
                }
                showSounds(true);
              }}
            />
          )}
          <span className="g-count">
            {index + 1} / {cards.length}
          </span>
          {card.card ? <Token word={card.word} /> : card.item ? <Picture item={card.item} /> : null}
          {gain > 0 && (
            <span className="g-win" role="status">
              <Icon name="star" size={17} /> +{gain}
            </span>
          )}
        </div>
        <div className="g-answer">
          <span lang="ko">
            {card.card && success
              ? "잘했어!"
              : offerMore
                ? "문장으로 이어서 말해 볼까?"
                : success
                  ? "한 번 더 말해 봐도 좋아요"
                  : shown
                    ? "듣고 따라 해 볼까?"
                    : "그림을 보고 먼저 말해 볼까?"}
          </span>
          <button disabled={talk.phase !== "idle"} onClick={listen} aria-label="Hear the answer">
            {offerMore && !card.card ? (
              label
            ) : success ? (
              caption(answer.approx ? card.word : answer.heard)
            ) : shown ? (
              label
            ) : (
              <>
                <Icon name="sound" size={22} /> Need a hint?
              </>
            )}
          </button>
        </div>
        <Radio
          talk={talk}
          start={record}
          listen={listen}
          skip={next}
          hold={flow.stay}
          advance={flow.action}
          cue={
            card.card && success
              ? "Wonderful!"
              : card.card && missed
                ? "Together!"
                : offerMore
                  ? "Say more  +1 ★"
                  : success
                    ? answer.form === "sentence"
                      ? "Wonderful!"
                      : "Nice work!"
                    : missed
                      ? "Try again or tap Next"
                      : card.step >= 2
                        ? "Try a sentence!"
                        : "Your turn!"
          }
        />
      </div>
      {sounds && card.card && (
        <Phonics
          card={card.card}
          close={() => showSounds(false)}
          record={() => {
            showSounds(false);
            record();
          }}
        />
      )}
      {!!cheer && <Prize count={cheer} />}
    </Sheet>
  );
}
