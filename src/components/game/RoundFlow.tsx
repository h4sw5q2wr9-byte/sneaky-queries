import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Eye,
  Hand,
  Lock,
  RotateCcw,
  Settings2,
  Vote,
} from "lucide-react";
import { format, translate } from "../../lib/i18n";
import type { StringKey } from "../../lib/i18n";
import { sound } from "../../lib/sound";
import type { AnswerType, Locale } from "../../lib/types";
import { verdict } from "../../lib/verdict";
import { useReducedMotion } from "../../hooks/useViewport";
import { Mascot } from "../brand/Mascot";
import { Avatar } from "../ui/Avatar";
import { Burst } from "../ui/Burst";
import { Button } from "../ui/Button";
import { Heading, Screen } from "../ui/Screen";

export interface RoundPlayer {
  id: string;
  name: string;
  slot: number;
}
export interface RevealedAnswer extends RoundPlayer {
  /** Raw stored answer (player answers are seat ids). */
  answer: string;
}

const nameOf = (players: RoundPlayer[], id: string) =>
  players.find((p) => p.id === id)?.name ?? id;
const slotOf = (players: RoundPlayer[], id: string) =>
  players.find((p) => p.id === id)?.slot ?? 0;

function AnswerValue({
  type,
  answer,
  players,
}: {
  type: AnswerType;
  answer: string;
  players: RoundPlayer[];
}) {
  if (type === "player")
    return (
      <span className="answer-target">
        <Avatar slot={slotOf(players, answer)} size={24} />
        {nameOf(players, answer)}
      </span>
    );
  if (type === "number")
    return (
      <span className="answer-number-value">
        {Number(answer).toLocaleString()}
      </span>
    );
  return <>{answer}</>;
}

/** Numbers on a line, so outliers jump out. */
function NumberLine({ answers }: { answers: RevealedAnswer[] }) {
  const values = answers.map((a) => Number(a.answer));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return (
    <div className="number-line" aria-hidden="true">
      <span className="number-line-track" />
      {answers.map((a, i) => (
        <span
          key={a.id}
          className="number-pin"
          style={{
            left: `${6 + ((Number(a.answer) - min) / span) * 88}%`,
            animationDelay: `${i * 60}ms`,
            ["--lift" as string]: `${(i % 3) * 14}px`,
          }}
        >
          <Avatar slot={a.slot} size={26} />
        </span>
      ))}
      <span className="number-line-min">{min.toLocaleString()}</span>
      <span className="number-line-max">{max.toLocaleString()}</span>
    </div>
  );
}

/** Who was picked how often, for player questions. */
function Tally({
  answers,
  players,
}: {
  answers: RevealedAnswer[];
  players: RoundPlayer[];
}) {
  const counts = new Map<string, number>();
  for (const a of answers)
    counts.set(a.answer, (counts.get(a.answer) || 0) + 1);
  const rows = [...counts].sort((a, b) => b[1] - a[1]);
  return (
    <div className="tally" aria-hidden="true">
      {rows.map(([id, n], i) => (
        <span
          key={id}
          className="tally-row"
          style={{ animationDelay: `${i * 70}ms` }}
        >
          <Avatar slot={slotOf(players, id)} size={26} />
          <b>{nameOf(players, id)}</b>
          <i style={{ width: `${(n / answers.length) * 100}%` }} />
          <em>×{n}</em>
        </span>
      ))}
    </div>
  );
}

