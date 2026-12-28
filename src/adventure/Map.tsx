import { King } from "./King";
import { Dragon } from "./Dragon";
import { Satchel } from "./Bag";
import { LearningReport } from "../LearningReport";
import { sourceText, dueForReview, localDay } from "../growth";
import { useState } from "react";
import { caption } from "../turn";
import { Sheet } from "../Closet";
import { Icon, Star } from "../Icon";
import { cue } from "../phonetics";
import { say } from "../sound";
import { stages, progressText, type Mode } from "../levels";
import { Animal } from "../Animal";
import {
  world,
  actionCard,
  keyOf,
  pathPins,
  tasks,
  petName,
  allCards,
  regions,
  perRegion,
  dictionary,
} from "./world";
import { Compass, Token, Glimmers } from "./Artwork";
import { unlocked, done, journalCard, type Journey } from "./journey";

export function recommended(game: Journey) {
  const r = game.rounds[game.page];
  if (r && !done(r)) return game.page;
  if (
    game.visits[game.page] &&
    game.page < world.length - 1 &&
    !game.visits[game.page + 1] &&
    unlocked(game, game.page + 1)
  )
    return game.page + 1;
  const next = game.visits.findIndex((n) => !n);
  return next >= 0 ? next : (game.page + 1) % world.length;
}

