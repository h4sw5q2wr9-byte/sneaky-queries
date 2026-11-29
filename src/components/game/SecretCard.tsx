import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { Eye, EyeOff, Lock, LoaderCircle } from "lucide-react";
import { MAX_ANSWER } from "../../lib/game";
import { translate } from "../../lib/i18n";
import type { StringKey } from "../../lib/i18n";
import type { AnswerType, Locale } from "../../lib/types";
import { AnswerInput } from "./AnswerInput";
import type { PickablePlayer } from "./AnswerInput";
import { sound } from "../../lib/sound";
import { Mascot } from "../brand/Mascot";
import { Avatar } from "../ui/Avatar";
import { Button, IconButton } from "../ui/Button";
import { Screen } from "../ui/Screen";

/**
 * The private turn, identical for every player and role: a sealed card, an
 * explicit reveal, then the question and the answer note. The question text is
 * not rendered at all until the player chooses to reveal it.
 */
export function SecretCard({
  locale,
  name,
  slot,
  coverTitle,
  question,
  revealed,
  onReveal,
  onHide,
  onNotMe,
  draft,
  onDraft,
  onSubmit,
  pending = false,
  disabled = false,
  inputId,
  manage,
  answerType = "word",
  maxLength = MAX_ANSWER,
  players,
}: {
  locale: Locale;
  name: string;
  slot: number;
  coverTitle: string;
  question: string | null;
  revealed: boolean;
  onReveal: () => void;
  onHide?: () => void;
  onNotMe?: () => void;
  draft: string;
  onDraft: (value: string) => void;
  onSubmit: () => void;
  pending?: boolean;
  disabled?: boolean;
  inputId: string;
  manage?: ReactNode;
  answerType?: AnswerType;
  maxLength?: number;
  players?: PickablePlayer[];
}) {
  const t = (k: StringKey) => translate(locale, k);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (revealed) sound.reveal();
  }, [revealed]);

  if (!revealed)
    return (
      <Screen
        name="cover"
        dock={
          <>
            <Button onClick={onReveal} disabled={disabled && !question}>
              <Eye size={19} />
              {t("localRevealQuestion")}
            </Button>
            {onNotMe && (
              <button type="button" className="link-btn" onClick={onNotMe}>
                {t("localNotMe")}
              </button>
            )}
          </>
        }
      >
        <div className="cover-head">
          <Avatar slot={slot} size={56} />
          <h1>{coverTitle}</h1>
        </div>
        {/* A face-down card. Tapping it reveals, like the button below. */}
        <button
          type="button"
          className="sealed-card"
          aria-hidden="true"
          tabIndex={-1}
          onClick={onReveal}
        >
          <Lock size={56} strokeWidth={2.2} />
        </button>
        {manage}
      </Screen>
    );

  return (
    <Screen name="answer">
      <form
        id="answer-form"
        className="answer-layout scroll-region"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim() || pending || disabled) return;
          sound.lock();
          onSubmit();
        }}
      >
        {/* Big moment #1: the card turns over and the mascot peeks in. */}
        <div className="question-card big-reveal">
          <div className="question-card-top">
            <span className="question-who">
              <Avatar slot={slot} size={28} />
              {name}
            </span>
            <span className="question-mascot" aria-hidden="true">
              <Mascot size={44} className="react-glance" />
            </span>
            <span className="question-private" aria-label={t("privateLabel")}>
              <EyeOff size={16} />
            </span>
          </div>
          {question ? (
            <h2 className="question scroll-region">{question}</h2>
          ) : (
            <LoaderCircle className="spin" size={28} />
          )}
        </div>
        <AnswerInput
          type={answerType}
          locale={locale}
          inputId={inputId}
          value={draft}
          onChange={onDraft}
          maxLength={maxLength}
          players={players}
          fieldRef={field}
        />
        <div className="answer-actions">
          {onHide && (
            <IconButton
              label={t("localHideQuestion")}
              className="hide-btn"
              onClick={onHide}
            >
              <EyeOff size={20} />
            </IconButton>
          )}
          <Button
            type="submit"
            disabled={pending || disabled || !draft.trim() || !question}
          >
            {pending ? (
              <LoaderCircle className="spin" size={19} />
            ) : (
              <Lock size={18} />
            )}
            {t("lockAnswer")}
          </Button>
        </div>
        {manage}
      </form>
    </Screen>
  );
}
