# Changelog

## Logo D and 44 approved questions

- New logo, chosen by the owner: the masked bubble, a pink speech bubble wearing the impostor mask. It's used for the app icon, favicon, top bar and Home, and it is also the mascot reacting at the big moments. The wordmark is lowercase.
- Batch 02 decisions:
  - ch028 dropped.
  - ch038, ch042 and ch037 kept; au039, au025 and au007 skipped.
  - ch036 wording fixed.
  - ch040 marked hard.
  - 24 sets approved, bringing the pool to 44.
- `content/rejected.json` records turned-down ids, and the importer refuses to reuse them.

## 3.0: solo test mode, Dutch only, question fixes (in review)

- **Solo test mode** (`?test=1`, labelled "TEST MODE"):
  - Fully local, with no Firebase.
  - 2–9 bots join, get ready, answer after random delays (a word from a list, a plausible number for the question, or a random player) and vote randomly.
  - Controls: bot count, speed (normal/fast), "make me impostor / normal / random" and impostor count.
  - Online-style flow: lobby → secret question → waiting → one-by-one reveal → secret vote → verdict with vote tally.
  - Bot answerers are plug-ins per answer type (`src/lib/testmode/bots.ts`).
- **Dutch only:** the EN/NL switch is hidden and the game is always Dutch. English stays in the code and data, reachable with `?lang=en` (used by the automated tests).
- **Home:** mode cards show just their title; the explanation lines and arrows are removed.
- **Questions:**
  - au032 replaced: "Welke film kun je eindeloos opnieuw kijken?" / "Welke film zou je iedereen aanraden?".
  - Guide rule added: everyone must have an answer right away.
  - Category `whatif` renamed to `what_if`.

## 3.0 M1.6: navigation, glanceable screens, three big moments (in review)

- **Top-left button:**
  - In setup it goes back one step.
  - During a game it is "Leave game" (exit icon), confirmed with "Leave game" / "Keep playing". Online rooms use the same labels.
  - After leaving a Pass & Play game, Home shows the players and the round, with "Continue game" or "New game" (same players, back to setup).
- **See, don't read:**
  - Helper subtitles, explanations and small print are removed.
  - Name cards show a hand or lock icon instead of text.
  - Progress shows as avatars and "2/5".
  - The setup summary shows only the question count.
- **No envelope:** the hidden question is a plain card with a lock.
- **Three big moments**, with the rest of the app staying calm:
  - Your question turns over and the mascot pops in and glances.
  - The original question lands with weight.
  - The impostor is unmasked: a "?" cover spins away, the masked avatar bursts out, the mascot gasps, the verdict slams in, with confetti when the impostor is caught.
  - All of these switch off under Reduce Motion.

## 3.0 M1.5: calmer UI (in review)

- **Calmer:** decorative loops are gone (drifting orbs, bobbing mascot, floating question marks, card wobble, spinning signals). Every entrance is a short fade-up (≤240 ms) with no bounce. Tilts, glows, lined paper, the sealed-card flap and pattern, and the mascot over the original question are removed.
- **Smoother:** no animated blur, backdrop blur or SVG drop-shadow filters, which were the heaviest effects on iPhone. No `:has()` phase moods. Easing has no overshoot.
- **No overlaps:** avatar initial badges and the overlapping lobby badges and crowns are gone. Toasts push the screen down instead of covering it. The browser tests now fail on any overlapping text or controls.
- **Keyboard fix:** the answer field and Lock button sit right under the question, and the question card's height doesn't depend on the keyboard. Nothing moves when the keyboard opens, so iOS doesn't pan the page. Return also locks the answer.
- **Landscape:** phones show a "Turn your phone upright" screen. Tablets and desktop show the game centred at a 9:19.5 phone-like ratio, with no side panel.
- **Questions guide:** new rule not to assume everyone does an activity (dancing, singing along, drinking…).

## 3.0 M1: new core loop in Pass & Play (in review)

- Pass & Play plays the approved 3.0 question sets (`content/approved/questions.json`, 20 starter sets). Online rooms still use the 1.0 questions until M2.
- All impostors share one impostor question.
- Three answer types: short word (max 40 characters), number (numeric keypad), and player in the room (tap someone; only with 4+ players).
- New round flow: answers flip in one by one, with a number line or a vote tally → "point on three!" countdown → tap who got the most fingers, or a tie → verdict. A tie shows "Too close to call!" and the impostors escape. The group wins only if the top-voted player is an impostor.
- Setup: impostors, difficulty (easy / mixed / hard), six topic groups over the 17 categories, an optional Spicy (18+) pack, and the live question count.
- Questions seen on this device are avoided in new parties (`sq-seen-v1` in localStorage).
- Pass & Play saves moved to `sq-pass-play-v2`; 2.0 saves are discarded.

## 2.0.0 (in review) — 2026-11-04

