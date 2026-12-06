import { NextResponse } from "next/server";
import { ObjectId, type Document } from "mongodb";
import { isSameOriginMutation, resolveAccountSession } from "@/lib/auth";
import { getCollection } from "@/lib/mongodb";
import {
  DEFAULT_STUDY_SETTINGS,
  studyKinds,
  type StudyKind,
  type StudySettings,
} from "@/lib/study-data";
import { dailyTaskIdSet } from "@/lib/daily-tasks";

export const runtime = "nodejs";

type StudyRecord = Document & {
  _id: string;
  userId: string;
  kind: StudyKind;
  createdAt: Date;
  updatedAt: Date;
  [key: string]: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, maximum: number, minimum = 1): value is string {
  return typeof value === "string" && value.trim().length >= minimum && value.length <= maximum;
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isScore(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1000;
}

function isStudyKind(value: unknown): value is StudyKind {
  return typeof value === "string" && studyKinds.includes(value as StudyKind);
}

function isSettings(value: unknown): value is StudySettings {
  if (!isRecord(value) || !isRecord(value.taskMinutes)) return false;
  const taskMinutes = value.taskMinutes;
  const taskIds = [...dailyTaskIdSet];
  return (
    Number.isInteger(value.dailyGoalMinutes) &&
    Number(value.dailyGoalMinutes) >= 30 &&
    Number(value.dailyGoalMinutes) <= 600 &&
    Number.isInteger(value.vocabularyGoal) &&
    Number(value.vocabularyGoal) >= 1 &&
    Number(value.vocabularyGoal) <= 100 &&
    Number.isInteger(value.kanjiGoal) &&
    Number(value.kanjiGoal) >= 1 &&
    Number(value.kanjiGoal) <= 100 &&
    Number.isInteger(value.grammarGoal) &&
    Number(value.grammarGoal) >= 1 &&
    Number(value.grammarGoal) <= 20 &&
    taskIds.every((id) => Number.isInteger(taskMinutes[id]) && Number(taskMinutes[id]) >= 5 && Number(taskMinutes[id]) <= 120) &&
    typeof value.reminderEnabled === "boolean" &&
    typeof value.reminderTime === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value.reminderTime) &&
    Array.isArray(value.reminderDays) &&
    value.reminderDays.length <= 7 &&
    value.reminderDays.every((day) => Number.isInteger(day) && Number(day) >= 0 && Number(day) <= 6) &&
    new Set(value.reminderDays).size === value.reminderDays.length
  );
}

function validateRecord(kind: StudyKind, value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  if (kind === "settings") return isSettings(value);
  if (kind === "vocabulary" || kind === "kanji") {
    return (
      isText(value.term, 100) &&
      isText(value.meaning, 500) &&
      (value.reading === undefined || isText(value.reading, 200, 0)) &&
      (value.notes === undefined || isText(value.notes, 2000, 0)) &&
      ["learning", "review", "mastered"].includes(String(value.status))
    );
  }
  if (kind === "exam") {
    if (!isText(value.title, 120) || !isDate(value.date) || !isRecord(value.sections)) return false;
    const sections = value.sections;
    return ["language", "reading", "listening"].every((section) => {
      const score = sections[section];
      if (!isRecord(score)) return false;
      const scoreValue = score.score;
      const max = score.max;
      if (!isScore(scoreValue) || !isScore(max)) return false;
      return max > 0 && scoreValue <= max;
    });
  }
  if (kind === "mistake") {
    return (
      isText(value.title, 160) &&
      isText(value.notes, 4000) &&
      ["grammar", "vocabulary", "kanji", "reading", "listening", "other"].includes(String(value.category)) &&
      ["open", "resolved"].includes(String(value.status))
    );
  }
  return false;
}

function normalizeRecord(kind: StudyKind, value: Record<string, unknown>) {
  if (kind === "settings") {
    const taskMinutes = value.taskMinutes as Record<string, number>;
    return {
      dailyGoalMinutes: value.dailyGoalMinutes,
      vocabularyGoal: value.vocabularyGoal,
      kanjiGoal: value.kanjiGoal,
      grammarGoal: value.grammarGoal,
      taskMinutes: Object.fromEntries([...dailyTaskIdSet].map((id) => [id, taskMinutes[id]])),
      reminderEnabled: value.reminderEnabled,
      reminderTime: value.reminderTime,
      reminderDays: value.reminderDays,
    };
  }
  if (kind === "vocabulary" || kind === "kanji") {
    return {
      term: (value.term as string).trim(),
      reading: typeof value.reading === "string" ? value.reading.trim() : "",
      meaning: (value.meaning as string).trim(),
      notes: typeof value.notes === "string" ? value.notes.trim() : "",
      status: value.status,
    };
  }
  if (kind === "exam") {
    const sections = value.sections as Record<string, { score: number; max: number }>;
    return {
      title: (value.title as string).trim(),
      date: value.date,
      sections: {
        language: sections.language,
        reading: sections.reading,
        listening: sections.listening,
      },
    };
  }
  return {
    title: (value.title as string).trim(),
    notes: (value.notes as string).trim(),
    category: value.category,
    status: value.status,
  };
}

