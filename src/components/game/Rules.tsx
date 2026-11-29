import { Flame } from "lucide-react";
import { categories } from "../../data/questions";
import { topicGroups } from "../../data/sets";
import { format, translate } from "../../lib/i18n";
import type { StringKey } from "../../lib/i18n";
import { localPool } from "../../lib/local";
import type { LocalSettings } from "../../lib/local";
import { MIN_PLAYERS_FOR_PLAYER_QUESTIONS } from "../../lib/pool";
import { sound } from "../../lib/sound";
import type { DifficultySetting, Locale, Settings } from "../../lib/types";
import { CategoryGrid, ImpostorPicker } from "./SetupControls";

function ImpostorField<S extends Settings | LocalSettings>({
  settings,
  locale,
  onChange,
}: {
  settings: S;
  locale: Locale;
  onChange: (settings: S) => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  return (
    <div className="field-group">
      <div className="field-title">
        <span>{t("impostors")}</span>
        <small>{t("normalMajority")}</small>
      </div>
      <ImpostorPicker
        settings={settings}
        locale={locale}
        onChange={(impostors) => onChange({ ...settings, impostors })}
      />
    </div>
  );
}

/** Online rooms (unchanged until M2): impostors + the 1.0 categories. */
export function OnlineRules({
  settings,
  locale,
  onChange,
}: {
  settings: Settings;
  locale: Locale;
  onChange: (settings: Settings) => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  return (
    <>
      <ImpostorField settings={settings} locale={locale} onChange={onChange} />
      <div className="field-group">
        <div className="field-title">
          <span>{t("categories")}</span>
          <button
            type="button"
            className="link-btn small"
            disabled={settings.categories.length === categories.length}
            onClick={() =>
              onChange({ ...settings, categories: categories.map((c) => c.id) })
            }
          >
            {t("selectAll")}
          </button>
        </div>
        <CategoryGrid
          selected={settings.categories}
          locale={locale}
          onChange={(selected) =>
            onChange({ ...settings, categories: selected })
          }
        />
      </div>
    </>
  );
}

const DIFFICULTIES: [DifficultySetting, StringKey][] = [
  ["easy", "diffEasy"],
  ["mixed", "diffMixed"],
  ["hard", "diffHard"],
];

/** Pass & Play 3.0 rules: impostors, difficulty, topics and the Spicy pack. */
export function LocalRules({
  settings,
  locale,
  onChange,
}: {
  settings: LocalSettings;
  locale: Locale;
  onChange: (settings: LocalSettings) => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  const set = (next: Partial<LocalSettings>) => {
    sound.tap();
    onChange({ ...settings, ...next });
  };
  return (
    <>
      <ImpostorField settings={settings} locale={locale} onChange={onChange} />
      <div className="field-group">
        <div className="field-title">
          <span>{t("difficulty")}</span>
        </div>
        <div
          className="segmented"
          role="radiogroup"
          aria-label={t("difficulty")}
        >
          {DIFFICULTIES.map(([value, label]) => (
            <button
              type="button"
              role="radio"
              key={value}
              aria-checked={settings.difficulty === value}
              onClick={() => set({ difficulty: value })}
            >
              {t(label)}
            </button>
          ))}
        </div>
      </div>
      <div className="field-group">
        <div className="field-title">
          <span>{t("topics")}</span>
          {settings.capacity < MIN_PLAYERS_FOR_PLAYER_QUESTIONS && (
            <small>{t("playerQuestionsNote")}</small>
          )}
        </div>
        <div className="category-grid topic-grid">
          {topicGroups.map((g, i) => {
            const on = settings.groups.includes(g.id);
            return (
              <button
                type="button"
                key={g.id}
                aria-pressed={on}
                className={`category-chip cat-${(i * 2) % 10}`}
                onClick={() =>
                  set({
                    groups: on
                      ? settings.groups.length > 1
                        ? settings.groups.filter((id) => id !== g.id)
                        : settings.groups
                      : [...settings.groups, g.id],
                  })
                }
              >
                <span className="category-emoji" aria-hidden="true">
                  {g.emoji}
                </span>
                <span className="category-name">{g[locale]}</span>
              </button>
            );
          })}
        </div>
      </div>
      <label className="setting-row spicy-row">
        <Flame size={20} className="spicy-icon" aria-hidden="true" />
        <span>
          <strong>{t("spicyPack")}</strong>
          <small>{t("spicyHint")}</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={settings.spicy}
          onChange={(e) => set({ spicy: e.target.checked })}
        />
      </label>
    </>
  );
}

export function LocalSummary({
  settings,
  locale,
}: {
  settings: LocalSettings;
  locale: Locale;
}) {
  const t = (k: StringKey) => translate(locale, k);
  const n = localPool(settings).length;
  return (
    <span className="setup-summary">
      <span>{format(locale, "summaryPlayers", { n: settings.capacity })}</span>
      <span>
        {settings.impostors === "random"
          ? t("summaryRandom")
          : settings.impostors === 1
            ? t("summaryImpostor")
            : format(locale, "summaryImpostors", { n: settings.impostors })}
      </span>
      <span className={n ? "" : "empty"}>
        {format(locale, "poolCount", { n })}
      </span>
    </span>
  );
}