- Rebuilt the entire frontend from a new "playful premium" concept: original mascot and app icon, self-hosted Fredoka/Plus Jakarta Sans, plum/pink/violet tokens, seat-based critter avatars, jelly buttons and bottom sheets.
- New screens: animated home with illustrated mode cards, focused setup steps with name tags, count rail, impostor line-up and category chips, six-tile code entry, ticket lobby with live seats, sealed-envelope private reveal with card flip, lined answer note, handoff and waiting stages, chat-bubble discussion, skippable drumroll reveal with masked impostors and line-up.
- Online players now also open their private question with an explicit tap (same screen for everyone).
- Optional synthesized sound effects; desktop brand panel; maskable manifest icon.
- Gameplay, Firebase data model, security rules, question content and Pass & Play privacy behaviour are unchanged. The GPT-built 1.0 UI remains on `backup/gpt-v1-before-claude-2026-11-04`.

## 1.0.0 — 2026-11-03

- Revived the supplied private-question party mechanic and purple/magenta visual direction.
- Added Firebase anonymous parties, unique room codes and links, seat-based concurrent admission, ready state and host controls.
- Added private assignments, locked answers, synchronized discussion/reveal, replay and setup reset.
- Added refresh recovery, presence, host takeover, player removal and 12-hour expiry.
- Authored 100 new complete question sets with full English and Dutch translations; no claim of recovered original questions.
- Added database security rules, emulator/game/browser tests, phone test plan and GitHub Pages workflows.

- Hardened atomic seat removal and start/admission races; verified host migration and freed-seat reuse in isolated browsers.
- Added opt-in production browser checks that preserve repository subpaths and optional Telegram deployment/test notifications with secrets kept out of source and logs.

- Moved completion notifications to the private shared sender so Telegram credentials stay in one repository; recorded the user's notification preference for future repository work.

- Added browser-only iPhone Firebase setup guidance and extended Telegram updates to questions requiring user input; documented that replies remain in ChatGPT.

- Added a phone-friendly copy page generated from the tested database security rules, with Safari selection fallback.

- Connected the owner-approved Firebase web app through public configuration defaults, kept optional environment overrides, and added five tests ensuring demo emulator isolation.

- Verified the published game against the live Firebase project with three independent browser identities and 28 live access checks; added a reusable opt-in permission smoke test.

- Added Pass & Play beside online multiplayer: shared-phone setup, named cards, private reveal covers, one-time answers, grey completed cards, deliberate discussion/reveal, replay and setup reset.
- Added safe local session recovery and background hiding, full English/Dutch UI, and shared setup controls; online room mechanics remain intact.

- Deferred Firebase Auth/Database initialization until online play so the shared-phone flow avoids background Firebase requests, including on mobile browser profiles.

- Verified all four live-site online/shared-phone checks after deployment, including no Firebase backend requests during Pass & Play.

## Compact mobile redesign — 2026-11-03

- Rebuilt the visual design around ink-purple playing cards, pink actions, a small app header and two clear play modes.
- Split setup into names/room and rules steps. Paginated ten-player names, cards, rosters and discussion answers; reveal one impostor at a time. Kept primary actions within the screen.
- Replaced separate interface/question language choices with one party language. Online guests follow their host; rounds keep their dealt language.
- Added card flips, dealt player cards, answer-lock stamps, animated handoff, staggered answers, short reveal confetti and reduced-motion support.
- Adapted the layout to the visual viewport when the software keyboard opens, with bounded scrolling for long text. Improved dialog focus handling.
- Added small-screen layout, ten-player paging, single-language and keyboard-viewport regression checks. Gameplay, Firebase privacy boundaries and both modes remain intact.

## Native app visual direction — 2026-11-03

- Replaced the previous layout and style system with a charcoal shell, compact contextual bars, vivid purple controls and layered purple/magenta cards using native system typography.
- Rebuilt Home as a game hub with side-by-side mode tiles, a compact animated game shelf, a short round guide and a help row.
- Added room-code tiles and a two-column player deck with avatar circles, readiness states and a separated host sheet. Redesigned shared-phone cards with numbered turns and muted completed states.
- Separated private questions into a centered secret card, inset answer tray and bottom lock action. Restyled social answer cards, reveal cards, grouped setup controls, navigation pills and confirmation sheets.
- Preserved brief spring/flip/press motion, reduced motion, paged groups, keyboard handling and one party language.
- Added standalone web app metadata, a subpath-safe manifest and dedicated iPhone/launcher icons. Offline launch caching is not included.

## iPhone keyboard positioning fix — 2026-11-03

- Removed page-level `scrollIntoView()` on keyboard resize. Fixed the app root to the visual viewport and track Safari's vertical viewport panning as well as height changes.
- Restricted focused-field scrolling to bounded form regions; kept the compact layout during keyboard dismissal. Desktop framing now uses the same measured height.
- Extended phone layout checks to shifted viewport origins, changing offsets, blur-before-dismissal, and restored full-height layout with answers preserved.
