import approved from "../../content/approved/questions.json" with { type: "json" };
import type { QuestionSet, TopicGroup } from "../lib/types";

/** Owner-approved 3.0 question sets (content/approved/questions.json). */
export const questionSets = approved.questions as QuestionSet[];

/** The 17 content categories, shown to players as six topic groups. */
export const topicGroups: TopicGroup[] = [
  {
    id: "life",
    emoji: "☕",
    nl: "Jij & je leven",
    en: "You & your life",
    categories: ["daily_life", "skills", "childhood", "tech", "money"],
  },
  {
    id: "friends",
    emoji: "👯",
    nl: "Vrienden",
    en: "Friends",
    categories: ["friends"],
  },
  {
    id: "fun",
    emoji: "🍟",
    nl: "Eten, feest & muziek",
    en: "Food, party & music",
    categories: ["food", "party", "music"],
  },
  {
    id: "love",
    emoji: "💘",
    nl: "Daten & liefde",
    en: "Dating & love",
    categories: ["dating"],
  },
  {
    id: "world",
    emoji: "🎬",
    nl: "Films, reizen & meningen",
    en: "Film, travel & opinions",
    categories: ["culture", "travel", "places", "opinions"],
  },
  {
    id: "fantasy",
    emoji: "🔮",
    nl: "Wat als… & rare vragen",
    en: "What if… & weird ones",
    categories: ["what_if", "weird", "animals"],
  },
];
export const allGroupIds = topicGroups.map((g) => g.id);
