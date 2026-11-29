import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Bot, Check, Crown, Gauge, UserRound } from "lucide-react";
import { translate } from "../lib/i18n";
import type { StringKey } from "../lib/i18n";
import { MAX_WORD_ANSWER } from "../lib/local";
import { sound } from "../lib/sound";
import { botAnswer, botDelay, botVote } from "../lib/testmode/bots";
import {
  MAX_BOTS,
  ME,
  MIN_BOTS,
  addBot,
  backToLobby,
  canStart,
  castBallot,
  createTestRoom,
  currentTestSet,
  setReady,
  showNext,
  startTestRound,
  startVoting,
  submitTestAnswer,
  testQuestionFor,
  updateSettings,
} from "../lib/testmode/engine";
import type { MyRole, TestRoom, TestSpeed } from "../lib/testmode/engine";
import type { Locale } from "../lib/types";
import { useTopAction } from "../hooks/useTopAction";
import { Mascot } from "../components/brand/Mascot";
import {
  AnswerReveal,
  SecretVote,
  VerdictReveal,
} from "../components/game/RoundFlow";
import { SecretCard } from "../components/game/SecretCard";
import { ImpostorPicker } from "../components/game/SetupControls";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Heading, Screen } from "../components/ui/Screen";

/**
 * Solo test mode (?test=1): the online flow with bots, fully local.
 * Bots join, get ready, answer after random delays and vote randomly.
 */
export function TestMode({
  locale,
  myName,
}: {
  locale: Locale;
  myName: string;
}) {
  const t = (k: StringKey) => translate(locale, k);
  const [room, setRoom] = useState<TestRoom>(() =>
    createTestRoom(myName, { locale }),
  );
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState("");
  const timers = useRef(new Map<string, number>());

  // Apply a change; bots' late actions that no longer fit are ignored.
  const update = (change: (room: TestRoom) => TestRoom | null) =>
    setRoom((current) => {
      try {
        return change(current) ?? current;
      } catch {
        return current;
      }
    });
  const schedule = (key: string, ms: number, run: () => void) => {
    if (timers.current.has(key)) return;
    timers.current.set(
      key,
      window.setTimeout(() => {
        timers.current.delete(key);
        run();
      }, ms),
    );
  };
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((id) => clearTimeout(id));
      pending.clear();
    };
  }, []);

  // Bots act on their own, phase by phase.
  useEffect(() => {
    const speed = room.settings.speed;
    if (room.phase === "lobby") {
      const bots = room.players.filter((p) => p.bot).length;
      if (bots < room.settings.bots)
        schedule(`join-${bots + 1}`, botDelay(speed, "join"), () =>
          update(addBot),
        );
      for (const p of room.players)
        if (p.bot && !p.ready)
          schedule(`ready-${p.id}`, botDelay(speed, "ready"), () =>
            update((r) => setReady(r, p.id, true)),
          );
    }
    if (room.phase === "answering") {
      const set = currentTestSet(room);
      for (const p of room.players)
        if (p.bot && set && !Object.hasOwn(room.answers, p.id))
          schedule(
            `answer-${room.round}-${p.id}`,
            botDelay(speed, "answer"),
            () =>
              update((r) =>
                submitTestAnswer(
                  r,
                  p.id,
                  botAnswer(set.type, {
                    question: testQuestionFor(r, p.id),
                    self: p.id,
                    players: r.players.map((x) => x.id),
                  }),
                ),
              ),
          );
    }
    if (room.phase === "voting")
      for (const p of room.players)
        if (p.bot && !Object.hasOwn(room.ballots, p.id))
          schedule(`vote-${room.round}-${p.id}`, botDelay(speed, "vote"), () =>
            update((r) =>
              castBallot(
                r,
                p.id,
                botVote({
                  question: "",
                  self: p.id,
                  players: r.players.map((x) => x.id),
                }),
              ),
            ),
          );
    // schedule/update are stable in effect; re-run on every room change.
  }, [room]);

  // In a round the top-left button becomes "Leave game".
  useTopAction(room.phase === "lobby" ? null : "leave");

  const roster = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    slot: p.slot,
  }));
  const me = room.players[0];
  const set = currentTestSet(room);
  const texts = set?.[room.settings.locale];

  let content: ReactNode;
  if (room.phase === "lobby")
    content = (
      <TestLobby
        room={room}
        locale={locale}
        onSettings={(patch) => update((r) => updateSettings(r, patch))}
        onReady={() => update((r) => setReady(r, ME, !me.ready))}
        onStart={() => {
          setRevealed(false);
          setDraft("");
          update((r) => startTestRound(r));
        }}
      />
    );
  else if (room.phase === "answering" && !Object.hasOwn(room.answers, ME))
    content = (
      <SecretCard
        locale={locale}
        name={me.name}
        slot={me.slot}
        coverTitle={t("onlineCoverTitle")}
        question={revealed ? testQuestionFor(room, ME) : null}
        revealed={revealed}
        onReveal={() => setRevealed(true)}
        draft={draft}
        onDraft={setDraft}
        inputId="test-answer"
        answerType={set?.type ?? "word"}
        maxLength={MAX_WORD_ANSWER}
        players={roster}
        onSubmit={() => update((r) => submitTestAnswer(r, ME, draft))}
      />
    );
  else if (room.phase === "answering")
    content = (
      <Screen name="waiting" className="waiting-screen">
        <Heading title={t("waitingTitle")} />
        <div className="waiting-stage">
          <Mascot size={110} />
          <p className="progress-big">
            {Object.keys(room.answers).length}
            <span>/{room.players.length}</span>
          </p>
          <div className="pip-row">
            {room.players.map((p) => (
              <span
                key={p.id}
                className={`pip ${Object.hasOwn(room.answers, p.id) ? "done" : ""}`}
              >
                <Avatar slot={p.slot} size={30} />
              </span>
            ))}
          </div>
        </div>
      </Screen>
    );
  else if (room.phase === "answers" && set && texts)
    content = (
      <AnswerReveal
        locale={locale}
        round={room.round}
        question={texts.normal}
        type={set.type}
        players={roster}
        answers={room.order.map((id) => ({
          ...roster.find((p) => p.id === id)!,
          answer: room.answers[id],
        }))}
        shown={room.shown}
        onNext={() => update((r) => showNext(r))}
        onShowAll={() => update((r) => showNext(r, true))}
        onVote={() => update(startVoting)}
      />
    );
  else if (room.phase === "voting")
    content = (
      <SecretVote
        locale={locale}
        players={roster}
        me={ME}
        voted={Object.keys(room.ballots)}
        onVote={(target) => update((r) => castBallot(r, ME, target))}
      />
    );
  else if (set && texts)
    content = (
      <VerdictReveal
        key={room.round}
        locale={locale}
        normalQuestion={texts.normal}
        impostorQuestion={texts.impostor}
        type={set.type}
        players={roster}
        impostors={room.impostors}
        answers={room.answers}
        accused={room.accused ?? "tie"}
        votes={room.ballots}
        onReplay={() => {
          setRevealed(false);
          setDraft("");
          update((r) => startTestRound(r));
        }}
        onSetup={() => update(backToLobby)}
      />
    );
  return (
    <div className="test-mode" data-stage={room.phase}>
      <div className="stage" key={`${room.round}-${room.phase}`}>
        {content}
      </div>
    </div>
  );
}

