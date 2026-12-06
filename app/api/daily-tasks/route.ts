import { NextResponse } from "next/server";
import {
  createDailyTaskState,
  dailyTaskIdSet,
  dailyTaskIds,
  type DailyTaskState,
} from "@/lib/daily-tasks";
import { getDailyProgressCollection } from "@/lib/mongodb";
import { isSameOriginMutation, resolveAccountSession } from "@/lib/auth";

export const runtime = "nodejs";

function isValidDateKey(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTaskState(value: unknown): value is DailyTaskState {
  if (!isRecord(value)) return false;

  const entries = Object.entries(value);
  return (
    entries.length === dailyTaskIds.length &&
    dailyTaskIds.every((id) => typeof value[id] === "boolean") &&
    entries.every(([id, checked]) => dailyTaskIdSet.has(id) && typeof checked === "boolean")
  );
}

function isDailyTaskRequest(
  value: unknown,
): value is { date: string; checked: DailyTaskState } {
  if (!isRecord(value)) return false;
  const date = typeof value.date === "string" ? value.date : null;
  return isValidDateKey(date) && isTaskState(value.checked);
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const date = searchParams.get("date");
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  const session = await resolveAccountSession();
  if (!session.ok) return NextResponse.json({ error: "Account session is not configured. Set SESSION_SECRET and try again." }, { status: 503 });
  const account = session.account;
  if (!account) return NextResponse.json({ error: "Sign in to view your study progress." }, { status: 401 });

  if (start !== null || end !== null) {
    if (
      !isValidDateKey(start) ||
      !isValidDateKey(end) ||
      start > end ||
      (Date.parse(`${end}T00:00:00.000Z`) - Date.parse(`${start}T00:00:00.000Z`)) / 86_400_000 > 365
    ) {
      return NextResponse.json({ error: "A valid date range of up to 366 days is required." }, { status: 400 });
    }

    try {
      const collection = await getDailyProgressCollection();
      const documents = await collection
        .find({ userId: account.userId, date: { $gte: start, $lte: end } })
        .toArray();
      return NextResponse.json({
        start,
        end,
        days: documents.map((document) => ({
          date: document.date,
          checked: createDailyTaskState(document.checked),
        })),
      });
    } catch (error) {
      console.error("Unable to load daily study history from MongoDB.", error);
      return NextResponse.json(
        { error: "Unable to load study history. Check the MongoDB configuration and try again." },
        { status: 503 },
      );
    }
  }

  if (!isValidDateKey(date)) {
    return NextResponse.json({ error: "A valid date is required." }, { status: 400 });
  }

  try {
    const collection = await getDailyProgressCollection();
    const document = await collection.findOne({ _id: `${account.userId}:${date}` });
    return NextResponse.json({
      date,
      checked: createDailyTaskState(document?.checked),
    });
  } catch (error) {
    console.error("Unable to load daily study progress from MongoDB.", error);
    return NextResponse.json(
      { error: "Unable to load daily study progress. Check the MongoDB configuration and try again." },
      { status: 503 },
    );
  }
}

export async function PUT(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const session = await resolveAccountSession();
  if (!session.ok) return NextResponse.json({ error: "Account session is not configured. Set SESSION_SECRET and try again." }, { status: 503 });
  const account = session.account;
  if (!account) return NextResponse.json({ error: "Sign in to save your study progress." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!isDailyTaskRequest(body)) {
    return NextResponse.json({ error: "A valid date and complete task checklist are required." }, { status: 400 });
  }

  try {
    const collection = await getDailyProgressCollection();
    await collection.updateOne(
      { _id: `${account.userId}:${body.date}` },
      { $set: { userId: account.userId, date: body.date, checked: body.checked, updatedAt: new Date() } },
      { upsert: true },
    );
    return NextResponse.json({ date: body.date, checked: body.checked });
  } catch (error) {
    console.error("Unable to save daily study progress to MongoDB.", error);
    return NextResponse.json(
      { error: "Unable to save daily study progress. Check the MongoDB configuration and try again." },
      { status: 503 },
    );
  }
}
