import { LearningReport } from "./LearningReport";
import { type Growth } from "./growth";
import { ITEMS } from "./wardrobe";
import { shortName } from "./words";
import type { StudioState } from "./useStudio";
import { useState } from "react";
import { Sheet } from "./Closet";
import { label, itemOf } from "./items";
import { tip } from "./coach";
import { Icon } from "./Icon";
import {
  complete,
  daily,
  exact,
  lineForAttempt,
  wordForAttempt,
  shortSentence,
  type Attempt,
} from "./lesson";
import { lines, say } from "./sound";
import { speeds, voiceRate, patient } from "./pacing";
import { replayMode, replayOptions } from "./recording";
import { save } from "./saves";
import { stages, wordClip, progressText, type Adaptation, type Step, type Mode } from "./levels";
import type { Lesson } from "./lesson";
import { cue } from "./phonetics";

export function Parent({
  studio,
  mirror,
  attempts,
  help,
  level,
  adaptation,
  growth,
  previewWord,
  choice,
  change,
  close,
  reset,
  addStar,
}: {
  studio: StudioState;
  mirror: () => void;
  attempts: Attempt[];
  help: Lesson["help"];
  level: Step;
  adaptation?: Adaptation;
  growth?: Growth;
  previewWord: (word: string) => void;
  choice: Mode;
  change: (mode: Mode) => void;
  close: () => void;
  reset: () => Promise<boolean>;
  addStar: () => void;
}) {
  const [mode, setMode] = useState(replayMode);
  const [speed, setSpeed] = useState(voiceRate);
  const [longWait, setLong] = useState(patient);
  const [confirm, ask] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [failed, showError] = useState(false);
  async function clearAll() {
    if (clearing) return;
    setClearing(true);
    if (!(await reset())) {
      showError(true);
      setClearing(false);
    }
  }
  const { taps, voice, first, modeled, spoken, recalled } = daily(attempts, new Date());
  const latest = voice.slice(-10).reverse();
  const assists = (help ?? []).filter((a) => new Date(a.at).toDateString() === new Date().toDateString());
  const unclear = assists.filter((a) => a.reason === "unclear").length;
  const passes = assists.filter((a) => a.reason === "pick").length;
  return (
    <Sheet name="parent" title="오늘의 영어 놀이" close={close} busy={clearing}>
      <section className="pace-panel" aria-label="말하기 난도">
        <div className="pace-row length-choice">
          <h3>말하기 난도</h3>
          <div className="pace-picks">
            {stages.map(({ title, value }) => (
              <button key={value} aria-pressed={choice === value} onClick={() => change(value)}>
                {title}
              </button>
            ))}
          </div>
        </div>
        <div className="length-card" aria-live="polite">
          <div>
            <strong>
              {choice === "auto" ? "자동" : "고정"} {level + 1}/5
            </strong>
            <div className="length-meter" aria-hidden="true">
              {stages.slice(1).map(({ value }, i) => (
                <i key={value} data-filled={i <= level || undefined} />
              ))}
            </div>
            <span>{stages[level + 1].title}</span>
          </div>
          <b lang="en">{stages[level + 1].example}</b>
          {choice === "auto" && <span>{progressText(adaptation)}</span>}
        </div>
        {choice === "auto" && (
          <p>
            단어와 짧은 말은 여러 낱말로 익히고, 문장부터는 스스로 늘려 말한 뒤에 단계를 올려요. 도움이
            필요하면 먼저 예문을 줄여요. 인식이 불확실한 장면은 기본 단계를 바꾸지 않아요.
          </p>
        )}
        <p>
          한 단어로도 넘어갈 수 있어요. 문장으로 말하면 별 하나를 더 받아요. <b>Next</b>로 건너뛰어도 별은
          줄지 않아요.
        </p>
      </section>
      <LearningReport
        growth={growth}
        fixed={choice !== "auto"}
        playWord={(word) => {
          const id = growth?.trials
            .slice()
            .reverse()
            .find((a) => a.word === word)?.item;
          const item = ITEMS.find((i) => i.id === id) ?? ITEMS.find((i) => shortName(i) === word);
          previewWord(word);
          if (item) void say(wordClip(item), true, 0.9);
        }}
      />
      <section className="pace-panel" aria-label="음성과 기다리는 시간">
        <div className="pace-row">
          <h3>Mia 말하기 속도</h3>
          <div className="pace-picks">
            {speeds.map(({ title, value }) => (
              <button
                key={value}
                aria-pressed={value === speed}
                onClick={() => {
                  save("speed", value);
                  setSpeed(value);
                  void say("want-blue", true);
                }}
              >
                {title}
                <small>{Math.round(value * 100)}%</small>
              </button>
            ))}
          </div>
        </div>
        <div className="pace-row">
          <h3>대답 기다리기</h3>
          <div className="pace-picks">
            {["여유롭게", "더 길게"].map((title, i) => (
              <button
                key={title}
                aria-pressed={longWait === !!i}
                onClick={() => {
                  save("longWait", !!i);
                  setLong(!!i);
                }}
              >
                {title}
              </button>
            ))}
          </div>
        </div>
        <div className="pace-row">
          <h3>내 목소리 다시 듣기</h3>
          <div className="pace-picks">
            {replayOptions.map(({ id, label }) => (
              <button
                key={id}
                aria-pressed={id === mode}
                onClick={() => {
                  setMode(id);
                  save("replay", id);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p>
          첫마디까지 {longWait ? 32 : 22}초, “I want…” 뒤에는 {longWait ? 15 : 10}초 기다려요. 다 말했으면{" "}
          빨간 <b>Stop</b>을 눌러도 돼요.
        </p>
      </section>
      <section className="pace-panel" aria-label="그림과 얼굴">
        <div className="pace-row">
          <h3>새 그림 만들기</h3>
          <div className="pace-picks">
            <button aria-pressed={studio.enabled} onClick={() => studio.setEnabled(true)}>
              사용
            </button>
            <button aria-pressed={!studio.enabled} onClick={() => studio.setEnabled(false)}>
              사용 안 함
            </button>
          </div>
        </div>
        <p>
          Magic studio에서 색과 무늬를 고르고 Make it!을 누르면 이 기기에서 그림을 만들고 보관해요.
        </p>
        <div className="pace-row">
          <h3>내 얼굴 공주</h3>
          <div className="pace-picks">
            <button onClick={mirror}>촬영 또는 삭제</button>
          </div>
        </div>
        <p>별도로 기억하기를 선택하면 잘라낸 얼굴만 기기에 남아요. 사진과 목소리는 보내지 않아요.</p>
      </section>
      <div className="numbers">
        <div>
          <b>{spoken.length}</b>상황에 맞는 문장
        </div>
        <div>
          <b>{voice.length - spoken.length}</b>그 외 발화
        </div>
        <div>
          <b>{taps}</b>그림 선택
        </div>
      </div>
      {(unclear > 0 || passes > 0) && (
        <p>
          오늘 인식이 불확실했던 경우 {unclear}회, Mia가 대신 고른 장면 {passes}회예요.
        </p>
      )}
      {voice.length > 0 ? (
        <>
          <p>
            바로 말한 문장 <b>{first}회</b>, 연습 후 완성한 문장 <b>{modeled}회</b>예요.
            {recalled > 0 && (
              <>
                {" "}
                이 중 그림 없이 기억해 낸 문장은 <b>{recalled}회</b>예요.
              </>
            )}
          </p>
          <h3>최근 인식한 표현</h3>
          <ol className="recents">
            {latest.map((row, i) => {
              const model = lineForAttempt(row);
              const hint = row.fit && row.form === "building" ? tip(itemOf(row.id), row.heard) : undefined;
              const tag = row.keywordOnly
                ? "핵심어만 확인"
                : row.kind === "closet" && complete(row)
                  ? "자유 문장"
                  : !row.fit
                    ? row.form === "sentence"
                      ? "문장, 다른 선택"
                      : "다른 선택"
                    : shortSentence(row)
                      ? "짧은 문장"
                      : exact(row)
                        ? "목표 문장"
                        : complete(row)
                          ? "다른 문장"
                          : row.form === "word"
                            ? "단어"
                            : row.form === "building"
                              ? "문장 연습"
                              : "구절";
              return (
                <li key={i}>
                  <div>
                    <b lang="en">{label(row.heard)}</b>
                    {!complete(row) && (
                      <span lang="en">
                        {row.kind === "closet" ? "I want the " + itemOf(row.id).name + "." : lines[model]}
                      </span>
                    )}
                    {hint && <span className="parent-tip">{hint}</span>}
                    {row.sound && (
                      <span className="sound-tip" data-sound={row.sound.state}>
                        <button
                          aria-label={wordForAttempt(row) + " 발음 듣기"}
                          onClick={() => void say(wordClip(itemOf(row.id), wordForAttempt(row)), true, 0.9)}
                        >
                          <Icon name="sound" size={16} />
                          {wordForAttempt(row)}
                        </button>
                        {row.sound.state === "close"
                          ? "기준 소리와 가까워요"
                          : row.sound.state === "uncertain"
                            ? "소리 판단 보류"
                            : row.sound.phone
                              ? "/" + row.sound.phone + "/ 연습  " + cue(row.sound.phone)
                              : "Mia와 소리를 비교해 보세요"}
                      </span>
                    )}
                  </div>
                  <small className={complete(row) ? "done" : ""}>{tag}</small>
                  {lines[model] && (
                    <button aria-label={lines[model] + " 듣기"} onClick={() => void say(model, true)}>
                      <Icon name="sound" size={19} />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <p>
          <b>Listen</b>으로 Mia의 말을 듣고 <b>Record</b>를 눌러 말해 보세요. 말이 끝나면 잠시 기다리거나 빨간{" "}
          <b>Stop</b>을 누르세요. <b>My voice</b>로 방금 한 말을 다시 들을 수 있어요.
        </p>
      )}
      <p className="explain">
        문장 기록은 기기가 알아들은 표현 기준이라 실제 발화와 다를 수 있어요. 다시 듣기를 켜면 이야기 속 핵심
        단어의 소리를 기기 안에서 비교해요. 발음 힌트는 연습용이고 별이나 진도에 영향을 주지 않아요.
        옷장에서는 물건마다 하루에 한 번 문장으로 요청하면 별을 받아요.
      </p>
      <details>
        <summary>기록과 설정</summary>
        <p>
          다시 듣기용 녹음은 이 기기 메모리에 방금 한 말만 둬요. 다음 발화를 시작하거나 화면을 벗어나면
          지워요. 최근 선택과 인식한 표현 및 발음 힌트 300건, 도움 기록 100건, 모험 기록 200건과 장별 진도를
          이 기기에 보관해요. 난도 조절용으로 모드별 최근 1,500회의 핵심 단어와 문장 길이, 도움 여부와 날짜도
          남겨요.
        </p>
        <p>
          음성 인식과 발음 연습, 새 그림 만들기는 이 기기에서 처리해요. 목소리와 사진은 외부로 보내지 않아요.
        </p>
        {confirm ? (
          <div className="parent-actions">
            <span>옷장과 별, 그림책, 이야기, 학습 기록, 직접 만든 그림과 얼굴을 모두 지울까요?</span>
            {failed && <span role="alert">일부 기록을 지우지 못했습니다. 다시 시도해 주세요.</span>}
            <button
              disabled={clearing}
              onClick={() => {
                ask(false);
                showError(false);
              }}
            >
              취소
            </button>
            <button disabled={clearing} onClick={() => void clearAll()}>
              모두 지우기
            </button>
          </div>
        ) : (
          <div className="parent-actions">
            <button onClick={addStar}>테스트용 별 1개</button>
            <button onClick={() => ask(true)}>처음부터 다시</button>
          </div>
        )}
      </details>
    </Sheet>
  );
}
