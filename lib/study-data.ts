export const DEFAULT_STUDY_SETTINGS = {
  dailyGoalMinutes: 135,
  vocabularyGoal: 15,
  kanjiGoal: 10,
  grammarGoal: 3,
  taskMinutes: {
    kanji: 20,
    vocabulary: 20,
    anki: 10,
    "kanji-quiz": 10,
    grammar: 30,
    "grammar-practice": 20,
    reading: 15,
    listening: 10,
  },
  reminderEnabled: false,
  reminderTime: "19:00",
  reminderDays: [1, 2, 3, 4, 5, 6],
};

export type StudySettings = typeof DEFAULT_STUDY_SETTINGS;

export const studyKinds = ["vocabulary", "kanji", "exam", "mistake", "settings"] as const;
export type StudyKind = (typeof studyKinds)[number];
