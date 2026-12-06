"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/site-nav";
import {
  dailySessions,
  type DailyTaskState,
} from "@/lib/daily-tasks";

type DayProgress = {
  date: string;
  checked: DailyTaskState;
};

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDate(date: Date, days: number) {
  const shifted = new Date(date);
  shifted.setDate(shifted.getDate() + days);
  return shifted;
}

function getCalendarRange(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const start = shiftDate(firstDay, -mondayOffset);
  return { start, end: shiftDate(start, 41) };
}

function localDateFromKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export default function CalendarPage() {
  const todayKey = useMemo(() => dateKey(new Date()), []);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [history, setHistory] = useState<Record<string, DailyTaskState>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const range = useMemo(() => getCalendarRange(visibleMonth), [visibleMonth]);
  const startKey = dateKey(range.start);
  const endKey = dateKey(range.end);

  const loadHistory = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/daily-tasks?start=${startKey}&end=${endKey}`,
        { signal },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load study history.");
      const days = result.days as DayProgress[];
      setHistory(Object.fromEntries(days.map(({ date, checked }) => [date, checked])));
    } catch (loadError) {
      if (signal?.aborted) return;
      console.error("Unable to load JLPT calendar history.", loadError);
      setError(loadError instanceof Error ? loadError.message : "Unable to load study history.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [startKey, endKey]);

  useEffect(() => {
    const controller = new AbortController();
    void loadHistory(controller.signal);
    return () => controller.abort();
  }, [loadHistory]);

  const calendarDays = useMemo(
    () => Array.from({ length: 42 }, (_, index) => shiftDate(range.start, index)),
    [range.start],
  );
  const selectedProgress = history[selectedDate];
  const completedTasks = selectedProgress
    ? Object.values(selectedProgress).filter(Boolean).length
    : 0;
  const taskTotal = dailySessions.reduce((total, session) => total + session.tasks.length, 0);
  const selectedLabel = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(localDateFromKey(selectedDate));
  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(visibleMonth);

  function changeMonth(amount: number) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }

  function goToToday() {
    setVisibleMonth(new Date());
    setSelectedDate(todayKey);
  }

  return (
    <main>
      <SiteNav links={[
        { href: "/", label: "Roadmap" },
        { href: "/daily", label: "Daily tasks" },
        { href: "/study", label: "Study tools" },
      ]} />

      <section className="daily-hero">
        <div className="daily-hero-inner">
          <Link className="daily-back-link" href="/daily">← Back to daily tasks</Link>
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR STUDY HISTORY</div>
          <h1>Your study <span>calendar.</span></h1>
          <p className="daily-hero-copy">A little progress adds up. See how your daily practice is building over time.</p>
        </div>
      </section>

      <section className="calendar-layout">
        <div className="calendar-panel">
          <div className="calendar-toolbar">
            <div>
              <span className="calendar-overline">YOUR PROGRESS</span>
              <h2>{monthLabel}</h2>
            </div>
            <div className="calendar-controls">
              <button className="calendar-today-button" type="button" onClick={goToToday}>Today</button>
              <button className="calendar-nav-button" type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>‹</button>
              <button className="calendar-nav-button" type="button" aria-label="Next month" onClick={() => changeMonth(1)}>›</button>
            </div>
          </div>
          {error && <div className="calendar-error" role="alert"><span>{error} <Link href="/login?next=/calendar">Sign in</Link></span><button type="button" onClick={() => void loadHistory()}>Retry</button></div>}
          <div className={`calendar-grid ${loading ? "calendar-loading" : ""}`} aria-busy={loading}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((weekday) => (
              <div className="calendar-weekday" key={weekday}>{weekday}</div>
            ))}
            {calendarDays.map((day) => {
              const key = dateKey(day);
              const progress = history[key];
              const doneCount = progress ? Object.values(progress).filter(Boolean).length : 0;
              const isSelected = selectedDate === key;
              return (
                <button
                  type="button"
                  key={key}
                  className={[
                    "calendar-day",
                    day.getMonth() !== visibleMonth.getMonth() ? "outside-month" : "",
                    key === todayKey ? "is-today" : "",
                    isSelected ? "is-selected" : "",
                    doneCount === taskTotal ? "all-done" : "",
                  ].filter(Boolean).join(" ")}
                  aria-label={`${new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(day)}${progress ? `, ${doneCount} of ${taskTotal} tasks complete` : ", no saved progress"}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDate(key)}
                >
                  <span>{day.getDate()}</span>
                  {progress && <i className="calendar-day-mark" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span><i className="legend-dot has-progress" /> Progress saved</span>
            <span><i className="legend-dot complete" /> All tasks complete</span>
            <span><i className="legend-ring" /> Today</span>
          </div>
        </div>

        <aside className="calendar-detail">
          <div className="calendar-detail-heading">
            <span className="calendar-overline">DAILY CHECK-IN</span>
            <h2>{selectedLabel}</h2>
            <p>{selectedProgress ? `${completedTasks} of ${taskTotal} tasks completed` : "No progress saved for this day yet."}</p>
          </div>
          {selectedProgress ? (
            <div className="calendar-detail-sessions">
              {dailySessions.map((session) => (
                <section className="calendar-detail-session" key={session.id}>
                  <h3>{session.icon} {session.title}</h3>
                  {session.tasks.map((task) => (
                    <div className="calendar-detail-task" key={task.id}>
                      <span className={selectedProgress[task.id] ? "detail-check checked" : "detail-check"}>{selectedProgress[task.id] ? "✓" : ""}</span>
                      <span className={selectedProgress[task.id] ? "detail-task-done" : ""}>{task.title}</span>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          ) : (
            <div className="calendar-empty">
              <span>あ</span>
              <p>{selectedDate === todayKey ? "Your study day is waiting for you." : "Your checklist for this day has not been started."}</p>
              {selectedDate === todayKey && <Link className="primary-button" href="/daily">Open daily tasks <span>→</span></Link>}
            </div>
          )}
          {selectedDate === todayKey && selectedProgress && completedTasks < taskTotal && (
            <Link className="calendar-open-link" href="/daily">Continue today&apos;s checklist →</Link>
          )}
          {loading && <p className="calendar-detail-loading">Loading saved progress…</p>}
        </aside>
      </section>

      <footer className="footer">
        <Link className="brand" href="/" aria-label="Back to roadmap"><span className="brand-mark">あ</span><span>nihongo<span className="brand-dot">.</span></span></Link>
        <span>YOUR N2 JOURNEY, ONE DAY AT A TIME.</span>
        <Link href="/daily" className="back-top">DAILY TASKS ↗</Link>
      </footer>
    </main>
  );
}
