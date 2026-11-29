import { useId } from "react";

/**
 * The Sneaky Queries mark (logo D, "masked bubble"): a candy-pink speech
 * bubble — the question — wearing the impostor mask from the player avatars.
 * It doubles as the mascot that reacts at the big moments.
 */
export type MascotMood = "sly" | "shocked";
export function Mascot({
  size = 120,
  className = "",
  animated = true,
  mood = "sly",
}: {
  size?: number;
  className?: string;
  animated?: boolean;
  /** sly: eyes glance sideways. shocked: wide eyes and an open mouth. */
  mood?: MascotMood;
}) {
  const id = useId().replace(/:/g, "");
  const shocked = mood === "shocked";
  return (
    <svg
      className={`mascot mood-${mood} ${animated ? "is-animated" : ""} ${className}`}
      width={size}
      height={Math.round(size * (94 / 104))}
      viewBox="8 16 104 94"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-pink`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#FF6FB4" />
          <stop offset="1" stopColor="#F2368F" />
        </linearGradient>
      </defs>
      <path
        d="M34 22h52a24 24 0 0 1 24 24v20a24 24 0 0 1-24 24H52l-24 16 5-16a24 24 0 0 1-23-24V46a24 24 0 0 1 24-24Z"
        fill={`url(#${id}-pink)`}
      />
      <path
        className="mascot-mask"
        d="M18 46q42-12 84 0l-4 18q-10 12-26 2l-12-6-12 6q-16 10-26-2Z"
        fill="#1B0F35"
      />
      <g className="mascot-pupils">
        <circle
          cx={shocked ? 45 : 47}
          cy="56"
          r={shocked ? 7.5 : 6}
          fill="#FAF7FF"
        />
        <circle
          cx={shocked ? 75 : 77}
          cy="56"
          r={shocked ? 7.5 : 6}
          fill="#FAF7FF"
        />
      </g>
      {shocked && <ellipse cx="60" cy="80" rx="5" ry="6" fill="#1B0F35" />}
    </svg>
  );
}

/** The wordmark: lowercase, one line, calm. */
export function Wordmark() {
  return <span className="wordmark">sneaky queries</span>;
}