export function AdventureMap({
  game,
  close,
  begin,
  report,
  shop,
  count,
  ready,
  mute,
  sound,
  stars,
}: {
  game: Journey;
  close: () => void;
  begin: (idx: number, branch?: boolean) => void;
  report: () => void;
  shop: () => void;
  count: number;
  ready: boolean;
  mute: () => void;
  sound: boolean;
  stars: number;
}) {
  const [focus, focusOn] = useState(() => recommended(game));
  const region = Math.floor(focus / perRegion);
  const offset = region * perRegion;
  const pins = pathPins[region];
  // Preserve the bends around buildings on the island. Join the new
  // locations with the same winding path in each map's own coordinates.
  const roads =
    region === 0
      ? [
          "M140 360Q90 233 310 208",
          "M310 208Q450 265 580 146",
          "M580 146Q765 97 830 242",
          "M830 242Q912 379 740 405",
          "M740 405Q580 305 400 410",
        ]
      : pins.slice(1).map(([x, y], i) => {
          const [a, b] = pins[i];
          const bend = i % 2 ? -0.19 : 0.19;
          return `M${a * 10} ${b * 5.62} Q${(x + a) * 5 + (b - y) * 5.62 * bend} ${(y + b) * 2.81 + (x - a) * 10 * bend} ${x * 10} ${y * 5.62}`;
        });
  function moveTo(idx: number) {
    const start = idx * perRegion;
    const resume = game.rounds.findIndex((r, i) => i >= start && i < start + perRegion && r && !done(r));
    const next = game.visits.findIndex((n, i) => i >= start && i < start + perRegion && !n);
    focusOn(resume >= 0 ? resume : next >= 0 ? next : start);
  }
  const ch = world[focus],
    r = game.rounds[focus],
    partial = r && !done(r);
  const [boat, sail] = useState(game.visits[0] % 2 === 1);
  const replay = !!game.visits[focus] && !partial;
  const start = () => begin(focus, !focus ? boat : undefined);
  const used = game.visits.filter((n) => n > 0).length;
  return (
    <section className="q-map" data-region={region} aria-label="Adventure map">
      <div className="q-nav">
        <button className="q-back" aria-label="Back to closet" onClick={close}>
          <Icon name="prev" />
          <Icon name="hanger" />
          <span>Closet</span>
        </button>
        <nav className="q-regions" aria-label="Choose a world">
          {regions.map((title, idx) => (
            <button
              key={title}
              data-zone={["1-6", "7-12", "13-18", "19-24"][idx]}
              aria-pressed={region === idx}
              aria-label={title}
              onClick={() => moveTo(idx)}
            >
              {idx ? (
                <Token word={idx === 1 ? "gift" : idx === 2 ? "compass" : "crown"} />
              ) : (
                <Compass size={29} />
              )}
              <b>{["Island", "Town", "Coast", "Rescue"][idx]}</b>
              <small>
                {idx * perRegion + 1}–{(idx + 1) * perRegion}
              </small>
            </button>
          ))}
        </nav>
        <div className="q-actions">
          <Satchel open={shop} count={count} />
          <button className={ready ? "q-log q-due" : "q-log"} aria-label="My words" onClick={report}>
            <Icon name="book" size={22} />
            <span>My words</span>
          </button>
          <button className="q-quiet" aria-label={sound ? "Mute" : "Sound on"} onClick={mute}>
            <Icon name={sound ? "sound" : "mute"} size={22} />
          </button>
          <div className="wallet" key={stars}>
            <Star count={stars} />
          </div>
        </div>
      </div>
      <div className="q-atlas">
        <div className="q-island">
          <svg viewBox="0 0 1000 562" preserveAspectRatio="none" className="q-road" aria-hidden="true">
            {roads.map((d, i) => (
              <g key={i} className={game.visits[offset + i] ? "lit" : ""}>
                <path d={d} stroke="#55393a88" strokeWidth="10" />
                <path className="line" d={d} strokeWidth="5.7" />
              </g>
            ))}
          </svg>
          <Glimmers count={20} />
          {world.slice(offset, offset + perRegion).map((c, pos) => {
            const i = offset + pos;
            const open = unlocked(game, i),
              best = game.seals[i],
              active = i === focus;
            return (
              <button
                key={c.id}
                className="q-pin"
                aria-pressed={active}
                disabled={!open}
                aria-label={"Chapter " + (i + 1) + " " + c.title}
                onClick={() => {
                  if (active) start();
                  else focusOn(i);
                }}
                style={{ left: pins[pos][0] + "%", top: pins[pos][1] + "%" }}
              >
                <span className="q-medallion">
                  {open ? (
                    <>
                      {c.badge ? (
                        <Token word={c.badge} />
                      ) : c.id === "bloom" || c.id === "picnic" || c.id === "trail" ? (
                        <Token word={c.id === "bloom" ? "flower" : c.id === "picnic" ? "basket" : "tracks"} />
                      ) : (
                        <img src={"/outfits/pet-" + c.guide + ".webp"} alt="" />
                      )}
                    </>
                  ) : (
                    <Icon name="lock" />
                  )}
                  <strong>{i + 1}</strong>
                  {game.visits[i] > 0 && (
                    <span className={"q-stamp " + (best === 5 ? "gold" : "")}>
                      <Icon name={best === 5 ? "crown" : "check"} />
                    </span>
                  )}
                </span>
                {active && <span className="q-tag">{tasks[c.id]}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <footer className="q-map-footer">
        <div className="q-map-detail">
          <div className="q-portrait">
            {ch.id === "cave" ? (
              <King safe={true} />
            ) : ch.id === "express" ? (
              <Dragon which={r?.egg ?? 4} />
            ) : (
              <Animal id={"pet-" + ch.guide} name={petName(ch.guide)} />
            )}
          </div>
          <div>
            <span className="q-eyebrow">
              Chapter {focus + 1} of {world.length}
            </span>
            <h2>{ch.title}</h2>
            <p lang="ko">{ch.ko}</p>
          </div>
        </div>
        {!focus && !partial ? (
          <div className="q-fork" role="group" aria-label="Choose your route">
            <button onClick={() => sail(false)} aria-pressed={!boat}>
              <Token word="bridge" />
              Bridge
            </button>
            <button onClick={() => sail(true)} aria-pressed={boat}>
              <Token word="boat" />
              Boat
            </button>
          </div>
        ) : (
          <div className="q-map-count">
            {partial ? (
              <>
                <Icon name="book" />
                {r.marks.length} / 4
              </>
            ) : (
              <>
                <Icon name="heart" />
                {used} / {world.length}
              </>
            )}
          </div>
        )}
        <button className="q-go" onClick={start}>
          {partial ? "Continue" : replay ? "Play again" : "Play"} <Icon name="next" size={27} />
        </button>
      </footer>
    </section>
  );
}

export function Journal({
  game,
  ready,
  review,
  preview,
  mode,
  change,
  toggle,
  close,
}: {
  game: Journey;
  ready: number;
  review: () => void;
  preview: (word: string) => void;
  mode: Mode;
  change: (mode: Mode) => void;
  toggle: () => void;
  close: () => void;
}) {
  const hear = (word: string, key: string) => {
    preview(word);
    void say(key, true);
  };
  const [grown, display] = useState(false);
  const hide = new Set(
    (mode === "auto" ? dueForReview(game.growth, Date.now()) : [])
      .filter((t) => !t.peek || localDay(t.peek) !== localDay(Date.now()))
      .map((t) => t.word),
  );
  const log = game.journal.slice().reverse();
  const recent = log.filter((e) => e.reply && !e.reply.keyOnly);
  const words = Array.from(new Set(recent.map((e) => actionCard(world[e.index], e.action)!.word)));
  const asked = Array.from(new Set(log.map((e) => actionCard(world[e.index], e.action)!.word)));
  const sentence = recent.filter((e) => e.reply?.form === "sentence").length;
  return (
    <Sheet
      name="q-journal"
      title={grown ? "말하기 기록" : "My words"}
      close={close}
      tools={
        <button className="q-log" onClick={() => display(!grown)}>
          <Icon name={grown ? "book" : "parent"} />
          {grown ? "My words" : "보호자"}
        </button>
      }
    >
      {!grown && ready > 0 && (
        <div className="g-call">
          <div>
            <strong>
              <Icon name="repeat" size={23} />
              Remember?
            </strong>
            <p lang="ko">지난번에 배운 단어 {ready}개를 다시 말해 봐요.</p>
          </div>
          <button className="q-go" onClick={review}>
            Play <Icon name="next" size={19} />
          </button>
        </div>
      )}
      {!grown ? (
        <div className="q-words">
          {asked.length > 0 && (
            <div className="q-discovered">
              <Icon name="book" size={24} />
              <span>
                My words{" "}
                <strong>
                  {words.length} / {dictionary.length}
                </strong>
              </span>
              <progress max={dictionary.length} value={words.length} />
            </div>
          )}
          {asked.length === 0 ? (
            <div className="q-empty">
              <Token word="feather" />
              <h3>Let’s find our first word!</h3>
              <button className="q-go" onClick={close}>
                Play <Icon name="next" />
              </button>
            </div>
          ) : (
            asked.map((word) => {
              const examples = new Map<string, ReturnType<typeof journalCard>>();
              for (const e of log) {
                const c = journalCard(e);
                if (c.word === word && !examples.has(c.action)) examples.set(c.action, c);
              }
              const models = [...examples.values()];
              const c = models[0],
                heard = words.includes(word);
              return (
                <article key={word}>
                  <button onClick={() => hear(word, keyOf(c, 0))}>
                    <Token word={word} />
                    <span>{hide.has(word) ? "?" : word}</span>
                    <Icon name="sound" size={18} />
                  </button>
                  {heard && <Icon name="star" size={20} />}
                  {hide.has(word) ? (
                    <button className="q-recall" onClick={() => hear(word, keyOf(c, 2))}>
                      Hear it
                    </button>
                  ) : (
                    models.map((model) => (
                      <button
                        key={model.action}
                        className="q-recall"
                        onClick={() => hear(word, keyOf(model, 2))}
                      >
                        {model.lines[2]}
                      </button>
                    ))
                  )}
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="q-grown" lang="ko">
          <p>
            최근 {log.length}장면에서 직접 말한 낱말 <b>{words.length}개</b>, 문장으로 답한 장면{" "}
            <b>{sentence}개</b>, 도움으로 넘긴 장면 <b>{log.filter((e) => !e.reply).length}개</b>
          </p>
          {log.some((e) => e.recalled) && (
            <p>
              그림을 보고 예문을 듣기 전에 낱말을 먼저 말한 장면{" "}
              <b>{log.filter((e) => e.recalled).length}개</b>
            </p>
          )}
          <LearningReport
            growth={game.growth}
            fixed={mode !== "auto"}
            playWord={(w) => {
              const card = allCards.find((c) => c.word === w);
              if (card) hear(w, keyOf(card, 0));
            }}
          />
          <h3>문장 길이</h3>
          <div className="q-levels">
            {stages.map((s) => (
              <button key={s.title} aria-pressed={mode === s.value} onClick={() => change(s.value)}>
                {s.title}
              </button>
            ))}
          </div>
          <p>
            {mode === "auto"
              ? "기본 " +
                (game.adaptation.step + 1) +
                "단계. " +
                progressText(game.adaptation) +
                " 처음 보는 단어는 짧은 예문으로 시작해요."
              : "옷장과 모험에서 같은 길이로 연습해요."}
          </p>
          <button className="q-switch" aria-pressed={game.calm} onClick={toggle}>
            <span />
            시간 제한 없이 구조하기
          </button>
          <p>
            예문을 듣거나 녹음하고 다시 듣는 동안은 시간이 멈춰요. 시간이 다 되면 친구가 도우러 와요. 시계를
            다시 켜면 다음 구조부터 적용돼요.
          </p>
          <h3>최근 말하기</h3>
          <p>
            기기가 알아들은 표현입니다. 발음은 예시와 비교하는 연습용이고, 별과 문장 단계에 반영하지 않아요.
          </p>
          {log.length === 0 && <p>한 장면을 마치면 기록이 생겨요.</p>}
          {log.slice(0, 24).map((entry, i) => {
            const item = journalCard(entry);
            const a = entry.reply;
            const label = a?.approx
              ? "비슷한 소리로 진행"
              : a?.keyOnly
                ? "핵심어 확인"
                : !a
                  ? "도움"
                  : a.form === "sentence"
                    ? "문장"
                    : a.form === "phrase"
                      ? "짧은 말"
                      : a.form === "building"
                        ? "이어 말하기"
                        : "한 단어";
            const sound = entry.sound;
            return (
              <div className="q-row" key={entry.at + "-" + i}>
                <button onClick={() => hear(item.word, keyOf(item, entry.goal))}>
                  <Token word={item.word} />
                  <Icon name="sound" size={16} />
                </button>
                <div>
                  <strong>
                    {a?.approx ? "연습한 말  " + item.word : a ? caption(a.heard) : item.lines[entry.goal]}
                  </strong>
                  <p>
                    {entry.index + 1}장 / {item.meaning} / 예문 {entry.goal + 1}단계
                  </p>
                  {entry.retried ? (
                    <p>{a ? "다시 말했어요" : "친구와 함께 진행"} / 자동 조절 제외</p>
                  ) : (
                    entry.first && (
                      <p>
                        {sourceText[entry.first.source]} / 첫 발화 {entry.first.words}단어
                      </p>
                    )
                  )}
                  {sound && sound.state !== "uncertain" && (
                    <p className="q-phone">
                      {item.word} 발음{" "}
                      {sound.state === "close"
                        ? "예시와 비슷하게 들렸어요."
                        : (cue(sound.phone) ?? "예시와 나란히 들어 보세요.")}
                    </p>
                  )}
                </div>
                <span>
                  {label}
                  {entry.recalled && <small> / 먼저 말함</small>}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