function TestLobby({
  room,
  locale,
  onSettings,
  onReady,
  onStart,
}: {
  room: TestRoom;
  locale: Locale;
  onSettings: (patch: Partial<TestRoom["settings"]>) => void;
  onReady: () => void;
  onStart: () => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  const me = room.players[0];
  const s = room.settings;
  const segment = <T extends string>(
    label: string,
    value: T,
    options: [T, StringKey][],
    set: (v: T) => void,
  ) => (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(([v, k]) => (
        <button
          type="button"
          role="radio"
          key={v}
          aria-checked={value === v}
          onClick={() => {
            sound.tap();
            set(v);
          }}
        >
          {t(k)}
        </button>
      ))}
    </div>
  );
  return (
    <Screen
      name="test-lobby"
      dock={
        <>
          <Button
            variant={me.ready ? "mint" : "secondary"}
            onClick={onReady}
            className="ready-btn"
          >
            {me.ready && <Check size={18} strokeWidth={3} />}
            {t(me.ready ? "unready" : "readyButton")}
          </Button>
          <Button disabled={!canStart(room)} onClick={onStart}>
            {t("start")}
          </Button>
        </>
      }
    >
      <div className="test-controls scroll-region">
        <div className="test-row">
          <Bot size={20} aria-hidden="true" />
          <div
            className="count-rail test-rail"
            role="radiogroup"
            aria-label={t("testBots")}
          >
            {Array.from(
              { length: MAX_BOTS - MIN_BOTS + 1 },
              (_, i) => i + MIN_BOTS,
            ).map((n) => (
              <button
                type="button"
                role="radio"
                key={n}
                aria-checked={s.bots === n}
                aria-label={String(n)}
                onClick={() => {
                  sound.tap();
                  onSettings({ bots: n });
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="test-row">
          <Gauge size={20} aria-hidden="true" />
          {segment<TestSpeed>(
            t("testSpeed"),
            s.speed,
            [
              ["normal", "speedNormal"],
              ["fast", "speedFast"],
            ],
            (speed) => onSettings({ speed }),
          )}
        </div>
        <div className="test-row">
          <UserRound size={20} aria-hidden="true" />
          {segment<MyRole>(
            t("myRole"),
            s.role,
            [
              ["impostor", "roleImpostor"],
              ["normal", "roleNormal"],
              ["random", "roleRandom"],
            ],
            (role) => onSettings({ role }),
          )}
        </div>
        <ImpostorPicker
          settings={{ capacity: s.bots + 1, impostors: s.impostors }}
          locale={locale}
          onChange={(impostors) => onSettings({ impostors })}
        />
        <div className="seat-grid">
          {room.players.map((p) => (
            <div
              key={p.id}
              className={`seat player-row ${p.ready ? "is-ready" : ""}`}
              style={{ ["--tint" as string]: `var(--seat-${p.slot % 10})` }}
            >
              <Avatar slot={p.slot} size={50} />
              <span className="seat-text">
                <span className="seat-name">{p.name}</span>
                <span className="seat-status">
                  {p.bot ? (
                    <Bot size={12} aria-label="bot" />
                  ) : (
                    <Crown size={12} aria-label={t("host")} />
                  )}
                  {p.ready && <Check size={12} strokeWidth={3.5} />}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Screen>
  );
}