function sanitizeRecord(record: StudyRecord) {
  const { _id, kind, createdAt, updatedAt, ...fields } = record;
  return { id: _id, kind, createdAt, updatedAt, ...fields };
}

function settingsDocumentId(userId: string) {
  return `${userId}:settings`;
}

export async function GET(request: Request) {
  const session = await resolveAccountSession();
  if (!session.ok) return NextResponse.json({ error: "Account session is not configured. Set SESSION_SECRET and try again." }, { status: 503 });
  const account = session.account;
  if (!account) return NextResponse.json({ error: "Sign in to access your study tools." }, { status: 401 });
  const kindValue = new URL(request.url).searchParams.get("kind");
  if (!isStudyKind(kindValue)) {
    return NextResponse.json({ error: "Choose a valid study record type." }, { status: 400 });
  }

  try {
    const records = await getCollection<StudyRecord>("study_records");
    if (kindValue === "settings") {
      const settings = await records.findOne({ _id: settingsDocumentId(account.userId), userId: account.userId });
      return NextResponse.json({
        settings: settings ? sanitizeRecord(settings) : DEFAULT_STUDY_SETTINGS,
      });
    }
    const items = await records.find({ userId: account.userId, kind: kindValue })
      .sort({ updatedAt: -1 })
      .limit(200)
      .toArray();
    return NextResponse.json({ items: items.map(sanitizeRecord) });
  } catch (error) {
    console.error("Unable to load study records.", error);
    return NextResponse.json({ error: "Unable to load study records." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const session = await resolveAccountSession();
  if (!session.ok) return NextResponse.json({ error: "Account session is not configured. Set SESSION_SECRET and try again." }, { status: 503 });
  const account = session.account;
  if (!account) return NextResponse.json({ error: "Sign in to save study records." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(body) || !isStudyKind(body.kind) || !validateRecord(body.kind, body.data)) {
    return NextResponse.json({ error: "The study record is invalid." }, { status: 400 });
  }

  try {
    const records = await getCollection<StudyRecord>("study_records");
    const now = new Date();
    const data = normalizeRecord(body.kind, body.data);
    if (body.kind === "settings") {
      const id = settingsDocumentId(account.userId);
      await records.updateOne(
        { _id: id, userId: account.userId },
        { $set: { ...data, userId: account.userId, kind: "settings", updatedAt: now }, $setOnInsert: { createdAt: now } },
        { upsert: true },
      );
      return NextResponse.json({ settings: data });
    }
    const id = new ObjectId().toHexString();
    await records.insertOne({
      ...data,
      _id: id,
      userId: account.userId,
      kind: body.kind,
      createdAt: now,
      updatedAt: now,
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Unable to save study record.", error);
    return NextResponse.json({ error: "Unable to save study record." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const session = await resolveAccountSession();
  if (!session.ok) return NextResponse.json({ error: "Account session is not configured. Set SESSION_SECRET and try again." }, { status: 503 });
  const account = session.account;
  if (!account) return NextResponse.json({ error: "Sign in to update study records." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(body) || !isStudyKind(body.kind) || !validateRecord(body.kind, body.data)) {
    return NextResponse.json({ error: "The study record is invalid." }, { status: 400 });
  }
  if (body.kind === "settings") {
    return POST(new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(body),
    }));
  }
  if (typeof body.id !== "string" || !/^[a-f\d]{24}$/i.test(body.id)) {
    return NextResponse.json({ error: "A valid record ID is required." }, { status: 400 });
  }

  try {
    const records = await getCollection<StudyRecord>("study_records");
    const data = normalizeRecord(body.kind, body.data);
    const result = await records.updateOne(
      { _id: body.id, userId: account.userId, kind: body.kind },
      { $set: { ...data, updatedAt: new Date() } },
    );
    if (!result.matchedCount) return NextResponse.json({ error: "Study record not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Unable to update study record.", error);
    return NextResponse.json({ error: "Unable to update study record." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const session = await resolveAccountSession();
  if (!session.ok) return NextResponse.json({ error: "Account session is not configured. Set SESSION_SECRET and try again." }, { status: 503 });
  const account = session.account;
  if (!account) return NextResponse.json({ error: "Sign in to delete study records." }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const kind = searchParams.get("kind");
  if (!id || !/^[a-f\d]{24}$/i.test(id) || !isStudyKind(kind) || kind === "settings") {
    return NextResponse.json({ error: "A valid record ID and type are required." }, { status: 400 });
  }
  try {
    const records = await getCollection<StudyRecord>("study_records");
    const result = await records.deleteOne({ _id: id, userId: account.userId, kind });
    if (!result.deletedCount) return NextResponse.json({ error: "Study record not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Unable to delete study record.", error);
    return NextResponse.json({ error: "Unable to delete study record." }, { status: 503 });
  }
}