/** The original question, then every named answer flips in one at a time. */
export function AnswerReveal({
  locale,
  round,
  question,
  type,
  answers,
  players,
  shown,
  onNext,
  onShowAll,
  onVote,
}: {
  locale: Locale;
  round: number;
  question: string;
  type: AnswerType;
  answers: RevealedAnswer[];
  players: RoundPlayer[];
  shown: number;
  onNext: () => void;
  onShowAll: () => void;
  onVote: () => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  const list = useRef<HTMLDivElement>(null);
  const done = shown >= answers.length;
  const visible = answers.slice(0, shown);
  useEffect(() => {
    if (shown) sound.reveal();
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [shown]);
  return (
    <Screen
      name="answers"
      dock={
        done ? (
          <Button onClick={onVote}>
            <Vote size={19} />
            {t("toVote")}
          </Button>
        ) : (
          <>
            <Button onClick={onNext}>
              <Eye size={19} />
              {t("nextAnswer")}
              <span className="btn-count">
                {format(locale, "answerProgress", {
                  n: shown + 1,
                  total: answers.length,
                })}
              </span>
            </Button>
            {shown > 0 && (
              <button type="button" className="link-btn" onClick={onShowAll}>
                {t("showAll")}
              </button>
            )}
          </>
        )
      }
    >
      {/* Big moment #2: the original question lands. */}
      <div className="original-banner original-panel big-banner">
        <span className="banner-head">
          <Mascot size={40} className="react-glance" />
          <span className="banner-label">
            {t("round")} {round} · {t("original")}
          </span>
        </span>
        <h2 className="question">{question}</h2>
      </div>
      <div
        className="answer-thread scroll-region"
        ref={list}
        aria-live="polite"
      >
        {visible.map((a, i) => (
          <div
            className={`answer-card flip ${i % 2 ? "right" : ""}`}
            key={a.id}
          >
            <Avatar slot={a.slot} size={40} />
            <div
              className="answer-bubble"
              style={{ ["--tint" as string]: `var(--seat-${a.slot % 10})` }}
            >
              <span className="answer-name">{a.name}</span>
              <p>
                <AnswerValue type={type} answer={a.answer} players={players} />
              </p>
            </div>
          </div>
        ))}
        {!done && (
          <div className="answer-backs" aria-hidden="true">
            {answers.slice(shown).map((a) => (
              <span key={a.id} className="answer-back">
                ?
              </span>
            ))}
          </div>
        )}
        {done && type === "number" && <NumberLine answers={answers} />}
        {done && type === "player" && (
          <Tally answers={answers} players={players} />
        )}
        {done && <p className="answers-prompt">{t("answersPrompt")}</p>}
      </div>
    </Screen>
  );
}

/** Pass & Play voting: a shared 3-2-1 countdown, everyone points at once,
 * then one tap records who got the most fingers (or a tie). */
export function PointVote({
  locale,
  players,
  onAccuse,
}: {
  locale: Locale;
  players: RoundPlayer[];
  onAccuse: (id: string | "tie") => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  const [stage, setStage] = useState<"ready" | "count" | "pick">("ready");
  const [count, setCount] = useState(3);
  useEffect(() => {
    if (stage !== "count") return;
    const timer = setTimeout(
      () => {
        if (count > 0) {
          sound.tap();
          setCount(count - 1);
        } else setStage("pick");
      },
      count > 0 ? 850 : 1100,
    );
    return () => clearTimeout(timer);
  }, [stage, count]);
  useEffect(() => {
    if (stage === "count" && count === 0) sound.lock();
  }, [stage, count]);
  if (stage === "pick")
    return (
      <Screen
        name="accuse"
        dock={
          <>
            <Button variant="secondary" onClick={() => onAccuse("tie")}>
              {t("tieButton")}
            </Button>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setCount(3);
                setStage("count");
              }}
            >
              <RotateCcw size={14} /> {t("countAgain")}
            </button>
          </>
        }
      >
        <Heading title={t("whoAccused")} />
        <div className="accuse-grid" role="group" aria-label={t("whoAccused")}>
          {players.map((p, i) => (
            <button
              type="button"
              key={p.id}
              className="accuse-card"
              style={{
                animationDelay: `${i * 40}ms`,
                ["--tint" as string]: `var(--seat-${p.slot % 10})`,
              }}
              onClick={() => {
                sound.tap();
                onAccuse(p.id);
              }}
            >
              <Avatar slot={p.slot} size={46} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </Screen>
    );
  return (
    <Screen
      name="point"
      dock={
        stage === "ready" ? (
          <Button
            onClick={() => {
              setCount(3);
              setStage("count");
            }}
          >
            <Hand size={19} />
            {t("startCountdown")}
          </Button>
        ) : undefined
      }
    >
      <div className="point-stage">
        {stage === "ready" ? (
          <>
            <Mascot size={130} className="point-mascot" />
            <h1>{t("pointTitle")}</h1>
          </>
        ) : (
          <span
            className={`countdown ${count === 0 ? "go" : ""}`}
            key={count}
            role="status"
            aria-live="assertive"
          >
            {count > 0 ? count : t("point")}
          </span>
        )}
      </div>
    </Screen>
  );
}

/** The payoff: who was accused, whether the group won, and the questions. */
export function VerdictReveal({
  locale,
  normalQuestion,
  impostorQuestion,
  type,
  players,
  impostors,
  answers,
  accused,
  votes,
  onReplay,
  onSetup,
}: {
  locale: Locale;
  normalQuestion: string;
  impostorQuestion: string;
  type: AnswerType;
  players: RoundPlayer[];
  impostors: string[];
  answers: Record<string, string>;
  accused: string | "tie";
  /** voter id → suspect id, shown as a tally when present. */
  votes?: Record<string, string>;
  onReplay?: () => void;
  onSetup?: () => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  const reduced = useReducedMotion();
  const result = verdict(impostors, accused);
  const [beat, setBeat] = useState(result.tie && !reduced);
  useEffect(() => {
    if (!beat) return;
    const timer = setTimeout(() => setBeat(false), 1600);
    return () => clearTimeout(timer);
  }, [beat]);
  useEffect(() => {
    if (!beat) sound.fanfare();
  }, [beat]);
  if (beat)
    return (
      <Screen name="too-close">
        <button
          type="button"
          className="drumroll"
          onClick={() => setBeat(false)}
          aria-label={t("skip")}
        >
          <Mascot size={140} mood="shocked" className="drumroll-mascot" />
          <span className="drumroll-text">{t("tooClose")}</span>
          <span className="drumroll-sub">{t("tooCloseSub")}</span>
          <span className="drumroll-skip">{t("skip")} →</span>
        </button>
      </Screen>
    );
  const name = (id: string) => nameOf(players, id);
  const list = (ids: string[]) => ids.map(name).join(", ");
  const many = impostors.length > 1;
  const title = result.groupWins
    ? t("caughtTitle")
    : result.tie
      ? t(many ? "escapedTitleMany" : "escapedTitle")
      : t("fooledTitle");
  const sub = result.caught
    ? result.escaped.length
      ? format(
          locale,
          result.escaped.length > 1 ? "caughtSomeSubMany" : "caughtSomeSub",
          {
            name: name(result.caught),
            others: list(result.escaped),
          },
        )
      : format(locale, "caughtSub", { name: name(result.caught) })
    : result.tie
      ? t(many ? "tieSubMany" : "tieSub")
      : format(locale, "innocentSub", { name: name(result.innocentAccused!) });
  return (
    <Screen
      name="verdict"
      className={result.groupWins ? "group-wins" : "impostors-win"}
      dock={
        onReplay && onSetup ? (
          <>
            <Button
              variant="secondary"
              onClick={onSetup}
              aria-label={t("changeSetup")}
              className="setup-btn"
            >
              <Settings2 size={18} />
              <span className="setup-btn-text">{t("changeSetup")}</span>
            </Button>
            <Button onClick={onReplay}>
              {t("playAgain")}
              <ArrowRight size={19} />
            </Button>
          </>
        ) : undefined
      }
    >
      {result.groupWins && <Burst />}
      <Heading
        title={<span className="reveal-title verdict-title">{title}</span>}
        sub={sub}
      />
      <div className="impostor-stage scroll-region">
        {votes && <VoteTally votes={votes} players={players} />}
        <article className="impostor-card">
          <span className="impostor-head-row">
            <span className="impostor-count">
              {t(impostors.length > 1 ? "theImpostors" : "theImpostor")}
            </span>
            <Mascot size={52} mood="shocked" className="verdict-mascot" />
          </span>
          <div className="impostor-row">
            {impostors.map((id) => (
              <div
                key={id}
                className={`impostor-person ${result.escaped.includes(id) ? "escaped" : "caught"}`}
              >
                {/* Big moment #3: the cover flips away, the mask is revealed. */}
                <span className="unmask">
                  <Avatar
                    slot={slotOf(players, id)}
                    size={impostors.length > 1 ? 64 : 92}
                    masked
                    className="impostor-avatar"
                  />
                  <span className="unmask-cover" aria-hidden="true">
                    ?
                  </span>
                </span>
                <h2>{name(id)}</h2>
                {answers[id] !== undefined && (
                  <span className="impostor-answer">
                    <AnswerValue
                      type={type}
                      answer={answers[id]}
                      players={players}
                    />
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="normal-bubble normal-card">
            <span className="bubble-label">{t("normalQuestion")}</span>
            <p>{normalQuestion}</p>
          </div>
          <div className="their-bubble">
            <span className="bubble-label">{t("sharedQuestion")}</span>
            <p className="revealed-question">{impostorQuestion}</p>
          </div>
        </article>
      </div>
    </Screen>
  );
}

/** Who got how many votes, as avatar chips. */
function VoteTally({
  votes,
  players,
}: {
  votes: Record<string, string>;
  players: RoundPlayer[];
}) {
  const counts = new Map<string, number>();
  for (const target of Object.values(votes))
    counts.set(target, (counts.get(target) || 0) + 1);
  return (
    <div className="vote-tally">
      {[...counts]
        .sort((a, b) => b[1] - a[1])
        .map(([id, n]) => (
          <span key={id} className="vote-chip">
            <Avatar slot={slotOf(players, id)} size={26} />
            <b>{nameOf(players, id)}</b>
            <em>×{n}</em>
          </span>
        ))}
    </div>
  );
}

/** Online-style secret vote: tap a suspect, lock it, then wait for the
 * others. A locked vote cannot be changed. */
export function SecretVote({
  locale,
  players,
  me,
  voted,
  onVote,
}: {
  locale: Locale;
  players: RoundPlayer[];
  me: string;
  /** Ids of players who have locked their vote. */
  voted: string[];
  onVote: (target: string) => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  const [choice, setChoice] = useState<string | null>(null);
  const locked = voted.includes(me);
  return (
    <Screen
      name="vote"
      dock={
        locked ? undefined : (
          <Button disabled={!choice} onClick={() => choice && onVote(choice)}>
            <Lock size={18} />
            {t("lockVote")}
          </Button>
        )
      }
    >
      <Heading title={t("voteTitle")} />
      <div
        className="accuse-grid"
        role="radiogroup"
        aria-label={t("voteTitle")}
        aria-disabled={locked}
      >
        {players
          .filter((p) => p.id !== me)
          .map((p, i) => (
            <button
              type="button"
              role="radio"
              aria-checked={choice === p.id}
              key={p.id}
              disabled={locked}
              className="accuse-card"
              style={{
                animationDelay: `${i * 30}ms`,
                ["--tint" as string]: `var(--seat-${p.slot % 10})`,
              }}
              onClick={() => {
                sound.tap();
                setChoice(p.id);
              }}
            >
              <Avatar slot={p.slot} size={46} />
              <span>{p.name}</span>
            </button>
          ))}
      </div>
      <div className="pip-row vote-pips" aria-label={t("votes")}>
        {players.map((p) => (
          <span
            key={p.id}
            className={`pip ${voted.includes(p.id) ? "done" : ""}`}
          >
            <Avatar slot={p.slot} size={26} />
          </span>
        ))}
      </div>
    </Screen>
  );
}
