import {
  ArrowRight,
  HelpCircle,
  KeyRound,
  Play,
  RotateCcw,
  Smartphone,
  Users,
} from "lucide-react";
import { format, translate } from "../lib/i18n";
import { localMembers } from "../lib/local";
import type { LocalGame } from "../lib/local";
import { Button } from "../components/ui/Button";
import type { StringKey } from "../lib/i18n";
import type { Locale } from "../lib/types";
import { Mascot, Wordmark } from "../components/brand/Mascot";
import { Avatar } from "../components/ui/Avatar";
import { sound } from "../lib/sound";

function OnlineArt() {
  return (
    <span className="mode-art online-art" aria-hidden="true">
      <span className="signal" />
      <span className="mini-phone p1">
        <Avatar slot={2} size={26} />
      </span>
      <span className="mini-phone p2">
        <Avatar slot={3} size={26} />
      </span>
      <span className="mini-phone p3">
        <Avatar slot={5} size={26} />
      </span>
    </span>
  );
}
function PassArt() {
  return (
    <span className="mode-art pass-art" aria-hidden="true">
      <span className="pass-arc" />
      <Avatar slot={1} size={30} className="pass-left" />
      <Avatar slot={3} size={30} className="pass-right" />
      <span className="mini-phone pass-phone">
        <span className="phone-q">?</span>
      </span>
    </span>
  );
}

export function Home({
  locale,
  savedGame,
  onOnline,
  onLocal,
  onNewGame,
  onHelp,
}: {
  locale: Locale;
  savedGame: LocalGame | null;
  onOnline: () => void;
  onLocal: () => void;
  onNewGame: () => void;
  onHelp: () => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  return (
    <section className="screen screen-home" data-view="home">
      <div className="home-hero">
        <div className="hero-stage" aria-hidden="true">
          <Mascot size={150} className="hero-mascot" />
        </div>
        <h1 className="hero-title">
          <span className="sr-only">Sneaky Queries. </span>
          <Wordmark />
        </h1>
        <p className="hero-tagline">
          {t("hero1")} <em>{t("hero2")}</em>
        </p>
      </div>
      {savedGame ? (
        <div className="resume">
          <div className="resume-head">
            <span className="pip-row" aria-hidden="true">
              {Object.values(localMembers(savedGame)).map((m) => (
                <Avatar key={m.slot} slot={m.slot} size={30} />
              ))}
            </span>
            <span className="resume-round">
              <Smartphone size={15} />
              {format(locale, "roundInProgress", { n: savedGame.round })}
            </span>
          </div>
          <div className="resume-actions">
            <Button variant="secondary" onClick={onNewGame}>
              <RotateCcw size={18} />
              {t("newGame")}
            </Button>
            <Button onClick={onLocal}>
              <Play size={18} />
              {t("continueGame")}
            </Button>
          </div>
          <button type="button" className="resume-online" onClick={onOnline}>
            <Users size={16} />
            {t("onlineMode")}
          </button>
        </div>
      ) : (
        <div className="mode-picker">
          <button
            type="button"
            className="mode-card mode-online"
            aria-label={t("onlineMode")}
            onClick={() => {
              sound.tap();
              onOnline();
            }}
          >
            <OnlineArt />
            <span className="mode-text">
              <strong>{t("onlineMode")}</strong>
              <small>{t("onlineSub")}</small>
            </span>
            <span className="mode-go">
              <ArrowRight size={17} />
            </span>
          </button>
          <button
            type="button"
            className="mode-card mode-pass"
            aria-label={t("passPlay")}
            onClick={() => {
              sound.tap();
              onLocal();
            }}
          >
            <PassArt />
            <span className="mode-text">
              <strong>{t("passPlay")}</strong>
              <small>{t("passPlaySub")}</small>
            </span>
            <span className="mode-go">
              <ArrowRight size={17} />
            </span>
          </button>
        </div>
      )}
      <div className="home-foot">
        <button type="button" className="how-pill" onClick={onHelp}>
          <HelpCircle size={17} />
          {t("navHow")}
        </button>
      </div>
    </section>
  );
}

export function OnlineChoice({
  locale,
  onCreate,
  onJoin,
}: {
  locale: Locale;
  onCreate: () => void;
  onJoin: () => void;
}) {
  const t = (k: StringKey) => translate(locale, k);
  return (
    <div className="online-choice">
      <p className="sheet-sub">{t("onlineSheetSub")}</p>
      <button
        type="button"
        className="choice-tile host-tile"
        onClick={onCreate}
      >
        <span className="choice-icon">
          <Mascot size={46} animated={false} />
        </span>
        <span>
          <strong>{t("create")}</strong>
          <small>{t("hostPartySub")}</small>
        </span>
        <ArrowRight size={18} />
      </button>
      <button type="button" className="choice-tile join-tile" onClick={onJoin}>
        <span className="choice-icon">
          <KeyRound size={26} />
        </span>
        <span>
          <strong>{t("join")}</strong>
          <small>{t("joinPartySub")}</small>
        </span>
        <ArrowRight size={18} />
      </button>
    </div>
  );
}
