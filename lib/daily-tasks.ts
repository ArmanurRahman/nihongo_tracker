export const dailySessions = [
  {
    id: "morning",
    title: "Morning study",
    subtitle: "Start the day strong",
    icon: "☼",
    duration: "60 min",
    tasks: [
      { id: "kanji", title: "Learn 10 new kanji", detail: "Write each one once and review its readings.", time: "20 min" },
      { id: "vocabulary", title: "Study 15–20 new words", detail: "Add new vocabulary to your study deck.", time: "20 min" },
      { id: "anki", title: "Review your Anki cards", detail: "Clear due cards before adding more.", time: "10 min" },
      { id: "kanji-quiz", title: "Take a kanji quiz", detail: "Test recall without looking at your notes.", time: "10 min" },
    ],
  },
  {
    id: "evening",
    title: "Evening study",
    subtitle: "Wind down with Japanese",
    icon: "☾",
    duration: "75 min",
    tasks: [
      { id: "grammar", title: "Learn 2–3 N2 grammar patterns", detail: "Read example sentences and note how each pattern is used.", time: "30 min" },
      { id: "grammar-practice", title: "Practice grammar questions", detail: "Answer multiple-choice questions and review mistakes.", time: "20 min" },
      { id: "reading", title: "Read an N2 passage", detail: "Look up only the words you need to understand the passage.", time: "15 min" },
      { id: "listening", title: "Practice listening", detail: "Listen once for the main idea, then again for details.", time: "10 min" },
    ],
  },
] as const;

export const dailyTaskIds = dailySessions.flatMap((session) =>
  session.tasks.map((task) => task.id),
);

export const dailyTaskIdSet: ReadonlySet<string> = new Set(dailyTaskIds);

export type DailyTaskId = (typeof dailyTaskIds)[number];
export type DailyTask = (typeof dailySessions)[number]["tasks"][number];
export type DailyTaskState = Record<DailyTaskId, boolean>;

export function createDailyTaskState(
  state?: Partial<Record<DailyTaskId, boolean>>,
): DailyTaskState {
  return Object.fromEntries(
    dailyTaskIds.map((id) => [id, state?.[id] ?? false]),
  ) as DailyTaskState;
}
