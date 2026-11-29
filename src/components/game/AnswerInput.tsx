import type { Ref } from "react";
import { translate } from "../../lib/i18n";
import type { StringKey } from "../../lib/i18n";
import { sound } from "../../lib/sound";
import type { AnswerType, Locale } from "../../lib/types";
import { Avatar } from "../ui/Avatar";

export interface PickablePlayer {
  id: string;
  name: string;
  slot: number;
}

/** The answer field for one of the three answer types. */
export function AnswerInput({
  type,
  locale,
  inputId,
  value,
  onChange,
  maxLength,
  players = [],
  fieldRef,
}: {
  type: AnswerType;
  locale: Locale;
  inputId: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  players?: PickablePlayer[];
  fieldRef?: Ref<HTMLTextAreaElement>;
}) {
  const t = (k: StringKey) => translate(locale, k);
  if (type === "player")
    return (
      <div className="answer-note answer-players">
        <div className="answer-note-head">
          <span className="answer-note-label" id={`${inputId}-label`}>
            {t("playerLabel")}
          </span>
        </div>
        <div
          className="player-pick"
          role="radiogroup"
          aria-labelledby={`${inputId}-label`}
        >
          {players.map((p) => (
            <button
              type="button"
              role="radio"
              key={p.id}
              aria-checked={value === p.id}
              aria-label={p.name}
              onClick={() => {
                sound.tap();
                onChange(p.id);
              }}
            >
              <Avatar slot={p.slot} size={40} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
        <p className="answer-hint">{t("answerHint")}</p>
      </div>
    );
  if (type === "number")
    return (
      <div className="answer-note answer-number">
        <div className="answer-note-head">
          <label htmlFor={inputId}>{t("numberLabel")}</label>
        </div>
        <input
          id={inputId}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={10}
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,-]/g, ""))}
        />
        <p className="answer-hint">{t("answerHint")}</p>
      </div>
    );
  const left = maxLength - value.length;
  return (
    <div className="answer-note">
      <div className="answer-note-head">
        <label htmlFor={inputId}>{t("answerLabel")}</label>
        <span
          className={`char-count ${left < Math.min(20, maxLength / 4) ? "low" : ""}`}
          aria-hidden="true"
        >
          {value.length}/{maxLength}
        </span>
      </div>
      <textarea
        ref={fieldRef}
        id={inputId}
        maxLength={maxLength}
        required
        rows={maxLength > 60 ? 2 : 1}
        value={value}
        enterKeyHint="done"
        placeholder={t(
          maxLength > 60 ? "answerPlaceholder" : "wordPlaceholder",
        )}
        onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          // Return locks the answer, like a chat app: answers are one line.
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <p className="answer-hint">{t("answerHint")}</p>
    </div>
  );
}
