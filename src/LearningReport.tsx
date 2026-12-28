import { useState } from "react";
import { Icon } from "./Icon";
import { cue } from "./phonetics";
import { dueForReview, mix, needsSound, periodStats, type Growth } from "./growth";
import "./growth.css";

type Metric = "length" | "rate" | "free" | "memory";
export function LearningReport({
  growth,
  fixed,
  playWord,
}: {
  growth?: Growth;
  fixed: boolean;
  playWord: (w: string) => void;
}) {
  const [days, setDays] = useState(7);
  const now = Date.now();
  const history = growth?.trials ?? [];
  const current = periodStats(growth, now, days);
  const prior = periodStats(growth, now, days, days);
  const due = dueForReview(growth, now);
  const mixNow = mix(history);
  const focus = Array.from(
    new Set(
      history
        .slice(-48)
        .reverse()
        .map((t) => t.word),
    ),
  )
    .filter((word) => needsSound(history, word))
    .slice(0, 3);
  const measures: [Metric, string, string][] = [
    ["length", "평균 발화 길이", "첫 발화 " + current.count + "회"],
    ["rate", "첫 답이 문장인 비율", current.sentences + " / " + current.count + "회"],
    ["free", "예문 없이 한 문장", current.independent + " / " + current.count + "회"],
    [
      "memory",
      "7일 후 단어 회상률",
      current.tested ? current.retrieved + " / " + current.tested + "회" : "아직 복습 기록이 없어요",
    ],
  ];
  const display = (key: Metric, n?: number) =>
    n === undefined ? "-" : key === "length" ? n.toFixed(1) + "단어" : n + "%";
  return (
    <section className="growth" aria-label="말하기 변화" lang="ko">
      <div className="g-head">
        <h3>
          <Icon name="sparkle" size={21} /> 말하기 변화
        </h3>
        {!!history.length && (
          <div role="group" aria-label="기간">
            {[1, 7, 28].map((n) => (
              <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>
                {n === 1 ? "오늘" : n + "일"}
              </button>
            ))}
          </div>
        )}
      </div>
      {fixed && <p>고정 단계에서는 자동 조절과 새 학습 기록을 쉬어요.</p>}
      {!history.length ? (
        <p>
          자동 단계에서 한 장면을 끝내면 첫 발화의 길이와 혼자 말한 문장을 볼 수 있어요. 이전 버전의 진도는
          그대로 이어져요.
        </p>
      ) : (
        <>
          <div className="g-metrics">
            {measures.map(([key, title, note]) => (
              <div key={key} className="g-metric" data-metric={key}>
                <span>{title}</span>
                <strong>{display(key, current[key])}</strong>
                <span>{current[key] !== undefined ? note : key === "memory" ? note : "기록 대기"}</span>
                <small>
                  {days === 1 ? "어제" : "이전 " + days + "일"} <b>{display(key, prior[key])}</b>
                </small>
              </div>
            ))}
          </div>
          <p className="g-brief">
            말한 단어 <b>{current.words}개</b> / 길게 늘린 문장 <b>{current.expanded}회</b> / 예문이나 도움을
            받고 한 말 <b>{current.guided}회</b>
          </p>
          {focus.length > 0 && (
            <div className="g-sound">
              <b>한 번 더 들어볼 소리</b>
              {focus.map((word) => {
                const sound = history
                  .slice()
                  .reverse()
                  .find((t) => t.word === word && t.sound?.state === "compare")?.sound;
                return (
                  <div key={word}>
                    <button lang="en" onClick={() => playWord(word)}>
                      <Icon name="sound" size={17} />
                      {word}
                    </button>
                    <span>
                      {sound?.phone
                        ? "/" + sound.phone + "/  " + cue(sound.phone)
                        : "내 목소리와 Mia의 소리를 비교해 보세요."}
                    </span>
                  </div>
                );
              })}
              <small>반복해서 비교가 필요했던 소리예요. 문장 단계에는 영향을 주지 않아요.</small>
            </div>
          )}
          <details>
            <summary>다음 복습과 난도 조절</summary>
            <p>{due.length ? "복습할 단어 " + due.length + "개" : "지금 복습할 단어가 없어요."}</p>
            {!!due.length && (
              <div className="g-chips">
                {due.slice(0, 8).map((t) => (
                  <button key={t.word} lang="en" onClick={() => playWord(t.word)}>
                    <Icon name="sound" size={15} />
                    {t.word}
                  </button>
                ))}
              </div>
            )}
            {!!mixNow.total && (
              <>
                <div className="g-bar" aria-hidden="true">
                  {[mixNow.practice, mixNow.stretch, mixNow.review].map((v, i) => (
                    <i key={i} style={{ width: (100 * v) / mixNow.total + "%" }} />
                  ))}
                </div>
                <div className="g-breakdown">
                  <span>기본 {mixNow.practice}</span>
                  <span>도전 {mixNow.stretch}</span>
                  <span>복습 {mixNow.review}</span>
                </div>
                <p>
                  최근 {mixNow.total}장면이에요. 기본 60%, 도전 25%, 복습 15%를 목표로 해요. 어려워하거나
                  복습할 단어가 없으면 기본 연습을 늘려요.
                </p>
              </>
            )}
            <p>
              지금 보고 있는 모드의 기록이에요. 한 장면에서 처음 알아들은 발화를 한 번만 세요. 인식이
              불확실했거나 건너뛴 장면은 제외해요. 예문 없이 한 문장은 그림이나 질문만 보고 말한 경우예요.
            </p>
            <p>
              7일 이상 지나 다시 만난 낱말을 정답을 보기 전에 말한 비율이 회상률이에요. 단어 복습은 회상률과
              어휘 수에만 포함해요.
            </p>
            {current.sounds > 0 && (
              <p>
                발음을 비교한 {current.sounds}회 중 {current.close}회가 예시와 비슷했어요.
              </p>
            )}
          </details>
        </>
      )}
    </section>
  );
}
